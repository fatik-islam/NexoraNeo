import { appUrl, getEnv, requireEnv } from "@/lib/env";

type AuthEmailBrandingResult = {
  smtpConfigured: boolean;
  subjectsUpdated: string[];
};

async function authRequest(path: string, init?: RequestInit) {
  const baseUrl = requireEnv("NEXT_PUBLIC_INSFORGE_URL").replace(/\/+$/, "");
  const apiKey = process.env.INSFORGE_API_KEY || getEnv("INSFORGE_API_KEY");
  if (!apiKey) {
    throw new Error("Missing INSFORGE_API_KEY for auth branding sync.");
  }

  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Auth branding request failed for ${path}: ${response.status} ${text}`);
  }

  if (response.status === 204) return null;
  return response.json();
}

function verificationSenderEmail() {
  const explicit = getEnv("NEXORA_VERIFICATION_FROM_EMAIL").trim();
  if (explicit) return explicit.replace(/^.*<([^>]+)>.*$/, "$1");
  return "noreply@nexoraneo.com";
}

function verificationSenderName() {
  return "NexoraNeo";
}

export async function syncAuthEmailBranding() {
  const resendApiKey = getEnv("RESEND_API_KEY").trim();
  if (!resendApiKey) {
    throw new Error("Missing RESEND_API_KEY in deployment env.");
  }

  const senderEmail = verificationSenderEmail();
  const allowedRedirectUrls = [
    `${appUrl}/api/auth/callback`,
    `${appUrl}/login`,
    `${appUrl}/signup`,
    `${appUrl}/verify-email`,
    `${appUrl}/reset-password`
  ];

  const currentConfig = await authRequest("/api/auth/config") as any;
  const existingRedirects = Array.isArray(currentConfig?.allowedRedirectUrls) ? currentConfig.allowedRedirectUrls : [];
  const mergedRedirects = [...new Set([...existingRedirects, ...allowedRedirectUrls])];

  await authRequest("/api/auth/config", {
    method: "PUT",
    body: JSON.stringify({
      requireEmailVerification: currentConfig?.requireEmailVerification ?? true,
      passwordMinLength: currentConfig?.passwordMinLength ?? 6,
      requireNumber: currentConfig?.requireNumber ?? false,
      requireLowercase: currentConfig?.requireLowercase ?? false,
      requireUppercase: currentConfig?.requireUppercase ?? false,
      requireSpecialChar: currentConfig?.requireSpecialChar ?? false,
      verifyEmailMethod: currentConfig?.verifyEmailMethod ?? "code",
      resetPasswordMethod: currentConfig?.resetPasswordMethod ?? "code",
      allowedRedirectUrls: mergedRedirects
    })
  });

  await authRequest("/api/auth/smtp-config", {
    method: "PUT",
    body: JSON.stringify({
      enabled: true,
      host: getEnv("RESEND_SMTP_HOST", "smtp.resend.com"),
      port: Number.parseInt(getEnv("RESEND_SMTP_PORT", "587"), 10) as 25 | 465 | 587 | 2525,
      username: getEnv("RESEND_SMTP_USERNAME", "resend"),
      password: resendApiKey,
      senderEmail,
      senderName: verificationSenderName(),
      minIntervalSeconds: 0
    })
  });

  const updatedSubjects: string[] = [];
  const templateResponse = await authRequest("/api/auth/email-templates") as any;
  const templates = Array.isArray(templateResponse?.data) ? templateResponse.data : [];
  for (const template of templates) {
    const type = String(template.templateType ?? "");
    const subject = String(template.subject ?? "");
    if (type.includes("verify") || type.includes("verification")) {
      await authRequest(`/api/auth/email-templates/${encodeURIComponent(type)}`, {
        method: "PUT",
        body: JSON.stringify({
          subject: "Verify your NexoraNeo email",
          bodyHtml: String(template.bodyHtml ?? "")
        })
      });
      updatedSubjects.push(type);
      continue;
    }
    if (type.includes("reset")) {
      await authRequest(`/api/auth/email-templates/${encodeURIComponent(type)}`, {
        method: "PUT",
        body: JSON.stringify({
          subject: "Reset your NexoraNeo password",
          bodyHtml: String(template.bodyHtml ?? "")
        })
      });
      updatedSubjects.push(type);
      continue;
    }
    if (type.includes("confirm") && !subject.toLowerCase().includes("nexoraneo")) {
      await authRequest(`/api/auth/email-templates/${encodeURIComponent(type)}`, {
        method: "PUT",
        body: JSON.stringify({
          subject: `NexoraNeo: ${subject}`,
          bodyHtml: String(template.bodyHtml ?? "")
        })
      });
      updatedSubjects.push(type);
    }
  }

  return {
    smtpConfigured: true,
    subjectsUpdated: updatedSubjects
  } satisfies AuthEmailBrandingResult;
}
