import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { cancelActiveEmailChangeRequest } from "@/lib/email-change";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["user", "facilitator", "admin"]);
  const form = await request.formData();
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/dashboard?tab=profile");

  const cancelled = await cancelActiveEmailChangeRequest(profile.id);
  return NextResponse.redirect(
    new URL(withStatus(redirectTo, cancelled ? "saved" : "error", cancelled ? "profile-email-cancelled" : "profile-email-cancel"), request.url),
    303
  );
}
