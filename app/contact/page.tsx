import { ArrowUpRight, Instagram, Linkedin, Mail, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getPublicSiteContent } from "@/lib/site-content";

function resolveSubject(subject?: string) {
  const value = subject?.trim();
  if (!value) return "";
  return value.slice(0, 120);
}

function resolveText(value?: string, maxLength = 3000) {
  const text = value?.trim();
  if (!text) return "";
  return text.slice(0, maxLength);
}

export default async function ContactPage({
  searchParams
}: {
  searchParams: Promise<{
    subject?: string;
    saved?: string;
    error?: string;
    fullName?: string;
    email?: string;
    message?: string;
    contactError?: string;
  }>;
}) {
  const params = await searchParams;
  const content = (await getPublicSiteContent()).contact;
  const defaultSubject = resolveSubject(params.subject);
  const defaultName = resolveText(params.fullName, 120);
  const defaultEmail = resolveText(params.email, 160);
  const defaultMessage = resolveText(params.message);
  const validationError = resolveText(params.contactError, 180);
  const messagePlaceholder = defaultSubject.toLowerCase().includes("consult")
    ? "Tell us what kind of session, research, or organisational support you want to discuss."
    : "Tell us how we can help.";

  return (
    <section className="nexora-section relative overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(201,165,86,0.12),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(15,33,60,0.07),transparent_34%)]">
      <div className="container relative">
        <div className="grid gap-8 xl:grid-cols-[0.92fr_1.08fr] xl:items-start">
          <div className="space-y-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">{content.eyebrow}</p>
              <h1 className="mt-3 text-4xl font-semibold leading-tight text-primary md:text-6xl">{content.headline}</h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
                {content.body}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
              <ContactInfoCard
                description={content.emailCardBody}
                href={`mailto:${content.emailAddress}`}
                icon={<Mail className="h-5 w-5" />}
                label={content.emailCardTitle}
                title={content.emailAddress}
              />

              <Card className="overflow-hidden border-border/70 bg-white/95 shadow-sm">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-secondary">Social</p>
                      <h2 className="mt-3 text-xl font-semibold text-primary">Stay connected with NexoraNeo</h2>
                    </div>
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-primary/10 bg-primary/[0.04] text-primary">
                      <MessageSquareText className="h-5 w-5" />
                    </span>
                  </div>
                  <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">
                    Follow our updates, thought leadership, and new session announcements through our public channels.
                  </p>
                  <div className="mt-5 flex items-center gap-3">
                    <SocialLink href={content.instagramUrl} label="NexoraNeo on Instagram">
                      <Instagram className="h-4 w-4" />
                    </SocialLink>
                    <SocialLink href={content.linkedinUrl} label="NexoraNeo on LinkedIn">
                      <Linkedin className="h-4 w-4" />
                    </SocialLink>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <Card className="relative overflow-hidden border-border/70 bg-white/95 shadow-[0_24px_70px_rgba(8,26,51,0.08)]">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-secondary/80 via-secondary/40 to-transparent" />
            <div className="absolute right-0 top-0 h-28 w-28 rounded-full bg-secondary/10 blur-3xl" />
            <CardHeader className="relative border-b border-border/70 pb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-secondary">Direct Enquiry</p>
              <CardTitle className="mt-2 text-2xl text-primary">Send an Enquiry</CardTitle>
              <p className="text-sm leading-6 text-muted-foreground">
                Use the form for programme questions, organisational enquiries, or consultation requests.
              </p>
            </CardHeader>
            <CardContent className="relative p-6">
            {params.saved === "contact" ? (
              <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Your enquiry has been sent. We will reply from {content.emailAddress}.
              </div>
            ) : null}
            {params.error === "contact-validation" ? (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {validationError || "Check the form and try again."}
              </div>
            ) : null}
            {params.error === "contact-send" ? (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                We could not send your enquiry right now. Please try again or email {content.emailAddress} directly.
              </div>
            ) : null}

              <form action="/api/contact" method="post" className="space-y-5">
              <input type="hidden" name="redirectTo" value={defaultSubject ? `/contact?subject=${encodeURIComponent(defaultSubject)}` : "/contact"} />
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="contact-full-name">Full Name</Label>
                    <Input id="contact-full-name" name="fullName" required minLength={2} defaultValue={defaultName} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contact-email">Email</Label>
                    <Input id="contact-email" name="email" type="email" required defaultValue={defaultEmail} />
                  </div>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="contact-subject">Subject</Label>
                  <Input id="contact-subject" name="subject" required minLength={2} defaultValue={defaultSubject} placeholder="Free Consultation Enquiry" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    name="message"
                    required
                    minLength={10}
                    defaultValue={defaultMessage}
                    placeholder={messagePlaceholder}
                    className="min-h-[190px]"
                  />
                  <p className="text-xs text-muted-foreground">Include at least 10 characters so we have enough detail to reply properly.</p>
                </div>
                <div className="flex flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">
                    We reply directly from <span className="font-medium text-primary">{content.emailAddress}</span>.
                  </p>
                  <Button type="submit" className="h-11 px-6">Send Enquiry</Button>
              </div>
            </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function ContactInfoCard({
  label,
  title,
  description,
  href,
  icon
}: {
  label: string;
  title: string;
  description: string;
  href: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden border-border/70 bg-white/95 shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-secondary">{label}</p>
            <a className="mt-3 inline-flex items-center gap-2 text-lg font-semibold text-primary transition hover:text-secondary" href={href}>
              {title}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-primary/10 bg-primary/[0.04] text-primary">
            {icon}
          </span>
        </div>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

function SocialLink({
  href,
  label,
  children
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <a
      aria-label={label}
      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border/80 bg-primary/[0.03] text-primary transition hover:border-secondary/50 hover:bg-primary/[0.06]"
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      {children}
    </a>
  );
}
