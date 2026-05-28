import Image from "next/image";
import drShafiPortrait from "../../public/people/dr-shafi-research.jpg";
import {
  BadgeCheck,
  BookMarked,
  BrainCircuit,
  ChartColumnBig,
  FlaskConical,
  GraduationCap,
  Landmark,
  Lightbulb,
  ShieldCheck,
  Trophy
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const keyAreas = [
  { title: "Introduction to Research & Research Methodology", icon: GraduationCap },
  { title: "Research Problem Identification & Proposal Development", icon: Lightbulb },
  { title: "Qualitative, Quantitative & Mixed Research Design", icon: FlaskConical },
  { title: "Data Collection, Analysis & Interpretation Techniques", icon: ChartColumnBig },
  { title: "Research Writing, Publication & Funding Opportunities", icon: BookMarked },
  { title: "Research Ethics & Professional Ethics", icon: ShieldCheck },
  { title: "Emerging Trends in Research & AI Applications", icon: BrainCircuit },
  { title: "Innovation Development, IPR, Patents & Research Protection", icon: Landmark },
  { title: "Practical, Application-Oriented & Expert-Led Learning", icon: BadgeCheck }
] as const;

const specialistTracks = [
  {
    title: "Evidence & Review",
    items: [
      "Systematic Literature Review (SLR), Bibliometrics & Meta analysis",
      "Academic Writing",
      "Reference Management / Citation Tools",
      "Mixed Method Research",
      "Case Study Research"
    ]
  },
  {
    title: "Methods & Analysis",
    items: [
      "Foundations of Qualitative Research & Data Analysis (NVivo, MAXQDA, ATLAS.ti)",
      "Hypothesis Testing & Structural Equation Modelling (SPSS, AMOS, SmartPLS)",
      "Experimental Design & Data Analysis",
      "Scale Development and Validation",
      "Building Theoretical Framework & Questionnaire Development"
    ]
  },
  {
    title: "AI in Research",
    items: [
      "AI Tools & ChatGPT in Research",
      "AI in Research and Teaching",
      "Data Analysis using ChatGPT in R",
      "Artificial Intelligence and its Applications",
      "Machine Learning Applied in Research"
    ]
  },
  {
    title: "Advanced Modelling",
    items: [
      "Deep Learning (Basics & Advanced)",
      "AI using Python",
      "MATLAB for Data Analysis in Research",
      "ISM–AHP–Fuzzy Integrated Decision Making",
      "TOPSIS Modelling (Multi Criteria Decision Making)",
      "Power BI for Research Data Visualisation & Analytics"
    ]
  }
] as const;

const supportingImages = [
  {
    title: "Evidence-Led Inquiry",
    body: "Methodology, review design, and publication pathways built around credible academic standards.",
    imageUrl:
      "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?q=80&w=1400&auto=format&fit=crop"
  },
  {
    title: "Analytics & Visualisation",
    body: "Applied tools for structured analysis, interpretation, and executive-level research communication.",
    imageUrl:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1400&auto=format&fit=crop"
  }
] as const;

export default function ResearchPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-primary text-primary-foreground">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-[0.16]"
          style={{
            backgroundImage:
              "linear-gradient(120deg,rgba(7,22,45,0.96),rgba(12,35,67,0.92)),url('https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=1800&auto=format&fit=crop')"
          }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(201,165,86,0.14),transparent_24%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.04),transparent_22%)]" />
        <div className="container relative py-14 lg:py-18 xl:py-20">
          <div className="grid gap-8 lg:gap-10 xl:grid-cols-[minmax(0,1fr)_480px] xl:items-center">
            <div className="max-w-[39rem]">
              <Badge className="border-secondary/50 bg-secondary/20 text-secondary">
                Research & Innovation
              </Badge>
              <h1 className="mt-5 max-w-[11ch] text-4xl font-semibold leading-[1.03] text-white sm:text-5xl lg:text-[4.2rem] xl:text-[4.7rem]">
                Research guidance from methodology to publication
              </h1>
              <p className="mt-5 max-w-[36rem] text-base leading-7 text-primary-foreground/78 md:text-[1.02rem]">
                Research-focused training that strengthens methodology, analysis, publication readiness,
                and global perspective for today&apos;s academic and professional environment.
              </p>
              <p className="mt-4 max-w-[36rem] text-base leading-7 text-primary-foreground/72">
                Under the guidance of Dr. Shafi, recognised among Stanford University&apos;s Top 2%
                Scientists, participants gain practical insight into the complete research journey.
              </p>
            </div>

            <article className="w-full overflow-hidden rounded-[28px] border border-white/12 bg-white/[0.045] p-4 shadow-[0_24px_80px_rgba(3,12,28,0.16)] backdrop-blur-xl xl:justify-self-end">
              <div className="overflow-hidden rounded-[22px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.045),rgba(255,255,255,0.025))]">
                <div className="relative aspect-[4/3] overflow-hidden bg-primary/25 sm:aspect-[5/4]">
                  <Image
                    src={drShafiPortrait}
                    alt="Dr. Shafi"
                    fill
                    className="object-cover object-[center_18%]"
                    sizes="(min-width: 1280px) 480px, (min-width: 640px) 70vw, 100vw"
                    priority
                    placeholder="blur"
                    quality={92}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/68 via-primary/12 to-transparent" />
                </div>

                <div className="space-y-4 p-6 sm:p-7">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-secondary">
                      Led by Dr. Shafi
                    </p>
                    <h2 className="mt-3 text-[1.65rem] font-semibold leading-tight text-white">Top 2% Scientist with practical research depth</h2>
                    <p className="mt-2 text-sm leading-7 text-primary-foreground/74">
                      Internationally recognised research expertise applied to practical training across
                      methodology, analytics, publication, and responsible AI use.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-2 text-sm text-white">
                      <Trophy className="h-4 w-4 text-secondary" />
                      <span>Stanford Top 2% Scientist</span>
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-2 text-sm text-white">
                      <BrainCircuit className="h-4 w-4 text-secondary" />
                      <span>Research, AI & Innovation</span>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="nexora-section bg-background">
        <div className="container">
          <div className="grid gap-3 md:grid-cols-3">
            <ResearchHighlight
              title="Methodology & Design"
              body="Structured guidance across research design, analysis, and interpretation."
            />
            <ResearchHighlight
              title="AI & Analytics"
              body="Practical use of ChatGPT, Python, machine learning, and research workflows."
            />
            <ResearchHighlight
              title="Publication & Ethics"
              body="Support across writing, ethics, funding pathways, and research protection."
            />
          </div>

          <div className="max-w-3xl">
            <p className="mt-14 text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Key Areas Covered</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight text-primary md:text-5xl">
              Core research capabilities for academic and professional excellence
            </h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground md:text-base">
              A practical research curriculum designed to strengthen methodological thinking, analytical skill,
              ethical judgement, and publishable output.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {keyAreas.map((area) => {
              const Icon = area.icon;
              return (
                <article
                  key={area.title}
                  className="group rounded-[24px] border border-border/70 bg-white/95 p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-secondary/35 hover:shadow-[0_22px_70px_rgba(8,26,51,0.12)]"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-secondary/20 bg-secondary/10 text-secondary transition group-hover:bg-secondary/15">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold leading-7 text-primary">{area.title}</h3>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-y bg-white">
        <div className="container py-16">
          <div className="max-w-4xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Specialised Training</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight text-primary md:text-5xl">
              Practical training across high-value research methods and tools
            </h2>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground md:text-base">
              We provide specialised training across evidence synthesis, qualitative and quantitative methods,
              advanced modelling, AI applications, and research data visualisation.
            </p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            {specialistTracks.map((track) => (
              <article
                key={track.title}
                className="rounded-[24px] border border-border/70 bg-background p-6 shadow-sm"
              >
                <h3 className="text-xl font-semibold text-primary">{track.title}</h3>
                <ul className="mt-5 grid gap-3 text-sm leading-7 text-muted-foreground">
                  {track.items.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span className="mt-[0.78rem] h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="nexora-section bg-background">
        <div className="container">
          <div className="grid gap-5 lg:grid-cols-2">
            {supportingImages.map((item) => (
              <article key={item.title} className="overflow-hidden rounded-[28px] border border-border/70 bg-white shadow-sm">
                <div
                  className="h-72 bg-cover bg-center"
                  style={{
                    backgroundImage: `linear-gradient(180deg,rgba(10,24,46,0.14),rgba(10,24,46,0.06)),url('${item.imageUrl}')`
                  }}
                />
                <div className="p-6">
                  <p className="text-xl font-semibold text-primary">{item.title}</p>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function ResearchHighlight({
  title,
  body
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-[22px] border border-border/70 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-secondary/25 hover:shadow-[0_18px_48px_rgba(8,26,51,0.08)]">
      <p className="text-base font-semibold text-primary">{title}</p>
      <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{body}</p>
    </div>
  );
}
