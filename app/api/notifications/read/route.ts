import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/insforge";
import { notificationReadSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["user", "facilitator", "admin"]);
  const form = await request.formData();
  const payload = Object.fromEntries(form);
  const redirectTo = String(payload.redirectTo ?? "/dashboard?tab=notifications");
  const parsed = notificationReadSchema.safeParse(payload);

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "invalid_notification";
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`, request.url), 303);
  }

  const admin = createAdminClient();
  let query = admin.database
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", profile.id)
    .is("read_at", null);

  if (!parsed.data.markAll && parsed.data.notificationId) {
    query = query.eq("id", parsed.data.notificationId);
  }

  const { error } = await query;
  if (error) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=${encodeURIComponent(error.message)}`, request.url), 303);
  }

  return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}saved=notifications`, request.url), 303);
}
