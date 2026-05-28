import { revalidatePath, revalidateTag } from "next/cache";
import { sendBookingConfirmationEmailOnce } from "@/lib/booking-confirmation-email";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/insforge";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

type BookingRecord = {
  id: string;
  user_id: string;
  status: string;
  price_paid: number;
  currency: string;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
};

function getPaymentIntentId(paymentIntent: string | Stripe.PaymentIntent | null | undefined) {
  if (!paymentIntent) return null;
  return typeof paymentIntent === "string" ? paymentIntent : paymentIntent.id;
}

export async function upsertPaidPaymentRecord({
  booking,
  providerPaymentId,
  providerEventId,
  amount,
  currency,
  rawEvent
}: {
  booking: BookingRecord;
  providerPaymentId: string;
  providerEventId?: string | null;
  amount: number;
  currency: string;
  rawEvent: unknown;
}) {
  return upsertPaymentRecord({
    bookingId: booking.id,
    userId: booking.user_id,
    providerPaymentId,
    providerEventId,
    amount,
    currency,
    status: "paid",
    rawEvent
  });
}

export async function upsertPaymentRecord({
  bookingId = null,
  userId = null,
  providerPaymentId,
  providerEventId,
  amount,
  currency,
  status,
  rawEvent
}: {
  bookingId?: string | null;
  userId?: string | null;
  providerPaymentId: string;
  providerEventId?: string | null;
  amount: number;
  currency: string;
  status: "paid" | "failed" | "refunded" | "partial_refund";
  rawEvent: unknown;
}) {
  const admin = createAdminClient();
  const { data: existingByProvider } = await admin.database
    .from("payments")
    .select("id")
    .eq("provider_payment_id", providerPaymentId)
    .eq("status", status)
    .maybeSingle();

  if (existingByProvider) {
    await admin.database.from("payments").update({
      booking_id: bookingId,
      user_id: userId,
      amount,
      currency,
      provider_event_id: providerEventId ?? null,
      raw_event: rawEvent as never
    }).eq("id", existingByProvider.id);
    return;
  }

  const { data: existingByBooking } = bookingId
    ? await admin.database
        .from("payments")
        .select("id")
        .eq("booking_id", bookingId)
        .eq("status", status)
        .maybeSingle()
    : { data: null };

  if (existingByBooking) {
    const { error } = await admin.database.from("payments").update({
      booking_id: bookingId,
      user_id: userId,
      amount,
      currency,
      provider_payment_id: providerPaymentId,
      provider_event_id: providerEventId ?? null,
      raw_event: rawEvent as never
    }).eq("id", existingByBooking.id);

    if (error) {
      console.error("Failed to update existing payment record", {
        bookingId,
        providerPaymentId,
        status,
        error
      });
    }
    return;
  }

  const { error } = await admin.database.from("payments").insert([{
    booking_id: bookingId,
    user_id: userId,
    amount,
    currency,
    provider_payment_id: providerPaymentId,
    provider_event_id: providerEventId ?? null,
    status,
    raw_event: rawEvent as never
  }]);

  if (error && error.code !== "23505") {
    console.error("Failed to insert payment record", {
      bookingId,
      providerPaymentId,
      status,
      error
    });
  }
}

export async function updateBookingRefundStateFromPaymentIntent(args: {
  paymentIntentId: string;
  amountRefunded: number;
  currency: string;
  providerPaymentId: string;
  providerEventId?: string | null;
  rawEvent: unknown;
}) {
  const admin = createAdminClient();
  const { data: booking } = await admin.database
    .from("bookings")
    .select("*")
    .eq("stripe_payment_intent_id", args.paymentIntentId)
    .maybeSingle();

  if (!booking) return null;

  const bookingAmount = Number(booking.price_paid ?? 0);
  const refundStatus = args.amountRefunded >= bookingAmount ? "refunded" : "partial_refund";

  await admin.database
    .from("bookings")
    .update({
      status: refundStatus === "refunded" ? "refunded" : booking.status
    })
    .eq("id", booking.id);

  await upsertPaymentRecord({
    bookingId: booking.id,
    userId: booking.user_id,
    providerPaymentId: args.providerPaymentId,
    providerEventId: args.providerEventId,
    amount: args.amountRefunded,
    currency: args.currency,
    status: refundStatus,
    rawEvent: args.rawEvent
  });

  revalidateTag("public-home");
  revalidatePath("/");

  return {
    ...booking,
    status: refundStatus === "refunded" ? "refunded" : booking.status
  } as BookingRecord;
}

export async function markBookingPaidFromCheckoutSession(
  booking: BookingRecord,
  session: Stripe.Checkout.Session,
  providerEventId?: string | null
) {
  const paymentIntentId = getPaymentIntentId(session.payment_intent as string | Stripe.PaymentIntent | null | undefined);
  const admin = createAdminClient();

  const { error: bookingError } = await admin.database
    .from("bookings")
    .update({
      status: "confirmed",
      stripe_payment_intent_id: paymentIntentId ?? booking.stripe_payment_intent_id ?? null
    })
    .eq("id", booking.id);

  if (bookingError) {
    console.error("Failed to update booking from Stripe checkout session", {
      bookingId: booking.id,
      sessionId: session.id,
      error: bookingError
    });
    return booking;
  }

  await upsertPaidPaymentRecord({
    booking,
    providerPaymentId: paymentIntentId ?? session.id,
    providerEventId,
    amount: Number(session.amount_total ?? 0) / 100,
    currency: session.currency ?? booking.currency ?? "aud",
    rawEvent: session
  });

  await sendBookingConfirmationEmailOnce(booking.id);
  revalidateTag("public-home");
  revalidatePath("/");

  return {
    ...booking,
    status: "confirmed",
    stripe_payment_intent_id: paymentIntentId ?? booking.stripe_payment_intent_id
  };
}

export async function reconcilePendingStripeBookings(options?: { userId?: string; limit?: number }) {
  if (!isStripeConfigured()) return [];

  const admin = createAdminClient();
  let query = admin.database
    .from("bookings")
    .select("*")
    .eq("status", "pending_payment")
    .not("stripe_checkout_session_id", "is", null)
    .order("booked_at", { ascending: false });

  if (options?.userId) {
    query = query.eq("user_id", options.userId);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data: bookings } = await query;
  if (!bookings?.length) return [];

  const stripe = getStripe();
  const reconciled: BookingRecord[] = [];

  for (const booking of bookings as BookingRecord[]) {
    try {
      if (!booking.stripe_checkout_session_id) {
        reconciled.push(booking);
        continue;
      }

      const session = await stripe.checkout.sessions.retrieve(booking.stripe_checkout_session_id);
      if (session.payment_status === "paid") {
        reconciled.push(await markBookingPaidFromCheckoutSession(booking, session));
        continue;
      }

      reconciled.push(booking);
    } catch (error) {
      console.error("Failed to reconcile pending Stripe booking", {
        bookingId: booking.id,
        checkoutSessionId: booking.stripe_checkout_session_id,
        error
      });
      reconciled.push(booking);
    }
  }

  return reconciled;
}
