import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { issueCertificateForBooking } from "@/lib/certificate-service";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["admin"]);
  const isFormPost = request.headers.get("content-type")?.includes("form") ?? false;
  const payload = isFormPost ? Object.fromEntries(await request.formData()) : await request.json();
  const bookingId = String((payload as Record<string, unknown>).bookingId ?? "");
  const redirectTarget = isFormPost ? String((payload as Record<string, unknown>).redirectTo ?? "/admin?tab=certificates") : "/admin?tab=certificates";
  if (!bookingId) {
    return isFormPost
      ? NextResponse.redirect(new URL(`${redirectTarget}${redirectTarget.includes("?") ? "&" : "?"}error=missing_booking`, request.url), 303)
      : NextResponse.json({ error: "bookingId is required" }, { status: 400 });
  }

  const result = await issueCertificateForBooking(bookingId, profile.id);
  if ("error" in result) {
    const errorMessage = String((result as any).error ?? "certificate_error");
    return isFormPost
      ? NextResponse.redirect(new URL(`${redirectTarget}${redirectTarget.includes("?") ? "&" : "?"}error=${encodeURIComponent(errorMessage)}`, request.url), 303)
      : NextResponse.json({ error: errorMessage }, { status: errorMessage === "certificate_not_eligible" ? 409 : 400 });
  }
  if (isFormPost) {
    return NextResponse.redirect(new URL(`${redirectTarget}${redirectTarget.includes("?") ? "&" : "?"}saved=1`, request.url), 303);
  }
  return NextResponse.json(result);
}
