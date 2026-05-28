import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { issueCertificateForBooking, revokeCertificateById } from "@/lib/certificate-service";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["admin"]);
  const form = await request.formData();
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/admin?tab=bookings");
  const action = String(form.get("bulkAction") ?? "");
  const bookingIds = form.getAll("bookingIds").map(String).filter(Boolean);
  const certificateIds = form.getAll("certificateIds").map(String).filter(Boolean);
  if (action === "issue_certificates") {
    if (!bookingIds.length) {
      return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "select_bookings"), request.url), 303);
    }
    for (const bookingId of bookingIds) {
      await issueCertificateForBooking(bookingId, profile.id);
    }
    return NextResponse.redirect(new URL(withStatus(redirectTo, "saved", "bulk-certificates"), request.url), 303);
  }

  if (action === "revoke_certificates") {
    if (!certificateIds.length) {
      return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "select_certificates"), request.url), 303);
    }
    for (const certificateId of certificateIds) {
      await revokeCertificateById(certificateId, profile.id);
    }
    return NextResponse.redirect(new URL(withStatus(redirectTo, "saved", "bulk-revoke"), request.url), 303);
  }

  return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "unknown_bulk_action"), request.url), 303);
}
