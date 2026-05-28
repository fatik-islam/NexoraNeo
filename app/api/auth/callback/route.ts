import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { ensureProfile } from "@/lib/auth";
import { oauthIntentCookie, oauthVerifierCookie } from "@/lib/auth-cookies";
import { clearAuthCookies, createServerClient, setAuthCookies } from "@/lib/insforge";

function oauthFailurePath(intent: string | undefined) {
  return intent === "signup" ? "/signup" : "/login";
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("insforge_code") ?? request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error");
  const store = await cookies();
  const intent = store.get(oauthIntentCookie)?.value;
  const failurePath = oauthFailurePath(intent);
  if (error || !code) {
    store.delete(oauthIntentCookie);
    return NextResponse.redirect(new URL(`${failurePath}?error=oauth_failed`, request.url), 303);
  }

  const verifier = store.get(oauthVerifierCookie)?.value;
  if (!verifier) {
    store.delete(oauthIntentCookie);
    return NextResponse.redirect(new URL(`${failurePath}?error=oauth_expired`, request.url), 303);
  }

  const client = createServerClient();
  const { data, error: exchangeError } = await client.auth.exchangeOAuthCode(code, verifier);
  store.delete(oauthVerifierCookie);
  store.delete(oauthIntentCookie);

  if (exchangeError || !data?.accessToken || !data.user) {
    console.error("oauth_exchange_failed", {
      message: exchangeError?.message,
      code,
      hasAccessToken: !!data?.accessToken,
      hasUser: !!data?.user
    });
    return NextResponse.redirect(new URL(`${failurePath}?error=oauth_exchange`, request.url), 303);
  }

  await setAuthCookies(data.accessToken, (data as any).refreshToken);
  let profile;
  try {
    profile = await ensureProfile(data.user as any, undefined, data.accessToken);
  } catch (error) {
    console.error("oauth_profile_failed", {
      message: error instanceof Error ? error.message : "unknown",
      email: data.user.email,
      userId: data.user.id
    });
    await clearAuthCookies();
    return NextResponse.redirect(new URL(`${failurePath}?error=oauth_profile`, request.url), 303);
  }
  const target = profile.role === "admin" ? "/admin" : profile.role === "facilitator" ? "/facilitator" : "/dashboard";
  return NextResponse.redirect(new URL(target, request.url), 303);
}
