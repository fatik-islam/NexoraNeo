"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock3, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FormState = {
  fullName: string;
  phone: string;
  email: string;
};

const initialForm: FormState = {
  fullName: "",
  phone: "",
  email: ""
};

const openEventName = "nexora:open-free-session-modal";
const mobileMenuEventName = "nexora:mobile-menu-state";

const hiddenTriggerPrefixes = [
  "/admin",
  "/dashboard",
  "/facilitator",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email"
];

export function openFreeSessionModal() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(openEventName));
}

export function FreeSessionBookingWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(initialForm);
  const [menuOpen, setMenuOpen] = useState(false);

  const hideTriggers = useMemo(
    () => hiddenTriggerPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)),
    [pathname]
  );

  useEffect(() => {
    function handleOpen() {
      setError("");
      setSubmitted(false);
      setOpen(true);
    }

    window.addEventListener(openEventName, handleOpen);
    return () => window.removeEventListener(openEventName, handleOpen);
  }, []);

  useEffect(() => {
    function handleMenuState(event: Event) {
      const next = (event as CustomEvent<{ open?: boolean }>).detail?.open;
      setMenuOpen(Boolean(next));
    }

    window.addEventListener(mobileMenuEventName, handleMenuState as EventListener);
    return () => window.removeEventListener(mobileMenuEventName, handleMenuState as EventListener);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/free-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...form,
          website: ""
        })
      });

      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "We could not send your request right now.");
        return;
      }

      setSubmitted(true);
      setForm(initialForm);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {!hideTriggers && !menuOpen ? (
        <>
          <button
            type="button"
            onClick={() => {
              setError("");
              setSubmitted(false);
              setOpen(true);
            }}
            className="fixed bottom-4 right-4 z-50 inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[linear-gradient(180deg,#0f4970,#0b2f4d)] text-white shadow-[0_18px_45px_rgba(4,17,34,0.35)] transition hover:bg-[linear-gradient(180deg,#11527d,#0c3656)] md:hidden"
            aria-label="Book a 15-minute free session"
          >
            <Clock3 className="h-4 w-4 text-secondary" />
          </button>

          <button
            type="button"
            onClick={() => {
              setError("");
              setSubmitted(false);
              setOpen(true);
            }}
            className="fixed right-0 top-1/2 z-50 hidden -translate-y-1/2 rounded-r-[22px] border border-l-0 border-white/10 bg-[linear-gradient(180deg,#0f4970,#0b2f4d)] px-3 py-5 text-sm font-semibold text-white shadow-[0_18px_45px_rgba(4,17,34,0.35)] transition hover:bg-[linear-gradient(180deg,#11527d,#0c3656)] md:flex"
            aria-label="Book a 15-minute free session"
            style={{ writingMode: "vertical-rl", transform: "translateY(-50%) rotate(180deg)" }}
          >
            <span className="inline-flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-secondary" />
              Book a 15-Minute Free Session
            </span>
          </button>
        </>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-primary/55 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-[560px] overflow-hidden rounded-[24px] border border-border/80 bg-white shadow-[0_32px_80px_rgba(8,26,51,0.25)]">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-secondary/85 via-secondary/45 to-transparent" />
            <div className="flex items-start justify-between gap-4 border-b border-border/70 px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-secondary">Free Consultation</p>
                <h2 className="mt-2 text-[1.9rem] font-semibold leading-tight text-primary">Book a 15-Minute Free Session</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Leave your details and we will contact you to confirm a short introductory session.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition hover:border-secondary/40 hover:text-primary"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-6 py-6">
              {submitted ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4">
                  <p className="text-base font-semibold text-emerald-800">Your request has been sent.</p>
                  <p className="mt-1 text-sm leading-6 text-emerald-700">
                    Dr. Shafi will receive your request and follow up by phone or email.
                  </p>
                  <div className="mt-4">
                    <Button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setOpen(false);
                      }}
                    >
                      Close
                    </Button>
                  </div>
                </div>
              ) : (
                <form className="space-y-5" onSubmit={onSubmit}>
                  {error ? (
                    <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                      {error}
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="free-session-name">Your Name</Label>
                    <Input
                      id="free-session-name"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="free-session-phone">Your Phone</Label>
                    <Input
                      id="free-session-phone"
                      type="tel"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="free-session-email">Your Email</Label>
                    <Input
                      id="free-session-email"
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                      required
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-4">
                    <p className="text-sm text-muted-foreground">
                      Your request goes directly to <span className="font-medium text-primary">dr.shafi@nexoraneo.com</span>.
                    </p>
                    <Button type="submit" className="h-11 px-6" disabled={submitting}>
                      {submitting ? "Sending..." : "Submit"}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
