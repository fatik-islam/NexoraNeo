import { createClient } from "@insforge/sdk";

const baseUrl = process.env.NEXT_PUBLIC_INSFORGE_URL;
const apiKey = process.env.INSFORGE_API_KEY;

if (!baseUrl || !apiKey) {
  throw new Error("Set NEXT_PUBLIC_INSFORGE_URL and INSFORGE_API_KEY before running npm run seed.");
}

const admin = createClient({ baseUrl, anonKey: apiKey, isServerMode: true });

const categories = [
  {
    name: "Professional Development & Workplace Skills",
    slug: "professional-development-workplace-skills",
    legacySlugs: ["leadership"],
    description: "Communication, leadership, productivity, service excellence, and professional workplace capability."
  },
  {
    name: "Compliance & Regulatory Training",
    slug: "compliance-regulatory-training",
    legacySlugs: ["teaching-practice"],
    description: "RTO compliance, VET sector requirements, audit readiness, assessment validation, WHS, and inclusive practice."
  },
  {
    name: "Personal Development & Growth",
    slug: "personal-development-growth",
    legacySlugs: ["wellbeing"],
    description: "Confidence, resilience, critical thinking, presentation presence, and sustainable self-leadership."
  },
  {
    name: "Business & Entrepreneurship",
    slug: "business-entrepreneurship",
    legacySlugs: ["digital-capability"],
    description: "Business strategy, innovation, marketing fundamentals, project execution, and practical start-up planning."
  }
];

const facilitators = [
  { name: "Dr Amelia Hart", title: "Leadership and coaching facilitator", bio: "Melbourne-based facilitator specialising in feedback culture, coaching conversations and professional learning design.", expertise_tags: ["Leadership", "Coaching", "Feedback"] },
  { name: "Marcus Lee", title: "Digital capability strategist", bio: "Works with Australian teams to implement practical AI, workflow automation and responsible digital practice.", expertise_tags: ["AI", "Productivity", "Implementation"] },
  { name: "Priya Nair", title: "Wellbeing and inclusion consultant", bio: "Designs sessions that turn wellbeing, inclusion and reflective practice into repeatable workplace behaviours.", expertise_tags: ["Wellbeing", "Inclusion", "Teams"] }
];

const sessions = [
  {
    categorySlug: "professional-development-workplace-skills",
    title: "Professional Development & Workplace Skills",
    slug: "professional-development-workplace-skills",
    legacySlugs: ["confident-leadership-conversations"],
    description: "Practical workplace development focused on communication, leadership, emotional intelligence, productivity, customer service, and professional conduct.",
    learning_objectives: [
      "Communication skills",
      "Leadership and team effectiveness",
      "Emotional intelligence",
      "Conflict resolution",
      "Time management and productivity",
      "Customer service excellence",
      "Workplace ethics and professionalism"
    ],
    duration_minutes: 180,
    pd_hours: 3,
    base_price: 240,
    delivery_modes: ["online"],
    facilitatorIndex: 0,
    startOffsetDays: 7
  },
  {
    categorySlug: "compliance-regulatory-training",
    title: "Compliance & Regulatory Training",
    slug: "compliance-regulatory-training",
    legacySlugs: ["ai-ready-professional-productivity"],
    description: "Applied compliance training covering RTO foundations, VET requirements, audit readiness, assessment validation, WHS awareness, and inclusion responsibilities.",
    learning_objectives: [
      "RTO compliance fundamentals",
      "Understanding VET sector requirements",
      "Assessment validation and moderation",
      "Policies, procedures, and audit readiness",
      "Workplace health and safety awareness",
      "Diversity, equity, and inclusion responsibilities"
    ],
    duration_minutes: 150,
    pd_hours: 2.5,
    base_price: 220,
    delivery_modes: ["online"],
    facilitatorIndex: 1,
    startOffsetDays: 14
  },
  {
    categorySlug: "personal-development-growth",
    title: "Personal Development & Growth",
    slug: "personal-development-growth",
    legacySlugs: ["sustainable-practice-professional-wellbeing"],
    description: "Development sessions designed to strengthen confidence, resilience, critical thinking, self-leadership, and professional presence.",
    learning_objectives: [
      "Confidence building",
      "Creative and critical thinking",
      "Goal setting and personal planning",
      "Professional mindset and resilience",
      "Public speaking and presentation skills",
      "Career development and self-leadership"
    ],
    duration_minutes: 120,
    pd_hours: 2,
    base_price: 180,
    delivery_modes: ["online"],
    facilitatorIndex: 2,
    startOffsetDays: 21
  },
  {
    categorySlug: "business-entrepreneurship",
    title: "Business & Entrepreneurship",
    slug: "business-entrepreneurship",
    legacySlugs: [],
    description: "Entrepreneurial learning focused on planning, strategy, innovation, marketing, project execution, and practical start-up essentials.",
    learning_objectives: [
      "Business planning and strategy",
      "Innovation and problem-solving",
      "Marketing fundamentals",
      "Project planning and execution",
      "Small business start-up essentials"
    ],
    duration_minutes: 150,
    pd_hours: 2.5,
    base_price: 230,
    delivery_modes: ["online"],
    facilitatorIndex: 1,
    startOffsetDays: 28
  }
];

