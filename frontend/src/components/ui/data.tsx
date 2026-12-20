import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("surface p-5 sm:p-6", className)}>{children}</div>;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  className?: string;
  action?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4",
        align === "center" && "items-center text-center",
        action && "sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 className="display-title text-3xl sm:text-4xl lg:text-5xl">{title}</h2>
        {description && <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-bone sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "lime" | "warning";
}) {
  return (
    <div
      className={cn(
        "surface flex flex-col gap-3 p-4 sm:p-5",
        tone === "lime" && "border-lime-400/30 bg-lime-400/[0.04]",
        tone === "warning" && "border-amber-400/25 bg-amber-400/[0.04]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
        {Icon && <Icon className={cn("size-4", tone === "lime" ? "text-lime-400" : "text-muted")} aria-hidden />}
      </div>
      <p className="font-display text-2xl font-extrabold tabular-nums text-bone sm:text-3xl">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
  hideOnMobile?: boolean;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty,
  loading,
  onRowClick,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  empty?: ReactNode;
  loading?: boolean;
  onRowClick?: (row: T) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-3 p-4" role="status" aria-label="Loading table">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-10 animate-pulse rounded-lg bg-ink-700" />
        ))}
      </div>
    );
  }
  if (!rows.length) return <div className="p-4">{empty}</div>;

  return (
    <>
      <div className="table-shell hidden md:block">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className={column.className}>
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={onRowClick ? "cursor-pointer" : undefined}
                >
                  {columns.map((column) => (
                    <td key={column.key} className={column.className}>
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            className="surface overflow-hidden p-4"
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="min-w-0 text-sm font-semibold text-bone">
                {columns[0]?.render(row)}
              </div>
            </div>
            <dl className="grid grid-cols-1 gap-2 text-xs">
              {columns.slice(1).filter((c) => !c.hideOnMobile).map((column) => (
                <div key={column.key} className="flex items-start justify-between gap-4 border-t border-line/60 pt-2 first:border-0 first:pt-0">
                  <dt className="shrink-0 text-muted">{column.header}</dt>
                  <dd className="min-w-0 text-right text-bone">{column.render(row)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </>
  );
}

export function Pagination({
  page,
  count,
  pageSize,
  onChange,
}: {
  page: number;
  count: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="mt-5 flex items-center justify-between gap-3 text-sm text-muted" aria-label="Pagination">
      <span>
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-line px-3 disabled:opacity-40"
        >
          <ChevronLeft className="size-4" /> Prev
        </button>
        <button
          onClick={() => onChange(page + 1)}
          disabled={page >= pages}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-line px-3 disabled:opacity-40"
        >
          Next <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
