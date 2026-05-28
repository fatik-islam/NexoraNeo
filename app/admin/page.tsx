import Link from "next/link";
import { AvatarUploadField } from "@/components/admin/avatar-upload-field";
import { DashboardShell } from "@/components/dashboard/shell";
import { AccountSettings } from "@/components/dashboard/account-settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requireProfile } from "@/lib/auth";
import { certificateDownloadHref } from "@/lib/certificates";
import { getAdminMetrics } from "@/lib/data";
import { createAdminClient } from "@/lib/insforge";
import { serializeAboutItems, serializeFaqItems, serializeFocusItems, serializeLineItems, serializeOfferTracks, siteContentDefaults } from "@/lib/site-content";
import { formatDateTime, money } from "@/lib/utils";
import { meetingProviderLabel, resolveHostJoinLink, sessionAccessSummary } from "@/lib/session-operations";
import type { SiteContentRecord } from "@/lib/types";

type AdminSearchParams = {
  tab?: string;
  saved?: string;
  error?: string;
  q?: string;
  filter?: string;
  page?: string;
};

const PAGE_SIZE = 8;

export default async function AdminDashboardPage({
  searchParams
}: {
  searchParams: Promise<AdminSearchParams>;
}) {
  const params = await searchParams;
  const tab = normalizeTab(params.tab);
  const page = parsePage(params.page);
  const query = (params.q ?? "").trim();
  const filter = (params.filter ?? "").trim();

  const { profile } = await requireProfile(["admin"]);
  const client = createAdminClient();
  const canEdit = profile.role === "admin";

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

  const metrics = tab === "overview" ? await getAdminMetrics() : null;

  const [
    templatesResult,
    categoriesResult,
    instancesResult,
    facilitatorsResult,
    usersResult,
    bookingsResult,
    reviewsResult,
    attendanceResult,
    certificatesResult,
    paymentsResult,
    auditLogsResult,
    notificationsResult,
    siteContentResult
  ] = await Promise.all([
    ["overview", "session-templates", "scheduled-sessions", "bookings", "reviews", "certificates", "payments", "attendance", "investigations"].includes(tab)
      ? client.database.from("session_templates").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    ["session-templates"].includes(tab)
      ? client.database.from("session_categories").select("*").order("name", { ascending: true })
      : Promise.resolve({ data: [] }),
    ["overview", "scheduled-sessions", "bookings", "reviews", "certificates", "payments", "attendance", "investigations"].includes(tab)
      ? client.database.from("session_instances").select("*").order("start_time", { ascending: false })
      : Promise.resolve({ data: [] }),
    ["scheduled-sessions", "facilitators", "investigations"].includes(tab)
      ? client.database.from("facilitators").select("*").order("name", { ascending: true })
      : Promise.resolve({ data: [] }),
    ["overview", "users", "facilitators", "bookings", "reviews", "certificates", "payments", "attendance", "investigations"].includes(tab)
      ? client.database.from("profiles").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    ["overview", "bookings", "certificates", "payments", "attendance", "investigations"].includes(tab)
      ? client.database.from("bookings").select("*").order("booked_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    tab === "reviews"
      ? client.database.from("reviews").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    ["overview", "attendance", "bookings", "certificates", "investigations"].includes(tab)
      ? client.database.from("attendance_records").select("*").order("marked_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    ["overview", "certificates", "investigations"].includes(tab)
      ? client.database.from("certificates").select("*").order("issued_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    ["overview", "payments", "bookings", "investigations"].includes(tab)
      ? client.database.from("payments").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    ["audit-logs", "investigations"].includes(tab)
      ? client.database.from("audit_logs").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    tab === "investigations"
      ? client.database.from("notifications").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    tab === "content"
      ? client.database.from("site_content").select("*").order("content_key", { ascending: true })
      : Promise.resolve({ data: [] })
  ]);

  const templates = templatesResult.data ?? [];
  const categories = categoriesResult.data ?? [];
  const instances = instancesResult.data ?? [];
  const facilitators = facilitatorsResult.data ?? [];
  const users = usersResult.data ?? [];
  const bookings = bookingsResult.data ?? [];
  const reviews = reviewsResult.data ?? [];
  const attendance = attendanceResult.data ?? [];
  const certificates = certificatesResult.data ?? [];
  const payments = paymentsResult.data ?? [];
  const auditLogs = auditLogsResult.data ?? [];
  const notifications = notificationsResult.data ?? [];
  const siteContentRows = (siteContentResult.data ?? []) as SiteContentRecord[];

  const userById = new Map(users.map((row: any) => [row.id, row]));
  const templateById = new Map(templates.map((row: any) => [row.id, row]));
  const instanceById = new Map(instances.map((row: any) => [row.id, row]));
  const facilitatorById = new Map(facilitators.map((row: any) => [row.id, row]));
  const attendanceByBookingId = new Map(attendance.map((row: any) => [row.booking_id, row]));
  const certificateByBookingId = new Map(certificates.map((row: any) => [row.booking_id, row]));
  const paymentByBookingId = new Map<string, any>();
  const paymentsByBookingId = new Map<string, any[]>();
  for (const payment of payments) {
    if ((payment as any).booking_id && !paymentByBookingId.has((payment as any).booking_id)) {
      paymentByBookingId.set((payment as any).booking_id, payment);
    }
    if ((payment as any).booking_id) {
      const rows = paymentsByBookingId.get((payment as any).booking_id) ?? [];
      rows.push(payment);
      paymentsByBookingId.set((payment as any).booking_id, rows);
    }
  }
  const pendingAttendance = metrics
    ? metrics.instances.filter((instance: any) => instance.status === "completed").length - metrics.attendance.length
    : 0;

  return (
    <DashboardShell role={profile.role} title="Admin dashboard" activeTab={tab}>
      {tab !== "account" ? <ManagementNotice saved={params.saved} error={params.error} /> : null}

      {tab === "overview" && metrics ? (
        <Overview
          metrics={metrics}
          pendingAttendance={pendingAttendance}
          bookings={bookings.slice(0, 10)}
          userById={userById}
          instanceById={instanceById}
          templateById={templateById}
          attendanceByBookingId={attendanceByBookingId}
          certificateByBookingId={certificateByBookingId}
          paymentByBookingId={paymentByBookingId}
        />
      ) : null}

      {tab === "session-templates" ? (
        <SessionTemplatesEditor rows={templates} categories={categories} canEdit={canEdit} query={query} filter={filter} page={page} />
      ) : null}

      {tab === "scheduled-sessions" ? (
        <SessionInstancesEditor
          rows={instances}
          templates={templates}
          facilitators={facilitators}
          canEdit={canEdit}
          query={query}
          filter={filter}
          page={page}
        />
      ) : null}

      {tab === "bookings" ? (
        <BookingsTable
          bookings={bookings}
          userById={userById}
          instanceById={instanceById}
          templateById={templateById}
          attendanceByBookingId={attendanceByBookingId}
          certificateByBookingId={certificateByBookingId}
          paymentByBookingId={paymentByBookingId}
          query={query}
          filter={filter}
          page={page}
        />
      ) : null}

      {tab === "reviews" ? (
        <ReviewsPanel
          reviews={reviews}
          userById={userById}
          instanceById={instanceById}
          templateById={templateById}
          query={query}
          filter={filter}
          page={page}
        />
      ) : null}

      {tab === "users" ? (
        <UsersPanel
          users={users}
          query={query}
          filter={filter}
          page={page}
        />
      ) : null}

      {tab === "facilitators" ? (
        <FacilitatorsEditor rows={facilitators} users={users} canEdit={canEdit} query={query} filter={filter} page={page} />
      ) : null}

      {tab === "attendance" ? (
        <AttendancePanel
          rows={attendance}
          bookings={bookings}
          userById={userById}
          instanceById={instanceById}
          templateById={templateById}
          query={query}
          filter={filter}
          page={page}
        />
      ) : null}

      {tab === "certificates" ? (
        <CertificatesPanel
          bookings={bookings}
          certificates={certificates}
          attendanceByBookingId={attendanceByBookingId}
          userById={userById}
          instanceById={instanceById}
          templateById={templateById}
          query={query}
          filter={filter}
          page={page}
        />
      ) : null}

      {tab === "payments" ? (
        <PaymentsPanel
          payments={payments}
          bookings={bookings}
          userById={userById}
          instanceById={instanceById}
          templateById={templateById}
          query={query}
          filter={filter}
          page={page}
        />
      ) : null}

      {tab === "investigations" ? (
        <InvestigationsPanel
          bookings={bookings}
          userById={userById}
          instanceById={instanceById}
          templateById={templateById}
          facilitatorById={facilitatorById}
          attendanceByBookingId={attendanceByBookingId}
          certificateByBookingId={certificateByBookingId}
          paymentsByBookingId={paymentsByBookingId}
          auditLogs={auditLogs}
          notifications={notifications}
          query={query}
          filter={filter}
          page={page}
        />
      ) : null}

      {tab === "content" ? <ContentEditor rows={siteContentRows} /> : null}
      {tab === "reports" ? <ReportsPanel /> : null}
      {tab === "audit-logs" ? <AuditLogsPanel rows={auditLogs} query={query} page={page} /> : null}

      {tab === "account" ? (
        <AccountSettings
          profile={profile}
          redirectTo="/admin?tab=account"
          saved={params.saved}
          error={params.error}
          pendingEmailChange={(pendingEmailChange ?? null) as { new_email: string; expires_at: string } | null}
        />
      ) : null}
    </DashboardShell>
  );
}

function normalizeTab(tab?: string) {
  const allowed = [
    "overview",
    "session-templates",
    "scheduled-sessions",
    "bookings",
    "reviews",
    "users",
    "facilitators",
    "attendance",
    "certificates",
    "payments",
    "investigations",
    "content",
    "reports",
    "audit-logs",
    "account"
  ];
  return allowed.includes(tab ?? "") ? tab! : "overview";
}

function parsePage(value?: string) {
  const parsed = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function ManagementNotice({ saved, error }: { saved?: string; error?: string }) {
  if (saved) {
    const messages: Record<string, string> = {
      content: "Content updated.",
      "auth-branding": "Auth email branding synced.",
      "bulk-certificates": "Certificates issued for the selected bookings where eligible.",
      "bulk-revoke": "Selected certificates were revoked.",
      refund: "Refund request sent to Stripe.",
      attendance: "Attendance updated.",
      certificate: "Certificate action completed.",
      "review-hidden": "Review hidden from the homepage.",
      "review-public": "Review made public on the homepage.",
      "review-deleted": "Review deleted."
    };
    return <Notice tone="success">{messages[saved] ?? "Changes saved."}</Notice>;
  }
  if (!error) return null;

  const messages: Record<string, string> = {
    "facilitator-account-not-found": "No signed-up account was found for that facilitator email.",
    "link_facilitator_first": "Create or link the facilitator profile before changing that user to the facilitator role.",
    "admin_role_locked": "The single admin account cannot be changed from this screen.",
    "single_admin_only": "Only one admin account is allowed.",
    "not_refundable": "That booking cannot be refunded from Stripe.",
    "certificate_not_eligible": "That booking is not yet eligible for certificate issue.",
    "payments_unavailable": "Stripe is not available right now.",
    select_bookings: "Select at least one booking first.",
    select_certificates: "Select at least one certificate first.",
    content_validation: "Complete the required content fields before saving.",
    review_not_found: "That review could not be found.",
    invalid_review_action: "That review action was not valid.",
    "session-template-has-scheduled-sessions": "This session template still has scheduled sessions. Move those sessions to Coming Soon, cancel them, or delete unbooked instances first.",
    "session-instance-has-bookings": "This scheduled session already has bookings. Set its availability to Coming Soon or change its status instead of deleting it."
  };

  return <Notice tone="error">{messages[error] ?? decodeURIComponent(error)}</Notice>;
}

function Notice({ tone, children }: { tone: "success" | "error"; children: React.ReactNode }) {
  return (
    <div className={`mb-4 rounded-md border px-3 py-2 text-sm ${tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>
      {children}
    </div>
  );
}

function buildTabHref(tab: string, options: { query?: string; filter?: string; page?: number }) {
  const search = new URLSearchParams({ tab });
  if (options.query) search.set("q", options.query);
  if (options.filter) search.set("filter", options.filter);
  if (options.page && options.page > 1) search.set("page", String(options.page));
  return `/admin?${search.toString()}`;
}

function matchesQuery(value: string, query: string) {
  return value.toLowerCase().includes(query.toLowerCase());
}

function paginate<T>(rows: T[], page: number) {
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  return {
    rows: rows.slice(start, start + PAGE_SIZE),
    totalPages,
    currentPage
  };
}

function FilterToolbar({
  tab,
  query,
  filter,
  placeholder,
  options
}: {
  tab: string;
  query: string;
  filter: string;
  placeholder: string;
  options?: Array<[string, string]>;
}) {
  return (
    <form action="/admin" method="get" className="mb-4 grid gap-3 md:grid-cols-[1fr_220px_auto]">
      <input type="hidden" name="tab" value={tab} />
      <Input name="q" defaultValue={query} placeholder={placeholder} />
      {options?.length ? (
        <select name="filter" defaultValue={filter} className="h-10 rounded-md border bg-white px-3 text-sm">
          <option value="">All</option>
          {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      ) : (
        <input type="hidden" name="filter" value="" />
      )}
      <Button type="submit" variant="outline">Apply</Button>
    </form>
  );
}

function PaginationBar({
  tab,
  page,
  totalPages,
  query,
  filter
}: {
  tab: string;
  page: number;
  totalPages: number;
  query: string;
  filter: string;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">Page {page} of {totalPages}</p>
      <div className="flex gap-2">
        {page <= 1 ? <Button variant="outline" size="sm" disabled>Previous</Button> : <Button asChild variant="outline" size="sm"><Link href={buildTabHref(tab, { query, filter, page: page - 1 })}>Previous</Link></Button>}
        {page >= totalPages ? <Button variant="outline" size="sm" disabled>Next</Button> : <Button asChild variant="outline" size="sm"><Link href={buildTabHref(tab, { query, filter, page: page + 1 })}>Next</Link></Button>}
      </div>
    </div>
  );
}

function Overview({
  metrics,
  pendingAttendance,
  bookings,
  userById,
  instanceById,
  templateById,
  attendanceByBookingId,
  certificateByBookingId,
  paymentByBookingId
}: {
  metrics: any;
  pendingAttendance: number;
  bookings: any[];
  userById: Map<string, any>;
  instanceById: Map<string, any>;
  templateById: Map<string, any>;
  attendanceByBookingId: Map<string, any>;
  certificateByBookingId: Map<string, any>;
  paymentByBookingId: Map<string, any>;
}) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Revenue this month", money(metrics.revenue)],
          ["Bookings this week", metrics.bookingsThisWeek],
          ["Upcoming sessions", metrics.instances.filter((row: any) => row.status === "published").length],
          ["Pending attendance", Math.max(pendingAttendance, 0)],
          ["Pending certificates", Math.max(metrics.attendance.length - metrics.certificates.length, 0)],
          ["Cancelled sessions", metrics.instances.filter((row: any) => row.status === "cancelled").length]
        ].map(([label, value]) => (
          <Card key={label} className="bg-white">
            <CardHeader><CardTitle className="text-sm">{label}</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{value}</CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-6">
        <BookingsTable
          title="Recent bookings"
          bookings={bookings}
          userById={userById}
          instanceById={instanceById}
          templateById={templateById}
          attendanceByBookingId={attendanceByBookingId}
          certificateByBookingId={certificateByBookingId}
          paymentByBookingId={paymentByBookingId}
          query=""
          filter=""
          page={1}
          compact
        />
      </div>
    </>
  );
}

function SessionTemplatesEditor({
  rows,
  categories,
  canEdit,
  query,
  filter,
  page
}: {
  rows: any[];
  categories: any[];
  canEdit: boolean;
  query: string;
  filter: string;
  page: number;
}) {
  const filtered = rows.filter((row) => {
    if (query && !matchesQuery(`${row.title} ${row.slug} ${row.description}`, query)) return false;
    if (filter && row.status !== filter) return false;
    return true;
  });
  const paged = paginate(filtered, page);

  return (
    <div className="space-y-5">
      {canEdit ? (
        <CreatePanel title="Create session template">
          <RecordForm table="session_templates" action="create" tab="session-templates">
            <Field name="title" label="Title" required />
            <Field name="slug" label="Slug" required />
            <SelectField name="category_id" label="Category" options={categories.map((c: any) => [c.id, c.name])} required />
            <TextAreaField name="description" label="Description" required />
            <Field name="learning_objectives" label="Learning objectives" placeholder="Comma separated" />
            <Field name="duration_minutes" label="Duration minutes" type="number" required />
            <Field name="pd_hours" label="PD hours" type="number" step="0.1" required />
            <Field name="base_price" label="Base price" type="number" step="0.01" required />
            <Field name="delivery_modes" label="Delivery modes" defaultValue="online,in_person,hybrid" />
            <SelectField name="certificate_eligible" label="Certificate eligible" options={[["true", "Yes"], ["false", "No"]]} defaultValue="true" />
            <SelectField name="status" label="Status" options={[["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]]} defaultValue="draft" />
          </RecordForm>
        </CreatePanel>
      ) : null}

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Session templates</CardTitle>
          <p className="text-sm text-muted-foreground">Search, filter, and open records only when you need to edit them.</p>
        </CardHeader>
        <CardContent>
          <FilterToolbar tab="session-templates" query={query} filter={filter} placeholder="Search title, slug, or description" options={[["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]]} />
          {!paged.rows.length ? <EmptyState title="No templates found" body="Adjust the filters or add a new session template." /> : (
            <div className="space-y-3">
              {paged.rows.map((row: any) => (
                <RecordForm key={row.id} table="session_templates" action="update" id={row.id} tab="session-templates" title={row.title}>
                  <Field name="title" label="Title" defaultValue={row.title} />
                  <Field name="slug" label="Slug" defaultValue={row.slug} />
                  <SelectField name="category_id" label="Category" options={categories.map((c: any) => [c.id, c.name])} defaultValue={row.category_id} />
                  <TextAreaField name="description" label="Description" defaultValue={row.description} />
                  <Field name="learning_objectives" label="Learning objectives" defaultValue={(row.learning_objectives ?? []).join(", ")} />
                  <Field name="duration_minutes" label="Duration minutes" type="number" defaultValue={row.duration_minutes} />
                  <Field name="pd_hours" label="PD hours" type="number" step="0.1" defaultValue={row.pd_hours} />
                  <Field name="base_price" label="Base price" type="number" step="0.01" defaultValue={row.base_price} />
                  <Field name="delivery_modes" label="Delivery modes" defaultValue={(row.delivery_modes ?? []).join(", ")} />
                  <SelectField name="certificate_eligible" label="Certificate eligible" options={[["true", "Yes"], ["false", "No"]]} defaultValue={String(row.certificate_eligible)} />
                  <SelectField name="status" label="Status" options={[["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]]} defaultValue={row.status} />
                </RecordForm>
              ))}
            </div>
          )}
          <PaginationBar tab="session-templates" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
        </CardContent>
      </Card>
    </div>
  );
}

function SessionInstancesEditor({
  rows,
  templates,
  facilitators,
  canEdit,
  query,
  filter,
  page
}: {
  rows: any[];
  templates: any[];
  facilitators: any[];
  canEdit: boolean;
  query: string;
  filter: string;
  page: number;
}) {
  const templateById = new Map(templates.map((row: any) => [row.id, row]));
  const facilitatorById = new Map(facilitators.map((row: any) => [row.id, row]));
  const templateOptions = templates.map((row: any) => [row.id, row.title]);
  const facilitatorOptions = [["", "Unassigned"], ...facilitators.map((row: any) => [row.id, row.name])];
  const filtered = rows.filter((row) => {
    const template = templateById.get(row.session_template_id);
    const facilitator = facilitatorById.get(row.facilitator_id);
    const haystack = `${template?.title ?? ""} ${facilitator?.name ?? ""} ${meetingProviderLabel(row.meeting_provider)} ${row.status}`.trim();
    if (query && !matchesQuery(haystack, query)) return false;
    if (filter && row.status !== filter) return false;
    return true;
  });
  const paged = paginate(filtered, page);

  return (
    <div className="space-y-5">
      {canEdit ? (
        <CreatePanel title="Schedule session instance">
          <RecordForm table="session_instances" action="create" tab="scheduled-sessions">
            <SelectField name="session_template_id" label="Template" options={templateOptions} required />
            <SelectField name="facilitator_id" label="Facilitator" options={facilitatorOptions} />
            <Field name="start_time" label="Start time" type="datetime-local" required />
            <Field name="end_time" label="End time" type="datetime-local" required />
            <SelectField name="date_announced" label="Availability" options={[["true", "Dates Announced"], ["false", "Coming Soon"]]} defaultValue="true" />
            <Field name="timezone" label="Timezone" defaultValue="Australia/Melbourne" />
            <SelectField name="delivery_mode" label="Delivery mode" options={[["online", "Online"], ["in_person", "In person"], ["hybrid", "Hybrid"]]} defaultValue="online" />
            <SelectField name="meeting_provider" label="Meeting provider" options={[["custom", "Custom"], ["zoom", "Zoom"], ["google_meet", "Google Meet"], ["microsoft_teams", "Microsoft Teams"]]} defaultValue="custom" />
            <Field name="location" label="Location" />
            <Field name="meeting_url" label="Attendee meeting URL" />
            <Field name="host_meeting_url" label="Host meeting URL" />
            <TextAreaField name="access_instructions" label="Access instructions" />
            <SelectField name="status" label="Status" options={[["draft", "Draft"], ["published", "Published"], ["completed", "Completed"], ["cancelled", "Cancelled"]]} defaultValue="draft" />
          </RecordForm>
        </CreatePanel>
      ) : null}

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Scheduled sessions</CardTitle>
          <p className="text-sm text-muted-foreground">Includes provider metadata, host links, access instructions, and session state controls.</p>
        </CardHeader>
        <CardContent>
          <FilterToolbar tab="scheduled-sessions" query={query} filter={filter} placeholder="Search session, facilitator, or provider" options={[["draft", "Draft"], ["published", "Published"], ["completed", "Completed"], ["cancelled", "Cancelled"]]} />
          {!paged.rows.length ? <EmptyState title="No scheduled sessions found" body="Adjust the filters or create a new session date." /> : (
            <div className="space-y-3">
              {paged.rows.map((row: any) => {
                const template = templateById.get(row.session_template_id);
                const facilitator = facilitatorById.get(row.facilitator_id);
                return (
                  <RecordForm key={row.id} table="session_instances" action="update" id={row.id} tab="scheduled-sessions" title={`${template?.title ?? "Scheduled session"} · ${row.date_announced === false ? "Coming Soon" : formatDateTime(row.start_time)}`}>
                    <input type="hidden" name="sessionInstanceId" value={row.id} />
                    <input type="hidden" name="redirectTo" value="/admin?tab=scheduled-sessions" />
                    <SelectField name="session_template_id" label="Template" options={templateOptions} defaultValue={row.session_template_id} />
                    <SelectField name="facilitator_id" label="Facilitator" options={facilitatorOptions} defaultValue={row.facilitator_id ?? ""} />
                    <Field name="start_time" label="Start time" type="datetime-local" defaultValue={toLocalInput(row.start_time)} />
                    <Field name="end_time" label="End time" type="datetime-local" defaultValue={toLocalInput(row.end_time)} />
                    <SelectField name="date_announced" label="Availability" options={[["true", "Dates Announced"], ["false", "Coming Soon"]]} defaultValue={String(row.date_announced !== false)} />
                    <Field name="timezone" label="Timezone" defaultValue={row.timezone} />
                    <SelectField name="delivery_mode" label="Delivery mode" options={[["online", "Online"], ["in_person", "In person"], ["hybrid", "Hybrid"]]} defaultValue={row.delivery_mode} />
                    <SelectField name="meeting_provider" label="Meeting provider" options={[["custom", "Custom"], ["zoom", "Zoom"], ["google_meet", "Google Meet"], ["microsoft_teams", "Microsoft Teams"]]} defaultValue={row.meeting_provider ?? "custom"} />
                    <Field name="location" label="Location" defaultValue={row.location ?? ""} />
                    <Field name="meeting_url" label="Attendee meeting URL" defaultValue={row.meeting_url ?? ""} />
                    <Field name="host_meeting_url" label="Host meeting URL" defaultValue={row.host_meeting_url ?? ""} />
                    <TextAreaField name="access_instructions" label="Access instructions" defaultValue={row.access_instructions ?? ""} />
                    <SelectField name="status" label="Status" options={[["draft", "Draft"], ["published", "Published"], ["completed", "Completed"], ["cancelled", "Cancelled"]]} defaultValue={row.status} />
                    <div className="md:col-span-2 rounded-lg border bg-white p-4">
                      <div className="flex flex-wrap gap-2">
                        <StatusBadge status={row.status} />
                        <Badge>{row.date_announced === false ? "Coming Soon" : "Dates Announced"}</Badge>
                        <Badge>{meetingProviderLabel(row.meeting_provider)}</Badge>
                        {facilitator?.name ? <Badge>{facilitator.name}</Badge> : null}
                      </div>
                      <p className="mt-3 text-sm text-muted-foreground">{sessionAccessSummary(row)}</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {resolveHostJoinLink(row) ? (
                          <Button asChild size="sm" variant="outline">
                            <a href={resolveHostJoinLink(row)!} target="_blank" rel="noreferrer">Host controls</a>
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </RecordForm>
                );
              })}
            </div>
          )}
          <PaginationBar tab="scheduled-sessions" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
        </CardContent>
      </Card>
    </div>
  );
}

function BookingsTable({
  bookings,
  title = "Bookings",
  userById,
  instanceById,
  templateById,
  attendanceByBookingId,
  certificateByBookingId,
  paymentByBookingId,
  query,
  filter,
  page,
  compact = false
}: {
  bookings: any[];
  title?: string;
  userById: Map<string, any>;
  instanceById: Map<string, any>;
  templateById: Map<string, any>;
  attendanceByBookingId: Map<string, any>;
  certificateByBookingId: Map<string, any>;
  paymentByBookingId: Map<string, any>;
  query: string;
  filter: string;
  page: number;
  compact?: boolean;
}) {
  const filtered = bookings.filter((booking) => {
    const user = userById.get(booking.user_id);
    const instance = instanceById.get(booking.session_instance_id);
    const template = instance ? templateById.get(instance.session_template_id) : null;
    const haystack = `${booking.id} ${user?.full_name ?? ""} ${user?.email ?? ""} ${template?.title ?? ""} ${booking.stripe_payment_intent_id ?? ""}`;
    if (query && !matchesQuery(haystack, query)) return false;
    if (filter && booking.status !== filter) return false;
    return true;
  });
  const paged = paginate(filtered, compact ? 1 : page);

  return (
    <Card className="bg-white">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{title}</CardTitle>
        <Button asChild variant="outline" size="sm"><a href="/api/admin/export?type=bookings">Export CSV</a></Button>
      </CardHeader>
      <CardContent>
        {!compact ? (
          <>
            <FilterToolbar tab="bookings" query={query} filter={filter} placeholder="Search booking, customer, email, or session" options={[["pending_payment", "Pending payment"], ["confirmed", "Confirmed"], ["cancelled", "Cancelled"], ["refunded", "Refunded"], ["attended", "Attended"], ["completed", "Completed"], ["no_show", "No show"]]} />
            <form id="bulk-bookings-form" action="/api/admin/bulk" method="post" className="mb-4 flex flex-wrap gap-2">
              <input type="hidden" name="redirectTo" value="/admin?tab=bookings" />
              <Button type="submit" name="bulkAction" value="issue_certificates" size="sm">Issue certificates</Button>
            </form>
          </>
        ) : null}

        {!paged.rows.length ? <EmptyState title="No bookings found" body="Bookings will appear here after checkout starts." /> : (
          <div className="space-y-3">
            {paged.rows.map((booking: any) => {
              const user = userById.get(booking.user_id);
              const instance = instanceById.get(booking.session_instance_id);
              const template = instance ? templateById.get(instance.session_template_id) : null;
              const attendance = attendanceByBookingId.get(booking.id);
              const certificate = certificateByBookingId.get(booking.id);
              const payment = paymentByBookingId.get(booking.id);
              return (
                <details key={booking.id} className="relative rounded-lg border bg-background/40">
                  {!compact ? (
                    <div className="absolute left-4 top-3 z-10 flex items-center">
                      <input
                        form="bulk-bookings-form"
                        type="checkbox"
                        name="bookingIds"
                        value={booking.id}
                        aria-label={`Select booking ${booking.id}`}
                        className="h-4 w-4 rounded border-input"
                      />
                    </div>
                  ) : null}
                  <summary className={`grid cursor-pointer list-none gap-3 px-4 py-3 ${compact ? "md:grid-cols-[1.3fr_1fr_0.9fr_0.8fr]" : "md:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_auto] pl-10"} md:items-center`}>
                    <div>
                      <p className="font-semibold text-primary">{user?.full_name ?? "Unknown user"}</p>
                      <p className="text-sm text-muted-foreground">{template?.title ?? "Session"}{instance ? ` · ${formatDateTime(instance.start_time)}` : ""}</p>
                    </div>
                    <div className="text-sm text-muted-foreground">{new Date(booking.booked_at).toLocaleDateString("en-AU")}</div>
                    <div><StatusBadge status={booking.status} /></div>
                    <div className="font-semibold text-primary">{booking.currency?.toUpperCase()} {booking.price_paid}</div>
                    {!compact ? <span className="rounded-md border px-3 py-1 text-sm font-semibold text-primary">Manage</span> : null}
                  </summary>
                  <div className="border-t p-4">
                    <div className="grid gap-3 md:grid-cols-5">
                      <Metric label="Payment" value={payment ? payment.status : "Pending"} />
                      <Metric label="Attendance" value={attendance?.status ?? "Not marked"} />
                      <Metric label="Certificate" value={certificate?.status ?? "Not issued"} />
                      <Metric label="Provider" value={meetingProviderLabel(instance?.meeting_provider)} />
                      <Metric label="Access" value={instance ? sessionAccessSummary(instance) : "—"} />
                    </div>
                    <div className="mt-4 grid gap-4 lg:grid-cols-3">
                      <form action="/api/admin/attendance" method="post" className="rounded-lg border bg-white p-4">
                        <input type="hidden" name="bookingId" value={booking.id} />
                        <input type="hidden" name="redirectTo" value="/admin?tab=bookings" />
                        <label className="grid gap-2 text-sm font-medium text-primary">
                          Attendance
                          <select name="status" defaultValue={attendance?.status ?? (booking.status === "no_show" ? "no_show" : "attended")} className="h-10 rounded-md border bg-white px-3 text-sm">
                            <option value="attended">Attended</option>
                            <option value="partial">Partial</option>
                            <option value="no_show">No show</option>
                          </select>
                        </label>
                        <input name="notes" defaultValue={attendance?.notes ?? ""} placeholder="Notes" className="mt-3 h-10 w-full rounded-md border bg-white px-3 text-sm" />
                        <Button className="mt-3 w-full" type="submit" variant="outline">Save attendance</Button>
                      </form>

                      <div className="rounded-lg border bg-white p-4">
                        <p className="text-sm font-semibold text-primary">Payment</p>
                        <p className="mt-2 text-sm text-muted-foreground">{booking.stripe_payment_intent_id ? `Intent ${booking.stripe_payment_intent_id}` : "No Stripe payment intent attached."}</p>
                        <form action="/api/admin/refund" method="post" className="mt-4">
                          <input type="hidden" name="bookingId" value={booking.id} />
                          <input type="hidden" name="redirectTo" value="/admin?tab=bookings" />
                          <Button type="submit" variant="destructive" className="w-full" disabled={!booking.stripe_payment_intent_id || booking.status === "refunded"}>Refund booking</Button>
                        </form>
                      </div>

                      <div className="rounded-lg border bg-white p-4">
                        <p className="text-sm font-semibold text-primary">Certificate</p>
                        <p className="mt-2 text-sm text-muted-foreground">
                          {certificate ? `Issued ${new Date(certificate.issued_at).toLocaleDateString("en-AU")}` : "Issue once payment, attendance, completion, and eligibility rules are met."}
                        </p>
                        {certificate ? (
                          <form action="/api/certificates/revoke" method="post" className="mt-4">
                            <input type="hidden" name="certificateId" value={certificate.id} />
                            <input type="hidden" name="redirectTo" value="/admin?tab=bookings" />
                            <Button type="submit" variant="outline" className="w-full">Revoke certificate</Button>
                          </form>
                        ) : (
                          <form action="/api/certificates/issue" method="post" className="mt-4">
                            <input type="hidden" name="bookingId" value={booking.id} />
                            <input type="hidden" name="redirectTo" value="/admin?tab=bookings" />
                            <Button type="submit" className="w-full">Issue certificate</Button>
                          </form>
                        )}
                      </div>
                    </div>
                    {!compact ? (
                      <div className="mt-4 flex justify-end">
                        <Button asChild size="sm" variant="outline">
                          <Link href={buildTabHref("investigations", { query: booking.id })}>Open investigation</Link>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </details>
              );
            })}
          </div>
        )}
        {!compact ? <PaginationBar tab="bookings" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} /> : null}
      </CardContent>
    </Card>
  );
}

function ReviewsPanel({
  reviews,
  userById,
  instanceById,
  templateById,
  query,
  filter,
  page
}: {
  reviews: any[];
  userById: Map<string, any>;
  instanceById: Map<string, any>;
  templateById: Map<string, any>;
  query: string;
  filter: string;
  page: number;
}) {
  const filtered = reviews.filter((review: any) => {
    const user = userById.get(review.user_id);
    const instance = instanceById.get(review.session_instance_id);
    const template = instance ? templateById.get(instance.session_template_id) : null;
    const haystack = `${user?.full_name ?? ""} ${user?.email ?? ""} ${template?.title ?? ""} ${review.comment ?? ""} ${review.rating}`;
    if (query && !matchesQuery(haystack, query)) return false;
    if (filter === "public" && !review.is_public) return false;
    if (filter === "hidden" && review.is_public) return false;
    return true;
  });
  const paged = paginate(filtered, page);

  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle>Reviews</CardTitle>
        <p className="text-sm text-muted-foreground">Only real user reviews are shown on the homepage. Hide a review to remove it from public view, or delete it permanently.</p>
      </CardHeader>
      <CardContent>
        <FilterToolbar tab="reviews" query={query} filter={filter} placeholder="Search reviewer, email, session, or comment" options={[["public", "Public"], ["hidden", "Hidden"]]} />
        {!paged.rows.length ? (
          <EmptyState title="No reviews found" body="User feedback will appear here after completed sessions are reviewed." />
        ) : (
          <div className="space-y-3">
            {paged.rows.map((review: any) => {
              const user = userById.get(review.user_id);
              const instance = instanceById.get(review.session_instance_id);
              const template = instance ? templateById.get(instance.session_template_id) : null;
              return (
                <details key={review.id} className="rounded-lg border bg-background/40">
                  <summary className="grid cursor-pointer list-none gap-3 px-4 py-3 md:grid-cols-[1.3fr_1fr_0.7fr_auto] md:items-center">
                    <div>
                      <p className="font-semibold text-primary">{user?.full_name ?? "Unknown reviewer"}</p>
                      <p className="text-sm text-muted-foreground">{template?.title ?? "Session review"}</p>
                    </div>
                    <div className="text-sm text-muted-foreground">{new Date(review.created_at).toLocaleDateString("en-AU")}</div>
                    <div><StatusBadge status={review.is_public ? "published" : "draft"} label={review.is_public ? "Public" : "Hidden"} /></div>
                    <span className="rounded-md border px-3 py-1 text-sm font-semibold text-primary">Manage</span>
                  </summary>
                  <div className="border-t p-4">
                    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                      <div className="rounded-lg border bg-white p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge>{"★".repeat(Math.max(1, Math.min(5, Number(review.rating) || 1)))}</Badge>
                          <StatusBadge status={review.is_public ? "published" : "draft"} label={review.is_public ? "Public on homepage" : "Hidden from homepage"} />
                        </div>
                        <p className="mt-3 text-sm font-semibold text-primary">{user?.email ?? "No email available"}</p>
                        <p className="mt-3 text-sm leading-7 text-muted-foreground">{review.comment?.trim() || "No written feedback provided."}</p>
                      </div>

                      <div className="rounded-lg border bg-white p-4">
                        <p className="text-sm font-semibold text-primary">Actions</p>
                        <div className="mt-4 grid gap-3">
                          <form action="/api/admin/reviews" method="post">
                            <input type="hidden" name="reviewId" value={review.id} />
                            <input type="hidden" name="redirectTo" value="/admin?tab=reviews" />
                            <input type="hidden" name="actionType" value={review.is_public ? "hide" : "show"} />
                            <Button type="submit" variant="outline" className="w-full">
                              {review.is_public ? "Hide from homepage" : "Make public"}
                            </Button>
                          </form>

                          <form action="/api/admin/reviews" method="post">
                            <input type="hidden" name="reviewId" value={review.id} />
                            <input type="hidden" name="redirectTo" value="/admin?tab=reviews" />
                            <input type="hidden" name="actionType" value="delete" />
                            <Button type="submit" variant="destructive" className="w-full">Delete permanently</Button>
                          </form>
                        </div>
                        <div className="mt-4 grid gap-3">
                          <Metric label="Rating" value={`${review.rating}/5`} />
                          <Metric label="Created" value={new Date(review.created_at).toLocaleDateString("en-AU")} />
                          <Metric label="Session status" value={instance?.status ?? "—"} />
                        </div>
                      </div>
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        )}
        <PaginationBar tab="reviews" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
      </CardContent>
    </Card>
  );
}

function UsersPanel({
  users,
  query,
  filter,
  page
}: {
  users: any[];
  query: string;
  filter: string;
  page: number;
}) {
  const filtered = users.filter((user) => {
    if (query && !matchesQuery(`${user.full_name} ${user.email}`, query)) return false;
    if (filter && user.role !== filter) return false;
    return true;
  });
  const paged = paginate(filtered, page);

  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle>Users</CardTitle>
        <p className="text-sm text-muted-foreground">Search users, filter by role, and update names or role assignments.</p>
      </CardHeader>
      <CardContent>
        <FilterToolbar tab="users" query={query} filter={filter} placeholder="Search full name or email" options={[["user", "User"], ["facilitator", "Facilitator"], ["admin", "Admin"]]} />
        {!paged.rows.length ? <EmptyState title="No users found" body="Signed-up accounts will appear here." /> : (
          <div className="space-y-3">
            {paged.rows.map((user: any) => {
              const roleOptions = user.role === "admin"
                ? [["admin", "Admin"]]
                : [["user", "User"], ["facilitator", "Facilitator"]];
              return (
                <details key={user.id} className="rounded-lg border bg-background/40">
                  <summary className="grid cursor-pointer list-none gap-3 px-4 py-3 md:grid-cols-[1.3fr_1fr_1fr_auto] md:items-center">
                    <div>
                      <p className="font-semibold text-primary">{user.full_name}</p>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                    </div>
                    <div><Badge>{user.role}</Badge></div>
                    <div className="text-sm text-muted-foreground">{new Date(user.created_at).toLocaleDateString("en-AU")}</div>
                    <span className="rounded-md border px-3 py-1 text-sm font-semibold text-primary">Edit</span>
                  </summary>
                  <div className="border-t p-4">
                    <form action="/api/admin/users" method="post" className="grid gap-4 md:grid-cols-[1.4fr_1fr_auto] md:items-end">
                      <input type="hidden" name="userId" value={user.id} />
                      <input type="hidden" name="redirectTo" value="/admin?tab=users" />
                      <div>
                        <Label>Full name</Label>
                        <Input name="fullName" defaultValue={user.full_name} />
                      </div>
                      <div>
                        <Label>Role</Label>
                        <select name="role" defaultValue={user.role} className="h-10 w-full rounded-md border bg-white px-3 text-sm">
                          {roleOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </div>
                      <Button type="submit">Save user</Button>
                    </form>
                    <div className="mt-4 grid gap-3 md:grid-cols-3">
                      <Metric label="Role" value={user.role} />
                      <Metric label="Created" value={new Date(user.created_at).toLocaleDateString("en-AU")} />
                      <Metric label="Updated" value={new Date(user.updated_at).toLocaleDateString("en-AU")} />
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        )}
        <PaginationBar tab="users" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
      </CardContent>
    </Card>
  );
}

function FacilitatorsEditor({
  rows,
  users,
  canEdit,
  query,
  filter,
  page
}: {
  rows: any[];
  users: any[];
  canEdit: boolean;
  query: string;
  filter: string;
  page: number;
}) {
  const emailByProfileId = new Map(users.map((row: any) => [row.id, row.email]));
  const filtered = rows.filter((row) => {
    const haystack = `${row.name} ${row.title} ${(row.expertise_tags ?? []).join(" ")} ${emailByProfileId.get(row.user_id) ?? ""}`;
    if (query && !matchesQuery(haystack, query)) return false;
    if (filter && String(row.is_active) !== filter) return false;
    return true;
  });
  const paged = paginate(filtered, page);

  return (
    <div className="space-y-5">
      {canEdit ? (
        <CreatePanel title="Create facilitator">
          <RecordForm table="facilitators" action="create" tab="facilitators">
            <Field name="name" label="Name" required />
            <Field name="title" label="Title" required />
            <Field name="account_email" label="Account email" type="email" />
            <TextAreaField name="bio" label="Bio" required />
            <Field name="expertise_tags" label="Expertise tags" placeholder="Comma separated" />
            <AvatarUploadField label="Avatar image" hint="Upload a facilitator photo from this device, then adjust the framing so it fits the circular avatar cleanly." />
            <Field name="avatar_url" label="External avatar URL" />
            <SelectField name="is_active" label="Active" options={[["true", "Yes"], ["false", "No"]]} defaultValue="true" />
          </RecordForm>
        </CreatePanel>
      ) : null}

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Facilitators</CardTitle>
          <p className="text-sm text-muted-foreground">Manage bios, expertise tags, avatars, and linked facilitator accounts.</p>
        </CardHeader>
        <CardContent>
          <FilterToolbar tab="facilitators" query={query} filter={filter} placeholder="Search facilitator, expertise, or linked email" options={[["true", "Active"], ["false", "Inactive"]]} />
          {!paged.rows.length ? <EmptyState title="No facilitators found" body="Add facilitator profiles to populate the public and staff directories." /> : (
            <div className="space-y-3">
              {paged.rows.map((row: any) => (
                <RecordForm key={row.id} table="facilitators" action="update" id={row.id} tab="facilitators" title={row.name}>
                  <Field name="name" label="Name" defaultValue={row.name} />
                  <Field name="title" label="Title" defaultValue={row.title} />
                  <Field name="account_email" label="Account email" type="email" defaultValue={emailByProfileId.get(row.user_id) ?? ""} />
                  <TextAreaField name="bio" label="Bio" defaultValue={row.bio} />
                  <Field name="expertise_tags" label="Expertise tags" defaultValue={(row.expertise_tags ?? []).join(", ")} />
                  <AvatarUploadField
                    label="Avatar image"
                    hint="Upload a new image from this device and adjust the framing before saving. Leave it empty to keep the current avatar."
                    initialPreviewUrl={row.avatar_url ?? ""}
                  />
                  <Field name="avatar_url" label="External avatar URL" defaultValue={row.avatar_url ?? ""} />
                  <SelectField name="is_active" label="Active" options={[["true", "Yes"], ["false", "No"]]} defaultValue={String(row.is_active)} />
                </RecordForm>
              ))}
            </div>
          )}
          <PaginationBar tab="facilitators" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
        </CardContent>
      </Card>
    </div>
  );
}

function AttendancePanel({
  rows,
  bookings,
  userById,
  instanceById,
  templateById,
  query,
  filter,
  page
}: {
  rows: any[];
  bookings: any[];
  userById: Map<string, any>;
  instanceById: Map<string, any>;
  templateById: Map<string, any>;
  query: string;
  filter: string;
  page: number;
}) {
  const bookingById = new Map(bookings.map((row: any) => [row.id, row]));
  const filtered = rows.filter((row) => {
    const user = userById.get(row.user_id);
    const instance = instanceById.get(row.session_instance_id);
    const template = instance ? templateById.get(instance.session_template_id) : null;
    const haystack = `${user?.full_name ?? ""} ${template?.title ?? ""} ${row.notes ?? ""}`;
    if (query && !matchesQuery(haystack, query)) return false;
    if (filter && row.status !== filter) return false;
    return true;
  });
  const paged = paginate(filtered, page);

  return (
    <Card className="bg-white">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Attendance records</CardTitle>
        <Button asChild variant="outline" size="sm"><a href="/api/admin/export?type=attendance">Export CSV</a></Button>
      </CardHeader>
      <CardContent>
        <FilterToolbar tab="attendance" query={query} filter={filter} placeholder="Search participant, session, or notes" options={[["attended", "Attended"], ["partial", "Partial"], ["no_show", "No show"]]} />
        {!paged.rows.length ? <EmptyState title="No attendance records found" body="Attendance will appear after facilitators or admin mark outcomes." /> : (
          <Table>
            <THead><TR><TH>Participant</TH><TH>Session</TH><TH>Status</TH><TH>Marked</TH><TH>Notes</TH><TH>Actions</TH></TR></THead>
            <TBody>
              {paged.rows.map((row: any) => {
                const booking = bookingById.get(row.booking_id);
                const user = userById.get(row.user_id);
                const instance = instanceById.get(row.session_instance_id);
                const template = instance ? templateById.get(instance.session_template_id) : null;
                return (
                  <TR key={row.id}>
                    <TD>{user?.full_name ?? "Unknown user"}</TD>
                    <TD>{template?.title ?? "Session"}</TD>
                    <TD><StatusBadge status={row.status} /></TD>
                    <TD>{row.marked_at ? new Date(row.marked_at).toLocaleDateString("en-AU") : booking?.booked_at ? new Date(booking.booked_at).toLocaleDateString("en-AU") : "—"}</TD>
                    <TD>{row.notes || "—"}</TD>
                    <TD>
                      {booking ? (
                        <Button asChild size="sm" variant="outline">
                          <Link href={buildTabHref("investigations", { query: booking.id })}>Investigate</Link>
                        </Button>
                      ) : "—"}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
        <PaginationBar tab="attendance" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
      </CardContent>
    </Card>
  );
}

function CertificatesPanel({
  bookings,
  certificates,
  attendanceByBookingId,
  userById,
  instanceById,
  templateById,
  query,
  filter,
  page
}: {
  bookings: any[];
  certificates: any[];
  attendanceByBookingId: Map<string, any>;
  userById: Map<string, any>;
  instanceById: Map<string, any>;
  templateById: Map<string, any>;
  query: string;
  filter: string;
  page: number;
}) {
  const certificateByBookingId = new Map(certificates.map((row: any) => [row.booking_id, row]));
  const eligibleBookings = bookings.filter((booking: any) => {
    const attendance = attendanceByBookingId.get(booking.id);
    const instance = instanceById.get(booking.session_instance_id);
    const template = instance ? templateById.get(instance.session_template_id) : null;
    return booking.status !== "refunded"
      && ["confirmed", "attended", "completed"].includes(booking.status)
      && attendance?.status === "attended"
      && instance?.status === "completed"
      && template?.certificate_eligible
      && !certificateByBookingId.has(booking.id);
  });

  const filteredCertificates = certificates.filter((certificate: any) => {
    const booking = bookings.find((row: any) => row.id === certificate.booking_id);
    const user = booking ? userById.get(booking.user_id) : null;
    const instance = booking ? instanceById.get(booking.session_instance_id) : null;
    const template = instance ? templateById.get(instance.session_template_id) : null;
    const haystack = `${certificate.certificate_number} ${user?.full_name ?? ""} ${template?.title ?? ""}`;
    if (query && !matchesQuery(haystack, query)) return false;
    if (filter && certificate.status !== filter) return false;
    return true;
  });
  const paged = paginate(filteredCertificates, page);

  return (
    <div className="space-y-5">
      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Ready to issue</CardTitle>
          <p className="text-sm text-muted-foreground">Bookings that satisfy payment, attendance, completion, and eligibility rules.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {!eligibleBookings.length ? <EmptyState title="Nothing ready to issue" body="Eligible bookings will appear here after sessions are completed and attendance is marked." /> : eligibleBookings.map((booking: any) => {
            const user = userById.get(booking.user_id);
            const instance = instanceById.get(booking.session_instance_id);
            const template = instance ? templateById.get(instance.session_template_id) : null;
            return (
              <form key={booking.id} action="/api/certificates/issue" method="post" className="flex flex-col gap-3 rounded-lg border bg-background/40 p-4 md:flex-row md:items-center md:justify-between">
                <input type="hidden" name="bookingId" value={booking.id} />
                <input type="hidden" name="redirectTo" value="/admin?tab=certificates" />
                <div>
                  <p className="font-semibold text-primary">{user?.full_name ?? "Unknown user"}</p>
                  <p className="text-sm text-muted-foreground">{template?.title ?? "Session"} · {instance ? formatDateTime(instance.end_time) : "—"}</p>
                </div>
                <Button type="submit">Issue certificate</Button>
              </form>
            );
          })}
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Issued certificates</CardTitle>
          <Button asChild variant="outline" size="sm"><a href="/api/admin/export?type=certificates">Export CSV</a></Button>
        </CardHeader>
        <CardContent>
          <FilterToolbar tab="certificates" query={query} filter={filter} placeholder="Search certificate, participant, or session" options={[["issued", "Issued"], ["revoked", "Revoked"]]} />
          <form id="bulk-certificates-form" action="/api/admin/bulk" method="post" className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="redirectTo" value="/admin?tab=certificates" />
            <Button type="submit" name="bulkAction" value="revoke_certificates" variant="outline" size="sm">Revoke selected</Button>
          </form>

          {!paged.rows.length ? <EmptyState title="No certificates found" body="Issued certificates will appear here." /> : (
            <Table>
              <THead><TR><TH></TH><TH>Certificate</TH><TH>Participant</TH><TH>Status</TH><TH>Issued</TH><TH>Actions</TH></TR></THead>
              <TBody>
                {paged.rows.map((certificate: any) => {
                  const booking = bookings.find((row: any) => row.id === certificate.booking_id);
                  const user = booking ? userById.get(booking.user_id) : null;
                  return (
                    <TR key={certificate.id}>
                      <TD><input form="bulk-certificates-form" type="checkbox" name="certificateIds" value={certificate.id} className="h-4 w-4 rounded border-input" /></TD>
                      <TD>{certificate.certificate_number}</TD>
                      <TD>{user?.full_name ?? "Unknown user"}</TD>
                      <TD><StatusBadge status={certificate.status} /></TD>
                      <TD>{new Date(certificate.issued_at).toLocaleDateString("en-AU")}</TD>
                      <TD className="flex flex-wrap gap-2">
                        <Button asChild variant="outline" size="sm">
                          <Link href={buildTabHref("investigations", { query: certificate.certificate_number || certificate.id })}>Investigate</Link>
                        </Button>
                        {(certificate.pdf_key || certificate.pdf_url) ? <Button asChild variant="outline" size="sm"><a href={certificateDownloadHref(certificate.id)}>PDF</a></Button> : null}
                        {certificate.status !== "revoked" ? (
                          <form action="/api/certificates/revoke" method="post">
                            <input type="hidden" name="certificateId" value={certificate.id} />
                            <input type="hidden" name="redirectTo" value="/admin?tab=certificates" />
                            <Button type="submit" variant="outline" size="sm">Revoke</Button>
                          </form>
                        ) : null}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
          <PaginationBar tab="certificates" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
        </CardContent>
      </Card>
    </div>
  );
}

function PaymentsPanel({
  payments,
  bookings,
  userById,
  instanceById,
  templateById,
  query,
  filter,
  page
}: {
  payments: any[];
  bookings: any[];
  userById: Map<string, any>;
  instanceById: Map<string, any>;
  templateById: Map<string, any>;
  query: string;
  filter: string;
  page: number;
}) {
  const bookingById = new Map(bookings.map((row: any) => [row.id, row]));
  const filtered = payments.filter((payment: any) => {
    const booking = payment.booking_id ? bookingById.get(payment.booking_id) : null;
    const user = payment.user_id ? userById.get(payment.user_id) : booking ? userById.get(booking.user_id) : null;
    const instance = booking ? instanceById.get(booking.session_instance_id) : null;
    const template = instance ? templateById.get(instance.session_template_id) : null;
    const haystack = `${payment.provider_payment_id} ${user?.full_name ?? ""} ${template?.title ?? ""} ${payment.status}`;
    if (query && !matchesQuery(haystack, query)) return false;
    if (filter && payment.status !== filter) return false;
    return true;
  });
  const paged = paginate(filtered, page);

  return (
    <Card className="bg-white">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Payments</CardTitle>
        <Button asChild variant="outline" size="sm"><a href="/api/admin/export?type=payments">Export CSV</a></Button>
      </CardHeader>
      <CardContent>
        <FilterToolbar tab="payments" query={query} filter={filter} placeholder="Search provider ID, customer, or related session" options={[["paid", "Paid"], ["failed", "Failed"], ["refunded", "Refunded"], ["partial_refund", "Partial refund"], ["unpaid", "Unpaid"]]} />
        {!paged.rows.length ? <EmptyState title="No payments found" body="Stripe payment records will appear here." /> : (
          <Table>
            <THead><TR><TH>Status</TH><TH>Amount</TH><TH>Customer</TH><TH>Related booking</TH><TH>Provider ID</TH><TH>Actions</TH></TR></THead>
            <TBody>
              {paged.rows.map((payment: any) => {
                const booking = payment.booking_id ? bookingById.get(payment.booking_id) : null;
                const user = payment.user_id ? userById.get(payment.user_id) : booking ? userById.get(booking.user_id) : null;
                const instance = booking ? instanceById.get(booking.session_instance_id) : null;
                const template = instance ? templateById.get(instance.session_template_id) : null;
                return (
                  <TR key={payment.id}>
                    <TD><StatusBadge status={payment.status} /></TD>
                    <TD>{payment.currency?.toUpperCase()} {payment.amount}</TD>
                    <TD>{user?.full_name ?? "Unknown user"}</TD>
                    <TD>{template?.title ?? (payment.booking_id ? payment.booking_id : "Direct payment")}</TD>
                    <TD>{payment.provider_payment_id}</TD>
                    <TD className="flex flex-wrap gap-2">
                      {booking ? (
                        <Button asChild size="sm" variant="outline">
                          <Link href={buildTabHref("investigations", { query: payment.provider_payment_id || booking.id })}>Investigate</Link>
                        </Button>
                      ) : null}
                      {payment.status === "paid" && booking?.stripe_payment_intent_id && booking.status !== "refunded" ? (
                        <form action="/api/admin/refund" method="post">
                          <input type="hidden" name="bookingId" value={booking.id} />
                          <input type="hidden" name="redirectTo" value="/admin?tab=payments" />
                          <Button type="submit" size="sm" variant="outline">Refund</Button>
                        </form>
                      ) : "—"}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
        <PaginationBar tab="payments" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
      </CardContent>
    </Card>
  );
}

function InvestigationsPanel({
  bookings,
  userById,
  instanceById,
  templateById,
  facilitatorById,
  attendanceByBookingId,
  certificateByBookingId,
  paymentsByBookingId,
  auditLogs,
  notifications,
  query,
  filter,
  page
}: {
  bookings: any[];
  userById: Map<string, any>;
  instanceById: Map<string, any>;
  templateById: Map<string, any>;
  facilitatorById: Map<string, any>;
  attendanceByBookingId: Map<string, any>;
  certificateByBookingId: Map<string, any>;
  paymentsByBookingId: Map<string, any[]>;
  auditLogs: any[];
  notifications: any[];
  query: string;
  filter: string;
  page: number;
}) {
  const investigations = bookings.map((booking: any) => {
    const user = userById.get(booking.user_id);
    const instance = instanceById.get(booking.session_instance_id);
    const template = instance ? templateById.get(instance.session_template_id) : null;
    const facilitator = instance?.facilitator_id ? facilitatorById.get(instance.facilitator_id) : null;
    const attendance = attendanceByBookingId.get(booking.id);
    const certificate = certificateByBookingId.get(booking.id);
    const paymentRows = [...(paymentsByBookingId.get(booking.id) ?? [])].sort((a, b) => toTimestamp(b.created_at) - toTimestamp(a.created_at));
    const relatedAuditLogs = auditLogs
      .filter((row: any) => isAuditLogRelatedToBooking(row, booking, certificate, instance, user))
      .sort((a: any, b: any) => toTimestamp(b.created_at) - toTimestamp(a.created_at));
    const relatedNotifications = notifications
      .filter((row: any) => isNotificationRelatedToBooking(row, user?.id))
      .sort((a: any, b: any) => toTimestamp(b.created_at) - toTimestamp(a.created_at));
    const emailLogs = relatedAuditLogs.filter((row: any) => String(row.action).includes("email"));
    const issues = deriveInvestigationIssues({
      booking,
      instance,
      attendance,
      certificate,
      paymentRows,
      emailLogs
    });

    return {
      booking,
      user,
      instance,
      template,
      facilitator,
      attendance,
      certificate,
      paymentRows,
      relatedAuditLogs,
      relatedNotifications,
      emailLogs,
      issues,
      searchableText: [
        booking.id,
        booking.status,
        booking.stripe_checkout_session_id,
        booking.stripe_payment_intent_id,
        user?.full_name,
        user?.email,
        template?.title,
        certificate?.certificate_number,
        certificate?.verification_code,
        ...paymentRows.map((row: any) => `${row.provider_payment_id} ${row.provider_event_id ?? ""} ${row.status}`),
        ...issues.map((issue) => issue.label)
      ].filter(Boolean).join(" ")
    };
  });

  const filtered = investigations.filter((row) => {
    if (query && !matchesQuery(row.searchableText, query)) return false;
    if (!filter) return true;
    if (filter === "attention") return row.issues.length > 0;
    if (filter === "clear") return row.issues.length === 0;
    return row.issues.some((issue) => issue.kind === filter);
  });
  const paged = paginate(filtered, page);
  const totalWithIssues = investigations.filter((row) => row.issues.length > 0).length;
  const paymentIssues = investigations.filter((row) => row.issues.some((issue) => issue.kind === "payments")).length;
  const emailIssues = investigations.filter((row) => row.issues.some((issue) => issue.kind === "emails")).length;
  const certificateIssues = investigations.filter((row) => row.issues.some((issue) => issue.kind === "certificates")).length;
  const attendanceIssues = investigations.filter((row) => row.issues.some((issue) => issue.kind === "attendance")).length;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {[
          ["Needs attention", totalWithIssues],
          ["Payment gaps", paymentIssues],
          ["Email gaps", emailIssues],
          ["Certificate gaps", certificateIssues],
          ["Attendance gaps", attendanceIssues]
        ].map(([label, value]) => (
          <Card key={label} className="bg-white">
            <CardHeader><CardTitle className="text-sm">{label}</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{value}</CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Investigation centre</CardTitle>
          <p className="text-sm text-muted-foreground">Trace bookings across Stripe, email sends, attendance changes, certificates, and participant notifications from one place.</p>
        </CardHeader>
        <CardContent>
          <FilterToolbar
            tab="investigations"
            query={query}
            filter={filter}
            placeholder="Search booking, payment intent, provider ID, participant, session, or certificate"
            options={[
              ["attention", "Needs attention"],
              ["payments", "Payments"],
              ["emails", "Emails"],
              ["certificates", "Certificates"],
              ["attendance", "Attendance"],
              ["clear", "Healthy"]
            ]}
          />

          {!paged.rows.length ? (
            <EmptyState title="No investigations found" body="Try a different search or status filter." />
          ) : (
            <div className="space-y-4">
              {paged.rows.map((row) => {
                const timeline = buildInvestigationTimeline(row);
                const attendanceLogs = row.relatedAuditLogs.filter((entry: any) => entry.action === "attendance.marked");
                const certificateLogs = row.relatedAuditLogs.filter((entry: any) => String(entry.action).startsWith("certificate."));
                const emailLogs = row.emailLogs;
                return (
                  <details key={row.booking.id} className="rounded-xl border bg-background/40">
                    <summary className="grid cursor-pointer list-none gap-4 px-5 py-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-center">
                      <div>
                        <p className="font-semibold text-primary">{row.user?.full_name ?? "Unknown participant"}</p>
                        <p className="text-sm text-muted-foreground">
                          {row.template?.title ?? "Session"}{row.instance ? ` · ${formatDateTime(row.instance.start_time)}` : ""}
                        </p>
                        <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">Booking {row.booking.id.slice(0, 8)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <StatusBadge status={row.booking.status} />
                        <StatusBadge status={row.attendance?.status ?? "attendance_pending"} label={row.attendance?.status ?? "Attendance pending"} />
                        <StatusBadge status={row.certificate?.status ?? "certificate_pending"} label={row.certificate?.status ?? "Certificate pending"} />
                        {row.issues.length ? row.issues.map((issue) => (
                          <Badge key={`${row.booking.id}-${issue.kind}-${issue.label}`} className={issueBadgeClass(issue.kind)}>
                            {issue.label}
                          </Badge>
                        )) : <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Healthy</Badge>}
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-primary">{row.booking.currency?.toUpperCase()} {row.booking.price_paid}</p>
                        <p className="text-sm text-muted-foreground">{row.paymentRows[0]?.status ?? "No payment record"}</p>
                      </div>
                    </summary>

                    <div className="border-t p-5">
                      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                        <div className="rounded-xl border bg-white p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-base font-semibold text-primary">Unified timeline</p>
                              <p className="text-sm text-muted-foreground">Cross-system events for this booking in reverse chronological order.</p>
                            </div>
                            <Button asChild size="sm" variant="outline">
                              <Link href={buildTabHref("bookings", { query: row.booking.id })}>Open booking workspace</Link>
                            </Button>
                          </div>
                          <div className="mt-4 space-y-3">
                            {timeline.map((item) => (
                              <div key={`${row.booking.id}-${item.timestamp}-${item.label}`} className="rounded-lg border bg-background/40 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-semibold text-primary">{item.label}</p>
                                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{formatCell(item.timestamp)}</p>
                                </div>
                                {item.body ? <p className="mt-1 text-sm text-muted-foreground">{item.body}</p> : null}
                                {item.meta?.length ? (
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    {item.meta.map((value) => <Badge key={`${item.label}-${value}`}>{value}</Badge>)}
                                  </div>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl border bg-white p-4">
                          <p className="text-base font-semibold text-primary">Resolution actions</p>
                          <p className="text-sm text-muted-foreground">Key identifiers, current state, and the fastest next steps.</p>
                          <div className="mt-4 grid gap-3 md:grid-cols-2">
                            <Metric label="Payment intent" value={row.booking.stripe_payment_intent_id ?? "—"} />
                            <Metric label="Checkout session" value={row.booking.stripe_checkout_session_id ?? "—"} />
                            <Metric label="Provider" value={meetingProviderLabel(row.instance?.meeting_provider)} />
                            <Metric label="Access mode" value={row.instance ? sessionAccessSummary(row.instance) : "—"} />
                            <Metric label="Participant email" value={row.user?.email ?? "—"} />
                            <Metric label="Certificate code" value={row.certificate?.verification_code ?? "—"} />
                          </div>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <Button asChild size="sm" variant="outline">
                              <Link href={buildTabHref("payments", { query: row.booking.stripe_payment_intent_id ?? row.booking.id })}>Payment records</Link>
                            </Button>
                            <Button asChild size="sm" variant="outline">
                              <Link href={buildTabHref("attendance", { query: row.user?.full_name ?? row.booking.id })}>Attendance records</Link>
                            </Button>
                            <Button asChild size="sm" variant="outline">
                              <Link href={buildTabHref("certificates", { query: row.certificate?.certificate_number ?? row.booking.id })}>Certificate records</Link>
                            </Button>
                          </div>
                          <div className="mt-4 space-y-3">
                            {row.booking.stripe_payment_intent_id && row.booking.status !== "refunded" ? (
                              <form action="/api/admin/refund" method="post">
                                <input type="hidden" name="bookingId" value={row.booking.id} />
                                <input type="hidden" name="redirectTo" value={buildTabHref("investigations", { query: row.booking.id })} />
                                <Button type="submit" variant="outline" className="w-full">Refund booking</Button>
                              </form>
                            ) : null}

                            {row.certificate ? (
                              <div className="flex flex-wrap gap-2">
                                {(row.certificate.pdf_key || row.certificate.pdf_url) ? (
                                  <Button asChild variant="outline" className="flex-1 min-w-[180px]">
                                    <a href={certificateDownloadHref(row.certificate.id)}>Download certificate PDF</a>
                                  </Button>
                                ) : null}
                                {row.certificate.status !== "revoked" ? (
                                  <form action="/api/certificates/revoke" method="post" className="flex-1 min-w-[180px]">
                                    <input type="hidden" name="certificateId" value={row.certificate.id} />
                                    <input type="hidden" name="redirectTo" value={buildTabHref("investigations", { query: row.booking.id })} />
                                    <Button type="submit" variant="outline" className="w-full">Revoke certificate</Button>
                                  </form>
                                ) : null}
                              </div>
                            ) : (
                              <form action="/api/certificates/issue" method="post">
                                <input type="hidden" name="bookingId" value={row.booking.id} />
                                <input type="hidden" name="redirectTo" value={buildTabHref("investigations", { query: row.booking.id })} />
                                <Button type="submit" className="w-full">Issue certificate now</Button>
                              </form>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 lg:grid-cols-2">
                        <div className="rounded-xl border bg-white p-4">
                          <p className="text-base font-semibold text-primary">Payment trace</p>
                          <p className="text-sm text-muted-foreground">Inspect Stripe references, status changes, and stored webhook payloads.</p>
                          <div className="mt-4 space-y-3">
                            {!row.paymentRows.length ? <p className="text-sm text-muted-foreground">No payment rows recorded for this booking.</p> : row.paymentRows.map((payment: any) => (
                              <div key={payment.id} className="rounded-lg border bg-background/40 p-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <p className="font-semibold text-primary">{payment.provider_payment_id || payment.id}</p>
                                    <p className="text-sm text-muted-foreground">{payment.currency?.toUpperCase()} {payment.amount} · {formatCell(payment.created_at)}</p>
                                  </div>
                                  <StatusBadge status={payment.status} />
                                </div>
                                <div className="mt-3 grid gap-2 md:grid-cols-2">
                                  <Metric label="Provider event" value={payment.provider_event_id ?? "—"} />
                                  <Metric label="Booking status at view time" value={row.booking.status} />
                                </div>
                                {payment.raw_event ? (
                                  <details className="mt-3 rounded-lg border bg-white">
                                    <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-primary">Raw Stripe payload</summary>
                                    <pre className="max-h-64 overflow-auto border-t px-3 py-3 text-xs leading-6 text-muted-foreground">{formatJson(payment.raw_event)}</pre>
                                  </details>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl border bg-white p-4">
                          <p className="text-base font-semibold text-primary">Email activity</p>
                          <p className="text-sm text-muted-foreground">Operational email evidence from audit logs plus user-facing notification records.</p>
                          <div className="mt-4 space-y-3">
                            {!emailLogs.length && !row.relatedNotifications.length ? (
                              <p className="text-sm text-muted-foreground">No email or notification activity has been recorded for this booking yet.</p>
                            ) : null}
                            {emailLogs.map((entry: any) => (
                              <div key={entry.id} className="rounded-lg border bg-background/40 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-semibold text-primary">{formatAuditAction(entry.action)}</p>
                                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{formatCell(entry.created_at)}</p>
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">{summarizeAuditEmail(entry)}</p>
                              </div>
                            ))}
                            {row.relatedNotifications.map((notification: any) => (
                              <div key={notification.id} className="rounded-lg border bg-background/40 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-semibold text-primary">{notification.title}</p>
                                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{formatCell(notification.created_at)}</p>
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">{notification.body}</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <Badge>{notification.type}</Badge>
                                  <StatusBadge status={notification.read_at ? "read" : "unread"} label={notification.read_at ? "Read" : "Unread"} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl border bg-white p-4">
                          <p className="text-base font-semibold text-primary">Attendance history</p>
                          <p className="text-sm text-muted-foreground">Current attendance state plus every recorded admin or facilitator mark.</p>
                          <div className="mt-4 space-y-3">
                            <div className="rounded-lg border bg-background/40 p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold text-primary">Current attendance record</p>
                                <StatusBadge status={row.attendance?.status ?? "not_marked"} label={row.attendance?.status ?? "Not marked"} />
                              </div>
                              <p className="mt-1 text-sm text-muted-foreground">
                                {row.attendance?.marked_at ? `Last updated ${formatCell(row.attendance.marked_at)}` : "No attendance record exists yet."}
                              </p>
                              {row.attendance?.notes ? <p className="mt-2 text-sm text-muted-foreground">Notes: {row.attendance.notes}</p> : null}
                            </div>
                            {!attendanceLogs.length ? <p className="text-sm text-muted-foreground">No attendance history logs recorded yet.</p> : attendanceLogs.map((entry: any) => (
                              <div key={entry.id} className="rounded-lg border bg-background/40 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-semibold text-primary">{formatAuditAction(entry.action)}</p>
                                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{formatCell(entry.created_at)}</p>
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">{summarizeAttendanceAudit(entry, userById)}</p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl border bg-white p-4">
                          <p className="text-base font-semibold text-primary">Certificate trail</p>
                          <p className="text-sm text-muted-foreground">Eligibility, issuance, revocation, and verification detail for this learner.</p>
                          <div className="mt-4 space-y-3">
                            <div className="rounded-lg border bg-background/40 p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold text-primary">{row.certificate?.certificate_number ?? "Certificate not issued"}</p>
                                <StatusBadge status={row.certificate?.status ?? "pending"} label={row.certificate?.status ?? "Pending"} />
                              </div>
                              <div className="mt-3 grid gap-2 md:grid-cols-2">
                                <Metric label="Eligible now" value={isCertificateEligibleNow(row) ? "Yes" : "No"} />
                                <Metric label="Verification code" value={row.certificate?.verification_code ?? "—"} />
                                <Metric label="Issued" value={row.certificate?.issued_at ? formatCell(row.certificate.issued_at) : "—"} />
                                <Metric label="Revoked" value={row.certificate?.revoked_at ? formatCell(row.certificate.revoked_at) : "—"} />
                              </div>
                            </div>
                            {!certificateLogs.length ? <p className="text-sm text-muted-foreground">No certificate events recorded yet.</p> : certificateLogs.map((entry: any) => (
                              <div key={entry.id} className="rounded-lg border bg-background/40 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-semibold text-primary">{formatAuditAction(entry.action)}</p>
                                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{formatCell(entry.created_at)}</p>
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">{summarizeCertificateAudit(entry)}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>
          )}
          <PaginationBar tab="investigations" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter={filter} />
        </CardContent>
      </Card>
    </div>
  );
}

function deriveInvestigationIssues({
  booking,
  instance,
  attendance,
  certificate,
  paymentRows,
  emailLogs
}: {
  booking: any;
  instance: any;
  attendance: any;
  certificate: any;
  paymentRows: any[];
  emailLogs: any[];
}) {
  const issues: Array<{ kind: "payments" | "emails" | "certificates" | "attendance"; label: string }> = [];
  const hasPaidPayment = paymentRows.some((row) => row.status === "paid");
  const hasFailedPayment = paymentRows.some((row) => row.status === "failed");
  const hasRefund = paymentRows.some((row) => ["refunded", "partial_refund"].includes(row.status));
  const confirmationEmailLogged = emailLogs.some((row) => row.action === "booking.confirmation_email_sent");
  const certificateEmailLogged = emailLogs.some((row) => row.action === "certificate.email_sent");

  if (booking.status === "pending_payment" && hasPaidPayment) {
    issues.push({ kind: "payments", label: "Paid but booking still pending" });
  }
  if (["confirmed", "attended", "completed"].includes(booking.status) && Number(booking.price_paid ?? 0) > 0 && !hasPaidPayment) {
    issues.push({ kind: "payments", label: "Confirmed without paid record" });
  }
  if (hasFailedPayment) {
    issues.push({ kind: "payments", label: "Payment failure recorded" });
  }
  if (hasRefund && booking.status !== "refunded") {
    issues.push({ kind: "payments", label: "Refund exists but booking not updated" });
  }

  if (["confirmed", "attended", "completed"].includes(booking.status) && !confirmationEmailLogged) {
    issues.push({ kind: "emails", label: "Confirmation email log missing" });
  }
  if (certificate?.status === "issued" && !certificateEmailLogged) {
    issues.push({ kind: "emails", label: "Certificate email log missing" });
  }

  if (instance?.status === "completed" && !attendance && !["cancelled", "refunded"].includes(booking.status)) {
    issues.push({ kind: "attendance", label: "Completed session missing attendance" });
  }
  if (attendance?.status === "attended" && booking.status === "no_show") {
    issues.push({ kind: "attendance", label: "Attendance and booking mismatch" });
  }
  if (attendance?.status === "no_show" && ["attended", "completed"].includes(booking.status)) {
    issues.push({ kind: "attendance", label: "No-show attendance but active booking" });
  }

  if (isCertificateEligibleNow({ booking, instance, attendance, certificate }) && !certificate) {
    issues.push({ kind: "certificates", label: "Eligible certificate missing" });
  }
  if (certificate?.status === "revoked") {
    issues.push({ kind: "certificates", label: "Certificate revoked" });
  }

  return issues;
}

function buildInvestigationTimeline(row: any) {
  const items: Array<{ timestamp: string; label: string; body?: string; meta?: string[] }> = [{
    timestamp: row.booking.booked_at,
    label: "Booking created",
    body: `${row.user?.full_name ?? "Participant"} booked ${row.template?.title ?? "the session"}.`,
    meta: [row.booking.status]
  }];

  for (const payment of row.paymentRows) {
    items.push({
      timestamp: payment.created_at,
      label: "Payment record stored",
      body: `${payment.currency?.toUpperCase()} ${payment.amount} via ${payment.provider}.`,
      meta: [payment.status, payment.provider_payment_id].filter(Boolean)
    });
  }

  for (const audit of row.relatedAuditLogs) {
    items.push({
      timestamp: audit.created_at,
      label: formatAuditAction(audit.action),
      body: summarizeAuditTimelineEntry(audit),
      meta: buildAuditMetaTags(audit)
    });
  }

  for (const notification of row.relatedNotifications) {
    items.push({
      timestamp: notification.created_at,
      label: "In-app notification",
      body: notification.title,
      meta: [notification.type, notification.read_at ? "read" : "unread"]
    });
  }

  return items.sort((a, b) => toTimestamp(b.timestamp) - toTimestamp(a.timestamp));
}

function isAuditLogRelatedToBooking(row: any, booking: any, certificate: any, instance: any, user: any) {
  if (!row) return false;
  if (row.entity_type === "booking" && row.entity_id === booking.id) return true;
  if (certificate && row.entity_type === "certificate" && row.entity_id === certificate.id) return true;
  if (instance && row.entity_type === "session_instance" && row.entity_id === instance.id) {
    const metadata = normalizeMetadata(row.metadata);
    const bookingIds = Array.isArray(metadata.bookingIds) ? metadata.bookingIds.map(String) : null;
    return !bookingIds || bookingIds.includes(booking.id);
  }
  return false;
}

function isNotificationRelatedToBooking(row: any, profileId?: string) {
  if (!profileId || row.user_id !== profileId) return false;
  return ["booking_confirmed", "certificate_issued", "session_reminder", "session_updated", "session_cancelled"].includes(row.type);
}

function isCertificateEligibleNow(input: any) {
  const booking = "booking" in input ? input.booking : input;
  const instance = "instance" in input ? input.instance : null;
  const attendance = "attendance" in input ? input.attendance : null;
  const certificate = "certificate" in input ? input.certificate : null;
  if (certificate) return false;
  return Boolean(
    instance?.status === "completed"
      && attendance?.status === "attended"
      && ["confirmed", "attended", "completed"].includes(booking.status)
      && booking.status !== "refunded"
  );
}

function buildAuditMetaTags(row: any) {
  const metadata = normalizeMetadata(row.metadata);
  const tags: string[] = [];
  if (metadata.status) tags.push(String(metadata.status));
  if (metadata.nextStatus) tags.push(`to ${metadata.nextStatus}`);
  if (metadata.reason) tags.push(String(metadata.reason));
  if (metadata.sent !== undefined) tags.push(`sent ${metadata.sent}`);
  if (metadata.skipped !== undefined) tags.push(`skipped ${metadata.skipped}`);
  return tags;
}

function summarizeAuditTimelineEntry(row: any) {
  const metadata = normalizeMetadata(row.metadata);
  switch (row.action) {
    case "attendance.marked":
      return summarizeAttendanceAudit(row);
    case "booking.confirmation_email_sent":
    case "booking.confirmation_email_skipped":
      return summarizeAuditEmail(row);
    case "certificate.issued":
    case "certificate.revoked":
    case "certificate.email_sent":
    case "certificate.email_skipped":
      return summarizeCertificateAudit(row);
    case "session.reminders_sent":
      return `Reminder batch processed${metadata.sent !== undefined ? `: ${metadata.sent} sent` : ""}${metadata.skipped !== undefined ? `, ${metadata.skipped} skipped` : ""}.`;
    case "session.update_notified":
    case "session.cancellation_notified":
      return `Session notifications processed${metadata.sent !== undefined ? `: ${metadata.sent} sent` : ""}${metadata.skipped !== undefined ? `, ${metadata.skipped} skipped` : ""}.`;
    case "booking.refund_requested":
      return `Refund requested for payment intent ${metadata.paymentIntentId ?? "—"}.`;
    default:
      return metadataToText(metadata);
  }
}

function summarizeAuditEmail(row: any) {
  const metadata = normalizeMetadata(row.metadata);
  const recipient = metadata.email ? ` to ${metadata.email}` : "";
  if (row.action.endsWith("_skipped")) {
    return `Email was skipped${recipient}.${metadata.reason ? ` Reason: ${metadata.reason}.` : ""}`;
  }
  return `Email sent${recipient}.${metadata.stripePaymentIntentId ? ` Payment intent: ${metadata.stripePaymentIntentId}.` : ""}`;
}

function summarizeAttendanceAudit(row: any, userById?: Map<string, any>) {
  const metadata = normalizeMetadata(row.metadata);
  const previous = metadata.previousStatus ? ` from ${metadata.previousStatus}` : "";
  const actor = metadata.markedBy && userById?.get(String(metadata.markedBy))?.full_name
    ? ` by ${userById.get(String(metadata.markedBy)).full_name}`
    : "";
  const notes = metadata.notes ? ` Notes: ${metadata.notes}.` : "";
  return `Attendance changed${previous} to ${metadata.status ?? metadata.nextStatus ?? "updated"}${actor}.${notes}`;
}

function summarizeCertificateAudit(row: any) {
  const metadata = normalizeMetadata(row.metadata);
  switch (row.action) {
    case "certificate.issued":
      return `Certificate issued${metadata.bookingId ? ` for booking ${String(metadata.bookingId).slice(0, 8)}` : ""}.`;
    case "certificate.revoked":
      return `Certificate revoked${metadata.bookingId ? ` for booking ${String(metadata.bookingId).slice(0, 8)}` : ""}.`;
    case "certificate.email_sent":
      return `Certificate email sent${metadata.email ? ` to ${metadata.email}` : ""}.`;
    case "certificate.email_skipped":
      return `Certificate email skipped${metadata.reason ? `: ${metadata.reason}` : ""}.`;
    default:
      return metadataToText(metadata);
  }
}

function normalizeMetadata(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, any> : {};
}

function metadataToText(value: Record<string, any>) {
  const entries = Object.entries(value).filter(([, entry]) => entry !== null && entry !== undefined && entry !== "");
  if (!entries.length) return "No additional metadata recorded.";
  return entries.slice(0, 4).map(([key, entry]) => `${key}: ${formatCell(entry)}`).join(" · ");
}

function issueBadgeClass(kind: string) {
  if (kind === "payments") return "border-amber-200 bg-amber-50 text-amber-700";
  if (kind === "emails") return "border-blue-200 bg-blue-50 text-blue-700";
  if (kind === "certificates") return "border-violet-200 bg-violet-50 text-violet-700";
  if (kind === "attendance") return "border-orange-200 bg-orange-50 text-orange-700";
  return "";
}

function formatAuditAction(action: string) {
  const labels: Record<string, string> = {
    "attendance.marked": "Attendance updated",
    "booking.confirmation_email_sent": "Booking confirmation email sent",
    "booking.confirmation_email_skipped": "Booking confirmation email skipped",
    "booking.refund_requested": "Refund requested",
    "certificate.issued": "Certificate issued",
    "certificate.revoked": "Certificate revoked",
    "certificate.email_sent": "Certificate email sent",
    "certificate.email_skipped": "Certificate email skipped",
    "session.cancellation_notified": "Cancellation notifications sent",
    "session.reminders_sent": "Session reminders sent",
    "session.update_notified": "Session update notifications sent"
  };
  return labels[action] ?? action.replaceAll(".", " ");
}

function formatJson(value: unknown) {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function toTimestamp(value?: string | null) {
  if (!value) return 0;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function ContentEditor({ rows }: { rows: SiteContentRecord[] }) {
  const byKey = new Map(rows.map((row) => [row.content_key, row]));
  const hero = byKey.get("hero");
  const home = byKey.get("home");
  const about = byKey.get("about");
  const faq = byKey.get("faq");
  const contact = byKey.get("contact");
  const heroMeta = (hero?.metadata ?? {}) as Record<string, any>;
  const homeMeta = (home?.metadata ?? {}) as Record<string, any>;
  const faqMeta = (faq?.metadata ?? {}) as Record<string, any>;
  const contactMeta = (contact?.metadata ?? {}) as Record<string, any>;
  const aboutMeta = (about?.metadata ?? {}) as Record<string, any>;
  const rawHomeTracks = Array.isArray(homeMeta.offerTracks) ? homeMeta.offerTracks : siteContentDefaults.home.offerTracks;
  const legacyResearchTrack = rawHomeTracks.find((track: any) => typeof track?.title === "string" && track.title.toLowerCase().includes("research"));
  const homeTracksDefault = legacyResearchTrack
    ? rawHomeTracks.filter((track: any) => track !== legacyResearchTrack)
    : rawHomeTracks;
  const homeResearchHeadlineDefault =
    typeof homeMeta.researchHeadline === "string"
      ? homeMeta.researchHeadline
      : legacyResearchTrack?.title ?? siteContentDefaults.home.researchHeadline;
  const homeResearchPointsDefault = Array.isArray(homeMeta.researchPoints)
    ? homeMeta.researchPoints
    : legacyResearchTrack?.points ?? siteContentDefaults.home.researchPoints;

  return (
    <div className="space-y-5">
      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Auth email branding</CardTitle>
          <p className="text-sm text-muted-foreground">Sync InsForge auth emails to Resend SMTP and branded NexoraNeo verification subjects.</p>
        </CardHeader>
        <CardContent>
          <form action="/api/admin/auth-branding" method="post">
            <input type="hidden" name="redirectTo" value="/admin?tab=content" />
            <Button type="submit">Sync auth email branding</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader><CardTitle>Homepage hero</CardTitle></CardHeader>
        <CardContent>
          <form action="/api/admin/content" method="post" className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="section" value="hero" />
            <input type="hidden" name="redirectTo" value="/admin?tab=content" />
            <Field name="eyebrow" label="Eyebrow" defaultValue={heroMeta.eyebrow ?? heroMeta.locationLabel ?? ""} />
            <Field name="locationLabel" label="Location label" defaultValue={heroMeta.locationLabel ?? ""} />
            <Field name="headline" label="Headline" defaultValue={hero?.title ?? ""} required />
            <TextAreaField name="subheadline" label="Subheadline" defaultValue={hero?.body ?? ""} required />
            <Field name="primaryCtaLabel" label="Primary CTA label" defaultValue={heroMeta.primaryCtaLabel ?? ""} />
            <Field name="primaryCtaHref" label="Primary CTA href" defaultValue={heroMeta.primaryCtaHref ?? ""} />
            <Field name="secondaryCtaLabel" label="Secondary CTA label" defaultValue={heroMeta.secondaryCtaLabel ?? ""} />
            <Field name="secondaryCtaHref" label="Secondary CTA href" defaultValue={heroMeta.secondaryCtaHref ?? ""} />
            <Field name="heroImageUrl" label="Hero image URL" defaultValue={heroMeta.heroImageUrl ?? ""} />
            <Field name="tags" label="Tags" defaultValue={Array.isArray(heroMeta.tags) ? heroMeta.tags.join(", ") : ""} />
            <TextAreaField name="programFocus" label="Why choose us items (Title::Optional body per line)" defaultValue={serializeFocusItems(Array.isArray(heroMeta.programFocus) ? heroMeta.programFocus : [])} />
            <div className="md:col-span-2">
              <Button type="submit">Save hero</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader><CardTitle>Homepage What We Offer</CardTitle></CardHeader>
        <CardContent>
          <form action="/api/admin/content" method="post" className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="section" value="home" />
            <input type="hidden" name="redirectTo" value="/admin?tab=content" />
            <Field name="eyebrow" label="Eyebrow" defaultValue={homeMeta.eyebrow ?? siteContentDefaults.home.eyebrow} />
            <Field name="headline" label="Headline" defaultValue={home?.title ?? siteContentDefaults.home.headline} required />
            <TextAreaField name="body" label="Intro body" defaultValue={home?.body ?? siteContentDefaults.home.body} required />
            <TextAreaField
              name="offerTracks"
              label="PD session tracks (blank line between sections; first line title; following lines bullet items)"
              defaultValue={serializeOfferTracks(homeTracksDefault)}
            />
            <Field
              name="researchHeadline"
              label="Research headline"
              defaultValue={homeResearchHeadlineDefault}
            />
            <TextAreaField
              name="researchPoints"
              label="Research services points (one per line)"
              defaultValue={serializeLineItems(homeResearchPointsDefault)}
            />
            <div className="md:col-span-2">
              <Button type="submit">Save What We Offer</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader><CardTitle>About page</CardTitle></CardHeader>
        <CardContent>
          <form action="/api/admin/content" method="post" className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="section" value="about" />
            <input type="hidden" name="redirectTo" value="/admin?tab=content" />
            <Field name="eyebrow" label="Eyebrow" defaultValue={aboutMeta.eyebrow ?? ""} />
            <Field name="headline" label="Headline" defaultValue={about?.title ?? ""} required />
            <TextAreaField name="body" label="Intro paragraphs" defaultValue={about?.body ?? ""} required />
            <TextAreaField
              name="values"
              label="Core values (Title::Body per line)"
              defaultValue={serializeAboutItems(Array.isArray(aboutMeta.values) ? aboutMeta.values as Array<{ title: string; body: string }> : [])}
            />
            <TextAreaField
              name="ethics"
              label="Ethical principles (Title::Body per line)"
              defaultValue={serializeAboutItems(Array.isArray(aboutMeta.ethics) ? aboutMeta.ethics as Array<{ title: string; body: string }> : [])}
            />
            <TextAreaField name="vision" label="Vision statement" defaultValue={typeof aboutMeta.vision === "string" ? aboutMeta.vision : ""} />
            <TextAreaField name="mission" label="Mission statement" defaultValue={typeof aboutMeta.mission === "string" ? aboutMeta.mission : ""} />
            <Field name="teamEyebrow" label="Team eyebrow" defaultValue={typeof aboutMeta.teamEyebrow === "string" ? aboutMeta.teamEyebrow : ""} />
            <Field name="teamHeadline" label="Team headline" defaultValue={typeof aboutMeta.teamHeadline === "string" ? aboutMeta.teamHeadline : ""} />
            <div className="md:col-span-2">
              <Button type="submit">Save about</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader><CardTitle>FAQ page</CardTitle></CardHeader>
        <CardContent>
          <form action="/api/admin/content" method="post" className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="section" value="faq" />
            <input type="hidden" name="redirectTo" value="/admin?tab=content" />
            <Field name="eyebrow" label="Eyebrow" defaultValue={faqMeta.eyebrow ?? ""} />
            <Field name="headline" label="Headline" defaultValue={faq?.title ?? ""} required />
            <TextAreaField name="body" label="Intro body" defaultValue={faq?.body ?? ""} required />
            <TextAreaField name="items" label="FAQ items (Question::Answer per line)" defaultValue={serializeFaqItems(Array.isArray(faqMeta.items) ? faqMeta.items : [])} />
            <div className="md:col-span-2">
              <Button type="submit">Save FAQ</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader><CardTitle>Contact page</CardTitle></CardHeader>
        <CardContent>
          <form action="/api/admin/content" method="post" className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="section" value="contact" />
            <input type="hidden" name="redirectTo" value="/admin?tab=content" />
            <Field name="eyebrow" label="Eyebrow" defaultValue={contactMeta.eyebrow ?? ""} />
            <Field name="headline" label="Headline" defaultValue={contact?.title ?? ""} required />
            <TextAreaField name="body" label="Body" defaultValue={contact?.body ?? ""} required />
            <Field name="emailCardTitle" label="Email card title" defaultValue={contactMeta.emailCardTitle ?? ""} />
            <Field name="emailAddress" label="Email address" defaultValue={contactMeta.emailAddress ?? ""} />
            <Field name="instagramUrl" label="Instagram URL" defaultValue={contactMeta.instagramUrl ?? ""} />
            <Field name="linkedinUrl" label="LinkedIn URL" defaultValue={contactMeta.linkedinUrl ?? ""} />
            <TextAreaField name="emailCardBody" label="Email card body" defaultValue={contactMeta.emailCardBody ?? ""} />
            <div className="md:col-span-2">
              <Button type="submit">Save contact</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function ReportsPanel() {
  const items = [
    ["/api/admin/export?type=bookings", "Bookings CSV", "Confirmed, pending, cancelled, and refunded bookings."],
    ["/api/admin/export?type=attendance", "Attendance CSV", "Attendance outcomes and notes by session."],
    ["/api/admin/export?type=payments", "Payments CSV", "Stripe payment, failure, and refund records."],
    ["/api/admin/export?type=certificates", "Certificates CSV", "Issued and revoked certificate records."],
    ["/api/admin/export?type=users", "Users CSV", "Profiles, roles, and account timestamps."],
    ["/api/admin/export?type=sessions", "Sessions CSV", "Scheduled session instances with provider metadata."]
  ];

  return (
    <Card className="bg-white">
      <CardHeader><CardTitle>Reports and exports</CardTitle></CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map(([href, label, body]) => (
          <div key={label} className="rounded-lg border bg-background/40 p-4">
            <p className="text-base font-semibold text-primary">{label}</p>
            <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            <Button asChild className="mt-4 w-full" variant="outline"><a href={href}>Export</a></Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function AuditLogsPanel({ rows, query, page }: { rows: any[]; query: string; page: number }) {
  const filtered = rows.filter((row) => !query || matchesQuery(`${row.action} ${row.entity_type} ${row.entity_id}`, query));
  const paged = paginate(filtered, page);

  return (
    <Card className="bg-white">
      <CardHeader><CardTitle>Audit logs</CardTitle></CardHeader>
      <CardContent>
        <FilterToolbar tab="audit-logs" query={query} filter="" placeholder="Search action, entity type, or entity id" />
        {!paged.rows.length ? <EmptyState title="No audit logs found" body="Admin and facilitator actions will appear here." /> : (
          <Table>
            <THead><TR><TH>Action</TH><TH>Entity type</TH><TH>Entity ID</TH><TH>Created</TH></TR></THead>
            <TBody>{paged.rows.map((row: any) => <TR key={row.id}><TD>{row.action}</TD><TD>{row.entity_type}</TD><TD>{row.entity_id}</TD><TD>{formatCell(row.created_at)}</TD></TR>)}</TBody>
          </Table>
        )}
        <PaginationBar tab="audit-logs" page={paged.currentPage} totalPages={paged.totalPages} query={query} filter="" />
      </CardContent>
    </Card>
  );
}

function CreatePanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-lg border bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4">
        <span>
          <span className="block text-lg font-semibold text-primary">{title}</span>
          <span className="text-sm text-muted-foreground">Open only when you need to create a new record.</span>
        </span>
        <span className="rounded-md border px-3 py-1 text-sm font-semibold text-primary">New</span>
      </summary>
      <div className="border-t p-6">{children}</div>
    </details>
  );
}

function RecordForm({
  table,
  action,
  id,
  tab,
  title,
  children
}: {
  table: string;
  action: "create" | "update";
  id?: string;
  tab: string;
  title?: string;
  children: React.ReactNode;
}) {
  const form = (
    <form action="/api/admin/mutate-record" method="post" encType="multipart/form-data" className="rounded-lg border bg-background/40 p-4">
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="tab" value={tab} />
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {title ? <p className="mb-4 font-semibold text-primary">{title}</p> : null}
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="submit" name="action" value={action}>{action === "create" ? "Create" : "Save changes"}</Button>
        {id ? <Button type="submit" name="action" value="delete" variant="destructive">Delete permanently</Button> : null}
      </div>
    </form>
  );

  if (action === "create") return form;

  return (
    <details className="rounded-lg border bg-white">
      <summary className="grid cursor-pointer list-none gap-3 px-4 py-3 md:grid-cols-[1fr_auto] md:items-center">
        <span>
          <span className="block font-semibold text-primary">{title ?? "Untitled record"}</span>
          <span className="text-sm text-muted-foreground">Click Edit to update this record.</span>
        </span>
        <span className="rounded-md border px-3 py-1 text-sm font-semibold text-primary">Edit</span>
      </summary>
      <div className="border-t p-4">{form}</div>
    </details>
  );
}

function Field({
  name,
  label,
  defaultValue = "",
  type = "text",
  step,
  placeholder,
  required
}: {
  name: string;
  label: string;
  defaultValue?: string | number;
  type?: string;
  step?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <Input name={name} type={type} step={step} defaultValue={defaultValue} placeholder={placeholder} required={required} />
    </div>
  );
}

function TextAreaField({
  name,
  label,
  defaultValue = "",
  required
}: {
  name: string;
  label: string;
  defaultValue?: string;
  required?: boolean;
}) {
  return (
    <div className="md:col-span-2">
      <Label>{label}</Label>
      <textarea name={name} defaultValue={defaultValue} required={required} className="min-h-24 w-full rounded-md border bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
    </div>
  );
}

function SelectField({
  name,
  label,
  options,
  defaultValue = "",
  required
}: {
  name: string;
  label: string;
  options: string[][];
  defaultValue?: string;
  required?: boolean;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <select name={name} defaultValue={defaultValue} required={required} className="h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {options.map(([value, optionLabel]) => <option key={value} value={value}>{optionLabel}</option>)}
      </select>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold text-primary">{String(value)}</p>
    </div>
  );
}

function formatCell(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" && value.includes("T") && !Number.isNaN(Date.parse(value))) return new Date(value).toLocaleString("en-AU");
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function toLocalInput(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}
