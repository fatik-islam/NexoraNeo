import { unstable_cache } from "next/cache";
import { createAdminClient, createPublicClient } from "@/lib/insforge";
import type { SiteContentRecord } from "@/lib/types";

export type HeroFocusItem = {
  title: string;
  body: string;
};

export type OfferTrack = {
  title: string;
  points: string[];
};

export type AboutListItem = {
  title: string;
  body: string;
};

export type HeroContent = {
  eyebrow: string;
  locationLabel: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  heroImageUrl: string;
  tags: string[];
  programFocus: HeroFocusItem[];
};

export type AboutContent = {
  eyebrow: string;
  headline: string;
  body: string;
  introParagraphs: string[];
  values: AboutListItem[];
  ethics: AboutListItem[];
  vision: string;
  mission: string;
  teamEyebrow: string;
  teamHeadline: string;
};

export type HomeContent = {
  eyebrow: string;
  headline: string;
  body: string;
  offerTracks: OfferTrack[];
  researchHeadline: string;
  researchPoints: string[];
};

export type FaqItem = {
  question: string;
  answer: string;
};

export type FaqContent = {
  eyebrow: string;
  headline: string;
  body: string;
  items: FaqItem[];
};

export type ContactContent = {
  eyebrow: string;
  headline: string;
  body: string;
  emailCardTitle: string;
  emailCardBody: string;
  emailAddress: string;
  instagramUrl: string;
  linkedinUrl: string;
};

export type SiteContentBundle = {
  hero: HeroContent;
  home: HomeContent;
  about: AboutContent;
  faq: FaqContent;
  contact: ContactContent;
};

type RowMap = Map<string, SiteContentRecord>;