function uniq(values) {
  return [...new Set(values.filter(Boolean))];
}

async function insertIfMissing(table, field, value, payload) {
  const { data } = await admin.database.from(table).select("*").eq(field, value).maybeSingle();
  if (data) return data;
  const { data: inserted, error } = await admin.database.from(table).insert([payload]).select().single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return inserted;
}

async function upsertBySlugs(table, slugs, payload) {
  const candidates = uniq(slugs);
  const { data: existingRows, error: lookupError } = await admin.database.from(table).select("*").in("slug", candidates);
  if (lookupError) throw new Error(`${table}: ${lookupError.message}`);
  const existing = existingRows?.find((row) => row.slug === payload.slug) ?? existingRows?.[0];

  if (!existing) {
    const { data: inserted, error } = await admin.database.from(table).insert([payload]).select().single();
    if (error) throw new Error(`${table}: ${error.message}`);
    return inserted;
  }

  const { data: updated, error } = await admin.database.from(table).update(payload).eq("id", existing.id).select().single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return updated;
}

function nextSessionDate(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  date.setHours(10, 0, 0, 0);
  return date;
}

async function ensureUpcomingInstance(template, session, facilitatorId) {
  const { data: existingRows, error } = await admin.database
    .from("session_instances")
    .select("*")
    .eq("session_template_id", template.id)
    .order("start_time", { ascending: true });

  if (error) throw new Error(`session_instances: ${error.message}`);

  const now = new Date();
  const futureActive = (existingRows ?? []).find((row) => {
    const startsInFuture = new Date(row.start_time).getTime() > now.getTime() - 12 * 60 * 60 * 1000;
    return startsInFuture && ["draft", "published"].includes(row.status);
  });

  if (futureActive) {
    const patch = {
      facilitator_id: facilitatorId,
      timezone: "Australia/Melbourne",
      delivery_mode: session.delivery_modes[0],
      location: null,
      meeting_provider: "custom",
      access_instructions: futureActive.access_instructions ?? "Joining instructions will be shared after booking confirmation.",
      status: "published"
    };

    const { error: updateError } = await admin.database.from("session_instances").update(patch).eq("id", futureActive.id);
    if (updateError) throw new Error(`session_instances: ${updateError.message}`);
    return;
  }

  const start = nextSessionDate(session.startOffsetDays);
  const end = new Date(start.getTime() + session.duration_minutes * 60_000);
  const { error: insertError } = await admin.database.from("session_instances").insert([{
    session_template_id: template.id,
    facilitator_id: facilitatorId,
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    timezone: "Australia/Melbourne",
    delivery_mode: session.delivery_modes[0],
    location: null,
    meeting_url: null,
    meeting_provider: "custom",
    host_meeting_url: null,
    access_instructions: "Joining instructions will be shared after booking confirmation.",
    status: "published"
  }]);
  if (insertError) throw new Error(`session_instances: ${insertError.message}`);
}

const categoryRows = {};
for (const category of categories) {
  categoryRows[category.slug] = await upsertBySlugs("session_categories", [category.slug, ...(category.legacySlugs ?? [])], {
    name: category.name,
    slug: category.slug,
    description: category.description
  });
}
const facilitatorRows = [];
for (const facilitator of facilitators) {
  facilitatorRows.push(await insertIfMissing("facilitators", "name", facilitator.name, facilitator));
}
for (const session of sessions) {
  const template = await upsertBySlugs("session_templates", [session.slug, ...(session.legacySlugs ?? [])], {
    category_id: categoryRows[session.categorySlug].id,
    title: session.title,
    slug: session.slug,
    description: session.description,
    learning_objectives: session.learning_objectives,
    duration_minutes: session.duration_minutes,
    pd_hours: session.pd_hours,
    base_price: session.base_price,
    delivery_modes: session.delivery_modes,
    certificate_eligible: true,
    status: "published"
  });
  await ensureUpcomingInstance(template, session, facilitatorRows[session.facilitatorIndex % facilitatorRows.length].id);
}
await insertIfMissing("certificate_templates", "name", "Default NexoraNeo Certificate", {
  name: "Default NexoraNeo Certificate",
  html_template: "<h1>NexoraNeo Certificate</h1><p>{{participant_name}} completed {{session_title}}</p>",
  is_default: true
});
console.log("Seed data complete.");
