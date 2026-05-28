import { unstable_cache, unstable_noStore as noStore } from "next/cache";
import { createAdminClient, createPublicClient } from "@/lib/insforge";
import type { CertificateVerification, Facilitator, PublicReview, Review, SessionCategory, SessionInstance, SessionTemplate } from "@/lib/types";

const getCachedPublicHomeData = unstable_cache(async () => {
  const publicClient = createPublicClient();
  const admin = createAdminClient();
  const [templates, instances, facilitators, reviews] = await Promise.all([
    publicClient.database.from("session_templates").select("*").eq("status", "published").order("title", { ascending: true }).limit(50),
    publicClient.database.from("session_instances").select("*").eq("status", "published").order("start_time", { ascending: true }).limit(24),
    publicClient.database.from("facilitators").select("*").eq("is_active", true).limit(4),
    publicClient.database.from("reviews").select("*").eq("is_public", true).order("created_at", { ascending: false }).limit(12)
  ]);

  const templateRows = (templates.data ?? []) as SessionTemplate[];
  const instanceRows = (instances.data ?? []) as SessionInstance[];
  const facilitatorRows = (facilitators.data ?? []) as Facilitator[];
  const reviewRows = (reviews.data ?? []) as Review[];
  const templateById = new Map(templateRows.map((template) => [template.id, template]));
  const visibleInstances = instanceRows
    .filter((instance) => Boolean(templateById.get(instance.session_template_id)) && instance.date_announced !== false)
    .slice(0, 6);

  const publicReviews = await hydratePublicReviews(reviewRows, admin);

  return {
    templates: templateRows,
    instances: visibleInstances,
    facilitators: facilitatorRows,
    reviews: publicReviews
  };
}, ["public-home-data"], {
  revalidate: 300,
  tags: ["public-home", "sessions", "session-instances", "facilitators"]
});

export async function getPublicHomeData() {
  return getCachedPublicHomeData();
}

export async function getFeaturedCurrentSession() {
  const data = await getPublicHomeData();
  const templateById = new Map(data.templates.map((template) => [template.id, template]));
  const instance = data.instances[0];
  if (!instance) return null;
  const template = templateById.get(instance.session_template_id);
  if (!template) return null;

  return {
    title: template.title,
    slug: template.slug,
    instance
  };
}

export async function getCurrentSessionLinks(limit = 4) {
  const data = await getPublicHomeData();
  const templateById = new Map(data.templates.map((template) => [template.id, template]));
  const seen = new Set<string>();

  return data.instances
    .map((instance) => templateById.get(instance.session_template_id))
    .filter((template): template is SessionTemplate => Boolean(template))
    .filter((template) => {
      if (seen.has(template.id)) return false;
      seen.add(template.id);
      return true;
    })
    .slice(0, limit)
    .map((template) => ({
      title: template.title,
      slug: template.slug
    }));
}

function toDisplayName(fullName: string | null | undefined) {
  if (!fullName) return "NexoraNeo learner";
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? "NexoraNeo learner";
  const last = parts.at(-1);
  return `${parts[0]} ${last?.[0] ?? ""}.`;
}

async function hydratePublicReviews(reviews: Review[], admin: ReturnType<typeof createAdminClient>) {
  const visibleReviews = reviews.filter((review) => review.comment?.trim());
  if (!visibleReviews.length) return [];

  const profileIds = [...new Set(visibleReviews.map((review) => review.user_id))];
  const sessionIds = [...new Set(visibleReviews.map((review) => review.session_instance_id))];
  const [{ data: profiles }, { data: instances }] = await Promise.all([
    admin.database.from("profiles").select("id, full_name").in("id", profileIds),
    admin.database.from("session_instances").select("id, session_template_id").in("id", sessionIds)
  ]);

  const templateIds = [...new Set((instances ?? []).map((instance: any) => instance.session_template_id))];
  const { data: templates } = templateIds.length
    ? await admin.database.from("session_templates").select("id, title").in("id", templateIds)
    : { data: [] };

  const profileById = new Map((profiles ?? []).map((profile: any) => [profile.id, profile]));
  const instanceById = new Map((instances ?? []).map((instance: any) => [instance.id, instance]));
  const templateById = new Map((templates ?? []).map((template: any) => [template.id, template]));

  const customerReviews = visibleReviews.slice(0, 6).map((review) => {
    const instance = instanceById.get(review.session_instance_id);
    const template = instance ? templateById.get(instance.session_template_id) : null;
    const profile = profileById.get(review.user_id);
    return {
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      created_at: review.created_at,
      reviewer_name: toDisplayName(profile?.full_name),
      session_title: template?.title ?? "NexoraNeo session"
    } satisfies PublicReview;
  });

  return customerReviews.slice(0, 9);
}

