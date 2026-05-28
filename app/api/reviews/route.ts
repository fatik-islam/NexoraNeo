import sanitizeHtml from "sanitize-html";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/insforge";
import { reviewSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["user", "facilitator", "admin"]);
  const form = await request.formData();
  const payload = Object.fromEntries(form);
  const redirectTo = String(payload.redirectTo ?? "/dashboard?tab=completed");
  const parsed = reviewSchema.safeParse(payload);

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "invalid_review";
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`, request.url), 303);
  }

  const admin = createAdminClient();
  const { data: booking } = await admin.database
    .from("bookings")
    .select("*")
    .eq("id", parsed.data.bookingId)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!booking || booking.session_instance_id !== parsed.data.sessionInstanceId) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=booking_not_found`, request.url), 303);
  }

  if (!["attended", "completed"].includes(booking.status)) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=review_not_eligible`, request.url), 303);
  }

  const cleanComment = parsed.data.comment
    ? sanitizeHtml(parsed.data.comment, { allowedTags: [], allowedAttributes: {} }).trim()
    : "";
  const reviewPayload = {
    user_id: profile.id,
    session_instance_id: parsed.data.sessionInstanceId,
    rating: parsed.data.rating,
    comment: cleanComment || null,
    is_public: parsed.data.makePublic
  };

  const { data: existing } = await admin.database
    .from("reviews")
    .select("id")
    .eq("user_id", profile.id)
    .eq("session_instance_id", parsed.data.sessionInstanceId)
    .maybeSingle();

  const { data: savedReview, error } = existing
    ? await admin.database.from("reviews").update(reviewPayload).eq("id", existing.id).select("id").single()
    : await admin.database.from("reviews").insert([reviewPayload]).select("id").single();

  if (error) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=${encodeURIComponent(error.message)}`, request.url), 303);
  }

  await admin.database.from("audit_logs").insert([{
    actor_user_id: profile.id,
    action: existing ? "review.updated" : "review.created",
    entity_type: "review",
    entity_id: savedReview?.id ?? existing?.id ?? null,
    metadata: {
      bookingId: booking.id,
      sessionInstanceId: parsed.data.sessionInstanceId,
      rating: parsed.data.rating,
      isPublic: parsed.data.makePublic
    }
  }]);

  revalidateTag("public-home");
  revalidatePath("/");
  revalidatePath("/dashboard");

  return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}saved=review`, request.url), 303);
}
