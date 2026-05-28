import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { syncAuthEmailBranding } from "@/lib/auth-branding";
import { requireEnv } from "@/lib/env";

function isAuthorized(token: string | null) {
  return Boolean(token) && token === requireEnv("INSFORGE_API_KEY");
}

export async function POST() {
  const headerList = await headers();
  const bearer = headerList.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const apiKey = headerList.get("x-insforge-api-key");

  if (!isAuthorized(bearer) && !isAuthorized(apiKey)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await syncAuthEmailBranding();
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "auth_branding_failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
