"use client";

import Link from "next/link";
import { CalendarDays, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { SessionInstance } from "@/lib/types";

type CurrentSessionBannerProps = {
  session: {
    title: string;
    slug: string;
    instance: Pick<SessionInstance, "start_time" | "timezone" | "delivery_mode">;
  } | null;
};

function formatSessionDate(value: string, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-AU", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "numeric",
      minute: "2-digit",
      timeZone
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString("en-AU");
  }
}

export function CurrentSessionBanner({ session }: CurrentSessionBannerProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const initialPathname = useRef(pathname);

  useEffect(() => {
    if (!session) {
      setOpen(false);
      return;
    }

    if (initialPathname.current !== "/") {
      setOpen(false);
      return;
    }

    if (pathname !== "/") {
      setOpen(false);
      return;
    }

    const storageKey = `nexoraneo-home-announcement:${session.slug}:${session.instance.start_time}`;
    const hasSeenAnnouncement = window.sessionStorage.getItem(storageKey);

    if (hasSeenAnnouncement) {
      setOpen(false);
      return;
    }

    window.sessionStorage.setItem(storageKey, "seen");
    setOpen(true);
  }, [pathname, session]);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!session || !open) return null;

  const when = formatSessionDate(
    session.instance.start_time,
    session.instance.timezone || "Australia/Melbourne"
  );
  const formatLabel = session.instance.delivery_mode === "in_person" ? "In Person" : "Online";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 py-8 backdrop-blur-[2px] sm:items-center sm:px-6">
      <div className="relative w-full max-w-5xl overflow-hidden rounded-xl border border-border/80 bg-white shadow-[0_30px_100px_rgba(6,18,38,0.3)]">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-black/5 hover:text-primary"
          aria-label="Close announcement"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="px-5 pb-5 pt-8 sm:px-8 sm:pb-6 sm:pt-10">
          <h2 className="text-center text-2xl font-semibold tracking-tight text-[#d13c2e] sm:text-3xl">
            Important Announcement
          </h2>

          <div className="mt-8 space-y-6 text-left">
            <div className="space-y-3">
              <p className="text-base font-semibold leading-8 text-primary sm:text-lg">
                The current NexoraNeo professional development session is now open for bookings.
              </p>
              <p className="text-base leading-8 text-primary sm:text-lg">
                <Link
                  href={`/sessions/${session.slug}`}
                  onClick={() => setOpen(false)}
                  className="font-semibold text-[#d13c2e] underline-offset-4 transition hover:underline"
                >
                  {session.title}
                </Link>
                {" "}is the active session currently being featured on the website.
              </p>
            </div>

            <div className="border-t border-border/70 pt-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary/15 text-secondary">
                  <CalendarDays className="h-5 w-5" />
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Session Details
                  </p>
                  <p className="text-base font-semibold leading-7 text-primary sm:text-lg">{when}</p>
                  <p className="text-sm leading-6 text-primary/75 sm:text-base">
                    {formatLabel} delivery
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-border/70 pt-6">
              <p className="text-base leading-8 text-primary sm:text-lg">
                Click below to open the session details page and review the full program information,
                delivery format, and booking options.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border/80 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
          <Button asChild>
            <Link href={`/sessions/${session.slug}`} onClick={() => setOpen(false)}>
              Open Session Details
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
