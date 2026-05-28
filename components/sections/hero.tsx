import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HeroContent } from "@/lib/site-content";

export function Hero({ content }: { content: HeroContent }) {
  const reasons = content.programFocus.filter((item) => item.title.trim()).slice(0, 4);

  return (
    <section className="relative overflow-hidden bg-primary text-primary-foreground">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `linear-gradient(110deg,rgba(8,26,51,0.94),rgba(16,42,76,0.84)),url('${content.heroImageUrl}')`
        }}
      />
      <div className="container relative grid items-center gap-8 py-14 md:py-16 lg:gap-10 xl:min-h-[680px] xl:grid-cols-[1.08fr_0.92fr] xl:py-20">
        <div>
          <h1 className="max-w-4xl text-4xl font-semibold leading-[1.02] tracking-normal sm:text-5xl lg:text-6xl xl:text-7xl">
            {content.headline}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-primary-foreground/80 sm:text-lg sm:leading-8 xl:mt-6">
            {content.subheadline}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" variant="secondary">
              <Link href={content.primaryCtaHref}>{content.primaryCtaLabel} <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="mt-10 flex flex-wrap gap-2">
            {content.tags.map((tag) => (
              <span key={tag} className="rounded-sm border border-white/15 px-3 py-1 text-xs text-primary-foreground/55">
                {tag}
              </span>
            ))}
          </div>
        </div>
        <div className="relative w-full overflow-hidden rounded-[22px] border border-white/14 bg-[linear-gradient(180deg,rgba(255,255,255,0.12),rgba(255,255,255,0.06))] p-5 shadow-[0_20px_80px_rgba(3,12,28,0.18)] backdrop-blur-xl sm:p-6 xl:max-w-[610px] xl:justify-self-end xl:p-8">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_55%)]" />
          <div className="relative">
            <p className="text-[11px] font-semibold uppercase tracking-[0.34em] text-secondary">
              Why Choose Us
            </p>
            <div className="mt-5 grid gap-x-6 gap-y-0 divide-y divide-white/10 sm:mt-6 md:grid-cols-2 md:divide-y-0">
              {reasons.map((item) => (
                <div key={item.title} className="py-4 first:pt-0 last:pb-0 md:py-0 md:[&:nth-child(n+3)]:pt-4">
                  <p className="text-[0.98rem] font-semibold leading-7 tracking-tight text-primary-foreground md:text-[1.04rem]">
                    {item.title}
                  </p>
                  {item.body ? (
                    <p className="mt-1.5 text-[12.5px] leading-6 text-primary-foreground/68">
                      {item.body}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
