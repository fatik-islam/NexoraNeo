import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { sendBookingConfirmationEmailOnce } from "@/lib/booking-confirmation-email";
import { requireEnv } from "@/lib/env";
import { reconcilePendingStripeBookings } from "@/lib/stripe-reconcile";

function isAuthorized(token: string | null) {
  return Boolean(token) && token === requireEnv("INSFORGE_API_KEY");
}

export async function POST(request: NextRequest) {
  const headerList = await headers();
  const bearer = headerList.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const apiKey = headerList.get("x-insforge-api-key");

  if (!isAuthorized(bearer) && !isAuthorized(apiKey)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const reconciled = await reconcilePendingStripeBookings({
    userId: typeof body.userId === "string" ? body.userId : undefined,
    limit: typeof body.limit === "number" ? body.limit : 25
  });
  const email = typeof body.bookingId === "string"
    ? await sendBookingConfirmationEmailOnce(body.bookingId)
    : null;

  return NextResponse.json({
    email,
    reconciled: reconciled.map((booking) => ({
      id: booking.id,
      status: booking.status,
      stripeCheckoutSessionId: booking.stripe_checkout_session_id,
      stripePaymentIntentId: booking.stripe_payment_intent_id
    }))
  });
}
