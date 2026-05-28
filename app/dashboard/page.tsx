import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { AccountSettings } from "@/components/dashboard/account-settings";
import { DashboardShell } from "@/components/dashboard/shell";
import { requireProfile } from "@/lib/auth";
import { certificateDownloadHref } from "@/lib/certificates";
import { createAdminClient, createServerClient, getAccessToken } from "@/lib/insforge";
import { meetingProviderLabel, resolveParticipantJoinLink, sessionAccessSummary } from "@/lib/session-operations";
import { reconcilePendingStripeBookings } from "@/lib/stripe-reconcile";
import { formatDateTime } from "@/lib/utils";
import type { Booking, Notification, Review, SessionInstance, SessionTemplate } from "@/lib/types";

export default async function UserDashboardPage({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string; error?: string; booking?: string }> }) {
  const params = await searchParams;
  const tab = normalizeTab(params.tab);
  const { profile } = await requireProfile(["user", "facilitator", "admin"]);
  if (params.booking === "pending") {
    await reconcilePendingStripeBookings({ userId: profile.id, limit: 10 });
  }

  const client = createServerClient(await getAccessToken());
  const admin = createAdminClient();

  let bookings: Booking[] = [];
  let certificates: any[] = [];
  let payments: any[] = [];
  let notifications: Notification[] = [];
  let pendingEmailChange: { new_email: string; expires_at: string } | null = null;

  if (["overview", "bookings", "upcoming", "completed"].includes(tab)) {
    const { data } = await client.database.from("bookings").select("*").eq("user_id", profile.id);
    bookings = (data ?? []) as Booking[];
  }
  if (["overview", "certificates"].includes(tab)) {
    const { data } = await client.database.from("certificates").select("*").eq("user_id", profile.id);
    certificates = data ?? [];
  }
  if (["overview", "invoices"].includes(tab)) {
    const { data } = await client.database.from("payments").select("*").eq("user_id", profile.id);
    payments = data ?? [];
  }
  if (["overview", "notifications"].includes(tab)) {
    const { data } = await client.database.from("notifications").select("*").eq("user_id", profile.id).order("created_at", { ascending: false });
    notifications = (data ?? []) as Notification[];
  }
  if (tab === "profile") {
    const { data } = await admin.database
      .from("email_change_requests")
      .select("new_email, expires_at")
      .eq("profile_id", profile.id)
      .is("consumed_at", null)
      .is("cancelled_at", null)
      .order("created_at", { ascending: false })
      .maybeSingle();
    pendingEmailChange = (data ?? null) as { new_email: string; expires_at: string } | null;
  }

  const bookingSessionIds = [...new Set(bookings.map((booking) => booking.session_instance_id))];
  const { data: instances } = bookingSessionIds.length
    ? await admin.database.from("session_instances").select("*").in("id", bookingSessionIds)
    : { data: [] };
  const templateIds = [...new Set((instances ?? []).map((instance: any) => instance.session_template_id))];
  const { data: templates } = templateIds.length
    ? await admin.database.from("session_templates").select("*").in("id", templateIds)
    : { data: [] };

  const completedBookings = bookings.filter((booking) => ["attended", "completed"].includes(booking.status));
  const completedSessionIds = [...new Set(completedBookings.map((booking) => booking.session_instance_id))];
  const { data: reviews } = completedSessionIds.length && tab === "completed"
    ? await admin.database.from("reviews").select("*").eq("user_id", profile.id).in("session_instance_id", completedSessionIds)
    : { data: [] };

  const instanceById = new Map((instances ?? []).map((instance: any) => [instance.id, instance as SessionInstance]));
  const templateById = new Map((templates ?? []).map((template: any) => [template.id, template as SessionTemplate]));
  const reviewBySessionId = new Map((reviews ?? []).map((review: any) => [review.session_instance_id, review as Review]));

  const upcoming = bookings.filter((booking) => !["completed", "cancelled", "refunded"].includes(booking.status));
  const unreadNotifications = notifications.filter((notification) => !notification.read_at).length;

  return (
    <DashboardShell role="user" title={`Welcome, ${profile.full_name}`} activeTab={tab}>
      <DashboardNotice saved={params.saved} error={params.error} />
      {tab === "overview" ? <Overview bookings={bookings} certificates={certificates} payments={payments} unreadNotifications={unreadNotifications} /> : null}
      {tab === "bookings" ? <BookingsTable title="My bookings" bookings={bookings} instanceById={instanceById} templateById={templateById} empty="Book your first PD session from the catalog." /> : null}
      {tab === "upcoming" ? <BookingsTable title="Upcoming sessions" bookings={upcoming} instanceById={instanceById} templateById={templateById} empty="You do not have upcoming confirmed sessions yet." /> : null}
      {tab === "completed" ? <CompletedSessionsPanel bookings={completedBookings} instanceById={instanceById} templateById={templateById} reviewBySessionId={reviewBySessionId} /> : null}
      {tab === "notifications" ? <NotificationsPanel notifications={notifications} /> : null}
      {tab === "certificates" ? <CertificatesTable certificates={certificates} /> : null}
      {tab === "invoices" ? <PaymentsTable payments={payments} /> : null}
      {tab === "profile" ? <AccountSettings profile={profile} redirectTo="/dashboard?tab=profile" saved={params.saved} error={params.error} pendingEmailChange={pendingEmailChange} /> : null}
    </DashboardShell>
  );
}

