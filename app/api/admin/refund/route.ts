import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/insforge";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["admin"]);
  const form = await request.formData();
  const bookingId = String(form.get("bookingId") ?? "");
  const redirectTo = String(form.get("redirectTo") ?? "/admin?tab=bookings");

  if (!bookingId) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=missing_booking`, request.url), 303);
  }
  if (!isStripeConfigured()) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=payments_unavailable`, request.url), 303);
  }

  const admin = createAdminClient();
  const { data: booking } = await admin.database.from("bookings").select("*").eq("id", bookingId).maybeSingle();
  if (!booking?.stripe_payment_intent_id) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=not_refundable`, request.url), 303);
  }

  try {
    const stripe = getStripe();
    const refund = await stripe.refunds.create({
      payment_intent: booking.stripe_payment_intent_id,
      metadata: {
        booking_id: booking.id,
        actor_profile_id: profile.id
      }
    });

    await admin.database.from("bookings").update({
      status: refund.status === "succeeded" ? "refunded" : booking.status
    }).eq("id", booking.id);

    await admin.database.from("audit_logs").insert([{
      actor_user_id: profile.id,
      action: "booking.refund_requested",
      entity_type: "booking",
      entity_id: booking.id,
      metadata: {
        refundId: refund.id,
        paymentIntentId: booking.stripe_payment_intent_id
      }
    }]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "refund_failed";
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`, request.url), 303);
  }

  return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}saved=1`, request.url), 303);
}
