import { DashboardShell } from "@/components/dashboard/shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { AccountSettings } from "@/components/dashboard/account-settings";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/insforge";
import { formatDateTime } from "@/lib/utils";
import { meetingProviderLabel, resolveHostJoinLink, sessionAccessSummary } from "@/lib/session-operations";

export default async function FacilitatorDashboardPage({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string; error?: string }> }) {
  const params = await searchParams;
  const tab = normalizeTab(params.tab);
  const { profile } = await requireProfile(["facilitator", "admin"]);
  const client = createAdminClient();
  const { data: pendingEmailChange } = tab === "account"
    ? await client.database
        .from("email_change_requests")
        .select("new_email, expires_at")
        .eq("profile_id", profile.id)
        .is("consumed_at", null)
        .is("cancelled_at", null)
        .order("created_at", { ascending: false })
        .maybeSingle()
    : { data: null };
  const { data: facilitator } = await client.database.from("facilitators").select("*").eq("user_id", profile.id).maybeSingle();
  const { data: sessions } = facilitator
    ? await client.database
        .from("session_instances")
        .select("*")
        .eq("facilitator_id", facilitator.id)
        .order("start_time")
    : { data: [] };

  const sessionRows = sessions ?? [];
  const sessionIds = sessionRows.map((session: any) => session.id);
  const templateIds = [...new Set(sessionRows.map((session: any) => session.session_template_id))];

  const [{ data: templates }, { data: bookings }, { data: users }, { data: attendance }, { data: reviews }] = await Promise.all([
    templateIds.length ? client.database.from("session_templates").select("*").in("id", templateIds) : Promise.resolve({ data: [] }),
    sessionIds.length ? client.database.from("bookings").select("*").in("session_instance_id", sessionIds).order("booked_at", { ascending: false }) : Promise.resolve({ data: [] }),
    sessionIds.length ? client.database.from("profiles").select("*").order("full_name") : Promise.resolve({ data: [] }),
    sessionIds.length ? client.database.from("attendance_records").select("*").in("session_instance_id", sessionIds) : Promise.resolve({ data: [] }),
    sessionIds.length ? client.database.from("reviews").select("*").in("session_instance_id", sessionIds).order("created_at", { ascending: false }) : Promise.resolve({ data: [] })
  ]);

  const templateById = new Map((templates ?? []).map((template: any) => [template.id, template]));
  const userById = new Map((users ?? []).map((user: any) => [user.id, user]));
  const attendanceByBookingId = new Map((attendance ?? []).map((record: any) => [record.booking_id, record]));
  const reviewsBySessionId = new Map<string, any[]>();
  for (const review of reviews ?? []) {
    const list = reviewsBySessionId.get((review as any).session_instance_id) ?? [];
    list.push(review);
    reviewsBySessionId.set((review as any).session_instance_id, list);
  }

  return (
    <DashboardShell role="facilitator" title="Facilitator dashboard" activeTab={tab}>
      {params.saved ? <Notice tone="success">Changes saved.</Notice> : null}
      {params.error ? <Notice tone="error">{decodeURIComponent(params.error)}</Notice> : null}
      {tab === "account" ? <AccountSettings profile={profile} redirectTo="/facilitator?tab=account" saved={params.saved} error={params.error} pendingEmailChange={(pendingEmailChange ?? null) as { new_email: string; expires_at: string } | null} /> : null}
      {tab === "assigned" ? (
        <AssignedSessionsPanel sessions={sessionRows} templateById={templateById} bookings={bookings ?? []} attendanceByBookingId={attendanceByBookingId} />
      ) : null}
      {tab === "attendees" ? (
        <AttendeesPanel sessions={sessionRows} templateById={templateById} bookings={bookings ?? []} userById={userById} attendanceByBookingId={attendanceByBookingId} />
      ) : null}
      {tab === "attendance" ? (
        <AttendancePanel sessions={sessionRows} templateById={templateById} bookings={bookings ?? []} userById={userById} attendanceByBookingId={attendanceByBookingId} />
      ) : null}
      {tab === "feedback" ? (
        <FeedbackPanel sessions={sessionRows} templateById={templateById} userById={userById} reviewsBySessionId={reviewsBySessionId} />
      ) : null}
    </DashboardShell>
  );
}

