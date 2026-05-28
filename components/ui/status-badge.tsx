import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type StatusTone = "success" | "info" | "warning" | "danger" | "neutral";

function normalizeStatus(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replaceAll(/[\s-]+/g, "_");
}

function formatStatusLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

function getTone(status: string): StatusTone {
  const normalized = normalizeStatus(status);

  if ([
    "completed",
    "attended",
    "issued",
    "paid",
    "active",
    "published",
    "valid",
    "valid_certificate",
    "verified",
    "read",
    "healthy"
  ].includes(normalized)) {
    return "success";
  }

  if (["confirmed", "unread"].includes(normalized)) {
    return "info";
  }

  if ([
    "pending",
    "pending_payment",
    "attendance_pending",
    "certificate_pending",
    "not_marked",
    "unpaid",
    "partial",
    "partial_refund",
    "draft",
    "past_due",
    "incomplete",
    "incomplete_expired",
    "trialing",
    "paused",
    "free"
  ].includes(normalized)) {
    return "warning";
  }

  if ([
    "cancelled",
    "canceled",
    "revoked",
    "failed",
    "refunded",
    "no_show",
    "inactive",
    "not_found"
  ].includes(normalized)) {
    return "danger";
  }

  return "neutral";
}

const toneClasses: Record<StatusTone, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  danger: "border-rose-200 bg-rose-50 text-rose-700",
  neutral: "border-slate-200 bg-slate-50 text-slate-700"
};

export function StatusBadge({
  status,
  label,
  className
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const tone = getTone(status);

  return (
    <Badge className={cn(toneClasses[tone], className)}>
      {label ?? formatStatusLabel(status)}
    </Badge>
  );
}
