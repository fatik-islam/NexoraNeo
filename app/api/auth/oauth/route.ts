import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { oauthIntentCookie, oauthVerifierCookie } from "@/lib/auth-cookies";
import { appUrl } from "@/lib/env";
import { createServerClient } from "@/lib/insforge";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const provider = String(form.get("provider") ?? "");
  const intent = form.get("intent") === "signup" ? "signup" : "login";
  const failurePath = intent === "signup" ? "/signup" : "/login";
  if (provider !== "google") {
    return NextResponse.redirect(new URL(`${failurePath}?error=oauth_provider`, request.url), 303);
  }

  const client = createServerClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    redirectTo: `${appUrl}/api/auth/callback`,
    skipBrowserRedirect: true
  });

  if (error || !data?.url || !data.codeVerifier) {
    return NextResponse.redirect(new URL(`${failurePath}?error=oauth_failed`, request.url), 303);
  }

  const store = await cookies();
  store.set(oauthVerifierCookie, data.codeVerifier, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60
  });
  store.set(oauthIntentCookie, intent, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60
  });

  return NextResponse.redirect(data.url, 303);
}
