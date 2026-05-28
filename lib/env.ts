export function getEnv(name: string, fallback = "") {
  return process.env[name] ?? fallback;
}

export function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, "");
}

const rawAppUrl = getEnv("NEXT_PUBLIC_APP_URL", process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");

if (!rawAppUrl) {
  throw new Error("Missing required environment variable: NEXT_PUBLIC_APP_URL");
}

export const appUrl = normalizeBaseUrl(rawAppUrl);