const getCachedSessions = unstable_cache(async () => {
  const client = createPublicClient();
  const { data } = await client.database
    .from("session_templates")
    .select("*")
    .eq("status", "published")
    .order("title", { ascending: true });
  return (data ?? []) as SessionTemplate[];
}, ["public-session-list"], {
  revalidate: 300,
  tags: ["sessions"]
});

export async function getSessions() {
  return getCachedSessions();
}

const getCachedSessionBySlug = unstable_cache(async (slug: string) => {
  const client = createPublicClient();
  const { data: template } = await client.database
    .from("session_templates")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (!template) return null;
  const [{ data: instances }, { data: facilitators }] = await Promise.all([
    client.database.from("session_instances").select("*").eq("session_template_id", template.id).eq("status", "published").order("start_time"),
    client.database.from("facilitators").select("*").eq("is_active", true)
  ]);
  const visibleInstances = ((instances ?? []) as SessionInstance[]).filter((instance) => instance.date_announced !== false);
  return {
    template: template as SessionTemplate,
    instances: visibleInstances,
    facilitators: (facilitators ?? []) as Facilitator[]
  };
}, ["public-session-detail"], {
  revalidate: 300,
  tags: ["sessions", "session-instances", "facilitators"]
});

export async function getSessionBySlug(slug: string) {
  return getCachedSessionBySlug(slug);
}

const getCachedActiveFacilitators = unstable_cache(async () => {
  const client = createPublicClient();
  const { data } = await client.database.from("facilitators").select("*").eq("is_active", true);
  return (data ?? []) as Facilitator[];
}, ["public-facilitators"], {
  revalidate: 300,
  tags: ["facilitators"]
});

export async function getActiveFacilitators() {
  return getCachedActiveFacilitators();
}

const getCachedSessionCategories = unstable_cache(async () => {
  const client = createPublicClient();
  const { data } = await client.database.from("session_categories").select("*").order("name", { ascending: true });
  return (data ?? []) as SessionCategory[];
}, ["public-session-categories"], {
  revalidate: 300,
  tags: ["sessions"]
});

export async function getSessionCategories() {
  return getCachedSessionCategories();
}

const getCachedPublishedInstances = unstable_cache(async () => {
  const client = createPublicClient();
  const { data } = await client.database
    .from("session_instances")
    .select("*")
    .eq("status", "published")
    .order("start_time", { ascending: true });
  return (data ?? []) as SessionInstance[];
}, ["public-published-instances"], {
  revalidate: 300,
  tags: ["session-instances"]
});

export async function getPublishedInstances() {
  return getCachedPublishedInstances();
}

