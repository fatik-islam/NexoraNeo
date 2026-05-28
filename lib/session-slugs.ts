const legacySessionSlugMap: Record<string, string> = {
  "confident-leadership-conversations": "professional-development-workplace-skills",
  "ai-ready-professional-productivity": "compliance-regulatory-training",
  "sustainable-practice-professional-wellbeing": "personal-development-growth"
};

export function getLegacySessionRedirect(slug: string) {
  return legacySessionSlugMap[slug] ?? null;
}
