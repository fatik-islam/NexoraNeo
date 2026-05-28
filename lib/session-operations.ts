import { appUrl } from "@/lib/env";
import { emailSenders, sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/insforge";

type SessionRow = {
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
  status: string;
  capacity: number | null;
};

type TemplateRow = {
  id: string;
  title: string;
  description: string;
  pd_hours: number;
};

type FacilitatorRow = {
  id: string;
  name: string;
  user_id: string | null;
  email: string | null;
};

type BookingWithUser = {
  booking: {
    id: string;
    user_id: string;
    status: string;
    booked_at: string;
  };
  user: {
    id: string;
    full_name: string;
    email: string;
  };
};

export type SessionOperationContext = {
  session: SessionRow;
  template: TemplateRow;
  facilitator: FacilitatorRow | null;
  attendees: BookingWithUser[];
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeIcs(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}

function formatInTimeZone(value: string, timeZone: string) {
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

function toIcsDate(value: string) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function meetingProviderLabel(provider?: string | null) {
  switch (provider) {
    case "zoom":
      return "Zoom";
    case "google_meet":
      return "Google Meet";
    case "microsoft_teams":
      return "Microsoft Teams";
    default:
      return "Online session";
  }
}

export function resolveParticipantJoinLink(session?: Partial<SessionRow> | null) {
  if (!session?.meeting_url || session.delivery_mode === "in_person") return null;
  return session.meeting_url;
}

export function resolveHostJoinLink(session?: Partial<SessionRow> | null) {
  if (session?.delivery_mode === "in_person") return null;
  return session?.host_meeting_url || session?.meeting_url || null;
}

export function sessionAccessSummary(session: Partial<SessionRow> | null | undefined) {
  if (!session) return "Schedule pending.";
  if (session.delivery_mode === "in_person") {
    return session.location?.trim() || "In-person session details will be shared closer to the date.";
  }
  const provider = meetingProviderLabel(session.meeting_provider);
  const linkLabel = session.meeting_url ? `${provider} link ready.` : `${provider} link pending.`;
  return [linkLabel, session.access_instructions?.trim()].filter(Boolean).join(" ");
}

export async function loadSessionOperationContext(sessionInstanceId: string) {
  const admin = createAdminClient();
  const { data: session } = await admin.database.from("session_instances").select("*").eq("id", sessionInstanceId).maybeSingle();
  if (!session) return null;

  const [{ data: template }, { data: facilitator }, { data: bookings }] = await Promise.all([
    admin.database.from("session_templates").select("id, title, description, pd_hours").eq("id", (session as any).session_template_id).maybeSingle(),
    (session as any).facilitator_id
      ? admin.database.from("facilitators").select("id, name, user_id").eq("id", (session as any).facilitator_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin.database
      .from("bookings")
      .select("id, user_id, status, booked_at")
      .eq("session_instance_id", sessionInstanceId)
      .in("status", ["confirmed", "attended", "completed"])
  ]);

  if (!template) return null;
  const userIds = [...new Set([
    ...(bookings ?? []).map((booking: any) => booking.user_id),
    (facilitator as any)?.user_id ?? null
  ].filter(Boolean))];
  const { data: users } = userIds.length
    ? await admin.database.from("profiles").select("id, full_name, email").in("id", userIds)
    : { data: [] };
  const userById = new Map((users ?? []).map((user: any) => [user.id, user]));

  const attendees = (bookings ?? [])
    .map((booking: any) => {
      const user = userById.get(booking.user_id);
      if (!user?.email) return null;
      return {
        booking,
        user
      } satisfies BookingWithUser;
    })
    .filter(Boolean) as BookingWithUser[];

  const facilitatorWithEmail = facilitator
    ? {
        ...(facilitator as { id: string; name: string; user_id: string | null }),
        email: (facilitator as any).user_id ? userById.get((facilitator as any).user_id)?.email ?? null : null
      }
    : null;

  return {
    session: session as SessionRow,
    template: template as TemplateRow,
    facilitator: facilitatorWithEmail as FacilitatorRow | null,
    attendees
  } satisfies SessionOperationContext;
}

function buildReminderHtml(context: SessionOperationContext, participantName: string) {
  const provider = meetingProviderLabel(context.session.meeting_provider);
  const joinLink = resolveParticipantJoinLink(context.session);
  const lines = [
    `Hi ${escapeHtml(participantName)},`,
    `This is a reminder for your upcoming NexoraNeo session <strong>${escapeHtml(context.template.title)}</strong>.`,
    `Starts: ${escapeHtml(formatInTimeZone(context.session.start_time, context.session.timezone || "Australia/Melbourne"))}`,
    `Ends: ${escapeHtml(formatInTimeZone(context.session.end_time, context.session.timezone || "Australia/Melbourne"))}`,
    `Format: ${escapeHtml(context.session.delivery_mode.replaceAll("_", " "))}`,
    `Facilitator: ${escapeHtml(context.facilitator?.name ?? "NexoraNeo")}`
  ];
  const access = context.session.delivery_mode === "in_person"
    ? escapeHtml(context.session.location ?? "Venue details will be visible in your dashboard.")
    : joinLink
      ? `<a href="${escapeHtml(joinLink)}" style="color:#b9924c;text-decoration:none;">${provider}</a>`
      : `${escapeHtml(provider)} access link will be shared from your dashboard.`;

  return `
    <div style="margin:0;padding:24px;background:#f5f1ea;font-family:Inter,Arial,sans-serif;color:#14213d;">
      <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #d8dde8;border-radius:16px;overflow:hidden;">
        <div style="background:#14213d;padding:28px 32px;color:#ffffff;">
          <div style="font-size:12px;letter-spacing:1.6px;text-transform:uppercase;color:#d3b066;">NexoraNeo session reminder</div>
          <h1 style="margin:12px 0 0;font-size:28px;line-height:1.2;">Your session starts soon</h1>
        </div>
        <div style="padding:32px;">
          <p style="margin:0 0 20px;font-size:16px;line-height:1.7;">${lines[0]}</p>
          <div style="border:1px solid #d8dde8;border-radius:14px;padding:20px;background:#fbfaf7;">
            ${lines.slice(1).map((line) => `<p style="margin:0 0 10px;font-size:14px;line-height:1.7;">${line}</p>`).join("")}
            <p style="margin:0;font-size:14px;line-height:1.7;"><strong>Access:</strong> ${access}</p>
          </div>
          ${context.session.access_instructions ? `<p style="margin:18px 0 0;font-size:14px;line-height:1.7;color:#33415c;">${escapeHtml(context.session.access_instructions)}</p>` : ""}
          <div style="margin-top:24px;">
            <a href="${appUrl}/dashboard?tab=upcoming" style="display:inline-block;background:#14213d;color:#ffffff;text-decoration:none;padding:14px 20px;border-radius:10px;font-weight:600;">Open my dashboard</a>
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildReminderText(context: SessionOperationContext, participantName: string) {
  return [
    `Hi ${participantName},`,
    "",
    `This is a reminder for your upcoming NexoraNeo session: ${context.template.title}`,
    `Starts: ${formatInTimeZone(context.session.start_time, context.session.timezone || "Australia/Melbourne")}`,
    `Ends: ${formatInTimeZone(context.session.end_time, context.session.timezone || "Australia/Melbourne")}`,
    `Format: ${context.session.delivery_mode.replaceAll("_", " ")}`,
    `Facilitator: ${context.facilitator?.name ?? "NexoraNeo"}`,
    context.session.delivery_mode === "in_person"
      ? `Venue: ${context.session.location ?? "Venue details will be visible in your dashboard."}`
      : `Join link: ${resolveParticipantJoinLink(context.session) ?? "The meeting link will be visible in your dashboard."}`,
    context.session.access_instructions ? `Instructions: ${context.session.access_instructions}` : "",
    "",
    `Dashboard: ${appUrl}/dashboard?tab=upcoming`
  ].filter(Boolean).join("\n");
}

function buildSessionUpdateMessage(previous: SessionRow, current: SessionRow, templateTitle: string) {
  const changed: string[] = [];
  if (previous.start_time !== current.start_time) {
    changed.push(`New start time: ${formatInTimeZone(current.start_time, current.timezone || "Australia/Melbourne")}`);
  }
  if (previous.end_time !== current.end_time) {
    changed.push(`New end time: ${formatInTimeZone(current.end_time, current.timezone || "Australia/Melbourne")}`);
  }
  if (previous.delivery_mode !== current.delivery_mode) {
    changed.push(`Format updated to ${current.delivery_mode.replaceAll("_", " ")}`);
  }
  if ((previous.location ?? "") !== (current.location ?? "")) {
    changed.push(`Location: ${current.location || "TBA"}`);
  }
  if ((previous.meeting_url ?? "") !== (current.meeting_url ?? "")) {
    changed.push(current.meeting_url ? "The attendee join link has been updated." : "The attendee join link will be shared from your dashboard.");
  }
  if ((previous.access_instructions ?? "") !== (current.access_instructions ?? "")) {
    changed.push(`Updated instructions: ${current.access_instructions || "See your dashboard for the latest access notes."}`);
  }

  if (current.status === "cancelled" && previous.status !== "cancelled") {
    return {
      subject: `Session update: ${templateTitle} has been cancelled`,
      title: "Session cancelled",
      body: `Your upcoming session ${templateTitle} has been cancelled. Please check your dashboard for the latest booking status and next steps.`,
      detailLines: changed.length ? changed : ["The session has been cancelled by the NexoraNeo team."]
    };
  }

  return {
    subject: `Session update: ${templateTitle}`,
    title: "Session details updated",
    body: `Your booked session ${templateTitle} has updated details.`,
    detailLines: changed.length ? changed : ["Please check your dashboard for the latest schedule and access details."]
  };
}

function didMeetingAccessChange(previous: SessionRow, current: SessionRow) {
  return (
    previous.delivery_mode !== current.delivery_mode ||
    (previous.meeting_provider ?? "") !== (current.meeting_provider ?? "") ||
    (previous.meeting_url ?? "") !== (current.meeting_url ?? "") ||
    (previous.host_meeting_url ?? "") !== (current.host_meeting_url ?? "") ||
    (previous.access_instructions ?? "") !== (current.access_instructions ?? "")
  );
}

function buildFacilitatorMeetingUpdateMessage(context: SessionOperationContext) {
  const hostLink = resolveHostJoinLink(context.session);
  const participantLink = resolveParticipantJoinLink(context.session);
  const provider = meetingProviderLabel(context.session.meeting_provider);
  const when = formatInTimeZone(context.session.start_time, context.session.timezone || "Australia/Melbourne");

  return {
    subject: `Facilitator update: meeting details for ${context.template.title}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;color:#14213d;">
        <h1 style="font-size:24px;margin:0 0 16px;">Meeting details updated</h1>
        <p style="margin:0 0 16px;line-height:1.7;">
          The meeting details for your assigned session <strong>${escapeHtml(context.template.title)}</strong> have been updated.
        </p>
        <div style="border:1px solid #d8dde8;border-radius:14px;padding:20px;background:#fbfaf7;line-height:1.7;">
          <p style="margin:0 0 8px;"><strong>Starts:</strong> ${escapeHtml(when)}</p>
          <p style="margin:0 0 8px;"><strong>Format:</strong> ${escapeHtml(context.session.delivery_mode.replaceAll("_", " "))}</p>
          <p style="margin:0 0 8px;"><strong>Provider:</strong> ${escapeHtml(provider)}</p>
          ${hostLink ? `<p style="margin:0 0 8px;"><strong>Host Link:</strong> <a href="${escapeHtml(hostLink)}" style="color:#b9924c;text-decoration:none;">Open meeting</a></p>` : ""}
          ${participantLink ? `<p style="margin:0 0 8px;"><strong>Participant Link:</strong> <a href="${escapeHtml(participantLink)}" style="color:#b9924c;text-decoration:none;">Open attendee link</a></p>` : ""}
          ${context.session.access_instructions ? `<p style="margin:0;"><strong>Instructions:</strong> ${escapeHtml(context.session.access_instructions)}</p>` : ""}
        </div>
      </div>
    `,
    text: [
      "Meeting details updated",
      "",
      `Session: ${context.template.title}`,
      `Starts: ${when}`,
      `Format: ${context.session.delivery_mode.replaceAll("_", " ")}`,
      `Provider: ${provider}`,
      hostLink ? `Host link: ${hostLink}` : "",
      participantLink ? `Participant link: ${participantLink}` : "",
      context.session.access_instructions ? `Instructions: ${context.session.access_instructions}` : ""
    ].filter(Boolean).join("\n")
  };
}

export async function sendSessionReminderEmails(sessionInstanceId: string, actorUserId: string | null, bookingIds?: string[]) {
  const context = await loadSessionOperationContext(sessionInstanceId);
  if (!context) return { sent: 0, skipped: 0 };

  const targets = bookingIds?.length
    ? context.attendees.filter((attendee) => bookingIds.includes(attendee.booking.id))
    : context.attendees;

  const admin = createAdminClient();
  let sent = 0;
  let skipped = 0;

  for (const attendee of targets) {
    const result = await sendEmail({
      to: attendee.user.email,
      from: emailSenders.bookings,
      subject: `Reminder: ${context.template.title}`,
      html: buildReminderHtml(context, attendee.user.full_name || "there"),
      text: buildReminderText(context, attendee.user.full_name || "there")
    });

    if (result.skipped) {
      skipped += 1;
      continue;
    }

    sent += 1;
    await admin.database.from("notifications").insert([{
      user_id: attendee.user.id,
      type: "session_reminder",
      title: "Session reminder",
      body: `${context.template.title} starts on ${formatInTimeZone(context.session.start_time, context.session.timezone || "Australia/Melbourne")}.`
    }]);
  }

  await admin.database.from("audit_logs").insert([{
    actor_user_id: actorUserId,
    action: "session.reminders_sent",
    entity_type: "session_instance",
    entity_id: context.session.id,
    metadata: {
      sent,
      skipped,
      bookingIds: bookingIds ?? null
    }
  }]);

  return { sent, skipped };
}

export async function notifySessionChange(previous: SessionRow, current: SessionRow, actorUserId: string | null) {
  const context = await loadSessionOperationContext(current.id);
  if (!context) return { sent: 0, skipped: 0, facilitatorNotified: false };
  const message = buildSessionUpdateMessage(previous, current, context.template.title);
  const admin = createAdminClient();
  let sent = 0;
  let skipped = 0;
  let facilitatorNotified = false;

  for (const attendee of context.attendees) {
    const joinLink = resolveParticipantJoinLink(current);
    const result = await sendEmail({
      to: attendee.user.email,
      from: emailSenders.bookings,
      subject: message.subject,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;color:#14213d;">
          <h1 style="font-size:24px;margin:0 0 16px;">${escapeHtml(message.title)}</h1>
          <p style="margin:0 0 16px;line-height:1.7;">${escapeHtml(message.body)}</p>
          <ul style="padding-left:20px;line-height:1.7;">
            ${message.detailLines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
          </ul>
          ${joinLink && current.status !== "cancelled" ? `<p style="margin:16px 0 0;"><a href="${escapeHtml(joinLink)}" style="color:#b9924c;text-decoration:none;">Open session link</a></p>` : ""}
          <p style="margin:16px 0 0;">Dashboard: <a href="${appUrl}/dashboard?tab=upcoming">${appUrl}/dashboard?tab=upcoming</a></p>
        </div>
      `,
      text: [
        message.title,
        "",
        message.body,
        ...message.detailLines,
        joinLink && current.status !== "cancelled" ? `Join link: ${joinLink}` : "",
        `Dashboard: ${appUrl}/dashboard?tab=upcoming`
      ].filter(Boolean).join("\n")
    });

    if (result.skipped) {
      skipped += 1;
      continue;
    }

    sent += 1;
    await admin.database.from("notifications").insert([{
      user_id: attendee.user.id,
      type: current.status === "cancelled" ? "session_cancelled" : "session_updated",
      title: message.title,
      body: message.body
    }]);
  }

  if (context.facilitator?.email && didMeetingAccessChange(previous, current)) {
    const facilitatorMessage = buildFacilitatorMeetingUpdateMessage(context);
    const result = await sendEmail({
      to: context.facilitator.email,
      from: emailSenders.bookings,
      subject: facilitatorMessage.subject,
      html: facilitatorMessage.html,
      text: facilitatorMessage.text
    });

    facilitatorNotified = !result.skipped;
  }

  await admin.database.from("audit_logs").insert([{
    actor_user_id: actorUserId,
    action: current.status === "cancelled" ? "session.cancellation_notified" : "session.update_notified",
    entity_type: "session_instance",
    entity_id: current.id,
    metadata: {
      sent,
      skipped,
      facilitatorNotified,
      previousStatus: previous.status,
      nextStatus: current.status
    }
  }]);

  return { sent, skipped, facilitatorNotified };
}

export function generateSessionCalendarIcs(context: SessionOperationContext, audience: "participant" | "facilitator") {
  const joinLink = audience === "facilitator"
    ? resolveHostJoinLink(context.session)
    : resolveParticipantJoinLink(context.session);
  const descriptionParts = [
    context.template.description,
    `Facilitator: ${context.facilitator?.name ?? "NexoraNeo"}`,
    `Format: ${context.session.delivery_mode.replaceAll("_", " ")}`,
    joinLink ? `Join link: ${joinLink}` : null,
    context.session.access_instructions || null
  ].filter(Boolean) as string[];
  const location = context.session.delivery_mode === "in_person"
    ? context.session.location || "Melbourne, Australia"
    : meetingProviderLabel(context.session.meeting_provider);

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NexoraNeo//Professional Development Sessions//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${context.session.id}@nexoraneo.com`,
    `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
    `DTSTART:${toIcsDate(context.session.start_time)}`,
    `DTEND:${toIcsDate(context.session.end_time)}`,
    `SUMMARY:${escapeIcs(context.template.title)}`,
    `DESCRIPTION:${escapeIcs(descriptionParts.join("\n"))}`,
    `LOCATION:${escapeIcs(location)}`,
    joinLink ? `URL:${escapeIcs(joinLink)}` : "",
    "END:VEVENT",
    "END:VCALENDAR"
  ].filter(Boolean).join("\r\n");
}

export function buildRosterCsv(context: SessionOperationContext) {
  const rows = [
    ["booking_id", "participant_name", "email", "status", "booked_at"],
    ...context.attendees.map((attendee) => [
      attendee.booking.id,
      attendee.user.full_name,
      attendee.user.email,
      attendee.booking.status,
      attendee.booking.booked_at
    ])
  ];

  return rows
    .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
}
