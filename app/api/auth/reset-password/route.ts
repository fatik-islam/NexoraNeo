import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/insforge";
import { resetPasswordSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const email = String(form.get("email") ?? "");
    return NextResponse.redirect(new URL(`/reset-password?email=${encodeURIComponent(email)}&error=invalid`, request.url), 303);
  }

  const client = createServerClient();
  const { data, error } = await client.auth.exchangeResetPasswordToken({
    email: parsed.data.email,
    code: parsed.data.code
  });
  if (error || !data?.token) {
    return NextResponse.redirect(new URL(`/reset-password?email=${encodeURIComponent(parsed.data.email)}&error=code`, request.url), 303);
  }

  const { error: resetError } = await client.auth.resetPassword({
    newPassword: parsed.data.newPassword,
    otp: data.token
  });
  if (resetError) {
    return NextResponse.redirect(new URL(`/reset-password?email=${encodeURIComponent(parsed.data.email)}&error=reset`, request.url), 303);
  }

  return NextResponse.redirect(new URL("/login?notice=password-reset", request.url), 303);
}
