import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { BRAND_WORDMARK_LIGHT_HEIGHT, BRAND_WORDMARK_LIGHT_WIDTH } from "@/lib/brand";
import { loadBrandWordmarkLightPng } from "@/lib/brand-assets";
import { appUrl } from "@/lib/env";
import { emailSenders, sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/insforge";
import { meetingProviderLabel } from "@/lib/session-operations";

type BookingEmailContext = {
  booking: {
    id: string;
    user_id: string;
    session_instance_id: string;
    status: string;
    price_paid: number;
    currency: string;
    stripe_payment_intent_id: string | null;
    booked_at: string;
  };
  user: {
    id: string;
    full_name: string;
    email: string;
  };
  instance: {
    id: string;
    session_template_id: string;
    facilitator_id: string | null;
    start_time: string;
    end_time: string;
    timezone: string;
    delivery_mode: string;
    location: string | null;
    meeting_url: string | null;
    meeting_provider: string | null;
    host_meeting_url: string | null;
    access_instructions: string | null;
  };
  template: {
    title: string;
    pd_hours: number;
  };
  facilitator: {
    name: string;
  } | null;
  payment: {
    id: string;
    created_at: string;
    provider_payment_id: string;
    status: string;
  } | null;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;");
}

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: currency.toUpperCase()
    }).format(amount);
  } catch {
    return `${currency.toUpperCase()} ${amount.toFixed(2)}`;
  }
}

function formatDateTime(value: string, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-AU", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString("en-AU");
  }
}

