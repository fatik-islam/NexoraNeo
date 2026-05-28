import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createOrReplaceEmailChangeRequest, getActiveEmailChangeRequest } from "@/lib/email-change";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";

export async function POST(request: NextRequest) {
  const { user, profile } = await requireProfile(["user", "facilitator", "admin"]);
  const form = await request.formData();
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/dashboard?tab=profile");
  const existing = await getActiveEmailChangeRequest(profile.id);

  if (!existing) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "profile-email-resend"), request.url), 303);
  }

  try {
    await createOrReplaceEmailChangeRequest({
      profileId: profile.id,
      authUserId: user.id,
      fullName: profile.full_name,
      newEmail: existing.new_email
    });
  } catch {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "profile-email-resend"), request.url), 303);
  }

  return NextResponse.redirect(new URL(withStatus(redirectTo, "saved", "profile-email-resent"), request.url), 303);
}
