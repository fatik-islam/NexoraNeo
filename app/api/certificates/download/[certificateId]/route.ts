import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { resolveCertificateStorageKey } from "@/lib/certificates";
import { createAdminClient } from "@/lib/insforge";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ certificateId: string }> }
) {
  const { profile } = await requireProfile(["user", "facilitator", "admin"]);
  const { certificateId } = await context.params;
  const admin = createAdminClient();

  const { data: certificate } = await admin.database
    .from("certificates")
    .select("id, user_id, certificate_number, pdf_key, pdf_url")
    .eq("id", certificateId)
    .maybeSingle();

  if (!certificate) {
    return new NextResponse("Certificate not found.", { status: 404 });
  }

  if (profile.role !== "admin" && (certificate as any).user_id !== profile.id) {
    return new NextResponse("Unauthorized.", { status: 403 });
  }

  const key = resolveCertificateStorageKey(certificate as any);
  if (!key) {
    return new NextResponse("Certificate file is unavailable.", { status: 404 });
  }

  const { data, error } = await admin.storage.from("certificates").download(key);
  if (error || !data) {
    return new NextResponse(error?.message ?? "Certificate download failed.", { status: 502 });
  }

  const fileName = `${(certificate as any).certificate_number || "certificate"}.pdf`;
  const bytes = await data.arrayBuffer();

  return new NextResponse(bytes, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename=\"${fileName}\"`,
      "cache-control": "private, no-store"
    }
  });
}
