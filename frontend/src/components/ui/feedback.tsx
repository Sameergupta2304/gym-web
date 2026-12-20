import { AlertCircle, Loader2, SearchX, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "lime" | "info";
  className?: string;
}) {
  const tones = {
    neutral: "border-line bg-ink-700 text-muted",
    success: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    warning: "border-amber-400/30 bg-amber-400/10 text-amber-300",
    danger: "border-red-400/30 bg-red-400/10 text-red-300",
    lime: "border-lime-400/30 bg-lime-400/10 text-lime-300",
    info: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-5 animate-spin text-lime-400", className)} aria-hidden />;
}

export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-sm text-muted" role="status">
      <Spinner className="size-6" />
      <span>{label}...</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-ink-700", className)} aria-hidden />;
}

export function EmptyState({
  title,
  description,
  icon: Icon = SearchX,
  action,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-ink-800 text-muted">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="font-display text-base font-bold text-bone">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-400/20 bg-red-400/5 px-6 py-10 text-center">
      <AlertCircle className="size-6 text-red-300" />
      <p className="max-w-md text-sm text-red-200">{message || "Something went wrong. Please try again."}</p>
      {onRetry && (
        <button onClick={onRetry} className="text-xs font-semibold text-red-200 underline underline-offset-4">
          Try again
        </button>
      )}
    </div>
  );
}

export function Alert({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "success" | "warning" | "danger";
}) {
  const tones = {
    info: "border-sky-400/25 bg-sky-400/5 text-sky-100",
    success: "border-emerald-400/25 bg-emerald-400/5 text-emerald-100",
    warning: "border-amber-400/25 bg-amber-400/5 text-amber-100",
    danger: "border-red-400/25 bg-red-400/5 text-red-100",
  };
  return (
    <div role="alert" className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}

export function Avatar({ name, src, size = "md" }: { name: string; src?: string | null; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "size-8 text-[10px]", md: "size-10 text-xs", lg: "size-14 text-base" };
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full bg-lime-400/15 font-bold uppercase text-lime-300", sizes[size])}>
      {src ? <img src={src} alt="" className="size-full object-cover" loading="lazy" /> : initials(name)}
    </span>
  );
}

function initials(name: string) {
  return (name || "GU")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}
