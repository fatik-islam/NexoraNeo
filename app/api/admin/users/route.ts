import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/insforge";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["admin"]);
  const form = await request.formData();
  const userId = String(form.get("userId") ?? "");
  const fullName = String(form.get("fullName") ?? "").trim();
  const role = String(form.get("role") ?? "").trim();
  const redirectTo = String(form.get("redirectTo") ?? "/admin?tab=users");

  if (!userId || !fullName || !["user", "facilitator", "admin"].includes(role)) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=invalid_user_update`, request.url), 303);
  }

  const admin = createAdminClient();
  const { data: target } = await admin.database.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (!target) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=user_not_found`, request.url), 303);
  }

  if (target.role === "admin" && role !== "admin") {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=admin_role_locked`, request.url), 303);
  }
  if (role === "admin" && target.role !== "admin") {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=single_admin_only`, request.url), 303);
  }
  if (role === "facilitator") {
    const { data: facilitator } = await admin.database.from("facilitators").select("id").eq("user_id", target.id).maybeSingle();
    if (!facilitator) {
      return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=link_facilitator_first`, request.url), 303);
    }
  }

  await admin.database.from("profiles").update({
    full_name: fullName,
    role
  }).eq("id", userId);

  await admin.database.from("audit_logs").insert([{
    actor_user_id: profile.id,
    action: "profile.updated_by_admin",
    entity_type: "profile",
    entity_id: userId,
    metadata: {
      role,
      fullName
    }
  }]);

  return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}saved=1`, request.url), 303);
}