const defaults: SiteContentBundle = {
  hero: {
    eyebrow: "Melbourne, Australia — Est. 2025",
    locationLabel: "Melbourne, Australia — Est. 2025",
    headline: "Professional development that actually transforms you",
    subheadline: "Inspiring PD sessions and research guidance designed to build confidence, spark growth, and elevate your career.",
    primaryCtaLabel: "Browse sessions",
    primaryCtaHref: "/sessions",
    secondaryCtaLabel: "Book Free Consultation",
    secondaryCtaHref: "/contact?subject=Free%20consultation%20enquiry",
    heroImageUrl: "https://images.unsplash.com/photo-1517048676732-d65bc937f952?q=80&w=1800&auto=format&fit=crop",
    tags: ["Leadership", "Confidence building", "Entrepreneurship", "VET professionals", "Security industry", "Personal growth"],
    programFocus: [
      { title: "Applied Growth", body: "Professional development built for immediate use, not abstract theory." },
      { title: "Learner-Centred", body: "Every session is shaped around relevance, confidence, and real progress." },
      { title: "Inclusive by Design", body: "Supportive learning spaces where people can contribute and grow with clarity." },
      { title: "Creative Excellence", body: "Fresh thinking delivered with structure, discipline, and professional standards." }
    ]
  },
  home: {
    eyebrow: "What We Offer",
    headline: "Professional development and research support designed for practical capability",
    body: "Practical, energising sessions and research-focused training delivered online — tailored to real people in real workplaces.",
    offerTracks: [
      {
        title: "Professional Development & Workplace Skills",
        points: [
          "Communication skills",
          "Leadership and team effectiveness",
          "Emotional intelligence",
          "Conflict resolution",
          "Time management and productivity",
          "Customer service excellence",
          "Workplace ethics and professionalism"
        ]
      },
      {
        title: "Compliance & Regulatory Training",
        points: [
          "RTO compliance fundamentals",
          "Understanding VET sector requirements",
          "Assessment validation and moderation",
          "Policies, procedures, and audit readiness",
          "Workplace health and safety awareness",
          "Diversity, equity, and inclusion responsibilities"
        ]
      },
      {
        title: "Personal Development & Growth",
        points: [
          "Confidence building",
          "Creative and critical thinking",
          "Goal setting and personal planning",
          "Professional mindset and resilience",
          "Public speaking and presentation skills",
          "Career development and self-leadership"
        ]
      },
      {
        title: "Business & Entrepreneurship",
        points: [
          "Business planning and strategy",
          "Innovation and problem-solving",
          "Marketing fundamentals",
          "Project planning and execution",
          "Small business start-up essentials"
        ]
      }
    ],
    researchHeadline: "Research Services",
    researchPoints: [
      "Systematic Literature Review (SLR)",
      "Bibliometrics & Meta analysis",
      "Academic Writing",
      "Foundations of Qualitative Research & Data Analysis (NVivo, MAXQDA, ATLAS.ti)",
      "Artificial Intelligence and its Applications",
      "Machine Learning Applied in Research",
      "Deep Learning (Basics & Advanced)",
      "AI using Python",
      "MATLAB for Data Analysis in Research"
    ]
  },
  about: {
    eyebrow: "About NexoraNeo",
    headline: "Professional development, research guidance, and lifelong learning with real-world impact",
    body: "At NexoraNeo, we specialise in delivering powerful professional development workshops designed across a variety of areas to inspire growth, build confidence, and elevate capability. Our mission is simple — to create meaningful learning experiences that spark transformation and empower individuals to thrive in their personal, academic, and professional journeys.\n\nIn addition to professional development programs, we are also committed to supporting scholars, Ph.D. aspirants, academicians, and researchers through specialised research guidance and academic mentoring services.\n\nWe continuously expand our global network of forward-thinking experts, innovators, and strategic partners to build a future-ready ecosystem that empowers learners with transformative opportunities, practical knowledge, and lifelong growth in an evolving global landscape.",
    introParagraphs: [
      "At NexoraNeo, we specialise in delivering powerful professional development workshops designed across a variety of areas to inspire growth, build confidence, and elevate capability. Our mission is simple — to create meaningful learning experiences that spark transformation and empower individuals to thrive in their personal, academic, and professional journeys.",
      "In addition to professional development programs, we are also committed to supporting scholars, Ph.D. aspirants, academicians, and researchers through specialised research guidance and academic mentoring services.",
      "We continuously expand our global network of forward-thinking experts, innovators, and strategic partners to build a future-ready ecosystem that empowers learners with transformative opportunities, practical knowledge, and lifelong growth in an evolving global landscape."
    ],
    values: [
      { title: "Growth", body: "We believe in continuous improvement and the limitless potential of every learner." },
      { title: "Integrity", body: "We operate with honesty, transparency, and professionalism in all our interactions." },
      { title: "Excellence", body: "We deliver high-quality, industry-aligned learning experiences that create real impact." },
      { title: "Creativity", body: "We encourage innovative thinking, fresh ideas, and dynamic learning approaches." },
      { title: "Empowerment", body: "We aim to build confidence, capability, and independence in every individual we support." }
    ],
    ethics: [
      { title: "Learner-Centred Approach", body: "We prioritise the needs, goals, and wellbeing of every participant." },
      { title: "Respect & Inclusivity", body: "We create safe, supportive environments where everyone feels valued." },
      { title: "Professional Responsibility", body: "We ensure all content is accurate, ethical, and aligned with recognised standards." },
      { title: "Confidentiality", body: "We respect the privacy of all participants and handle information responsibly." },
      { title: "Equity", body: "We provide fair and equal access to learning opportunities for all." }
    ],
    vision: "To become a globally trusted platform for professional development, research excellence, and lifelong learning that empowers individuals, educators, researchers, and organisations to thrive in a rapidly evolving world.",
    mission: "To deliver innovative, practical, and transformative learning experiences through professional development programs, research guidance, mentoring, and industry collaboration that enhance skills, inspire growth, foster critical thinking, and create meaningful impact across academic and professional communities.",
    teamEyebrow: "Meet our team",
    teamHeadline: "Facilitators and mentors shaping the NexoraNeo learning experience"
  },
  faq: {
    eyebrow: "FAQ",
    headline: "Common questions",
    body: "Answers about bookings, certificates, verification, and PD delivery.",
    items: [
      { question: "When is a booking confirmed?", answer: "Only after Stripe confirms payment through the webhook. Success redirects never mark a booking paid." },
      { question: "How are certificates issued?", answer: "Certificates require a confirmed booking, attended status, completed session instance and a certificate-eligible session template." },
      { question: "Can I verify a certificate publicly?", answer: "Yes. The verification page exposes only safe certificate metadata and no private account data." },
      { question: "How do online sessions run?", answer: "Online and hybrid sessions can use Zoom, Google Meet, Microsoft Teams, or a custom meeting room link managed from the session schedule." }
    ]
  },
  contact: {
    eyebrow: "Contact Us",
    headline: "Talk to NexoraNeo",
    body: "Send your question or free consultation request here and it will go directly to our team.",
    emailCardTitle: "Email",
    emailCardBody: "Free consult requests, program enquiries, and partnership questions are all handled from this inbox.",
    emailAddress: "info@nexoraneo.com",
    instagramUrl: "https://instagram.com",
    linkedinUrl: "https://linkedin.com"
  }
};

function readString(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function readStringArray(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  const items = value.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean);
  return items.length ? items : fallback;
}

function readFocusArray(value: unknown, fallback: HeroFocusItem[]) {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const title = typeof record.title === "string" ? record.title.trim() : "";
      const body = typeof record.body === "string" ? record.body.trim() : "";
      if (!title) return null;
      return { title, body } satisfies HeroFocusItem;
    })
    .filter(Boolean) as HeroFocusItem[];
  return items.length ? items.slice(0, 5) : fallback;
}

