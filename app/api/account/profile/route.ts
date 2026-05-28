import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createOrReplaceEmailChangeRequest } from "@/lib/email-change";
import { createServerClient, getAccessToken } from "@/lib/insforge";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";
import { accountProfileSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const { user, profile } = await requireProfile(["user", "facilitator", "admin"]);
  const form = await request.formData();
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/dashboard?tab=profile");
  const parsed = accountProfileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "profile"), request.url), 303);
  }

  const client = createServerClient(await getAccessToken());
  const nextEmail = parsed.data.email.trim().toLowerCase();
  const currentEmail = profile.email.trim().toLowerCase();
  const emailChanged = currentEmail !== nextEmail;

  const { error } = await client.database.rpc("nexora_update_account_profile", {
    p_full_name: parsed.data.fullName,
    p_email: emailChanged ? profile.email : nextEmail
  });

  if (error) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "profile"), request.url), 303);
  }

  if (emailChanged) {
    try {
      await createOrReplaceEmailChangeRequest({
        profileId: profile.id,
        authUserId: user.id,
        fullName: parsed.data.fullName,
        newEmail: nextEmail
      });
    } catch {
      return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "profile-email"), request.url), 303);
    }
  }

  return NextResponse.redirect(new URL(withStatus(redirectTo, "saved", emailChanged ? "profile-email-requested" : "profile"), request.url), 303);
}
