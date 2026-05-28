import { NextRequest, NextResponse } from "next/server";
import { hashEmailChangeToken } from "@/lib/email-change";
import { createAdminClient } from "@/lib/insforge";
import { accessCookie } from "@/lib/auth-cookies";

function redirectTarget(request: NextRequest, success: boolean) {
  const hasSession = !!request.cookies.get(accessCookie)?.value;
  if (success && hasSession) return "/dashboard?tab=profile&saved=profile-email-verified";
  if (!success && hasSession) return "/dashboard?tab=profile&error=profile-email-link";
  return success ? "/login?notice=email-updated" : "/login?error=email-link";
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim();
  if (!token) {
    return NextResponse.redirect(new URL(redirectTarget(request, false), request.url), 303);
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.database.rpc("nexora_consume_email_change_request", {
      p_token_hash: hashEmailChangeToken(token)
    });

    if (error) {
      return NextResponse.redirect(new URL(redirectTarget(request, false), request.url), 303);
    }

    return NextResponse.redirect(new URL(redirectTarget(request, true), request.url), 303);
  } catch {
    return NextResponse.redirect(new URL(redirectTarget(request, false), request.url), 303);
  }
}
