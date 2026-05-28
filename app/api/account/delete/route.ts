import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { clearAuthCookies, createServerClient, getAccessToken } from "@/lib/insforge";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";
import { deleteAccountSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const { user, profile } = await requireProfile(["user", "facilitator", "admin"]);
  const form = await request.formData();
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/dashboard?tab=profile");

  if (profile.role === "admin") {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "delete-admin"), request.url), 303);
  }

  const parsed = deleteAccountSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "delete"), request.url), 303);
  }

  const verifyClient = createServerClient();
  const { data: verifiedSession, error: verifyError } = await verifyClient.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.password
  });
  if (verifyError || verifiedSession?.user?.id !== user.id) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "delete"), request.url), 303);
  }

  const client = createServerClient(await getAccessToken());
  const { error } = await client.database.rpc("nexora_delete_account_self");

  if (error) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "delete"), request.url), 303);
  }

  await clearAuthCookies();
  return NextResponse.redirect(new URL("/?accountDeleted=1", request.url), 303);
}
