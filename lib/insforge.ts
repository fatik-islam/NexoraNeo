import { createClient } from "@insforge/sdk";
import { cookies } from "next/headers";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { accessCookie, refreshCookie } from "@/lib/auth-cookies";
import { getEnv, requireEnv } from "@/lib/env";

export function createPublicClient() {
  return createClient({
    baseUrl: getEnv("NEXT_PUBLIC_INSFORGE_URL"),
    anonKey: getEnv("NEXT_PUBLIC_INSFORGE_ANON_KEY")
  });
}

export function createServerClient(accessToken?: string) {
  return createClient({
    baseUrl: requireEnv("NEXT_PUBLIC_INSFORGE_URL"),
    anonKey: requireEnv("INSFORGE_ANON_KEY"),
    isServerMode: true,
    edgeFunctionToken: accessToken
  });
}

export function createAdminClient() {
  return createClient({
    baseUrl: requireEnv("NEXT_PUBLIC_INSFORGE_URL"),
    anonKey: getAdminApiKey(),
    isServerMode: true
  });
}

function getAdminApiKey() {
  if (process.env.INSFORGE_API_KEY) return process.env.INSFORGE_API_KEY;
  const projectPath = join(process.cwd(), ".insforge", "project.json");
  if (existsSync(projectPath)) {
    const project = JSON.parse(readFileSync(projectPath, "utf8"));
    return project.api_key as string;
  }
  return requireEnv("INSFORGE_API_KEY");
}

export async function getAccessToken() {
  return (await cookies()).get(accessCookie)?.value;
}

export async function setAuthCookies(accessToken: string, refreshToken?: string | null) {
  const store = await cookies();
  const secure = process.env.NODE_ENV === "production";
  store.set(accessCookie, accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60
  });
  if (refreshToken) {
    store.set(refreshCookie, refreshToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14
    });
  }
}

export async function clearAuthCookies() {
  const store = await cookies();
  store.delete(accessCookie);
  store.delete(refreshCookie);
}