function readAboutListArray(value: unknown, fallback: AboutListItem[]) {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const title = typeof record.title === "string" ? record.title.trim() : "";
      const body = typeof record.body === "string" ? record.body.trim() : "";
      if (!title || !body) return null;
      return { title, body } satisfies AboutListItem;
    })
    .filter(Boolean) as AboutListItem[];
  return items.length ? items : fallback;
}

function readOfferTracks(value: unknown, fallback: OfferTrack[]) {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const title = typeof record.title === "string" ? record.title.trim() : "";
      const points = Array.isArray(record.points)
        ? record.points.map((point) => (typeof point === "string" ? point.trim() : "")).filter(Boolean)
        : [];
      if (!title || !points.length) return null;
      return { title, points } satisfies OfferTrack;
    })
    .filter(Boolean) as OfferTrack[];
  return items.length ? items : fallback;
}

function readFaqArray(value: unknown, fallback: FaqItem[]) {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const question = typeof record.question === "string" ? record.question.trim() : "";
      const answer = typeof record.answer === "string" ? record.answer.trim() : "";
      if (!question || !answer) return null;
      return { question, answer } satisfies FaqItem;
    })
    .filter(Boolean) as FaqItem[];
  return items.length ? items : fallback;
}

function parseParagraphs(value: string, fallback: string[]) {
  const items = value
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return items.length ? items : fallback;
}

function rowMap(rows: SiteContentRecord[]) {
  return new Map(rows.map((row) => [row.content_key, row]));
}

function heroFromRows(rows: RowMap): HeroContent {
  const row = rows.get("hero");
  const metadata = (row?.metadata ?? {}) as Record<string, unknown>;
  return {
    eyebrow: readString(metadata.eyebrow, defaults.hero.eyebrow),
    locationLabel: readString(metadata.locationLabel, defaults.hero.locationLabel),
    headline: readString(row?.title, defaults.hero.headline),
    subheadline: readString(row?.body, defaults.hero.subheadline),
    primaryCtaLabel: readString(metadata.primaryCtaLabel, defaults.hero.primaryCtaLabel),
    primaryCtaHref: readString(metadata.primaryCtaHref, defaults.hero.primaryCtaHref),
    secondaryCtaLabel: readString(metadata.secondaryCtaLabel, defaults.hero.secondaryCtaLabel),
    secondaryCtaHref: readString(metadata.secondaryCtaHref, defaults.hero.secondaryCtaHref),
    heroImageUrl: readString(metadata.heroImageUrl, defaults.hero.heroImageUrl),
    tags: readStringArray(metadata.tags, defaults.hero.tags),
    programFocus: readFocusArray(metadata.programFocus, defaults.hero.programFocus)
  };
}

function homeFromRows(rows: RowMap): HomeContent {
  const row = rows.get("home");
  const metadata = (row?.metadata ?? {}) as Record<string, unknown>;
  const legacyResearchDefault = [
    ...defaults.home.offerTracks,
    {
      title: defaults.home.researchHeadline,
      points: defaults.home.researchPoints
    }
  ];
  const rawTracks = readOfferTracks(metadata.offerTracks, legacyResearchDefault);
  const explicitResearchHeadline = readString(metadata.researchHeadline, defaults.home.researchHeadline);
  const explicitResearchPoints = readStringArray(metadata.researchPoints, []);

  let researchHeadline = explicitResearchHeadline;
  let researchPoints = explicitResearchPoints.length ? explicitResearchPoints : defaults.home.researchPoints;
  let offerTracks = rawTracks;

  if (!explicitResearchPoints.length) {
    const legacyResearchIndex = rawTracks.findIndex((track) => track.title.toLowerCase().includes("research"));
    if (legacyResearchIndex >= 0) {
      researchHeadline = rawTracks[legacyResearchIndex].title;
      researchPoints = rawTracks[legacyResearchIndex].points;
      offerTracks = rawTracks.filter((_, index) => index !== legacyResearchIndex);
    }
  }

  return {
    eyebrow: readString(metadata.eyebrow, defaults.home.eyebrow),
    headline: readString(row?.title, defaults.home.headline),
    body: readString(row?.body, defaults.home.body),
    offerTracks: offerTracks.length ? offerTracks : defaults.home.offerTracks,
    researchHeadline,
    researchPoints
  };
}

