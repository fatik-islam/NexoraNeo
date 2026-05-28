export function safeRedirectTarget(value: FormDataEntryValue | string | null | undefined, fallback: string) {
  const target = typeof value === "string" ? value : "";
  if (!target.startsWith("/") || target.startsWith("//")) return fallback;
  return target;
}

export function withStatus(target: string, key: "saved" | "error", value: string) {
  const url = new URL(target, "http://nexora.local");
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
}
