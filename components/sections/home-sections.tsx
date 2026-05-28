import Link from "next/link";
import { ArrowUpRight, BrainCircuit, BriefcaseBusiness, ClipboardCheck, Sparkles, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileAvatar } from "@/components/ui/profile-avatar";
import type { HomeContent } from "@/lib/site-content";
import { money } from "@/lib/utils";
import type { Facilitator, PublicReview, SessionInstance, SessionTemplate } from "@/lib/types";

const offerIcons = [Users, ClipboardCheck, Sparkles, BriefcaseBusiness, BrainCircuit] as const;

export function Categories({
  templates: _templates,
  content
}: {
  templates: SessionTemplate[];
  content: HomeContent;
}) {
  return (
    <section className="nexora-section bg-background">
      <div className="container">
        <SectionHeading
          eyebrow={content.eyebrow}
          title={content.headline}
          sub={content.body}
        />
        <div className="mt-8 space-y-10">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">PD Sessions</p>
            <div className="mt-4 grid gap-5 lg:grid-cols-2">
              {content.offerTracks.map(({ title, points }, index) => {
                const Icon = offerIcons[index % offerIcons.length];
                return (
                  <Card
                    key={title}
                    className="group relative overflow-hidden rounded-xl border-border/70 bg-white/95 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-secondary/35 hover:shadow-[0_22px_60px_rgba(7,23,49,0.12)]"
                  >
                    <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-secondary/85 via-secondary/40 to-transparent" />
                    <div className="absolute right-0 top-0 h-28 w-28 rounded-full bg-secondary/8 blur-3xl transition duration-300 group-hover:bg-secondary/12" />
                    <CardHeader className="relative pb-4">
                      <div className="flex items-start justify-between gap-4">
                        <span className="flex h-12 w-12 items-center justify-center rounded-lg border border-secondary/20 bg-secondary/10 text-secondary transition duration-300 group-hover:bg-secondary/15">
                          <Icon className="h-5 w-5" />
                        </span>
                        <Badge className="bg-primary/[0.06] text-primary">Online Delivery</Badge>
                      </div>
                      <CardTitle className="mt-5 text-[1.45rem] leading-tight">{title}</CardTitle>
                    </CardHeader>
                    <CardContent className="relative">
                      <ul className="grid gap-3 text-sm leading-6 text-muted-foreground sm:grid-cols-2">
                        {points.map((point) => (
                          <li key={point} className="flex gap-3">
                            <span className="mt-[0.65rem] h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-6 flex items-center justify-between border-t border-border/80 pt-4">
                        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Applied learning</p>
                        <Link
                          href="/sessions"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-primary transition hover:text-secondary"
                        >
                          Explore Sessions <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-white/95 p-6 shadow-sm md:p-8">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Research</p>
              <h3 className="mt-3 text-2xl font-semibold leading-tight text-primary md:text-3xl">{content.researchHeadline}</h3>
            </div>
            <ul className="mt-6 grid gap-3 text-sm leading-6 text-muted-foreground md:grid-cols-2">
              {content.researchPoints.map((point) => (
                <li key={point} className="flex gap-3 rounded-lg border border-border/60 bg-background/60 px-4 py-3">
                  <span className="mt-[0.65rem] h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

export function UpcomingSessions({ sessions, instances }: { sessions: SessionTemplate[]; instances: SessionInstance[] }) {
  const templatesById = new Map(sessions.map((session) => [session.id, session]));
  const upcoming = instances
    .map((instance) => {
      const template = templatesById.get(instance.session_template_id);
      if (!template) return null;
      const date = new Date(instance.start_time);
      return {
        day: new Intl.DateTimeFormat("en-AU", { day: "numeric", timeZone: "Australia/Melbourne" }).format(date),
        month: new Intl.DateTimeFormat("en-AU", { month: "short", timeZone: "Australia/Melbourne" }).format(date).toUpperCase(),
        title: template.title,
        body: template.description,
        tags: [instance.delivery_mode.replace("_", " "), instance.location, template.certificate_eligible ? "Certificate eligible" : null].filter(Boolean) as string[],
        price: money(Number(template.base_price)),
        href: `/sessions/${template.slug}`
      };
    })
    .filter(Boolean) as Array<{ day: string; month: string; title: string; body: string; tags: string[]; price: string; href: string }>;

  return (
    <section className="nexora-section bg-white">
      <div className="container">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Upcoming Sessions"
            title="Book Your PD Session"
            sub="Online sessions you can attend from anywhere."
          />
          <Button asChild variant="outline"><Link href="/sessions">All Sessions</Link></Button>
        </div>
        <div className="mt-8 overflow-hidden rounded-lg border bg-border">
          {!upcoming.length ? (
            <div className="bg-white p-6 text-sm text-muted-foreground">No published session dates are currently scheduled.</div>
          ) : upcoming.map((session) => (
            <div key={session.title} className="grid gap-5 border-b bg-white p-6 last:border-b-0 md:grid-cols-[88px_1fr_auto] md:items-center">
              <div className="rounded bg-primary px-2 py-4 text-center">
                <p className="text-3xl font-semibold text-secondary">{session.day}</p>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground/55">{session.month}</p>
              </div>
              <div>
                <h3 className="font-semibold text-primary">{session.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{session.body}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {session.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
                </div>
              </div>
              <div className="md:text-right">
                <p className="text-2xl font-semibold text-primary">{session.price}</p>
                <Button asChild className="mt-3" size="sm"><Link href={session.href}>Book Now</Link></Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Facilitators({ facilitators }: { facilitators: Facilitator[] }) {
  const visible = facilitators.map((facilitator) => ({
    avatarUrl: facilitator.avatar_url,
    name: facilitator.name,
    role: facilitator.title,
    bio: facilitator.bio,
    tags: facilitator.expertise_tags ?? []
  }));

  return (
    <section className="nexora-section bg-primary text-primary-foreground">
      <div className="container">
        <SectionHeading
          eyebrow="Your Facilitators"
          title="Led by industry experts"
          sub="Real experience. Real insight. Every session is facilitated by a practitioner who has lived what they teach."
          inverse
        />
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {!visible.length ? (
            <div className="rounded-lg border border-white/15 bg-white/10 p-6 text-sm text-primary-foreground/70">No active facilitators are currently listed.</div>
          ) : visible.map((facilitator) => (
            <div key={facilitator.name} className="flex gap-5 rounded-lg border border-white/15 bg-white/10 p-6">
              <ProfileAvatar
                name={facilitator.name}
                src={facilitator.avatarUrl}
                size="md"
                className="border-white/20 bg-secondary/15"
              />
              <div>
              <p className="text-xl font-semibold">{facilitator.name}</p>
              <p className="mt-1 text-secondary">{facilitator.role}</p>
              <p className="mt-4 text-sm leading-6 text-primary-foreground/75">{facilitator.bio}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {facilitator.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
              </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Testimonials({ reviews }: { reviews: PublicReview[] }) {
  const marqueeReviews = reviews.length >= 4 ? reviews : [...reviews, ...reviews].slice(0, Math.max(6, reviews.length * 2));
  const repeatedTrack = [...marqueeReviews, ...marqueeReviews];

  return (
    <section className="nexora-section bg-background">
      <div className="container">
        <SectionHeading
          eyebrow="What People Say"
          title="Stories from our community"
          sub="Public learner reviews shared after completed sessions."
        />
        {!reviews.length ? (
          <Card className="mt-8 bg-white">
            <CardContent className="pt-6">
              <p className="text-base leading-7 text-muted-foreground">
                Public learner reviews will appear here after completed sessions are rated and shared.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-8 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
            <div className="flex w-max gap-5 animate-testimonial-marquee">
              {repeatedTrack.map((review, index) => (
                <Card key={`${review.id}-${index}`} className="w-[320px] shrink-0 bg-white shadow-sm md:w-[360px]">
                  <CardContent className="pt-6">
                    <p className="mb-4 tracking-[0.25em] text-secondary">{"★".repeat(Math.max(1, Math.min(5, review.rating)))}</p>
                    <p className="text-base leading-7">“{review.comment}”</p>
                    <p className="mt-5 text-sm font-semibold text-primary">{review.reviewer_name}</p>
                    <p className="text-xs text-muted-foreground">{review.session_title}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function Cta() {
  return (
    <section className="bg-secondary text-secondary-foreground">
      <div className="container flex flex-col items-start justify-between gap-5 py-12 md:flex-row md:items-center">
        <div>
          <p className="text-2xl font-semibold">Ready to invest in yourself?</p>
          <p className="mt-2 text-sm opacity-80">Join hundreds of professionals across Australia growing with NexoraNeo PD sessions.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild><Link href="/sessions">Browse All Sessions</Link></Button>
        </div>
      </div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, sub, inverse }: { eyebrow: string; title: string; sub?: string; inverse?: boolean }) {
  return (
    <div>
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">{eyebrow}</p>
      <h2 className={`mt-3 max-w-3xl text-3xl font-semibold leading-tight md:text-5xl ${inverse ? "text-white" : "text-primary"}`}>{title}</h2>
      {sub ? <p className={`mt-4 max-w-2xl text-sm leading-7 ${inverse ? "text-primary-foreground/65" : "text-muted-foreground"}`}>{sub}</p> : null}
    </div>
  );
}
