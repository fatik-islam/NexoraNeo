import "server-only";

import { BRAND_WORDMARK_LIGHT_SRC } from "@/lib/brand";
import { appUrl } from "@/lib/env";

export async function loadBrandWordmarkLightPng() {
  const relativePath = BRAND_WORDMARK_LIGHT_SRC.replace(/^\//, "");

  try {
    const { readFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    return await readFile(join(process.cwd(), "public", relativePath));
  } catch {}

  const assetUrl = new URL(BRAND_WORDMARK_LIGHT_SRC, appUrl).toString();
  const response = await fetch(assetUrl, {
    cache: "force-cache",
    headers: {
      accept: "image/png"
    }
  });

  if (!response.ok) {
    throw new Error(`Unable to load brand wordmark asset: ${response.status} ${response.statusText}`);
  }

  return Buffer.from(await response.arrayBuffer());
}
