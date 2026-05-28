import { NextRequest, NextResponse } from "next/server";
import { emailSenders, sendEmail } from "@/lib/email";
import { getEnv } from "@/lib/env";
import { freeSessionSchema } from "@/lib/validators";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;");
}

export async function POST(request: NextRequest) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = freeSessionSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
      { status: 400 }
    );
  }

  const { fullName, phone, email, website } = parsed.data;
  if (website) {
    return NextResponse.json({ ok: true });
  }

  const consultationTo =
    getEnv("NEXORA_FREE_SESSION_TO_EMAIL", "dr.shafi@nexoraneo.com").trim() ||
    "dr.shafi@nexoraneo.com";
  const consultationCc =
    getEnv("NEXORA_FREE_SESSION_CC_EMAIL", "admin@nexoraneo.com").trim() ||
    "admin@nexoraneo.com";

  const safeName = escapeHtml(fullName);
  const safePhone = escapeHtml(phone);
  const safeEmail = escapeHtml(email);

  const result = await sendEmail({
    to: consultationTo,
    cc: consultationCc,
    from: emailSenders.bookings,
    replyTo: email,
    subject: `15-minute free session request: ${fullName}`,
    text: [
      "New 15-minute free session request",
      "",
      `Name: ${fullName}`,
      `Phone: ${phone}`,
      `Email: ${email}`
    ].join("\n"),
    html: `
      <div style="font-family:Inter,Arial,sans-serif;color:#14213d;">
        <h1 style="font-size:24px;margin:0 0 16px;">New 15-minute free session request</h1>
        <div style="padding:16px;border:1px solid #d8dde8;border-radius:14px;background:#fbfaf7;line-height:1.7;">
          <p style="margin:0 0 8px;"><strong>Name:</strong> ${safeName}</p>
          <p style="margin:0 0 8px;"><strong>Phone:</strong> ${safePhone}</p>
          <p style="margin:0;"><strong>Email:</strong> ${safeEmail}</p>
        </div>
      </div>
    `
  });

  if (result.skipped) {
    return NextResponse.json(
      { error: "We could not send your request right now. Please try again shortly." },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true });
}
