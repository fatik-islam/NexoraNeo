import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { createServerClient, getAccessToken } from "@/lib/insforge";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";
import { accountPasswordSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const user = await requireUser();
  const form = await request.formData();
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/dashboard?tab=profile");
  const parsed = accountPasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "password"), request.url), 303);
  }

  const verifyClient = createServerClient();
  const { data: verifiedSession, error: verifyError } = await verifyClient.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword
  });
  if (verifyError || verifiedSession?.user?.id !== user.id) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "password"), request.url), 303);
  }

  const client = createServerClient(await getAccessToken());
  const { error } = await client.database.rpc("nexora_set_account_password", {
    p_new_password: parsed.data.newPassword
  });

  return NextResponse.redirect(
    new URL(withStatus(redirectTo, error ? "error" : "saved", error ? "password" : "password"), request.url),
    303
  );
}
