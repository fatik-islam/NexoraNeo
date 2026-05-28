import { NextRequest, NextResponse } from "next/server";
import { clearAuthCookies, createServerClient, getAccessToken } from "@/lib/insforge";

async function handleLogout(request: NextRequest) {
  const client = createServerClient(await getAccessToken());
  await client.auth.signOut();
  await clearAuthCookies();
  return NextResponse.redirect(new URL("/", request.url), 303);
}

export async function GET(request: NextRequest) {
  return handleLogout(request);
}

export async function POST(request: NextRequest) {
  return handleLogout(request);
}
