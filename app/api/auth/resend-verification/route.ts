import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { appUrl } from "@/lib/env";
import { createServerClient } from "@/lib/insforge";

const resendSchema = z.object({
  email: z.string().email()
});

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const parsed = resendSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return NextResponse.redirect(new URL("/verify-email?error=invalid", request.url), 303);
  }

  const client = createServerClient();
  await client.auth.resendVerificationEmail({
    email: parsed.data.email,
    redirectTo: `${appUrl}/login`
  });

  return NextResponse.redirect(new URL(`/verify-email?email=${encodeURIComponent(parsed.data.email)}&resent=1`, request.url), 303);
}
