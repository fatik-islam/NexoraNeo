import { createHash, randomBytes } from "node:crypto";
import { appUrl } from "@/lib/env";
import { emailSenders, sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/insforge";

const emailChangeExpiryHours = 24;

type PendingEmailChange = {
  id: string;
  profile_id: string;
  auth_user_id: string;
  new_email: string;
  expires_at: string;
  created_at: string;
};

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;");
}

function tokenHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function verificationLink(token: string) {
  return `${appUrl}/api/account/email-change/verify?token=${encodeURIComponent(token)}`;
}

function buildEmailChangeHtml({ fullName, email, token }: { fullName: string; email: string; token: string }) {
  const name = escapeHtml(fullName || "there");
  const nextEmail = escapeHtml(email);
  const link = escapeHtml(verificationLink(token));

  return `
    <div style="margin:0;padding:24px;background:#f5f1ea;font-family:Inter,Arial,sans-serif;color:#14213d;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #d8dde8;border-radius:16px;overflow:hidden;">
        <div style="background:#14213d;padding:28px 32px;color:#ffffff;">
          <div style="font-size:12px;letter-spacing:1.6px;text-transform:uppercase;color:#d3b066;">NexoraNeo</div>
          <h1 style="margin:12px 0 0;font-size:28px;line-height:1.2;">Verify your new email address</h1>
        </div>
        <div style="padding:32px;">
          <p style="margin:0 0 18px;font-size:16px;line-height:1.7;">Hi ${name}, we received a request to change your NexoraNeo account email to <strong>${nextEmail}</strong>.</p>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#33415c;">Click the button below to confirm the change. Your current sign-in email will stay active until you verify this new address.</p>
          <a href="${link}" style="display:inline-block;background:#14213d;color:#ffffff;text-decoration:none;padding:14px 20px;border-radius:10px;font-weight:600;">Verify new email</a>
          <p style="margin:24px 0 0;font-size:13px;line-height:1.7;color:#5d6b82;">This link expires in ${emailChangeExpiryHours} hours. If you did not request this change, you can ignore this email.</p>
        </div>
      </div>
    </div>
  `;
}

function buildEmailChangeText({ fullName, email, token }: { fullName: string; email: string; token: string }) {
  return [
    `Hi ${fullName || "there"},`,
    "",
    `We received a request to change your NexoraNeo account email to ${email}.`,
    "Your current sign-in email will stay active until you verify this new address.",
    "",
    `Verify now: ${verificationLink(token)}`,
    "",
    `This link expires in ${emailChangeExpiryHours} hours. If you did not request this change, you can ignore this email.`
  ].join("\n");
}

async function ensureEmailAvailable(authUserId: string, email: string) {
  const admin = createAdminClient();
  const normalized = normalizeEmail(email);
  const { data, error } = await admin.database.rpc("nexora_is_account_email_available", {
    p_auth_user_id: authUserId,
    p_email: normalized
  });
  if (error) {
    throw new Error(error.message);
  }
  return Boolean(data);
}

export async function getActiveEmailChangeRequest(profileId: string) {
  const admin = createAdminClient();
  const { data } = await admin.database
    .from("email_change_requests")
    .select("id, profile_id, auth_user_id, new_email, expires_at, created_at")
    .eq("profile_id", profileId)
    .is("consumed_at", null)
    .is("cancelled_at", null)
    .order("created_at", { ascending: false })
    .maybeSingle();

  return (data ?? null) as PendingEmailChange | null;
}

export async function cancelActiveEmailChangeRequest(profileId: string) {
  const existing = await getActiveEmailChangeRequest(profileId);
  if (!existing) return false;

  const admin = createAdminClient();
  await admin.database
    .from("email_change_requests")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", existing.id);

  return true;
}

export async function createOrReplaceEmailChangeRequest({
  profileId,
  authUserId,
  fullName,
  newEmail
}: {
  profileId: string;
  authUserId: string;
  fullName: string;
  newEmail: string;
}) {
  const normalized = normalizeEmail(newEmail);
  const available = await ensureEmailAvailable(authUserId, normalized);
  if (!available) {
    throw new Error("Email is already in use");
  }

  const token = randomBytes(32).toString("hex");
  const hashed = tokenHash(token);
  const expiresAt = new Date(Date.now() + emailChangeExpiryHours * 60 * 60 * 1000).toISOString();
  const admin = createAdminClient();
  const existing = await getActiveEmailChangeRequest(profileId);

  if (existing) {
    const { error } = await admin.database
      .from("email_change_requests")
      .update({
        new_email: normalized,
        token_hash: hashed,
        expires_at: expiresAt,
        cancelled_at: null,
        consumed_at: null
      })
      .eq("id", existing.id);

    if (error) {
      throw new Error(error.message);
    }
  } else {
    const { error } = await admin.database
      .from("email_change_requests")
      .insert([{
        profile_id: profileId,
        auth_user_id: authUserId,
        new_email: normalized,
        token_hash: hashed,
        expires_at: expiresAt
      }]);

    if (error) {
      throw new Error(error.message);
    }
  }

  const emailResult = await sendEmail({
    to: normalized,
    from: emailSenders.verification,
    replyTo: null,
    subject: "Verify your NexoraNeo email change",
    html: buildEmailChangeHtml({ fullName, email: normalized, token }),
    text: buildEmailChangeText({ fullName, email: normalized, token })
  });

  if (emailResult.skipped) {
    throw new Error("Verification email could not be sent");
  }

  return { email: normalized, expiresAt };
}

export function hashEmailChangeToken(token: string) {
  return tokenHash(token.trim());
}
