import { Badge } from "@/components/ui/badge";
import { ProfileAvatar } from "@/components/ui/profile-avatar";
import { getActiveFacilitators } from "@/lib/data";
import { getPublicSiteContent, type AboutListItem } from "@/lib/site-content";

export default async function AboutPage() {
  const [siteContent, facilitators] = await Promise.all([
    getPublicSiteContent(),
    getActiveFacilitators()
  ]);
  const content = siteContent.about;

  return (
    <>
      <section className="nexora-section bg-background">
        <div className="container">
          <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">{content.eyebrow}</p>
              <h1 className="mt-3 max-w-4xl text-4xl font-semibold leading-tight text-primary md:text-6xl">
                {content.headline}
              </h1>
              <div className="mt-8 space-y-5">
                {content.introParagraphs.map((paragraph) => (
                  <p key={paragraph} className="max-w-3xl text-base leading-8 text-muted-foreground md:text-lg">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            <aside className="rounded-lg border border-secondary/25 bg-white p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-secondary">Vision statement</p>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">
                {content.vision}
              </p>
              <div className="mt-8 border-t border-border pt-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-secondary">Mission statement</p>
                <p className="mt-4 text-sm leading-7 text-muted-foreground">
                  {content.mission}
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="border-y bg-white">
        <div className="container grid gap-6 py-16 lg:grid-cols-2">
          <PrinciplesCard
            eyebrow="Our core values"
            title="What drives the way we teach and support learners"
            items={content.values}
          />
          <PrinciplesCard
            eyebrow="Our ethical principles"
            title="The standards behind every program and interaction"
            items={content.ethics}
          />
        </div>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="container grid gap-8 py-16 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Why NexoraNeo</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight md:text-5xl">
              Professional learning built for real-world application
            </h2>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <StatementPanel label="Vision" body={content.vision} />
            <StatementPanel label="Mission" body={content.mission} />
          </div>
        </div>
      </section>

      <section className="nexora-section bg-background">
        <div className="container">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">{content.teamEyebrow}</p>
          <h2 className="mt-3 max-w-3xl text-3xl font-semibold leading-tight text-primary md:text-5xl">
            {content.teamHeadline}
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
            Meet the facilitators leading NexoraNeo sessions, research guidance, and applied professional development experiences.
          </p>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            {!facilitators.length ? (
              <div className="rounded-lg border bg-white p-6 text-sm text-muted-foreground">
                No facilitators are currently listed.
              </div>
            ) : facilitators.map((facilitator) => (
              <article key={facilitator.id} className="rounded-lg border bg-white p-6">
                <div className="flex gap-5">
                  <ProfileAvatar name={facilitator.name} src={facilitator.avatar_url} size="lg" />
                  <div className="min-w-0">
                    <h3 className="text-xl font-semibold text-primary">{facilitator.name}</h3>
                    <p className="mt-1 text-secondary">{facilitator.title}</p>
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">{facilitator.bio}</p>
                    {facilitator.expertise_tags?.length ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {facilitator.expertise_tags.map((tag) => (
                          <Badge key={tag}>{tag}</Badge>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function PrinciplesCard({
  eyebrow,
  title,
  items
}: {
  eyebrow: string;
  title: string;
  items: AboutListItem[];
}) {
  return (
    <div className="rounded-lg border bg-background p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-secondary">{eyebrow}</p>
      <h2 className="mt-3 max-w-xl text-2xl font-semibold leading-tight text-primary">{title}</h2>
      <div className="mt-8 grid gap-4">
        {items.map((item) => (
          <div key={item.title} className="border-l-2 border-secondary/55 pl-4">
            <p className="font-semibold text-primary">{item.title}</p>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatementPanel({ label, body }: { label: string; body: string }) {
  return (
    <div className="rounded-lg border border-white/15 bg-white/10 p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-secondary">{label}</p>
      <p className="mt-4 text-sm leading-7 text-primary-foreground/78">{body}</p>
    </div>
  );
}
