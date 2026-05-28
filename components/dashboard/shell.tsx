import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

type DashboardLink = { label: string; tab: string };

const links: Record<Role, DashboardLink[]> = {
  user: [
    ["Overview", "overview"],
    ["My Bookings", "bookings"],
    ["Upcoming Sessions", "upcoming"],
    ["Completed Sessions", "completed"],
    ["Notifications", "notifications"],
    ["Certificates", "certificates"],
    ["Invoices", "invoices"],
    ["Account Settings", "profile"]
  ].map(([label, tab]) => ({ label, tab })),
  facilitator: [
    ["Assigned Sessions", "assigned"],
    ["Attendee Lists", "attendees"],
    ["Mark Attendance", "attendance"],
    ["Feedback", "feedback"],
    ["Account Settings", "account"]
  ].map(([label, tab]) => ({ label, tab })),
  admin: [
    ["Overview", "overview"],
    ["Session Templates", "session-templates"],
    ["Scheduled Sessions", "scheduled-sessions"],
    ["Bookings", "bookings"],
    ["Reviews", "reviews"],
    ["Users", "users"],
    ["Facilitators", "facilitators"],
    ["Attendance", "attendance"],
    ["Certificates", "certificates"],
    ["Payments", "payments"],
    ["Investigations", "investigations"],
    ["Content", "content"],
    ["Reports", "reports"],
    ["Audit Logs", "audit-logs"],
    ["Account Settings", "account"]
  ].map(([label, tab]) => ({ label, tab })),
};

const basePath: Record<Role, string> = {
  user: "/dashboard",
  facilitator: "/facilitator",
  admin: "/admin"
};

export function DashboardShell({ role, title, activeTab = "overview", children }: { role: Role; title: string; activeTab?: string; children: React.ReactNode }) {
  return (
    <section className="bg-background py-8">
      <div className="container grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="rounded-lg border bg-white p-3">
          <p className="px-3 py-2 text-sm font-semibold text-primary">NexoraNeo {role.replace("_", " ")}</p>
          <nav className="mt-2 grid gap-1">
            {links[role].map((link) => (
              <Link
                key={link.tab}
                href={`${basePath[role]}?tab=${link.tab}`}
                className={cn(
                  "rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-primary",
                  activeTab === link.tab && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <form action="/api/auth/logout" method="post" className="mt-4">
            <Button variant="outline" className="w-full" type="submit">Sign Out</Button>
          </form>
        </aside>
        <div>
          <h1 className="text-3xl font-semibold text-primary">{title}</h1>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </section>
  );
}