function aboutFromRows(rows: RowMap): AboutContent {
  const row = rows.get("about");
  const metadata = (row?.metadata ?? {}) as Record<string, unknown>;
  const body = readString(row?.body, defaults.about.body);
  return {
    eyebrow: readString(metadata.eyebrow, defaults.about.eyebrow),
    headline: readString(row?.title, defaults.about.headline),
    body,
    introParagraphs: parseParagraphs(body, defaults.about.introParagraphs),
    values: readAboutListArray(metadata.values, defaults.about.values),
    ethics: readAboutListArray(metadata.ethics, defaults.about.ethics),
    vision: readString(metadata.vision, defaults.about.vision),
    mission: readString(metadata.mission, defaults.about.mission),
    teamEyebrow: readString(metadata.teamEyebrow, defaults.about.teamEyebrow),
    teamHeadline: readString(metadata.teamHeadline, defaults.about.teamHeadline)
  };
}

function faqFromRows(rows: RowMap): FaqContent {
  const row = rows.get("faq");
  const metadata = (row?.metadata ?? {}) as Record<string, unknown>;
  return {
    eyebrow: readString(metadata.eyebrow, defaults.faq.eyebrow),
    headline: readString(row?.title, defaults.faq.headline),
    body: readString(row?.body, defaults.faq.body),
    items: readFaqArray(metadata.items, defaults.faq.items)
  };
}

function contactFromRows(rows: RowMap): ContactContent {
  const row = rows.get("contact");
  const metadata = (row?.metadata ?? {}) as Record<string, unknown>;
  return {
    eyebrow: readString(metadata.eyebrow, defaults.contact.eyebrow),
    headline: readString(row?.title, defaults.contact.headline),
    body: readString(row?.body, defaults.contact.body),
    emailCardTitle: readString(metadata.emailCardTitle, defaults.contact.emailCardTitle),
    emailCardBody: readString(metadata.emailCardBody, defaults.contact.emailCardBody),
    emailAddress: readString(metadata.emailAddress, defaults.contact.emailAddress),
    instagramUrl: readString(metadata.instagramUrl, defaults.contact.instagramUrl),
    linkedinUrl: readString(metadata.linkedinUrl, defaults.contact.linkedinUrl)
  };
}

function buildBundle(rows: SiteContentRecord[]): SiteContentBundle {
  const mapped = rowMap(rows);
  return {
    hero: heroFromRows(mapped),
    home: homeFromRows(mapped),
    about: aboutFromRows(mapped),
    faq: faqFromRows(mapped),
    contact: contactFromRows(mapped)
  };
}

const getCachedPublicSiteContent = unstable_cache(async () => {
  const client = createPublicClient();
  const { data } = await client.database.from("site_content").select("*");
  return buildBundle((data ?? []) as SiteContentRecord[]);
}, ["site-content"], {
  revalidate: 300,
  tags: ["site-content"]
});

export async function getPublicSiteContent() {
  return getCachedPublicSiteContent();
}

export async function getAdminSiteContent() {
  const client = createAdminClient();
  const { data } = await client.database.from("site_content").select("*").order("content_key", { ascending: true });
  return {
    rows: (data ?? []) as SiteContentRecord[],
    defaults
  };
}

export const siteContentDefaults = defaults;

export function serializeFaqItems(items: FaqItem[]) {
  return items.map((item) => `${item.question}::${item.answer}`).join("\n");
}

export function serializeOfferTracks(items: OfferTrack[]) {
  return items
    .map((item) => [item.title, ...item.points.map((point) => `- ${point}`)].join("\n"))
    .join("\n\n");
}

export function parseOfferTracks(value: string) {
  return value
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
    )
    .map((lines) => {
      const [title = "", ...pointLines] = lines;
      const points = pointLines
        .map((line) => line.replace(/^[-•]\s*/, "").trim())
        .filter(Boolean);
      return {
        title: title.trim(),
        points
      };
    })
    .filter((item) => item.title && item.points.length);
}

export function serializeLineItems(items: string[]) {
  return items.map((item) => `- ${item}`).join("\n");
}

export function parseLineItems(value: string) {
  return value
    .split("\n")
    .map((line) => line.replace(/^[-•]\s*/, "").trim())
    .filter(Boolean);
}

export function parseFaqItems(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [question, ...answerParts] = line.split("::");
      const answer = answerParts.join("::").trim();
      return {
        question: question?.trim() ?? "",
        answer
      };
    })
    .filter((item) => item.question && item.answer);
}

export function serializeFocusItems(items: HeroFocusItem[]) {
  return items.map((item) => `${item.title}::${item.body}`).join("\n");
}

export function parseFocusItems(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title, ...bodyParts] = line.split("::");
      const body = bodyParts.join("::").trim();
      return {
        title: title?.trim() ?? "",
        body
      };
    })
    .filter((item) => item.title);
}

export function serializeAboutItems(items: AboutListItem[]) {
  return items.map((item) => `${item.title}::${item.body}`).join("\n");
}

export function parseAboutItems(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title, ...bodyParts] = line.split("::");
      const body = bodyParts.join("::").trim();
      return {
        title: title?.trim() ?? "",
        body
      };
    })
    .filter((item) => item.title && item.body);
}