function normalizeTab(tab?: string) {
  const allowed = ["assigned", "attendees", "attendance", "feedback", "account"];
  return allowed.includes(tab ?? "") ? tab! : "assigned";
}

function Notice({ tone, children }: { tone: "success" | "error"; children: React.ReactNode }) {
  return (
    <div className={`mb-4 rounded-md border px-3 py-2 text-sm ${tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>
      {children}
    </div>
  );
}

function AssignedSessionsPanel({
  sessions,
  templateById,
  bookings,
  attendanceByBookingId
}: {
  sessions: any[];
  templateById: Map<string, any>;
  bookings: any[];
  attendanceByBookingId: Map<string, any>;
}) {
  if (!sessions.length) {
    return <EmptyState title="No assigned sessions" body="Once a session is assigned to you, it will appear here." />;
  }

  return (
    <div className="grid gap-4">
      {sessions.map((session) => {
        const template = templateById.get(session.session_template_id);
        const sessionBookings = bookings.filter((booking) => booking.session_instance_id === session.id);
        const attended = sessionBookings.filter((booking) => attendanceByBookingId.get(booking.id)?.status === "attended").length;
        return (
          <Card key={session.id} className="bg-white">
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div>
                <CardTitle>{template?.title ?? "Assigned session"}</CardTitle>
                <p className="mt-2 text-sm text-muted-foreground">{formatDateTime(session.start_time)} · {session.delivery_mode.replace("_", " ")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {resolveHostJoinLink(session) ? (
                  <Button asChild size="sm">
                    <a href={resolveHostJoinLink(session)!} target="_blank" rel="noreferrer">Join session</a>
                  </Button>
                ) : null}
                <StatusBadge status={session.status} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex flex-wrap gap-2">
                <Badge>{meetingProviderLabel(session.meeting_provider)}</Badge>
                {session.location ? <Badge>{session.location}</Badge> : null}
                {session.access_instructions ? <Badge>Instructions ready</Badge> : null}
              </div>
              <p className="mb-4 text-sm text-muted-foreground">{sessionAccessSummary(session)}</p>
              <div className="grid gap-4 md:grid-cols-3">
              <Metric label="Bookings" value={sessionBookings.length} />
              <Metric label="Attendance marked" value={attended} />
              <Metric label="Outstanding" value={Math.max(sessionBookings.length - attended, 0)} />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function AttendeesPanel({
  sessions,
  templateById,
  bookings,
  userById,
  attendanceByBookingId
}: {
  sessions: any[];
  templateById: Map<string, any>;
  bookings: any[];
  userById: Map<string, any>;
  attendanceByBookingId: Map<string, any>;
}) {
  if (!sessions.length) {
    return <EmptyState title="No attendee lists yet" body="Assigned sessions with bookings will populate this view." />;
  }

  return (
    <div className="space-y-5">
      {sessions.map((session) => {
        const sessionBookings = bookings.filter((booking) => booking.session_instance_id === session.id);
        const template = templateById.get(session.session_template_id);
        return (
          <Card key={session.id} className="bg-white">
            <CardHeader>
              <CardTitle>{template?.title ?? "Session attendees"}</CardTitle>
              <p className="text-sm text-muted-foreground">{formatDateTime(session.start_time)}</p>
            </CardHeader>
            <CardContent>
              {!sessionBookings.length ? <EmptyState title="No attendees" body="Bookings will appear here after checkout is confirmed." /> : (
                <Table>
                  <THead><TR><TH>Participant</TH><TH>Email</TH><TH>Booking</TH><TH>Attendance</TH></TR></THead>
                  <TBody>
                    {sessionBookings.map((booking) => {
                      const user = userById.get(booking.user_id);
                      const attendance = attendanceByBookingId.get(booking.id);
                      return (
                        <TR key={booking.id}>
                          <TD>{user?.full_name ?? "Unknown user"}</TD>
                          <TD>{user?.email ?? "—"}</TD>
                          <TD><StatusBadge status={booking.status} /></TD>
                          <TD>{attendance ? <StatusBadge status={attendance.status} /> : <StatusBadge status="pending" label="Pending" />}</TD>
                        </TR>
                      );
                    })}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function AttendancePanel({
  sessions,
  templateById,
  bookings,
  userById,
  attendanceByBookingId
}: {
  sessions: any[];
  templateById: Map<string, any>;
  bookings: any[];
  userById: Map<string, any>;
  attendanceByBookingId: Map<string, any>;
}) {
  if (!sessions.length) {
    return <EmptyState title="No attendance tasks" body="Assigned sessions will appear here when attendee bookings are available." />;
  }

  return (
    <div className="space-y-5">
      {sessions.map((session) => {
        const template = templateById.get(session.session_template_id);
        const sessionBookings = bookings.filter((booking) => booking.session_instance_id === session.id && ["confirmed", "attended", "completed", "no_show"].includes(booking.status));
        return (
          <Card key={session.id} className="bg-white">
            <CardHeader>
              <CardTitle>{template?.title ?? "Attendance"}</CardTitle>
              <p className="text-sm text-muted-foreground">{formatDateTime(session.start_time)}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              {!sessionBookings.length ? <EmptyState title="No attendance records needed" body="Confirmed attendee bookings will appear here." /> : sessionBookings.map((booking) => {
                const user = userById.get(booking.user_id);
                const attendance = attendanceByBookingId.get(booking.id);
                return (
                  <form key={booking.id} action="/api/admin/attendance" method="post" className="rounded-lg border bg-background/40 p-4">
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <input type="hidden" name="redirectTo" value="/facilitator?tab=attendance" />
                    <div className="grid gap-4 md:grid-cols-[1.5fr_1fr_1fr_auto] md:items-end">
                      <div>
                        <p className="font-semibold text-primary">{user?.full_name ?? "Unknown participant"}</p>
                        <p className="text-sm text-muted-foreground">{user?.email ?? "—"}</p>
                      </div>
                      <label className="grid gap-2 text-sm font-medium text-primary">
                        Status
                        <select name="status" defaultValue={attendance?.status ?? (booking.status === "no_show" ? "no_show" : booking.status === "attended" || booking.status === "completed" ? "attended" : "attended")} className="h-10 rounded-md border bg-white px-3 text-sm">
                          <option value="attended">Attended</option>
                          <option value="partial">Partial</option>
                          <option value="no_show">No show</option>
                        </select>
                      </label>
                      <label className="grid gap-2 text-sm font-medium text-primary">
                        Notes
                        <input name="notes" defaultValue={attendance?.notes ?? ""} className="h-10 rounded-md border bg-white px-3 text-sm" />
                      </label>
                      <Button type="submit">Save</Button>
                    </div>
                  </form>
                );
              })}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function FeedbackPanel({
  sessions,
  templateById,
  userById,
  reviewsBySessionId
}: {
  sessions: any[];
  templateById: Map<string, any>;
  userById: Map<string, any>;
  reviewsBySessionId: Map<string, any[]>;
}) {
  const sessionsWithFeedback = sessions.filter((session) => (reviewsBySessionId.get(session.id) ?? []).length > 0);
  if (!sessionsWithFeedback.length) {
    return <EmptyState title="No feedback yet" body="Participant reviews will appear here after sessions collect feedback." />;
  }

  return (
    <div className="space-y-5">
      {sessionsWithFeedback.map((session) => (
        <Card key={session.id} className="bg-white">
          <CardHeader>
            <CardTitle>{templateById.get(session.session_template_id)?.title ?? "Feedback"}</CardTitle>
            <p className="text-sm text-muted-foreground">{formatDateTime(session.start_time)}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {(reviewsBySessionId.get(session.id) ?? []).map((review) => (
              <div key={review.id} className="rounded-lg border p-4">
                <div className="flex items-center justify-between gap-4">
                  <p className="font-semibold text-primary">{userById.get(review.user_id)?.full_name ?? "Anonymous participant"}</p>
                  <Badge>{review.rating}/5</Badge>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{review.comment || "No written comment left."}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-primary">{value}</p>
    </div>
  );
}
