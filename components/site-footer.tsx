import Link from "next/link";
import { Instagram, Linkedin } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { getCurrentSessionLinks } from "@/lib/data";
import { getPublicSiteContent } from "@/lib/site-content";

export async function SiteFooter() {
  const [{ contact }, currentSessions] = await Promise.all([getPublicSiteContent(), getCurrentSessionLinks()]);
  const year = new Date().getFullYear();

  return (
    <footer className="border-t bg-primary text-primary-foreground">
      <div className="container grid gap-8 py-10 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <BrandLogo className="h-10 w-auto" variant="footer" />
          <p className="mt-3 max-w-xl text-sm text-primary-foreground/75">
            Empowering professionals through transformative PD sessions and research guidance — Melbourne, Australia.
          </p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-secondary">Sessions</p>
          {currentSessions.length ? currentSessions.map((session) => (
            <Link
              key={session.slug}
              className="block text-primary-foreground/75 hover:text-white"
              href={`/sessions/${session.slug}`}
            >
              {session.title}
            </Link>
          )) : (
            <Link className="block text-primary-foreground/75 hover:text-white" href="/sessions">
              Current PD Sessions
            </Link>
          )}
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-secondary">Connect</p>
          <Link className="block text-primary-foreground/75 hover:text-white" href="/research">Research</Link>
          <Link className="block text-primary-foreground/75 hover:text-white" href="/about">About</Link>
          <Link className="block text-primary-foreground/75 hover:text-white" href="/contact">Contact Us</Link>
          <Link className="block text-primary-foreground/75 hover:text-white" href="/terms">Terms & Conditions</Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container flex flex-col gap-4 py-5 text-sm text-primary-foreground/70 md:flex-row md:items-center md:justify-between">
          <p>© {year} NexoraNeo. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <a
              aria-label="NexoraNeo on Instagram"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-primary-foreground/80 transition hover:border-secondary/60 hover:bg-white/10 hover:text-white"
              href={contact.instagramUrl}
              rel="noreferrer"
              target="_blank"
            >
              <Instagram className="h-4 w-4" />
            </a>
            <a
              aria-label="NexoraNeo on LinkedIn"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-primary-foreground/80 transition hover:border-secondary/60 hover:bg-white/10 hover:text-white"
              href={contact.linkedinUrl}
              rel="noreferrer"
              target="_blank"
            >
              <Linkedin className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
