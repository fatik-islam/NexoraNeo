import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/insforge";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { bookingSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.redirect(new URL("/login", request.url), 303);

  const form = await request.formData();
  const parsed = bookingSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return NextResponse.redirect(new URL("/sessions?error=invalid_booking", request.url), 303);

  const admin = createAdminClient();
  const { data: instance } = await admin.database
    .from("session_instances")
    .select("*")
    .eq("id", parsed.data.sessionInstanceId)
    .eq("status", "published")
    .maybeSingle();
  if (!instance) {
    return NextResponse.redirect(new URL("/sessions?error=invalid_booking", request.url), 303);
  }

  const { data: template } = await admin.database
    .from("session_templates")
    .select("*")
    .eq("id", instance.session_template_id)
    .eq("status", "published")
    .maybeSingle();
  if (!template) {
    return NextResponse.redirect(new URL("/sessions?error=invalid_booking", request.url), 303);
  }

  const { data: existingBookings } = await admin.database
    .from("bookings")
    .select("id,status,user_id")
    .eq("session_instance_id", instance.id);
  if ((existingBookings ?? []).some((row: any) => row.user_id === profile.id)) {
    return NextResponse.redirect(new URL(`/sessions/${template.slug}?error=already_booked`, request.url), 303);
  }

  if (!isStripeConfigured()) {
    return NextResponse.redirect(
      new URL(`/sessions/${template.slug}?error=payments_unavailable`, request.url),
      303
    );
  }

  const { data: booking, error } = await admin.database
    .from("bookings")
    .insert([{ user_id: profile.id, session_instance_id: instance.id, status: "pending_payment", price_paid: template.base_price, currency: "aud" }])
    .select()
    .single();
  if (error) return NextResponse.redirect(new URL(`/sessions/${template.slug}?error=already_booked`, request.url), 303);

  try {
    const stripe = getStripe();
    const metadata = { booking_id: booking.id, profile_id: profile.id, type: "session" };
    const checkout = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: profile.email,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "aud",
          unit_amount: Math.round(Number(template.base_price) * 100),
          product_data: { name: template.title, description: "NexoraNeo professional development session" }
        }
      }],
      success_url: `${appUrl}/dashboard?booking=pending`,
      cancel_url: `${appUrl}/sessions/${template.slug}?booking=cancelled`,
      metadata,
      payment_intent_data: { metadata }
    });

    await admin.database.from("bookings").update({ stripe_checkout_session_id: checkout.id }).eq("id", booking.id);
    return NextResponse.redirect(checkout.url ?? `${appUrl}/dashboard`, 303);
  } catch {
    await admin.database.from("bookings").delete().eq("id", booking.id);
    return NextResponse.redirect(
      new URL(`/sessions/${template.slug}?error=payments_unavailable`, request.url),
      303
    );
  }
}