export async function getSessionsCatalog(filters?: {
  q?: string;
  category?: string;
  format?: string;
  price?: string;
  date?: string;
  facilitator?: string;
  sort?: string;
}) {
  const [templates, categories, instances, facilitators] = await Promise.all([
    getSessions(),
    getSessionCategories(),
    getPublishedInstances(),
    getActiveFacilitators()
  ]);

  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const facilitatorById = new Map(facilitators.map((facilitator) => [facilitator.id, facilitator]));
  const now = new Date();
  const next30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const next90 = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  const entries = templates.map((template) => {
    const templateInstances = instances.filter((instance) => instance.session_template_id === template.id);
    const announcedInstances = templateInstances.filter((instance) => instance.date_announced !== false);
    const facilitatorNames = [...new Set(templateInstances.map((instance) => facilitatorById.get(instance.facilitator_id ?? "")?.name).filter(Boolean))] as string[];
    const nextInstance = announcedInstances[0] ?? null;
    const hasAnnouncedDate = Boolean(nextInstance);
    const isPlanned = !hasAnnouncedDate;
    return {
      template,
      category: categoryById.get(template.category_id) ?? null,
      instances: templateInstances,
      announcedInstances,
      facilitatorNames,
      nextInstance,
      hasAnnouncedDate,
      isPlanned
    };
  });

  const q = filters?.q?.trim().toLowerCase();
  let filtered = entries.filter((entry) => {
    if (q) {
      const haystack = `${entry.template.title} ${entry.template.description} ${entry.facilitatorNames.join(" ")}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (filters?.category && entry.category?.slug !== filters.category) return false;
    if (filters?.format && !entry.template.delivery_modes.includes(filters.format as SessionInstance["delivery_mode"])) return false;
    if (filters?.facilitator && !entry.instances.some((instance) => instance.facilitator_id === filters.facilitator)) return false;
    if (filters?.price === "under-200" && Number(entry.template.base_price) >= 200) return false;
    if (filters?.price === "200-239" && (Number(entry.template.base_price) < 200 || Number(entry.template.base_price) >= 240)) return false;
    if (filters?.price === "240-plus" && Number(entry.template.base_price) < 240) return false;
    if (filters?.date === "next-30" && !entry.instances.some((instance) => {
      const start = new Date(instance.start_time);
      return start >= now && start <= next30;
    })) return false;
    if (filters?.date === "next-90" && !entry.instances.some((instance) => {
      const start = new Date(instance.start_time);
      return start >= now && start <= next90;
    })) return false;
    return true;
  });

  switch (filters?.sort) {
    case "price-desc":
      filtered = filtered.sort((a, b) => Number(b.template.base_price) - Number(a.template.base_price));
      break;
    case "price-asc":
      filtered = filtered.sort((a, b) => Number(a.template.base_price) - Number(b.template.base_price));
      break;
    case "title":
      filtered = filtered.sort((a, b) => a.template.title.localeCompare(b.template.title));
      break;
    default:
      filtered = filtered.sort((a, b) => {
        const aTime = a.nextInstance ? new Date(a.nextInstance.start_time).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.nextInstance ? new Date(b.nextInstance.start_time).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      });
      break;
  }

  return {
    categories,
    facilitators,
    sessions: filtered,
    currentSessions: filtered.filter((entry) => entry.hasAnnouncedDate && !entry.isPlanned),
    plannedSessions: filtered.filter((entry) => entry.isPlanned)
  };
}

export async function getCertificateVerification(code: string) {
  noStore();
  const client = createAdminClient();
  const { data } = await client.database
    .from("public_certificate_verifications")
    .select("*")
    .eq("verification_code", code)
    .maybeSingle();
  return data as CertificateVerification | null;
}

export async function getAdminMetrics() {
  noStore();
  const client = createAdminClient();
  const [bookings, payments, instances, attendance, certificates] = await Promise.all([
    client.database.from("bookings").select("*"),
    client.database.from("payments").select("*").eq("status", "paid"),
    client.database.from("session_instances").select("*"),
    client.database.from("attendance_records").select("*"),
    client.database.from("certificates").select("*")
  ]);
  const now = new Date();
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  startOfWeek.setHours(0, 0, 0, 0);
  const paidPayments = payments.data ?? [];
  const bookingRows = bookings.data ?? [];
  const revenueThisMonth = paidPayments.reduce((sum: number, payment: any) => {
    const createdAt = payment.created_at ? new Date(payment.created_at) : null;
    if (!createdAt || createdAt < startOfMonth) return sum;
    return sum + Number(payment.amount ?? 0);
  }, 0);
  const bookingsThisWeek = bookingRows.filter((booking: any) => {
    const bookedAt = booking.booked_at ? new Date(booking.booked_at) : null;
    return bookedAt && bookedAt >= startOfWeek;
  }).length;
  return {
    revenue: revenueThisMonth,
    bookingsThisWeek,
    bookings: bookingRows,
    payments: paidPayments,
    instances: instances.data ?? [],
    attendance: attendance.data ?? [],
    certificates: certificates.data ?? []
  };
}
