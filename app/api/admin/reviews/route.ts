import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/insforge";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["admin"]);
  const form = await request.formData();
  const reviewId = String(form.get("reviewId") ?? "").trim();
  const actionType = String(form.get("actionType") ?? "").trim();
  const redirectTo = String(form.get("redirectTo") ?? "/admin?tab=reviews");

  if (!reviewId || !["hide", "show", "delete"].includes(actionType)) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=invalid_review_action`, request.url), 303);
  }

  const admin = createAdminClient();
  const { data: review } = await admin.database.from("reviews").select("*").eq("id", reviewId).maybeSingle();
  if (!review) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=review_not_found`, request.url), 303);
  }

  if (actionType === "delete") {
    await admin.database.from("reviews").delete().eq("id", reviewId);
  } else {
    await admin.database.from("reviews").update({ is_public: actionType === "show" }).eq("id", reviewId);
  }

  await admin.database.from("audit_logs").insert([{
    actor_user_id: profile.id,
    action: `review.${actionType === "delete" ? "deleted" : actionType === "show" ? "made_public" : "hidden"}`,
    entity_type: "review",
    entity_id: reviewId,
    metadata: {
      sessionInstanceId: review.session_instance_id,
      userId: review.user_id,
      previousIsPublic: review.is_public
    }
  }]);

  revalidateTag("public-home");
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/facilitator");

  const saved = actionType === "delete" ? "review-deleted" : actionType === "show" ? "review-public" : "review-hidden";
  return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}saved=${saved}`, request.url), 303);
}
