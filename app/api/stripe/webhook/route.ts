import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { sendBookingConfirmationEmailOnce } from "@/lib/booking-confirmation-email";
import { requireEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/insforge";
import { getStripe } from "@/lib/stripe";
import { markBookingPaidFromCheckoutSession, upsertPaidPaymentRecord, upsertPaymentRecord, updateBookingRefundStateFromPaymentIntent } from "@/lib/stripe-reconcile";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = (await headers()).get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const stripe = getStripe();
  let event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, requireEnv("STRIPE_WEBHOOK_SECRET"));
  } catch (error) {
    console.error("Stripe webhook signature verification failed", error);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error: eventInsertError } = await admin.database.from("stripe_webhook_events").insert([{ id: event.id, type: event.type }]);
  if (eventInsertError?.code === "23505") {
    return NextResponse.json({ received: true, duplicate: true });
  }
  if (eventInsertError) {
    console.error("Failed to record Stripe webhook event", {
      eventId: event.id,
      type: event.type,
      error: eventInsertError
    });
    return NextResponse.json({ error: "Webhook persistence failed" }, { status: 500 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as any;
    const bookingId = session.metadata?.booking_id;
    if (bookingId) {
      const { data: booking } = await admin.database.from("bookings").select("*").eq("id", bookingId).maybeSingle();
      if (booking && session.payment_status === "paid") {
        await markBookingPaidFromCheckoutSession(booking as any, session, event.id);
      }
    }
  }

  if (event.type === "payment_intent.payment_failed") {
    const intent = event.data.object as any;
    await upsertPaymentRecord({
      bookingId: intent.metadata?.booking_id ?? null,
      userId: intent.metadata?.profile_id ?? null,
      providerPaymentId: intent.id,
      providerEventId: event.id,
      amount: Number(intent.amount ?? 0) / 100,
      currency: intent.currency ?? "aud",
      status: "failed",
      rawEvent: event
    });
  }

  if (event.type === "payment_intent.succeeded") {
    const intent = event.data.object as any;
    const bookingId = intent.metadata?.booking_id;
    const profileId = intent.metadata?.profile_id;
    let booking: any = null;
    if (bookingId) {
      const bookingResult = await admin.database.from("bookings").select("*").eq("id", bookingId).maybeSingle();
      booking = bookingResult.data;
      await admin.database.from("bookings").update({
        status: "confirmed",
        stripe_payment_intent_id: intent.id
      }).eq("id", bookingId);
    }
    if (booking) {
      await upsertPaidPaymentRecord({
        booking,
        providerPaymentId: intent.id,
        providerEventId: event.id,
        amount: Number(intent.amount_received ?? intent.amount ?? 0) / 100,
        currency: intent.currency ?? booking.currency ?? "aud",
        rawEvent: event
      });
      await sendBookingConfirmationEmailOnce(booking.id);
      revalidateTag("public-home");
      revalidatePath("/");
    } else {
      await upsertPaymentRecord({
        bookingId: bookingId ?? null,
        userId: profileId ?? null,
        providerPaymentId: intent.id,
        providerEventId: event.id,
        amount: Number(intent.amount_received ?? intent.amount ?? 0) / 100,
        currency: intent.currency ?? "aud",
        status: "paid",
        rawEvent: event
      });
    }
  }

  if (event.type === "charge.refunded") {
    const charge = event.data.object as any;
    const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id ?? null;
    if (paymentIntentId) {
      await updateBookingRefundStateFromPaymentIntent({
        paymentIntentId,
        amountRefunded: Number(charge.amount_refunded ?? 0) / 100,
        currency: charge.currency ?? "aud",
        providerPaymentId: charge.id,
        providerEventId: event.id,
        rawEvent: event
      });
    } else {
      await upsertPaymentRecord({
        providerPaymentId: charge.id,
        providerEventId: event.id,
        amount: Number(charge.amount_refunded ?? 0) / 100,
        currency: charge.currency ?? "aud",
        status: charge.amount_refunded === charge.amount ? "refunded" : "partial_refund",
        rawEvent: event
      });
    }
  }

  return NextResponse.json({ received: true });
}
