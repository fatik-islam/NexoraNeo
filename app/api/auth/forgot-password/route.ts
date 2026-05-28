import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/env";
import { createServerClient } from "@/lib/insforge";
import { forgotPasswordSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return NextResponse.redirect(new URL("/forgot-password?error=invalid", request.url), 303);

  const client = createServerClient();
  await client.auth.sendResetPasswordEmail({
    email: parsed.data.email,
    redirectTo: `${appUrl}/reset-password`
  });

  return NextResponse.redirect(
    new URL(`/reset-password?email=${encodeURIComponent(parsed.data.email)}&sent=1`, request.url),
    303
  );
}
