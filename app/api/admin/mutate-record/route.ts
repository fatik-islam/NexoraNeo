import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { issueEligibleCertificatesForSessionInstance } from "@/lib/certificate-service";
import { createAdminClient } from "@/lib/insforge";
import { notifySessionChange } from "@/lib/session-operations";

type FieldType = "text" | "number" | "integer" | "boolean" | "array" | "uuid" | "datetime";
const facilitatorAvatarBucket = "facilitator-avatars";
const allowedAvatarMimeTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/avif"]);
const maxAvatarBytes = 5 * 1024 * 1024;

const tableConfig: Record<string, { tab: string; fields: Record<string, FieldType>; requiredOnCreate: string[] }> = {
  session_templates: {
    tab: "session-templates",
    requiredOnCreate: ["category_id", "title", "slug", "description", "duration_minutes", "pd_hours", "base_price"],
    fields: {
      category_id: "uuid",
      title: "text",
      slug: "text",
      description: "text",
      learning_objectives: "array",
      duration_minutes: "integer",
      pd_hours: "number",
      base_price: "number",
      stripe_price_id: "text",
      delivery_modes: "array",
      certificate_eligible: "boolean",
      status: "text"
    }
  },
  session_instances: {
    tab: "scheduled-sessions",
    requiredOnCreate: ["session_template_id", "start_time", "end_time", "delivery_mode"],
    fields: {
      session_template_id: "uuid",
      facilitator_id: "uuid",
      start_time: "datetime",
      end_time: "datetime",
      date_announced: "boolean",
      timezone: "text",
      delivery_mode: "text",
      location: "text",
      meeting_url: "text",
      meeting_provider: "text",
      host_meeting_url: "text",
      access_instructions: "text",
      status: "text"
    }
  },
  facilitators: {
    tab: "facilitators",
    requiredOnCreate: ["name", "title", "bio"],
    fields: {
      user_id: "uuid",
      name: "text",
      title: "text",
      bio: "text",
      expertise_tags: "array",
      avatar_url: "text",
      is_active: "boolean"
    }
  }
};

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["admin"]);
  const form = await request.formData();
  const table = String(form.get("table") ?? "");
  const action = String(form.get("action") ?? "update");
  const config = tableConfig[table];
  if (!config) return redirectWithError(request, "unknown-table");

  const values: Record<string, unknown> = {};
  for (const [field, type] of Object.entries(config.fields)) {
    if (!form.has(field)) continue;
    const parsed = parseValue(form.get(field), type);
    if (parsed !== undefined) values[field] = parsed;
  }

  const admin = createAdminClient();
  let previousSessionInstance: any = null;
  if (table === "session_instances" && action === "update") {
    const id = String(form.get("id") ?? "");
    if (id) {
      const { data } = await admin.database.from("session_instances").select("*").eq("id", id).maybeSingle();
      previousSessionInstance = data ?? null;
    }
  }
  let linkedProfile: { id: string; role: string } | null = null;
  if (table === "facilitators" && form.has("account_email")) {
    const accountEmail = String(form.get("account_email") ?? "").trim().toLowerCase();
    if (accountEmail) {
      const { data: matchedProfile } = await admin.database
        .from("profiles")
        .select("id, role")
        .eq("email", accountEmail)
        .maybeSingle();
      if (!matchedProfile) return redirectWithError(request, "facilitator-account-not-found", config.tab);
      linkedProfile = matchedProfile as { id: string; role: string };
      values.user_id = linkedProfile.id;
    } else {
      values.user_id = null;
    }
  }

  if (table === "facilitators" && action !== "delete") {
    const avatarDataUrl = String(form.get("avatar_file_data_url") ?? "").trim();
    if (avatarDataUrl) {
      const publicUrl = await uploadAvatarDataUrl(admin, avatarDataUrl);
      if (!publicUrl) return redirectWithError(request, "invalid-avatar-image", config.tab);
      values.avatar_url = publicUrl;
    } else {
      const avatarFile = form.get("avatar_file");
      if (avatarFile instanceof File && avatarFile.size > 0) {
        if (!allowedAvatarMimeTypes.has(avatarFile.type)) {
          return redirectWithError(request, "invalid-avatar-file-type", config.tab);
        }
        if (avatarFile.size > maxAvatarBytes) {
          return redirectWithError(request, "avatar-file-too-large", config.tab);
        }

        const extension = fileExtensionFromUpload(avatarFile);
        const key = `facilitators/${crypto.randomUUID()}${extension}`;
        const { error } = await admin.storage.from(facilitatorAvatarBucket).upload(key, avatarFile);
        if (error) return redirectWithError(request, error.message, config.tab);
        values.avatar_url = admin.storage.from(facilitatorAvatarBucket).getPublicUrl(key);
      }
    }

    if (typeof values.avatar_url === "string" && values.avatar_url.startsWith("data:image/")) {
      const publicUrl = await uploadAvatarDataUrl(admin, values.avatar_url);
      if (!publicUrl) return redirectWithError(request, "invalid-avatar-image", config.tab);
      values.avatar_url = publicUrl;
    }
  }

  let entityId: string | null = null;
  if (action === "delete") {
    const id = String(form.get("id") ?? "");
    if (!id) return redirectWithError(request, "missing-id", config.tab);
    if (table === "session_templates") {
      const { data: existingInstances } = await admin.database.from("session_instances").select("id").eq("session_template_id", id).limit(1);
      if ((existingInstances ?? []).length > 0) {
        return redirectWithError(request, "session-template-has-scheduled-sessions", config.tab);
      }
    }
    if (table === "session_instances") {
      const { data: existingBookings } = await admin.database.from("bookings").select("id").eq("session_instance_id", id).limit(1);
      if ((existingBookings ?? []).length > 0) {
        return redirectWithError(request, "session-instance-has-bookings", config.tab);
      }
    }
    const { error } = await admin.database.from(table).delete().eq("id", id);
    if (error) return redirectWithError(request, error.message, config.tab);
    entityId = id;
  } else if (action === "create") {
    for (const field of config.requiredOnCreate) {
      if (values[field] === undefined || values[field] === "") return redirectWithError(request, `missing-${field}`, config.tab);
    }
    const { data, error } = await admin.database.from(table).insert([values]).select().single();
    if (error) return redirectWithError(request, error.message, config.tab);
    entityId = (data as any).id;
  } else {
    const id = String(form.get("id") ?? "");
    if (!id) return redirectWithError(request, "missing-id", config.tab);
    const { data, error } = await admin.database.from(table).update(values).eq("id", id).select().single();
    if (error) return redirectWithError(request, error.message, config.tab);
    entityId = (data as any).id;
  }

  if (table === "facilitators" && action !== "delete" && linkedProfile?.role === "user") {
    await admin.database.from("profiles").update({ role: "facilitator" }).eq("id", linkedProfile.id);
  }

  await admin.database.from("audit_logs").insert([{
    actor_user_id: profile.id,
    action: `${table}.${action}`,
    entity_type: table,
    entity_id: entityId,
    metadata: values
  }]);

  if (table === "session_instances" && action === "update" && previousSessionInstance && entityId) {
    const { data: currentSessionInstance } = await admin.database.from("session_instances").select("*").eq("id", entityId).maybeSingle();
    if (currentSessionInstance) {
      const relevantKeys = ["start_time", "end_time", "delivery_mode", "location", "meeting_url", "meeting_provider", "host_meeting_url", "access_instructions", "status", "timezone"];
      const changed = relevantKeys.some((key) => (previousSessionInstance as any)[key] !== (currentSessionInstance as any)[key]);
      if (changed) {
        await notifySessionChange(previousSessionInstance as any, currentSessionInstance as any, profile.id);
      }
      if ((previousSessionInstance as any).status !== "completed" && (currentSessionInstance as any).status === "completed") {
        await issueEligibleCertificatesForSessionInstance(entityId, profile.id);
      }
    }
  }

  revalidatePublicContent(table);

  return NextResponse.redirect(new URL(`/admin?tab=${config.tab}&saved=1`, request.url), 303);
}

