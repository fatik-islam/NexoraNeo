"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { matchesRoutePrefix } from "@/lib/route-match";
import type { Role } from "@/lib/types";

type HeaderProfile = {
  role: Role;
};

const nav = [
  ["About", "/about"],
  ["PD Sessions", "/sessions"],
  ["Research", "/research"],
  ["Contact Us", "/contact"]
] as const;

function getFallbackDashboardHref(pathname: string) {
  if (matchesRoutePrefix(pathname, "/admin")) return "/admin";
  if (matchesRoutePrefix(pathname, "/facilitator")) return "/facilitator";
  return "/dashboard";
}

function getDashboardHref(profile: HeaderProfile | null, pathname: string) {
  if (!profile) return getFallbackDashboardHref(pathname);
  if (profile.role === "admin") return "/admin";
  if (profile.role === "facilitator") return "/facilitator";
  return "/dashboard";
}

export function SiteHeader() {
  const pathname = usePathname();
  const [profile, setProfile] = useState<HeaderProfile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    fetch("/api/auth/me", {
      cache: "no-store",
      credentials: "include",
      signal: controller.signal
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json();
      })
      .then((payload) => {
        if (cancelled) return;
        setProfile(payload?.profile ?? null);
      })
      .catch(() => {
        if (!cancelled) setProfile(null);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("nexora:mobile-menu-state", { detail: { open: menuOpen } }));
  }, [menuOpen]);

  const isProtectedPath = useMemo(
    () => matchesRoutePrefix(pathname, "/dashboard") || matchesRoutePrefix(pathname, "/admin") || matchesRoutePrefix(pathname, "/facilitator"),
    [pathname]
  );
  const dashboardHref = useMemo(() => getDashboardHref(profile, pathname), [pathname, profile]);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/92 backdrop-blur">
      <div className="container flex h-16 items-center justify-between gap-3 sm:h-[72px]">
        <Link href="/" className="min-w-0 shrink-0" aria-label="NexoraNeo home">
          <BrandLogo className="h-7 w-auto max-w-[172px] sm:h-8 sm:max-w-[198px]" priority variant="light" />
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground lg:flex">
          {nav.map(([label, href]) => (
            <Link key={`${label}-${href}`} href={href} className="hover:text-primary">
              {label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {profile || isProtectedPath ? (
            <Button asChild size="sm">
              <Link href={dashboardHref}>Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Login</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/sessions">Book a Session</Link>
              </Button>
            </>
          )}
        </div>
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/80 bg-white/80 text-primary transition hover:border-secondary/40 hover:bg-white lg:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((current) => !current)}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {menuOpen ? (
        <div className="border-t border-border/80 bg-background/96 lg:hidden">
          <div className="container flex flex-col gap-2 py-4">
            <nav className="grid gap-1">
              {nav.map(([label, href]) => (
                <Link
                  key={`${label}-${href}-mobile`}
                  href={href}
                  className="rounded-xl px-3 py-3 text-sm font-medium text-primary transition hover:bg-primary/[0.04]"
                >
                  {label}
                </Link>
              ))}
            </nav>
            <div className="mt-2 grid gap-2">
              {profile || isProtectedPath ? (
                <Button asChild className="w-full">
                  <Link href={dashboardHref}>Dashboard</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/login">Login</Link>
                  </Button>
                  <Button asChild className="w-full">
                    <Link href="/sessions">Book a Session</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
