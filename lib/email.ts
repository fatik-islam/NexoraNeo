import { createPublicClient } from "@/lib/insforge";
import { getEnv } from "@/lib/env";

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export type EmailAttachment = {
  filename: string;
  content: string;
};

export type SendEmailOptions = {
  to: string;
  cc?: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string | null;
  attachments?: EmailAttachment[];
};

function baseSender(localPart: string, label: string) {
  return `${label} <${localPart}@nexoraneo.com>`;
}

export const emailSenders = {
  verification: getEnv("NEXORA_VERIFICATION_FROM_EMAIL", baseSender("noreply", "NexoraNeo")),
  bookings: getEnv("NEXORA_BOOKINGS_FROM_EMAIL", baseSender("bookings", "NexoraNeo Bookings")),
  default: getEnv("RESEND_FROM_EMAIL", baseSender("bookings", "NexoraNeo"))
};

async function sendViaResend({
  to,
  cc,
  subject,
  html,
  text,
  replyTo,
  from,
  attachments
}: {
  to: string;
  cc?: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  from?: string;
  attachments?: EmailAttachment[];
}) {
  const apiKey = getEnv("RESEND_API_KEY").trim();
  const sender = (from || emailSenders.default).trim();
  if (!apiKey || !sender) return null;
  const ccList = (Array.isArray(cc) ? cc : cc ? [cc] : []).map((value) => value.trim()).filter(Boolean);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: sender,
      to: [to],
      ...(ccList.length ? { cc: ccList } : {}),
      subject,
      html,
      ...(text ? { text } : {}),
      ...(replyTo ? { reply_to: replyTo } : {}),
      ...(attachments?.length ? { attachments } : {})
    })
  });

  if (!response.ok) {
    const body = await response.text();
    console.warn("Resend email failed; continuing without blocking", body);
    return { skipped: true, error: body };
  }

  return { skipped: false, provider: "resend" };
}

export async function sendEmail({
  to,
  cc,
  subject,
  html,
  text,
  from,
  replyTo,
  attachments
}: SendEmailOptions) {
  const defaultReplyTo = getEnv("NEXORA_EMAIL_REPLY_TO").trim();
  const resolvedReplyTo = replyTo === undefined
    ? (isValidEmail(defaultReplyTo) ? defaultReplyTo : undefined)
    : (replyTo && isValidEmail(replyTo) ? replyTo : undefined);

  const resendResult = await sendViaResend({
    to,
    cc,
    subject,
    html,
    text,
    from,
    replyTo: resolvedReplyTo,
    attachments
  });
  if (resendResult) return resendResult;

  const client = createPublicClient();
  if (!client.emails?.send) {
    console.info("Email provider unavailable; skipped email", { to, subject });
    return { skipped: true };
  }
  const payload = {
    to,
    ...(cc ? { cc } : {}),
    subject,
    html,
    from: from || "NexoraNeo",
    ...(text ? { text } : {}),
    ...(resolvedReplyTo ? { replyTo: resolvedReplyTo } : {})
  };
  const { error } = await client.emails.send(payload);
  if (error) {
    console.warn("InsForge email failed; continuing without blocking", error.message);
    return { skipped: true, error: error.message };
  }
  return { skipped: false };
}
