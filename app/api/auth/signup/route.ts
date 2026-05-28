import { NextRequest, NextResponse } from "next/server";
import { ensureProfile } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { createServerClient, setAuthCookies } from "@/lib/insforge";
import { signUpSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return NextResponse.redirect(new URL("/signup?error=invalid", request.url), 303);

  const client = createServerClient();
  const { fullName, ...credentials } = parsed.data;
  const { data, error } = await client.auth.signUp({
    ...credentials,
    name: fullName,
    redirectTo: `${appUrl}/login`
  });
  if (error) {
    const message = `${error?.message ?? ""} ${(error as any)?.error ?? ""}`.toLowerCase();
    if (message.includes("exists") || message.includes("already") || (error as any)?.statusCode === 409) {
      await client.auth.resendVerificationEmail({
        email: credentials.email,
        redirectTo: `${appUrl}/login`
      });
      return NextResponse.redirect(
        new URL(`/verify-email?email=${encodeURIComponent(credentials.email)}&resent=1`, request.url),
        303
      );
    }
    return NextResponse.redirect(
      new URL(`/signup?email=${encodeURIComponent(credentials.email)}&error=failed`, request.url),
      303
    );
  }

  if (data?.user) {
    if (data.accessToken) await setAuthCookies(data.accessToken, (data as any).refreshToken);
    await ensureProfile(data.user as any, fullName, data.accessToken);
  }

  if (data?.accessToken) {
    return NextResponse.redirect(new URL("/dashboard", request.url), 303);
  }

  if (data?.requireEmailVerification !== false) {
    return NextResponse.redirect(
      new URL(`/verify-email?email=${encodeURIComponent(credentials.email)}`, request.url),
      303
    );
  }

  return NextResponse.redirect(
    new URL(`/signup?email=${encodeURIComponent(credentials.email)}&error=failed`, request.url),
    303
  );
}
