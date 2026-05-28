import { appUrl } from "@/lib/env";
import { emailSenders, sendEmail } from "@/lib/email";
import { certificateDownloadHref, certificateNumber, generateCertificatePdf, uploadCertificatePdf, verificationCode } from "@/lib/certificates";
import { createAdminClient } from "@/lib/insforge";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;");
}

async function sendCertificateIssuedEmail(certificate: any, user: any, template: any) {
  if (!user?.email) return { skipped: true, reason: "missing-email" };
  const verifyUrl = `${appUrl}/certificates/verify/${certificate.verification_code}`;
  const downloadUrl = `${appUrl}${certificateDownloadHref(certificate.id)}`;

  const result = await sendEmail({
    to: user.email,
    from: emailSenders.bookings,
    subject: `Certificate issued: ${template.title}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;color:#14213d;">
        <h1 style="font-size:24px;margin:0 0 16px;">Your certificate is ready</h1>
        <p style="margin:0 0 16px;line-height:1.7;">Hi ${escapeHtml(user.full_name || "there")}, your certificate for <strong>${escapeHtml(template.title)}</strong> has been issued.</p>
        <p style="margin:0 0 8px;line-height:1.7;">Certificate number: ${escapeHtml(certificate.certificate_number)}</p>
        <p style="margin:0 0 18px;line-height:1.7;">Verification page: <a href="${verifyUrl}">${verifyUrl}</a></p>
        <p style="margin:0;"><a href="${downloadUrl}" style="color:#14213d;font-weight:600;">Download certificate PDF</a></p>
      </div>
    `,
    text: [
      `Hi ${user.full_name || "there"},`,
      "",
      `Your certificate for ${template.title} has been issued.`,
      `Certificate number: ${certificate.certificate_number}`,
      `Verification page: ${verifyUrl}`,
      `Download: ${downloadUrl}`
    ].join("\n")
  });

  return result;
}

export async function issueCertificateForBooking(bookingId: string, actorUserId: string | null) {
  const admin = createAdminClient();
  const { data: eligible } = await admin.database.rpc("can_issue_certificate", { target_booking_id: bookingId });
  if (!eligible) return { error: "certificate_not_eligible" };

  const { data: existing } = await admin.database.from("certificates").select("id").eq("booking_id", bookingId).maybeSingle();
  if (existing) return { error: "certificate_exists", certificateId: existing.id };

  const { data: booking } = await admin.database.from("bookings").select("*").eq("id", bookingId).single();
  const [{ data: user }, { data: instance }] = await Promise.all([
    admin.database.from("profiles").select("*").eq("id", (booking as any).user_id).single(),
    admin.database.from("session_instances").select("*").eq("id", (booking as any).session_instance_id).single()
  ]);
  const [{ data: template }, { data: facilitator }] = await Promise.all([
    admin.database.from("session_templates").select("*").eq("id", (instance as any).session_template_id).single(),
    (instance as any).facilitator_id
      ? admin.database.from("facilitators").select("*").eq("id", (instance as any).facilitator_id).maybeSingle()
      : Promise.resolve({ data: null })
  ]);

  const certNo = certificateNumber();
  const verify = verificationCode();
  const pdf = await generateCertificatePdf({
    participantName: (user as any).full_name,
    sessionTitle: (template as any).title,
    pdHours: Number((template as any).pd_hours),
    completionDate: (instance as any).end_time,
    facilitatorName: (facilitator as any)?.name ?? "NexoraNeo",
    certificateNumber: certNo,
    verificationCode: verify
  });
  const key = `${(user as any).id}/${certNo}.pdf`;
  const uploaded = await uploadCertificatePdf(key, pdf);

  const { data: certificate, error } = await admin.database.from("certificates").insert([{
    user_id: (user as any).id,
    booking_id: (booking as any).id,
    session_instance_id: (instance as any).id,
    certificate_number: certNo,
    verification_code: verify,
    pdf_url: uploaded?.url,
    pdf_key: uploaded?.key,
    status: "issued"
  }]).select().single();
  if (error) return { error: error.message };

  await admin.database.from("bookings").update({ status: "completed" }).eq("id", (booking as any).id);
  await admin.database.from("audit_logs").insert([{
    actor_user_id: actorUserId,
    action: "certificate.issued",
    entity_type: "certificate",
    entity_id: (certificate as any).id,
    metadata: { bookingId }
  }]);
  await admin.database.from("notifications").insert([{
    user_id: (user as any).id,
    type: "certificate_issued",
    title: "Certificate issued",
    body: `Your certificate for ${(template as any).title} is now available in your dashboard.`
  }]);
  const emailResult = await sendCertificateIssuedEmail(certificate, user, template);
  await admin.database.from("audit_logs").insert([{
    actor_user_id: actorUserId,
    action: emailResult?.skipped ? "certificate.email_skipped" : "certificate.email_sent",
    entity_type: "certificate",
    entity_id: (certificate as any).id,
    metadata: {
      bookingId,
      userId: (user as any).id,
      email: (user as any).email,
      reason: emailResult && "reason" in emailResult ? (emailResult as any).reason : emailResult && "error" in emailResult ? (emailResult as any).error : null
    }
  }]);

  return { certificate };
}

export async function issueEligibleCertificatesForSessionInstance(sessionInstanceId: string, actorUserId: string | null) {
  const admin = createAdminClient();
  const { data: bookings } = await admin.database
    .from("bookings")
    .select("id")
    .eq("session_instance_id", sessionInstanceId)
    .in("status", ["confirmed", "attended", "completed"]);

  let issued = 0;
  let alreadyIssued = 0;
  let ineligible = 0;
  const failed: Array<{ bookingId: string; error: string }> = [];

  for (const booking of (bookings ?? []) as Array<{ id: string }>) {
    const result = await issueCertificateForBooking(booking.id, actorUserId);
    if (!("error" in result)) {
      issued += 1;
      continue;
    }

    if (result.error === "certificate_exists") {
      alreadyIssued += 1;
      continue;
    }

    if (result.error === "certificate_not_eligible") {
      ineligible += 1;
      continue;
    }

    failed.push({
      bookingId: booking.id,
      error: String(result.error ?? "certificate_error")
    });
  }

  return {
    issued,
    alreadyIssued,
    ineligible,
    failed
  };
}

export async function revokeCertificateById(certificateId: string, actorUserId: string | null) {
  const admin = createAdminClient();
  const { data: certificate } = await admin.database.from("certificates").select("*").eq("id", certificateId).maybeSingle();
  if (!certificate) return { error: "certificate_not_found" };

  await admin.database.from("certificates").update({
    status: "revoked",
    revoked_at: new Date().toISOString()
  }).eq("id", certificateId);

  await admin.database.from("audit_logs").insert([{
    actor_user_id: actorUserId,
    action: "certificate.revoked",
    entity_type: "certificate",
    entity_id: certificateId,
    metadata: {
      bookingId: (certificate as any).booking_id
    }
  }]);

  return { certificate };
}
