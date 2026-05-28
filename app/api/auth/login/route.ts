import { NextRequest, NextResponse } from "next/server";
import { ensureProfile } from "@/lib/auth";
import { createServerClient, setAuthCookies } from "@/lib/insforge";
import { signInSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const parsed = signInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return NextResponse.redirect(new URL("/login?error=invalid", request.url), 303);

  const client = createServerClient();
  const { data, error } = await client.auth.signInWithPassword(parsed.data);
  if (error || !data?.accessToken || !data?.user) {
    if (error?.message?.toLowerCase().includes("verification")) {
      return NextResponse.redirect(new URL(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`, request.url), 303);
    }
    return NextResponse.redirect(new URL("/login?error=invalid_credentials", request.url), 303);
  }

  await setAuthCookies(data.accessToken, (data as any).refreshToken);
  const profile = await ensureProfile(data.user as any);
  const target = profile.role === "admin" ? "/admin" : profile.role === "facilitator" ? "/facilitator" : "/dashboard";
  return NextResponse.redirect(new URL(target, request.url), 303);
}
