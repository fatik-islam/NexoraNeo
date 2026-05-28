import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { revokeCertificateById } from "@/lib/certificate-service";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["admin"]);
  const form = await request.formData();
  const certificateId = String(form.get("certificateId") ?? "");
  const redirectTo = String(form.get("redirectTo") ?? "/admin?tab=certificates");

  if (!certificateId) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=missing_certificate`, request.url), 303);
  }

  const result = await revokeCertificateById(certificateId, profile.id);
  if ("error" in result) {
    return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}error=certificate_not_found`, request.url), 303);
  }

  return NextResponse.redirect(new URL(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}saved=1`, request.url), 303);
}
