import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/insforge";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.redirect(new URL("/login", request.url), 303);
  const form = await request.formData();
  const planId = String(form.get("planId") ?? "");
  if (!planId) return NextResponse.redirect(new URL("/membership?error=invalid_plan", request.url), 303);

  const admin = createAdminClient();
  const { data: plan } = await admin.database
    .from("membership_plans")
    .select("*")
    .eq("id", planId)
    .eq("is_active", true)
    .maybeSingle();
  if (!plan) return NextResponse.redirect(new URL("/membership?error=invalid_plan", request.url), 303);

  if (plan.billing_period === "free") {
    const { data: activeSubscription } = await admin.database
      .from("membership_subscriptions")
      .select("id,status")
      .eq("profile_id", profile.id)
      .in("status", ["active", "trialing", "past_due", "paused", "unpaid"])
      .limit(1)
      .maybeSingle();
    if (activeSubscription) {
      return NextResponse.redirect(new URL("/dashboard?tab=membership&error=manage_membership_in_portal", request.url), 303);
    }
    await admin.database.from("profiles").update({
      membership_plan_id: plan.id,
      membership_status: "free"
    }).eq("id", profile.id);
    return NextResponse.redirect(new URL("/dashboard?tab=membership&saved=1", request.url), 303);
  }

  if (!isStripeConfigured()) {
    return NextResponse.redirect(new URL("/membership?error=payments_unavailable", request.url), 303);
  }

  try {
    const stripe = getStripe();
    const metadata = { profile_id: profile.id, plan_id: plan.id, type: "membership" };
    const checkout = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: profile.email,
      line_items: plan.stripe_price_id
        ? [{ quantity: 1, price: plan.stripe_price_id }]
        : [{
            quantity: 1,
            price_data: {
              currency: "aud",
              unit_amount: Math.round(Number(plan.price) * 100),
              recurring: { interval: plan.billing_period === "annual" ? "year" : "month" },
              product_data: { name: `NexoraNeo ${plan.name} membership` }
            }
          }],
      success_url: `${appUrl}/dashboard?tab=membership&membership=pending`,
      cancel_url: `${appUrl}/membership?membership=cancelled`,
      metadata,
      subscription_data: {
        metadata
      }
    });
    return NextResponse.redirect(checkout.url ?? `${appUrl}/dashboard`, 303);
  } catch {
    return NextResponse.redirect(new URL("/membership?error=payments_unavailable", request.url), 303);
  }
}