function parseValue(value: FormDataEntryValue | null, type: FieldType) {
  const raw = String(value ?? "").trim();
  if (raw === "") {
    if (type === "uuid") return null;
    if (type === "array") return [];
    return "";
  }
  if (type === "number") return Number(raw);
  if (type === "integer") return Number.parseInt(raw, 10);
  if (type === "boolean") return raw === "true";
  if (type === "array") return raw.split(",").map((item) => item.trim()).filter(Boolean);
  if (type === "datetime") return new Date(raw).toISOString();
  return raw;
}

function fileExtensionFromUpload(file: File) {
  const name = file.name.trim().toLowerCase();
  if (name.includes(".")) {
    const extension = name.slice(name.lastIndexOf("."));
    if (/^\.[a-z0-9]{2,5}$/.test(extension)) return extension;
  }

  return fileExtensionFromMimeType(file.type);
}

function fileExtensionFromMimeType(mimeType: string) {
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/jpeg") return ".jpg";
  if (mimeType === "image/webp") return ".webp";
  if (mimeType === "image/avif") return ".avif";
  return ".img";
}

function parseAvatarDataUrl(value: string) {
  const match = value.match(/^data:(image\/(?:png|jpeg|webp|avif));base64,([a-z0-9+/=]+)$/i);
  if (!match) return null;
  const [, mimeType, base64] = match;
  return {
    mimeType: mimeType.toLowerCase(),
    bytes: Buffer.from(base64, "base64")
  };
}

async function uploadAvatarDataUrl(admin: ReturnType<typeof createAdminClient>, dataUrl: string) {
  const parsedAvatar = parseAvatarDataUrl(dataUrl);
  if (!parsedAvatar) return null;
  if (!allowedAvatarMimeTypes.has(parsedAvatar.mimeType)) return null;
  if (parsedAvatar.bytes.length > maxAvatarBytes) return null;

  const extension = fileExtensionFromMimeType(parsedAvatar.mimeType);
  const key = `facilitators/${crypto.randomUUID()}${extension}`;
  const file = new Blob([parsedAvatar.bytes], { type: parsedAvatar.mimeType });
  const { error } = await admin.storage.from(facilitatorAvatarBucket).upload(key, file);
  if (error) return null;
  return admin.storage.from(facilitatorAvatarBucket).getPublicUrl(key);
}

function redirectWithError(request: NextRequest, error: string, tab = "overview") {
  return NextResponse.redirect(new URL(`/admin?tab=${tab}&error=${encodeURIComponent(error)}`, request.url), 303);
}

function revalidatePublicContent(table: string) {
  if (table === "session_templates") {
    revalidateTag("public-home");
    revalidateTag("sessions");
    revalidatePath("/");
    revalidatePath("/sessions");
    return;
  }

  if (table === "session_instances") {
    revalidateTag("public-home");
    revalidateTag("session-instances");
    revalidateTag("sessions");
    revalidatePath("/");
    revalidatePath("/sessions");
    return;
  }

  if (table === "facilitators") {
    revalidateTag("public-home");
    revalidateTag("facilitators");
    revalidatePath("/");
    revalidatePath("/facilitators");
    return;
  }

  if (table === "site_content") {
    revalidateTag("site-content");
    revalidatePath("/");
    revalidatePath("/about");
    revalidatePath("/faq");
    revalidatePath("/contact");
  }
}
