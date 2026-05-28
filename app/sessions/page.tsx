import Link from "next/link";
import { ArrowUpRight, CalendarDays, Clock3, Sparkles, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSessionsCatalog } from "@/lib/data";
import { formatDateTime } from "@/lib/utils";

export default async function SessionsPage() {
  const catalog = await getSessionsCatalog();

  return (
    <section className="nexora-section">
      <div className="container">
        <div className="rounded-[28px] border border-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(255,255,255,0.82))] p-6 shadow-sm backdrop-blur md:p-7">
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Catalog</p>
              <h1 className="mt-3 max-w-4xl text-4xl font-semibold leading-[0.95] tracking-tight text-primary md:text-[4.05rem]">
                Professional Development Sessions
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground md:text-[15px]">
                Curated online PD sessions built for practical capability, stronger professional judgement, and applied workplace confidence.
              </p>
            </div>
          </div>
        </div>

        {catalog.currentSessions.length ? (
          <CatalogSection
            title="Current PD Sessions"
            body="Dates are announced and ready to book."
            entries={catalog.currentSessions}
          />
        ) : null}

        {catalog.plannedSessions.length ? (
          <CatalogSection
            title="Planned PD Sessions"
            body="Dates are yet to be announced."
            entries={catalog.plannedSessions}
            planned
          />
        ) : null}

        {!catalog.sessions.length ? (
          <div className="mt-8 rounded-lg border bg-white p-8 text-center text-sm text-muted-foreground">
            No sessions are available right now.
          </div>
        ) : null}
      </div>
    </section>
  );
}

function CatalogSection({
  title,
  body,
  entries,
  planned = false
}: {
  title: string;
  body: string;
  entries: Array<{
    template: any;
    category: any;
    facilitatorNames: string[];
    nextInstance: any;
  }>;
  planned?: boolean;
}) {
  return (
    <div className="mt-10">
      <div className="mb-5 flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight text-primary">{title}</h2>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => (
          <Card
            key={entry.template.id}
            className="group relative overflow-hidden rounded-[22px] border-border/70 bg-white/95 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-secondary/35 hover:shadow-[0_26px_70px_rgba(8,26,51,0.14)]"
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-secondary/90 via-secondary/45 to-transparent" />
            <div className="absolute right-0 top-0 h-28 w-28 rounded-full bg-secondary/8 blur-3xl transition duration-300 group-hover:bg-secondary/12" />
            <CardHeader className="relative pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                  {entry.category ? <Badge>{entry.category.name}</Badge> : null}
                  <Badge className="bg-primary/[0.06] text-primary">{entry.template.pd_hours} PD hours</Badge>
                  {planned ? <Badge>Coming Soon</Badge> : null}
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-secondary/20 bg-secondary/10 text-secondary">
                  <Sparkles className="h-4 w-4" />
                </span>
              </div>
              <CardTitle className="mt-5 text-[1.45rem] leading-tight">{entry.template.title}</CardTitle>
            </CardHeader>
            <CardContent className="relative">
              <p className="text-sm leading-7 text-muted-foreground">{entry.template.description}</p>
              <div className="mt-5 grid gap-3 text-sm text-muted-foreground">
                <div className="flex items-start gap-3 rounded-lg bg-background/70 px-3 py-3">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                  <div>
                    <p className="font-medium text-primary">Formats</p>
                    <p>{entry.template.delivery_modes.join(", ")}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg bg-background/70 px-3 py-3">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                  <div>
                    <p className="font-medium text-primary">Facilitators</p>
                    <p>{entry.facilitatorNames.length ? entry.facilitatorNames.join(", ") : "To be announced"}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg bg-background/70 px-3 py-3">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                  <div>
                    <p className="font-medium text-primary">{planned ? "Availability" : "Next Date"}</p>
                    <p>{planned ? "Dates yet to be announced" : formatDateTime(entry.nextInstance.start_time)}</p>
                  </div>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-border/80 pt-4 text-sm">
                <span className="text-2xl font-semibold text-primary">{planned ? "Coming Soon" : new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(Number(entry.template.base_price))}</span>
                {entry.template.certificate_eligible ? <Badge>Certificate Eligible</Badge> : null}
              </div>
              <Button asChild className="mt-6 w-full">
                <Link href={`/sessions/${entry.template.slug}`}>View Session <ArrowUpRight className="h-4 w-4" /></Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
