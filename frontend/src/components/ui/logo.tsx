import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

export function Logo({
  className,
  compact = false,
  to = "/",
}: {
  className?: string;
  compact?: boolean;
  to?: string;
}) {
  return (
    <Link
      to={to}
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="GROW UP home"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-lime-400 font-display text-lg font-extrabold text-ink-900 transition-transform group-hover:-rotate-6">
        G
      </span>
      {!compact && (
        <span className="font-display text-base font-extrabold uppercase tracking-[0.16em] text-bone">
          Grow<span className="text-lime-400">Up</span>
        </span>
      )}
    </Link>
  );
}
