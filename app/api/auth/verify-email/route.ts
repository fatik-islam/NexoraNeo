import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureProfile } from "@/lib/auth";
import { createServerClient, setAuthCookies } from "@/lib/insforge";

const verifySchema = z.object({
  email: z.string().email(),
  otp: z.string().regex(/^\d{6}$/)
});

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const parsed = verifySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return NextResponse.redirect(new URL("/verify-email?error=invalid", request.url), 303);
  }

  const client = createServerClient();
  const { data, error } = await client.auth.verifyEmail(parsed.data);
  if (error || !data?.accessToken || !data?.user) {
    return NextResponse.redirect(new URL(`/verify-email?email=${encodeURIComponent(parsed.data.email)}&error=failed`, request.url), 303);
  }

  await setAuthCookies(data.accessToken, (data as any).refreshToken);
  await ensureProfile(data.user as any);
  return NextResponse.redirect(new URL("/dashboard", request.url), 303);
}
