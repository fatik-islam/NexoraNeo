import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/insforge";

export async function GET(request: NextRequest) {
  await requireProfile(["admin"]);
  const type = request.nextUrl.searchParams.get("type") ?? "bookings";
  const client = createAdminClient();

  if (type === "attendance") {
    const { data } = await client.database.from("attendance_records").select("*").order("marked_at", { ascending: false });
    return csvResponse(
      "nexora-attendance.csv",
      ["id", "booking_id", "user_id", "session_instance_id", "status", "notes", "marked_at"],
      data ?? []
    );
  }

  if (type === "payments") {
    const { data } = await client.database.from("payments").select("*").order("created_at", { ascending: false });
    return csvResponse(
      "nexora-payments.csv",
      ["id", "booking_id", "user_id", "status", "amount", "currency", "provider_payment_id", "created_at"],
      data ?? []
    );
  }

  if (type === "users") {
    const { data } = await client.database.from("profiles").select("*").order("created_at", { ascending: false });
    return csvResponse(
      "nexora-users.csv",
      ["id", "full_name", "email", "role", "created_at", "updated_at"],
      data ?? []
    );
  }

  if (type === "sessions") {
    const { data } = await client.database.from("session_instances").select("*").order("start_time", { ascending: false });
    return csvResponse(
      "nexora-session-instances.csv",
      ["id", "session_template_id", "facilitator_id", "start_time", "end_time", "timezone", "delivery_mode", "meeting_provider", "meeting_url", "host_meeting_url", "location", "status"],
      data ?? []
    );
  }

  if (type === "certificates") {
    const { data } = await client.database.from("certificates").select("*").order("issued_at", { ascending: false });
    return csvResponse(
      "nexora-certificates.csv",
      ["id", "user_id", "booking_id", "certificate_number", "status", "verification_code", "issued_at", "revoked_at"],
      data ?? []
    );
  }

  const { data } = await client.database.from("bookings").select("*").order("booked_at", { ascending: false });
  return csvResponse(
    "nexora-bookings.csv",
    ["id", "user_id", "session_instance_id", "status", "price_paid", "currency", "stripe_checkout_session_id", "stripe_payment_intent_id", "booked_at"],
    data ?? []
  );
}

function csvResponse(filename: string, columns: string[], rows: any[]) {
  const csv = [
    columns.join(","),
    ...rows.map((row: any) => columns.map((column) => csvCell(row[column])).join(","))
  ].join("\n");

  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename=${filename}`
    }
  });
}

function csvCell(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}
