import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { issueCertificateForBooking } from "@/lib/certificate-service";
import { createAdminClient } from "@/lib/insforge";
import { attendanceSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["facilitator", "admin"]);
  const isFormPost = request.headers.get("content-type")?.includes("form") ?? false;
  const payload = isFormPost
    ? Object.fromEntries(await request.formData())
    : await request.json();
  const redirectTarget = isFormPost ? String((payload as Record<string, unknown>).redirectTo ?? "/facilitator?tab=attendance") : "/facilitator?tab=attendance";
  const parsed = attendanceSchema.safeParse(payload);
  if (!parsed.success) {
    return isFormPost
      ? NextResponse.redirect(new URL(`${redirectTarget}${redirectTarget.includes("?") ? "&" : "?"}error=invalid_attendance`, request.url), 303)
      : NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: booking } = await admin.database.from("bookings").select("*").eq("id", parsed.data.bookingId).single();
  if (!booking) {
    return isFormPost
      ? NextResponse.redirect(new URL(`${redirectTarget}${redirectTarget.includes("?") ? "&" : "?"}error=booking_not_found`, request.url), 303)
      : NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (profile.role === "facilitator") {
    const [{ data: facilitator }, { data: instance }] = await Promise.all([
      admin.database.from("facilitators").select("*").eq("user_id", profile.id).maybeSingle(),
      admin.database.from("session_instances").select("*").eq("id", booking.session_instance_id).maybeSingle()
    ]);
    if (!facilitator || !instance || instance.facilitator_id !== facilitator.id) {
      return isFormPost
        ? NextResponse.redirect(new URL(`${redirectTarget}${redirectTarget.includes("?") ? "&" : "?"}error=unauthorized`, request.url), 303)
        : NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
  }

  const { data: existing } = await admin.database
    .from("attendance_records")
    .select("id, status, notes, marked_by, marked_at")
    .eq("booking_id", booking.id)
    .maybeSingle();

  const attendancePayload = {
    booking_id: booking.id,
    user_id: booking.user_id,
    session_instance_id: booking.session_instance_id,
    marked_by: profile.id,
    status: parsed.data.status,
    notes: parsed.data.notes ?? null
  };

  const { error } = existing
    ? await admin.database.from("attendance_records").update(attendancePayload).eq("id", existing.id)
    : await admin.database.from("attendance_records").insert([attendancePayload]);

  if (error) {
    return isFormPost
      ? NextResponse.redirect(new URL(`${redirectTarget}${redirectTarget.includes("?") ? "&" : "?"}error=${encodeURIComponent(error.message)}`, request.url), 303)
      : NextResponse.json({ error: error.message }, { status: 400 });
  }

  const bookingStatus = parsed.data.status === "attended"
    ? "attended"
    : parsed.data.status === "no_show"
      ? "no_show"
      : "confirmed";
  await admin.database.from("bookings").update({ status: bookingStatus }).eq("id", booking.id);
  await admin.database.from("audit_logs").insert([{
    actor_user_id: profile.id,
    action: "attendance.marked",
    entity_type: "booking",
    entity_id: booking.id,
    metadata: {
      ...parsed.data,
      markedBy: profile.id,
      previousStatus: existing?.status ?? null,
      previousNotes: existing?.notes ?? null,
      previousMarkedBy: existing?.marked_by ?? null,
      previousMarkedAt: existing?.marked_at ?? null,
      nextStatus: parsed.data.status
    }
  }]);

  if (parsed.data.status === "attended") {
    await issueCertificateForBooking(booking.id, profile.id);
  }

  if (isFormPost) {
    return NextResponse.redirect(new URL(`${redirectTarget}${redirectTarget.includes("?") ? "&" : "?"}saved=1`, request.url), 303);
  }

  return NextResponse.json({ ok: true });
}