function buildBookingConfirmationHtml(context: BookingEmailContext) {
  const title = escapeHtml(context.template.title);
  const participantName = escapeHtml(context.user.full_name || "there");
  const facilitatorName = escapeHtml(context.facilitator?.name ?? "NexoraNeo");
  const deliveryMode = escapeHtml(context.instance.delivery_mode.replaceAll("_", " "));
  const sessionStart = escapeHtml(formatDateTime(context.instance.start_time, context.instance.timezone || "Australia/Melbourne"));
  const sessionEnd = escapeHtml(formatDateTime(context.instance.end_time, context.instance.timezone || "Australia/Melbourne"));
  const amountPaid = escapeHtml(formatMoney(Number(context.booking.price_paid ?? 0), context.booking.currency ?? "AUD"));
  const dashboardUrl = `${appUrl}/dashboard?tab=bookings`;
  const supportEmail = "info@nexoraneo.com";
  const receiptReference = receiptNumber(context);
  const providerLabel = escapeHtml(meetingProviderLabel(context.instance.meeting_provider));
  const deliveryDetail = context.instance.delivery_mode === "in_person"
    ? (context.instance.location ? `Venue: ${escapeHtml(context.instance.location)}` : "Venue details will be shared from your dashboard.")
    : (context.instance.meeting_url ? `${providerLabel} link: <a href="${escapeHtml(context.instance.meeting_url)}" style="color:#b9924c;text-decoration:none;">${escapeHtml(context.instance.meeting_url)}</a>` : `${providerLabel} link will be available from your dashboard.`);

  return `
    <div style="margin:0;padding:24px;background:#f5f1ea;font-family:Inter,Arial,sans-serif;color:#14213d;">
      <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #d8dde8;border-radius:16px;overflow:hidden;">
        <div style="background:#14213d;padding:28px 32px;color:#ffffff;">
          <div style="font-size:12px;letter-spacing:1.6px;text-transform:uppercase;color:#d3b066;">NexoraNeo</div>
          <h1 style="margin:12px 0 0;font-size:28px;line-height:1.2;">Your booking is confirmed</h1>
        </div>
        <div style="padding:32px;">
          <p style="margin:0 0 20px;font-size:16px;line-height:1.7;">Hi ${participantName}, your payment has been received and your place is confirmed for <strong>${title}</strong>.</p>
          <div style="border:1px solid #d8dde8;border-radius:14px;padding:20px;background:#fbfaf7;">
            <div style="font-size:18px;font-weight:700;margin:0 0 16px;">Session details</div>
            <table style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.6;">
              <tr><td style="padding:6px 0;color:#5d6b82;">Session</td><td style="padding:6px 0;font-weight:600;text-align:right;">${title}</td></tr>
              <tr><td style="padding:6px 0;color:#5d6b82;">Starts</td><td style="padding:6px 0;text-align:right;">${sessionStart}</td></tr>
              <tr><td style="padding:6px 0;color:#5d6b82;">Ends</td><td style="padding:6px 0;text-align:right;">${sessionEnd}</td></tr>
              <tr><td style="padding:6px 0;color:#5d6b82;">Format</td><td style="padding:6px 0;text-align:right;text-transform:capitalize;">${deliveryMode}</td></tr>
              <tr><td style="padding:6px 0;color:#5d6b82;">Facilitator</td><td style="padding:6px 0;text-align:right;">${facilitatorName}</td></tr>
              <tr><td style="padding:6px 0;color:#5d6b82;">PD hours</td><td style="padding:6px 0;text-align:right;">${escapeHtml(String(context.template.pd_hours ?? 0))}</td></tr>
              <tr><td style="padding:6px 0;color:#5d6b82;">Amount paid</td><td style="padding:6px 0;font-weight:700;text-align:right;">${amountPaid}</td></tr>
              <tr><td style="padding:6px 0;color:#5d6b82;">Receipt</td><td style="padding:6px 0;text-align:right;">${escapeHtml(receiptReference)}</td></tr>
            </table>
          </div>
          <p style="margin:20px 0 0;font-size:14px;line-height:1.7;color:#33415c;">${deliveryDetail}</p>
          ${context.instance.access_instructions ? `<p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#33415c;">${escapeHtml(context.instance.access_instructions)}</p>` : ""}
          <p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#33415c;">Your payment receipt is attached to this email.</p>
          <div style="margin-top:28px;">
            <a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;background:#14213d;color:#ffffff;text-decoration:none;padding:14px 20px;border-radius:10px;font-weight:600;">View my bookings</a>
          </div>
          <p style="margin:28px 0 0;font-size:13px;line-height:1.7;color:#5d6b82;">Need help? Reply to this email or contact ${escapeHtml(supportEmail)}.</p>
        </div>
      </div>
    </div>
  `;
}

function buildBookingConfirmationText(context: BookingEmailContext) {
  return [
    `Hi ${context.user.full_name || "there"},`,
    "",
    `Your payment has been received and your place is confirmed for ${context.template.title}.`,
    `Starts: ${formatDateTime(context.instance.start_time, context.instance.timezone || "Australia/Melbourne")}`,
    `Ends: ${formatDateTime(context.instance.end_time, context.instance.timezone || "Australia/Melbourne")}`,
    `Format: ${context.instance.delivery_mode.replaceAll("_", " ")}`,
    `Facilitator: ${context.facilitator?.name ?? "NexoraNeo"}`,
    `Amount paid: ${formatMoney(Number(context.booking.price_paid ?? 0), context.booking.currency ?? "AUD")}`,
    `Receipt: ${receiptNumber(context)}`,
    context.instance.delivery_mode === "in_person"
      ? `Venue: ${context.instance.location ?? "Venue details will be available from your dashboard."}`
      : `${meetingProviderLabel(context.instance.meeting_provider)} link: ${context.instance.meeting_url ?? "The meeting link will be available from your dashboard."}`,
    context.instance.access_instructions ? `Instructions: ${context.instance.access_instructions}` : "",
    "",
    `View bookings: ${appUrl}/dashboard?tab=bookings`,
    "Your payment receipt is attached to this email.",
    "",
    "Need help? Reply to this email or contact info@nexoraneo.com."
  ].join("\n");
}

function receiptNumber(context: BookingEmailContext) {
  const stamp = (context.payment?.created_at ?? context.booking.booked_at).slice(0, 10).replaceAll("-", "");
  return `NXR-RCPT-${stamp}-${context.booking.id.slice(0, 8).toUpperCase()}`;
}

async function generateBookingReceiptPdf(context: BookingEmailContext) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const navy = rgb(0.08, 0.13, 0.24);
  const gold = rgb(0.73, 0.58, 0.28);

  try {
    const headerLogoBytes = await loadBrandWordmarkLightPng();
    const headerLogo = await pdf.embedPng(headerLogoBytes);
    const headerWidth = 178;
    const headerHeight = headerWidth * (BRAND_WORDMARK_LIGHT_HEIGHT / BRAND_WORDMARK_LIGHT_WIDTH);
    page.drawImage(headerLogo, { x: 48, y: 782, width: headerWidth, height: headerHeight });
  } catch {
    page.drawText("NexoraNeo", { x: 48, y: 794, size: 20, font: bold, color: navy });
  }

  page.drawText("Payment Receipt", { x: 48, y: 748, size: 24, font: bold, color: navy });
  page.drawText(receiptNumber(context), { x: 48, y: 718, size: 12, font: regular, color: gold });
  page.drawLine({ start: { x: 48, y: 704 }, end: { x: 547, y: 704 }, thickness: 1, color: gold });

  const rows: Array<[string, string]> = [
    ["Participant", context.user.full_name],
    ["Email", context.user.email],
    ["Session", context.template.title],
    ["Session date", formatDateTime(context.instance.start_time, context.instance.timezone || "Australia/Melbourne")],
    ["Facilitator", context.facilitator?.name ?? "NexoraNeo"],
    ["Amount paid", formatMoney(Number(context.booking.price_paid ?? 0), context.booking.currency ?? "AUD")],
    ["Payment status", context.payment?.status ?? "paid"],
    ["Payment date", formatDateTime(context.payment?.created_at ?? context.booking.booked_at, context.instance.timezone || "Australia/Melbourne")],
    ["Payment reference", context.payment?.provider_payment_id ?? context.booking.stripe_payment_intent_id ?? "Stripe"],
    ["Booking ID", context.booking.id]
  ];

  let y = 660;
  for (const [label, value] of rows) {
    page.drawText(label, { x: 48, y, size: 12, font: bold, color: navy });
    page.drawText(value, { x: 220, y, size: 12, font: regular, color: navy, maxWidth: 320 });
    y -= 34;
  }

  page.drawText("Questions: info@nexoraneo.com", { x: 48, y: 90, size: 11, font: regular, color: navy });
  return pdf.save();
}

async function loadBookingEmailContext(bookingId: string) {
  const admin = createAdminClient();
  const { data: booking } = await admin.database.from("bookings").select("*").eq("id", bookingId).maybeSingle();
  if (!booking) return null;

  const [{ data: user }, { data: instance }] = await Promise.all([
    admin.database.from("profiles").select("id, full_name, email").eq("id", booking.user_id).maybeSingle(),
    admin.database.from("session_instances").select("*").eq("id", booking.session_instance_id).maybeSingle()
  ]);
  if (!user || !instance) return null;

  const [{ data: template }, { data: facilitator }, { data: payment }] = await Promise.all([
    admin.database.from("session_templates").select("title, pd_hours").eq("id", instance.session_template_id).maybeSingle(),
    instance.facilitator_id
      ? admin.database.from("facilitators").select("name").eq("id", instance.facilitator_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin.database
      .from("payments")
      .select("id, created_at, provider_payment_id, status")
      .eq("booking_id", booking.id)
      .in("status", ["paid", "refunded", "partial_refund"])
      .order("created_at", { ascending: false })
      .maybeSingle()
  ]);
  if (!template) return null;

  return {
    booking,
    user,
    instance,
    template,
    facilitator: facilitator ?? null,
    payment: payment ?? null
  } as BookingEmailContext;
}

export async function sendBookingConfirmationEmailOnce(bookingId: string) {
  const admin = createAdminClient();
  const { data: existingLog } = await admin.database
    .from("audit_logs")
    .select("id")
    .eq("action", "booking.confirmation_email_sent")
    .eq("entity_type", "booking")
    .eq("entity_id", bookingId)
    .maybeSingle();

  if (existingLog) return { skipped: true, reason: "already-sent" };

  const context = await loadBookingEmailContext(bookingId);
  if (!context) return { skipped: true, reason: "missing-context" };
  if (!context.user.email) return { skipped: true, reason: "missing-email" };
  if (!["confirmed", "attended", "completed"].includes(context.booking.status)) {
    return { skipped: true, reason: "booking-not-confirmed" };
  }

  const receiptBytes = await generateBookingReceiptPdf(context);
  const result = await sendEmail({
    to: context.user.email,
    from: emailSenders.bookings,
    subject: `Booking confirmed: ${context.template.title}`,
    html: buildBookingConfirmationHtml(context),
    text: buildBookingConfirmationText(context),
    attachments: [{
      filename: `${receiptNumber(context).toLowerCase()}.pdf`,
      content: Buffer.from(receiptBytes).toString("base64")
    }]
  });

  if (result.skipped) {
    const reason = "error" in result ? result.error : undefined;
    await admin.database.from("audit_logs").insert([{
      actor_user_id: null,
      action: "booking.confirmation_email_skipped",
      entity_type: "booking",
      entity_id: context.booking.id,
      metadata: {
        userId: context.user.id,
        email: context.user.email,
        sessionInstanceId: context.instance.id,
        stripePaymentIntentId: context.booking.stripe_payment_intent_id,
        reason: reason ?? "email-unavailable"
      }
    }]);
    return { skipped: true, reason: reason ?? "email-unavailable" };
  }

  await admin.database.from("audit_logs").insert([{
    actor_user_id: null,
    action: "booking.confirmation_email_sent",
    entity_type: "booking",
    entity_id: context.booking.id,
    metadata: {
      userId: context.user.id,
      email: context.user.email,
      sessionInstanceId: context.instance.id,
      stripePaymentIntentId: context.booking.stripe_payment_intent_id
    }
  }]);

  await admin.database.from("notifications").insert([{
    user_id: context.user.id,
    type: "booking_confirmed",
    title: "Booking confirmed",
    body: `Your booking for ${context.template.title} is confirmed.`
  }]);

  return { skipped: false };
}
