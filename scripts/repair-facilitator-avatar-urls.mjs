import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@insforge/sdk";

const project = JSON.parse(readFileSync(join(process.cwd(), ".insforge", "project.json"), "utf8"));
const baseUrl = process.env.NEXT_PUBLIC_INSFORGE_URL ?? project.oss_host;
const apiKey = process.env.INSFORGE_API_KEY ?? project.api_key;
const bucket = "facilitator-avatars";
const allowedMimeTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/avif"]);

const admin = createClient({
  baseUrl,
  anonKey: apiKey,
  isServerMode: true
});

const { data: facilitators, error } = await admin.database.from("facilitators").select("id, name, avatar_url");
if (error) {
  throw new Error(error.message);
}

const broken = (facilitators ?? []).filter((row) => typeof row.avatar_url === "string" && row.avatar_url.startsWith("data:image/"));

if (!broken.length) {
  console.log("No facilitator avatar data URLs found.");
  process.exit(0);
}

for (const row of broken) {
  const parsed = parseAvatarDataUrl(row.avatar_url);
  if (!parsed) {
    console.log(`Skipping ${row.name}: invalid data URL`);
    continue;
  }
  if (!allowedMimeTypes.has(parsed.mimeType)) {
    console.log(`Skipping ${row.name}: unsupported MIME type ${parsed.mimeType}`);
    continue;
  }

  const extension = fileExtensionFromMimeType(parsed.mimeType);
  const key = `facilitators/${crypto.randomUUID()}${extension}`;
  const file = new Blob([parsed.bytes], { type: parsed.mimeType });
  const { error: uploadError } = await admin.storage.from(bucket).upload(key, file);
  if (uploadError) {
    throw new Error(`Upload failed for ${row.name}: ${uploadError.message}`);
  }

  const avatarUrl = admin.storage.from(bucket).getPublicUrl(key);
  const { error: updateError } = await admin.database.from("facilitators").update({ avatar_url: avatarUrl }).eq("id", row.id);
  if (updateError) {
    throw new Error(`Update failed for ${row.name}: ${updateError.message}`);
  }

  console.log(`Updated ${row.name}`);
}

function parseAvatarDataUrl(value) {
  const match = value.match(/^data:(image\/(?:png|jpeg|webp|avif));base64,([a-z0-9+/=]+)$/i);
  if (!match) return null;
  const [, mimeType, base64] = match;
  return {
    mimeType: mimeType.toLowerCase(),
    bytes: Buffer.from(base64, "base64")
  };
}

function fileExtensionFromMimeType(mimeType) {
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/jpeg") return ".jpg";
  if (mimeType === "image/webp") return ".webp";
  if (mimeType === "image/avif") return ".avif";
  return ".img";
}
