import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { syncAuthEmailBranding } from "@/lib/auth-branding";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";

export async function POST(request: NextRequest) {
  await requireProfile(["admin"]);
  const form = await request.formData();
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/admin?tab=content");

  try {
    await syncAuthEmailBranding();
    return NextResponse.redirect(new URL(withStatus(redirectTo, "saved", "auth-branding"), request.url), 303);
  } catch (error) {
    const message = error instanceof Error ? error.message : "auth_branding_failed";
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", message), request.url), 303);
  }
}
