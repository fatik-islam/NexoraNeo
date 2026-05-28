import { NextRequest, NextResponse } from "next/server";
import { emailSenders, sendEmail } from "@/lib/email";
import { getEnv } from "@/lib/env";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";
import { contactSchema } from "@/lib/validators";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;");
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/contact");
  const rawValues = Object.fromEntries(form);
  const parsed = contactSchema.safeParse(rawValues);

  if (!parsed.success) {
    const target = new URL(redirectTo, request.url);
    target.searchParams.set("error", "contact-validation");
    target.searchParams.set("contactError", parsed.error.issues[0]?.message ?? "Check the form and try again.");

    const fullName = typeof rawValues.fullName === "string" ? rawValues.fullName.trim() : "";
    const email = typeof rawValues.email === "string" ? rawValues.email.trim() : "";
    const subject = typeof rawValues.subject === "string" ? rawValues.subject.trim() : "";
    const message = typeof rawValues.message === "string" ? rawValues.message.trim() : "";

    if (fullName) target.searchParams.set("fullName", fullName.slice(0, 120));
    if (email) target.searchParams.set("email", email.slice(0, 160));
    if (subject) target.searchParams.set("subject", subject.slice(0, 120));
    if (message) target.searchParams.set("message", message.slice(0, 1000));

    return NextResponse.redirect(target, 303);
  }

  const contactTo = getEnv("NEXORA_CONTACT_TO_EMAIL", "info@nexoraneo.com").trim() || "info@nexoraneo.com";
  const { fullName, email, subject, message } = parsed.data;
  const safeName = escapeHtml(fullName);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message).replaceAll("\n", "<br />");

  const result = await sendEmail({
    to: contactTo,
    from: emailSenders.verification,
    replyTo: email,
    subject: `Website enquiry: ${subject}`,
    text: [
      `Name: ${fullName}`,
      `Email: ${email}`,
      `Subject: ${subject}`,
      "",
      message
    ].join("\n"),
    html: `
      <div style="font-family:Inter,Arial,sans-serif;color:#14213d;">
        <h1 style="font-size:24px;margin:0 0 16px;">New website enquiry</h1>
        <p style="margin:0 0 8px;"><strong>Name:</strong> ${safeName}</p>
        <p style="margin:0 0 8px;"><strong>Email:</strong> ${safeEmail}</p>
        <p style="margin:0 0 16px;"><strong>Subject:</strong> ${safeSubject}</p>
        <div style="padding:16px;border:1px solid #d8dde8;border-radius:12px;background:#fbfaf7;line-height:1.7;">
          ${safeMessage}
        </div>
      </div>
    `
  });

  if (result.skipped) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "contact-send"), request.url), 303);
  }

  return NextResponse.redirect(new URL(withStatus(redirectTo, "saved", "contact"), request.url), 303);
}
