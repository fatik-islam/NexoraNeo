import { NextRequest, NextResponse } from "next/server";
import { accessCookie } from "@/lib/auth-cookies";
import { appUrl } from "@/lib/env";
import { matchesRoutePrefix } from "@/lib/route-match";

const protectedPrefixes = ["/dashboard", "/admin", "/facilitator"];
const canonicalUrl = new URL(appUrl);
const legacyHosts = new Set(
  ["ji3ny662.insforge.site", canonicalUrl.hostname.startsWith("www.") ? canonicalUrl.hostname.slice(4) : `www.${canonicalUrl.hostname}`]
    .filter((host) => host && host !== canonicalUrl.host)
);

function maybeRedirectToCanonicalHost(request: NextRequest) {
  if (!["GET", "HEAD"].includes(request.method)) return null;
  if (request.nextUrl.pathname.startsWith("/api")) return null;

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host || !legacyHosts.has(host)) return null;

  const destination = new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, appUrl);
  return NextResponse.redirect(destination, 308);
}

export function middleware(request: NextRequest) {
  const canonicalRedirect = maybeRedirectToCanonicalHost(request);
  if (canonicalRedirect) return canonicalRedirect;

  const isProtected = protectedPrefixes.some((prefix) => matchesRoutePrefix(request.nextUrl.pathname, prefix));
  if (!isProtected) return NextResponse.next();
  if (!request.cookies.get(accessCookie)?.value) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"]
};
