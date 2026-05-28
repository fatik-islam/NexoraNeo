import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { safeRedirectTarget, withStatus } from "@/lib/redirects";
import { parseAboutItems, parseFaqItems, parseFocusItems, parseLineItems, parseOfferTracks } from "@/lib/site-content";
import { createAdminClient } from "@/lib/insforge";

function baseRedirect(redirectTo: string, request: NextRequest) {
  return new URL(redirectTo, request.url);
}

export async function POST(request: NextRequest) {
  const { profile } = await requireProfile(["admin"]);
  const form = await request.formData();
  const section = String(form.get("section") ?? "");
  const redirectTo = safeRedirectTarget(form.get("redirectTo"), "/admin?tab=content");
  const admin = createAdminClient();

  if (!["hero", "home", "about", "faq", "contact"].includes(section)) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "unknown_content_section"), request.url), 303);
  }

  let title = "";
  let body = "";
  let metadata: Record<string, unknown> = {};

  if (section === "hero") {
    title = String(form.get("headline") ?? "").trim();
    body = String(form.get("subheadline") ?? "").trim();
    metadata = {
      eyebrow: String(form.get("eyebrow") ?? "").trim(),
      locationLabel: String(form.get("locationLabel") ?? "").trim(),
      primaryCtaLabel: String(form.get("primaryCtaLabel") ?? "").trim(),
      primaryCtaHref: String(form.get("primaryCtaHref") ?? "").trim(),
      secondaryCtaLabel: String(form.get("secondaryCtaLabel") ?? "").trim(),
      secondaryCtaHref: String(form.get("secondaryCtaHref") ?? "").trim(),
      heroImageUrl: String(form.get("heroImageUrl") ?? "").trim(),
      tags: String(form.get("tags") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
      programFocus: parseFocusItems(String(form.get("programFocus") ?? ""))
    };
  }

  if (section === "home") {
    title = String(form.get("headline") ?? "").trim();
    body = String(form.get("body") ?? "").trim();
    metadata = {
      eyebrow: String(form.get("eyebrow") ?? "").trim(),
      offerTracks: parseOfferTracks(String(form.get("offerTracks") ?? "")),
      researchHeadline: String(form.get("researchHeadline") ?? "").trim(),
      researchPoints: parseLineItems(String(form.get("researchPoints") ?? ""))
    };
  }

  if (section === "about") {
    title = String(form.get("headline") ?? "").trim();
    body = String(form.get("body") ?? "").trim();
    metadata = {
      eyebrow: String(form.get("eyebrow") ?? "").trim(),
      values: parseAboutItems(String(form.get("values") ?? "")),
      ethics: parseAboutItems(String(form.get("ethics") ?? "")),
      vision: String(form.get("vision") ?? "").trim(),
      mission: String(form.get("mission") ?? "").trim(),
      teamEyebrow: String(form.get("teamEyebrow") ?? "").trim(),
      teamHeadline: String(form.get("teamHeadline") ?? "").trim()
    };
  }

  if (section === "faq") {
    title = String(form.get("headline") ?? "").trim();
    body = String(form.get("body") ?? "").trim();
    metadata = {
      eyebrow: String(form.get("eyebrow") ?? "").trim(),
      items: parseFaqItems(String(form.get("items") ?? ""))
    };
  }

  if (section === "contact") {
    title = String(form.get("headline") ?? "").trim();
    body = String(form.get("body") ?? "").trim();
    metadata = {
      eyebrow: String(form.get("eyebrow") ?? "").trim(),
      emailCardTitle: String(form.get("emailCardTitle") ?? "").trim(),
      emailCardBody: String(form.get("emailCardBody") ?? "").trim(),
      emailAddress: String(form.get("emailAddress") ?? "").trim(),
      instagramUrl: String(form.get("instagramUrl") ?? "").trim(),
      linkedinUrl: String(form.get("linkedinUrl") ?? "").trim()
    };
  }

  if (!title || !body) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", "content_validation"), request.url), 303);
  }

  const { data, error } = await admin.database
    .from("site_content")
    .upsert([{
      content_key: section,
      title,
      body,
      metadata
    }], { onConflict: "content_key" })
    .select()
    .single();
  if (error) {
    return NextResponse.redirect(new URL(withStatus(redirectTo, "error", error.message), request.url), 303);
  }

  await admin.database.from("audit_logs").insert([{
    actor_user_id: profile.id,
    action: "site_content.updated",
    entity_type: "site_content",
    entity_id: (data as any).id,
    metadata: {
      section
    }
  }]);

  revalidateTag("site-content");
  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/faq");
  revalidatePath("/contact");
  revalidatePath("/terms");

  return NextResponse.redirect(baseRedirect(withStatus(redirectTo, "saved", "content"), request), 303);
}
