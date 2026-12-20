import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Check, Copy, QrCode, Timer } from "lucide-react";
import { useMemo, useState } from "react";

import { api } from "@/lib/api";
import type { AttendanceRecord } from "@/lib/types";
import { formatDate, formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader, StatCard } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { ErrorState, LoadingBlock } from "@/components/ui/feedback";

interface AttendanceResponse {
  total_visits: number;
  visits_this_month: number;
  recent: AttendanceRecord[];
  calendar: { date: string; count: number }[];
}

function MonthCalendar({ counts }: { counts: Map<string, number> }) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startOffset = (first.getDay() + 6) % 7; // Monday-first
  const cells: (number | null)[] = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const monthLabel = first.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const key = (day: number) =>
    `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return (
    <div>
      <p className="mb-3 text-sm font-semibold text-bone">{monthLabel}</p>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wider text-muted">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={`${d}-${i}`}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          if (!day) return <span key={`empty-${index}`} />;
          const count = counts.get(key(day)) || 0;
          const isToday = day === today.getDate();
          return (
            <div
              key={day}
              className={`relative grid aspect-square place-items-center rounded-lg border text-xs ${
                count
                  ? "border-lime-400/40 bg-lime-400/15 text-lime-200"
                  : "border-line bg-ink-900 text-muted"
              } ${isToday ? "ring-1 ring-lime-400" : ""}`}
              title={count ? `${count} visit(s)` : "No visit"}
            >
              {day}
              {count > 0 && <span className="absolute bottom-1 size-1 rounded-full bg-lime-400" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MemberAttendancePage() {
  const [copied, setCopied] = useState(false);
  const query = useQuery({
    queryKey: ["my-attendance"],
    queryFn: () => api.get<AttendanceResponse>("/attendance/me/"),
  });
  const qrQuery = useQuery({
    queryKey: ["attendance-qr"],
    queryFn: () => api.get<{ token: string }>("/attendance/qr-token/"),
  });
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    query.data?.calendar.forEach((entry) => map.set(entry.date, entry.count));
    return map;
  }, [query.data]);

  if (query.isLoading) return <LoadingBlock label="Loading attendance" />;
  if (query.isError || !query.data) return <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description="Your visits, tracked at the front desk or by QR." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StatCard label="Total visits" value={query.data.total_visits} icon={CalendarDays} />
        <StatCard label="This month" value={query.data.visits_this_month} icon={Check} tone="lime" />
        <StatCard label="Last visit" value={query.data.recent[0] ? formatDate(query.data.recent[0].check_in) : "-"} icon={Timer} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
        <div className="surface p-5">
          <h2 className="mb-4 font-display text-lg font-bold text-bone">This month</h2>
          <MonthCalendar counts={counts} />
        </div>
        <div className="surface p-5">
          <div className="flex items-center gap-2">
            <QrCode className="size-5 text-lime-400" />
            <h2 className="font-display text-lg font-bold text-bone">Check-in code</h2>
          </div>
          <p className="mt-2 text-sm text-muted">
            Show this signed code at the front desk for quick check-in. It is personal to you and expires after 90 days.
          </p>
          <div className="mt-4 break-all rounded-xl border border-line bg-ink-900 p-3 font-mono text-[11px] leading-relaxed text-bone">
            {qrQuery.data?.token || (qrQuery.isLoading ? "Loading..." : "Unavailable")}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            disabled={!qrQuery.data?.token}
            onClick={async () => {
              if (!qrQuery.data?.token) return;
              await navigator.clipboard.writeText(qrQuery.data.token);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            <Copy className="size-4" /> {copied ? "Copied" : "Copy code"}
          </Button>
        </div>
      </div>

      <div className="surface p-5">
        <h2 className="mb-4 font-display text-lg font-bold text-bone">Recent check-ins</h2>
        <DataTable
          rows={query.data.recent}
          rowKey={(row) => row.id}
          columns={[
            { key: "in", header: "Check in", render: (row) => formatDateTime(row.check_in) },
            { key: "out", header: "Check out", render: (row) => (row.check_out ? formatDateTime(row.check_out) : <span className="text-lime-400">In gym</span>) },
            { key: "source", header: "Source", render: (row) => row.source },
            { key: "duration", header: "Duration", render: (row) => (row.duration_minutes ? `${row.duration_minutes} min` : "-") },
          ]}
        />
      </div>
    </div>
  );
}