function normalizeTab(tab?: string) {
  const allowed = ["overview", "bookings", "upcoming", "completed", "notifications", "certificates", "invoices", "profile"];
  return allowed.includes(tab ?? "") ? tab! : "overview";
}

function DashboardNotice({ saved, error }: { saved?: string; error?: string }) {
  if (saved) {
    const messages: Record<string, string> = {
      review: "Review saved.",
      notifications: "Notifications updated."
    };
    return <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{messages[saved] ?? "Changes saved."}</div>;
  }

  if (!error) return null;
  const messages: Record<string, string> = {
    review_not_eligible: "Only attended or completed bookings can be reviewed.",
    booking_not_found: "That booking could not be matched to your account."
  };
  return <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{messages[error] ?? decodeURIComponent(error)}</div>;
}

function Overview({
  bookings,
  certificates,
  payments,
  unreadNotifications
}: {
  bookings: Booking[];
  certificates: any[];
  payments: any[];
  unreadNotifications: number;
}) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          ["Bookings", bookings.length],
          ["Certificates", certificates.length],
          ["Payments", payments.length],
          ["Unread notifications", unreadNotifications]
        ].map(([label, value]) => (
          <Card key={label} className="bg-white"><CardHeader><CardTitle className="text-sm">{label}</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{value}</CardContent></Card>
        ))}
      </div>
      <div className="mt-6">
        <Card className="bg-white">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Next actions</CardTitle>
            <Button asChild variant="outline" size="sm"><a href="/dashboard?tab=completed">Leave feedback</a></Button>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <ActionHint title="Keep bookings moving" body="Paid bookings and upcoming sessions stay visible in your dashboard." />
            <ActionHint title="Leave a review" body="Completed sessions can now be rated and optionally shared on the homepage." />
            <ActionHint title="Stay on top of updates" body="Booking confirmations and future account notices appear in Notifications." />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function ActionHint({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border bg-background/40 p-4">
      <p className="font-semibold text-primary">{title}</p>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function BookingsTable({
  title,
  bookings,
  instanceById,
  templateById,
  empty
}: {
  title: string;
  bookings: Booking[];
  instanceById: Map<string, SessionInstance>;
  templateById: Map<string, SessionTemplate>;
  empty: string;
}) {
  return (
    <Card className="bg-white">
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        {!bookings.length ? <EmptyState title="Nothing here yet" body={empty} /> : (
          <Table>
            <THead><TR><TH>Session</TH><TH>Date</TH><TH>Status</TH><TH>Payment</TH><TH>Access</TH></TR></THead>
            <TBody>
              {bookings.map((booking) => {
                const instance = instanceById.get(booking.session_instance_id);
                const template = instance ? templateById.get(instance.session_template_id) : null;
                const joinLink = getParticipantJoinLink(instance, booking.status);
                return (
                  <TR key={booking.id}>
                    <TD>
                      <p className="font-semibold text-primary">{template?.title ?? "PD session"}</p>
                      <p className="text-sm text-muted-foreground">{instance?.delivery_mode?.replace("_", " ") ?? "Schedule pending"} · {meetingProviderLabel(instance?.meeting_provider)}</p>
                    </TD>
                    <TD>{instance ? formatDateTime(instance.start_time) : new Date(booking.booked_at).toLocaleDateString("en-AU")}</TD>
                    <TD><StatusBadge status={booking.status} /></TD>
                    <TD>{booking.currency?.toUpperCase()} {booking.price_paid}</TD>
                    <TD>
                      {joinLink ? (
                        <div className="flex flex-wrap gap-2">
                          <Button asChild size="sm">
                            <a href={joinLink} target="_blank" rel="noreferrer">Join session</a>
                          </Button>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">{getAccessLabel(instance, booking.status)}</span>
                      )}
                      {instance?.access_instructions ? <p className="mt-2 text-xs text-muted-foreground">{sessionAccessSummary(instance)}</p> : null}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function getParticipantJoinLink(instance: SessionInstance | undefined, bookingStatus: Booking["status"]) {
  if (!resolveParticipantJoinLink(instance)) return null;
  if (!["confirmed", "attended", "completed"].includes(bookingStatus)) return null;
  return resolveParticipantJoinLink(instance);
}

function getAccessLabel(instance: SessionInstance | undefined, bookingStatus: Booking["status"]) {
  if (!instance) return "TBA";
  if (instance.delivery_mode === "in_person") return "In person";
  if (!instance.meeting_url) return "Link pending";
  if (bookingStatus === "pending_payment") return "Pay to unlock";
  if (["cancelled", "refunded", "no_show"].includes(bookingStatus)) return "Unavailable";
  return "Join available";
}

function CompletedSessionsPanel({
  bookings,
  instanceById,
  templateById,
  reviewBySessionId
}: {
  bookings: Booking[];
  instanceById: Map<string, SessionInstance>;
  templateById: Map<string, SessionTemplate>;
  reviewBySessionId: Map<string, Review>;
}) {
  if (!bookings.length) {
    return <EmptyState title="No completed sessions yet" body="Completed sessions appear after attendance is marked." />;
  }

  return (
    <div className="space-y-5">
      {bookings.map((booking) => {
        const instance = instanceById.get(booking.session_instance_id);
        const template = instance ? templateById.get(instance.session_template_id) : null;
        const review = reviewBySessionId.get(booking.session_instance_id);
        return (
          <Card key={booking.id} className="bg-white">
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div>
                <CardTitle>{template?.title ?? "Completed session"}</CardTitle>
                <p className="mt-2 text-sm text-muted-foreground">
                  {instance ? formatDateTime(instance.start_time) : "Session date unavailable"} · {instance?.delivery_mode?.replace("_", " ") ?? "PD session"}
                </p>
              </div>
              <StatusBadge status={booking.status} />
            </CardHeader>
            <CardContent>
              <form action="/api/reviews" method="post" className="grid gap-4 lg:grid-cols-[0.75fr_1.25fr]">
                <input type="hidden" name="bookingId" value={booking.id} />
                <input type="hidden" name="sessionInstanceId" value={booking.session_instance_id} />
                <input type="hidden" name="redirectTo" value="/dashboard?tab=completed" />
                <div className="rounded-lg border bg-background/40 p-4">
                  <p className="text-sm font-semibold text-primary">Your review</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {review ? "Update your rating or decide whether it should appear publicly on the homepage." : "Rate the session and leave feedback for the facilitator."}
                  </p>
                  <label className="mt-4 grid gap-2 text-sm font-medium text-primary">
                    Rating
                    <select name="rating" defaultValue={String(review?.rating ?? 5)} className="h-10 rounded-md border bg-white px-3 text-sm">
                      {[5, 4, 3, 2, 1].map((value) => (
                        <option key={value} value={value}>{value} / 5</option>
                      ))}
                    </select>
                  </label>
                  <label className="mt-4 flex items-center gap-2 text-sm text-primary">
                    <input type="checkbox" name="makePublic" defaultChecked={review?.is_public ?? false} className="h-4 w-4 rounded border-input" />
                    Share this review publicly on the homepage
                  </label>
                </div>
                <div className="rounded-lg border bg-background/40 p-4">
                  <label className="grid gap-2 text-sm font-medium text-primary">
                    Comments
                    <textarea
                      name="comment"
                      defaultValue={review?.comment ?? ""}
                      placeholder="What was useful, practical, or worth improving?"
                      className="min-h-32 rounded-md border border-input bg-white px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </label>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-muted-foreground">
                      Public reviews need at least 12 characters of written feedback.
                    </p>
                    <Button type="submit">{review ? "Update review" : "Save review"}</Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function NotificationsPanel({ notifications }: { notifications: Notification[] }) {
  const unreadNotifications = notifications.filter((notification) => !notification.read_at);

  return (
    <Card className="bg-white">
      <CardHeader className="flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Notifications</CardTitle>
          <p className="mt-2 text-sm text-muted-foreground">Booking confirmations and account updates appear here.</p>
        </div>
        {unreadNotifications.length ? (
          <form action="/api/notifications/read" method="post">
            <input type="hidden" name="markAll" value="true" />
            <input type="hidden" name="redirectTo" value="/dashboard?tab=notifications" />
            <Button type="submit" variant="outline" size="sm">Mark all as read</Button>
          </form>
        ) : null}
      </CardHeader>
      <CardContent>
        {!notifications.length ? <EmptyState title="No notifications yet" body="Updates will appear here after bookings and certificates change." /> : (
          <div className="space-y-3">
            {notifications.map((notification) => (
              <div key={notification.id} className="rounded-lg border bg-background/40 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-primary">{notification.title}</p>
                      <StatusBadge status={notification.read_at ? "read" : "unread"} label={notification.read_at ? "Read" : "Unread"} />
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{notification.body}</p>
                    <p className="mt-3 text-xs text-muted-foreground">{new Date(notification.created_at).toLocaleString("en-AU")}</p>
                  </div>
                  {!notification.read_at ? (
                    <form action="/api/notifications/read" method="post">
                      <input type="hidden" name="notificationId" value={notification.id} />
                      <input type="hidden" name="redirectTo" value="/dashboard?tab=notifications" />
                      <Button type="submit" variant="outline" size="sm">Mark as read</Button>
                    </form>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function CertificatesTable({ certificates }: { certificates: any[] }) {
  return (
    <Card className="bg-white"><CardHeader><CardTitle>Certificates</CardTitle></CardHeader><CardContent>
      {!certificates.length ? <EmptyState title="No certificates yet" body="Certificates appear after paid attendance is confirmed and issued." /> : (
        <Table><THead><TR><TH>Number</TH><TH>Status</TH><TH>Issued</TH><TH>Download</TH></TR></THead><TBody>{certificates.map((certificate) => <TR key={certificate.id}><TD>{certificate.certificate_number}</TD><TD><StatusBadge status={certificate.status} /></TD><TD>{new Date(certificate.issued_at).toLocaleDateString("en-AU")}</TD><TD>{(certificate.pdf_key || certificate.pdf_url) ? <a className="font-semibold text-primary underline" href={certificateDownloadHref(certificate.id)}>PDF</a> : "Pending"}</TD></TR>)}</TBody></Table>
      )}
    </CardContent></Card>
  );
}

function PaymentsTable({ payments }: { payments: any[] }) {
  return (
    <Card className="bg-white"><CardHeader><CardTitle>Invoices and payments</CardTitle></CardHeader><CardContent>
      {!payments.length ? <EmptyState title="No payments yet" body="Paid bookings will appear here." /> : (
        <Table><THead><TR><TH>Status</TH><TH>Amount</TH><TH>Provider ID</TH><TH>Date</TH></TR></THead><TBody>{payments.map((payment) => <TR key={payment.id}><TD><StatusBadge status={payment.status} /></TD><TD>{payment.currency?.toUpperCase()} {payment.amount}</TD><TD>{payment.provider_payment_id}</TD><TD>{new Date(payment.created_at).toLocaleDateString("en-AU")}</TD></TR>)}</TBody></Table>
      )}
    </CardContent></Card>
  );
}
