import { notFound, redirect } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  Video
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileAvatar } from "@/components/ui/profile-avatar";
import { getSessionBySlug } from "@/lib/data";
import { getLegacySessionRedirect } from "@/lib/session-slugs";
import { meetingProviderLabel } from "@/lib/session-operations";
import { formatDateTime, money } from "@/lib/utils";

export default async function SessionDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; booking?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const data = await getSessionBySlug(slug);
  if (!data) {
    const target = getLegacySessionRedirect(slug);
    if (target) {
      const nextQuery = new URLSearchParams();
      if (query.error) nextQuery.set("error", query.error);
      if (query.booking) nextQuery.set("booking", query.booking);
      redirect(nextQuery.size ? `/sessions/${target}?${nextQuery.toString()}` : `/sessions/${target}`);
    }
    notFound();
  }
  const { template, instances } = data;
  const facilitatorById = new Map((data.facilitators ?? []).map((facilitator) => [facilitator.id, facilitator]));
  const facilitatorNames = [...new Set(
    instances
      .map((instance) => facilitatorById.get(instance.facilitator_id ?? "")?.name)
      .filter(Boolean)
  )] as string[];
  const deliveryModes = [...new Set(instances.map((instance) => formatDeliveryModeLabel(instance.delivery_mode)))];
  const providerLabels = [...new Set(
    instances
      .filter((instance) => instance.delivery_mode !== "in_person")
      .map((instance) => meetingProviderLabel(instance.meeting_provider))
      .filter(Boolean)
  )];
  const nextInstance = instances[0] ?? null;
  const assignedFacilitator = nextInstance?.facilitator_id
    ? facilitatorById.get(nextInstance.facilitator_id)
    : instances.find((instance) => instance.facilitator_id)?.facilitator_id
      ? facilitatorById.get(instances.find((instance) => instance.facilitator_id)?.facilitator_id ?? "")
      : null;

  return (
    <section className="nexora-section">
      <div className="container grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card className="overflow-hidden rounded-[28px] border-border/70 bg-white/96 shadow-sm">
            <CardContent className="p-7 md:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Session detail</p>
              <h1 className="mt-4 max-w-4xl text-4xl font-semibold leading-[0.96] tracking-tight text-primary md:text-[4rem]">
                {template.title}
              </h1>
              <p className="mt-4 max-w-3xl text-base leading-8 text-muted-foreground">
                {template.description}
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                {deliveryModes.map((mode) => (
                  <Badge key={mode} className="bg-primary/[0.06] text-primary">
                    {mode}
                  </Badge>
                ))}
                {template.certificate_eligible ? <Badge className="bg-secondary/12 text-secondary">Certificate eligible</Badge> : null}
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <SimpleMetric icon={Clock} label="Duration" value={`${template.duration_minutes} minutes`} />
                <SimpleMetric icon={FileCheck2} label="PD hours" value={`${template.pd_hours} hours`} />
                <SimpleMetric icon={Video} label="Format" value={deliveryModes.join(", ")} />
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <Card className="rounded-[24px] border-border/70 bg-white/96 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-2xl">Learning objectives</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {template.learning_objectives.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-3 rounded-2xl border border-border/70 bg-background/50 px-4 py-4"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <p className="text-sm leading-7 text-primary">{item}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-[24px] border-border/70 bg-white/96 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-2xl">Session overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <OverviewRow
                  icon={CalendarDays}
                  label="Next available"
                  value={nextInstance ? formatDateTime(nextInstance.start_time) : "New dates coming soon"}
                />
                <OverviewRow
                  icon={Video}
                  label="Access"
                  value={providerLabels.length ? providerLabels.join(", ") : "Online access details shared after booking"}
                />
                <OverviewRow
                  icon={MapPin}
                  label="Location"
                  value={nextInstance?.delivery_mode === "in_person"
                    ? nextInstance.location || "Venue shared on confirmation"
                    : nextInstance?.delivery_mode === "hybrid"
                      ? nextInstance.location || "Hybrid session details shared on confirmation"
                      : "Attend online from anywhere"}
                />
                <OverviewRow
                  icon={FileCheck2}
                  label="Facilitator"
                  value={facilitatorNames.length ? facilitatorNames.join(", ") : "Facilitator to be announced"}
                />
                {assignedFacilitator ? (
                  <div className="rounded-2xl border border-border/70 bg-background/50 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Assigned Facilitator
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <ProfileAvatar
                        name={assignedFacilitator.name}
                        src={assignedFacilitator.avatar_url}
                        size="sm"
                        className="h-12 w-12 text-sm"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-primary">{assignedFacilitator.name}</p>
                        <p className="text-sm leading-6 text-muted-foreground">
                          {assignedFacilitator.title || "NexoraNeo facilitator"}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}
                {nextInstance?.access_instructions ? (
                  <div className="rounded-2xl border border-border/70 bg-background/50 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Joining instructions</p>
                    <p className="mt-2 text-sm leading-7 text-muted-foreground">{nextInstance.access_instructions}</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>

        <aside className="h-fit xl:sticky xl:top-24">
          <Card className="rounded-[24px] border-border/70 bg-white/98 shadow-sm">
            <CardHeader className="pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Book this session</p>
              <CardTitle className="mt-2 text-4xl">{money(Number(template.base_price))}</CardTitle>
              <p className="text-sm leading-7 text-muted-foreground">
                Secure checkout. Your booking is confirmed only after Stripe payment succeeds.
              </p>
              {query.error === "payments_unavailable" ? <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">Stripe checkout is unavailable right now.</p> : null}
              {query.error === "already_booked" ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">You already have a booking for this session date.</p> : null}
            </CardHeader>
            <CardContent className="space-y-3">
              {instances.length === 0 ? (
                <div className="rounded-2xl border border-border/70 bg-background/50 p-4 text-sm text-muted-foreground">
                  New dates are being scheduled.
                </div>
              ) : (
                instances.map((instance) => (
                  (() => {
                    const instanceFacilitator = instance.facilitator_id
                      ? facilitatorById.get(instance.facilitator_id)
                      : null;

                    return (
                      <form
                        key={instance.id}
                        action="/api/checkout/session"
                        method="post"
                        className="rounded-2xl border border-border/70 bg-background/45 p-4 transition hover:border-secondary/30 hover:bg-background/60"
                      >
                        <input type="hidden" name="sessionInstanceId" value={instance.id} />

                        <div className="flex items-start gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-secondary/20 bg-secondary/10 text-secondary">
                            <CalendarDays className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold leading-6 text-primary">{formatDateTime(instance.start_time)}</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {formatDeliveryModeLabel(instance.delivery_mode)} · {instance.delivery_mode === "in_person"
                                ? instance.location || "Venue shared on confirmation"
                                : meetingProviderLabel(instance.meeting_provider)}
                            </p>
                            {instance.delivery_mode !== "in_person" && instance.access_instructions ? (
                              <p className="mt-2 text-xs leading-6 text-muted-foreground">{instance.access_instructions}</p>
                            ) : null}
                          </div>
                        </div>

                        {instanceFacilitator ? (
                          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-border/70 bg-white/80 px-3 py-3">
                            <ProfileAvatar
                              name={instanceFacilitator.name}
                              src={instanceFacilitator.avatar_url}
                              size="sm"
                              className="h-11 w-11 text-sm"
                            />
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                Assigned Facilitator
                              </p>
                              <p className="font-semibold text-primary">{instanceFacilitator.name}</p>
                              <p className="text-sm leading-6 text-muted-foreground">
                                {instanceFacilitator.title || "NexoraNeo facilitator"}
                              </p>
                            </div>
                          </div>
                        ) : null}

                        <Button className="mt-4 w-full" type="submit">
                          Book and pay <ArrowUpRight className="h-4 w-4" />
                        </Button>
                      </form>
                    );
                  })()
                ))
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </section>
  );
}

function SimpleMetric({
  icon: Icon,
  label,
  value
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background/45 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
          <p className="mt-2 text-base font-semibold text-primary">{value}</p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-secondary/20 bg-secondary/10 text-secondary">
          <Icon className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

function OverviewRow({
  icon: Icon,
  label,
  value
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background/50 p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-secondary/20 bg-secondary/10 text-secondary">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
          <p className="mt-2 text-sm leading-7 text-primary">{value}</p>
        </div>
      </div>
    </div>
  );
}

function formatDeliveryModeLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
}
