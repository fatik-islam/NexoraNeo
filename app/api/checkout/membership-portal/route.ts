import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/insforge";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.redirect(new URL("/login", request.url), 303);
  if (!isStripeConfigured()) {
    return NextResponse.redirect(new URL("/dashboard?tab=membership&error=payments_unavailable", request.url), 303);
  }

  const admin = createAdminClient();
  const { data: subscription } = await admin.database
    .from("membership_subscriptions")
    .select("*")
    .eq("profile_id", profile.id)
    .not("stripe_customer_id", "is", null)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!subscription?.stripe_customer_id) {
    return NextResponse.redirect(new URL("/dashboard?tab=membership&error=no_membership", request.url), 303);
  }

  const stripe = getStripe();
  const portal = await stripe.billingPortal.sessions.create({
    customer: subscription.stripe_customer_id,
    return_url: `${appUrl}/dashboard?tab=membership`
  });

  return NextResponse.redirect(portal.url, 303);
}
