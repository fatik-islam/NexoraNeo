import Stripe from "stripe";
import { requireEnv } from "@/lib/env";

export function isStripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function getStripe() {
  return new Stripe(requireEnv("STRIPE_SECRET_KEY"), {
    apiVersion: "2025-02-24.acacia"
  });
}
