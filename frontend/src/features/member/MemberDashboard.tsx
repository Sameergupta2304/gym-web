import { useQuery } from "@tanstack/react-query";
import {
  CalendarCheck, CreditCard, Dumbbell, Megaphone, ReceiptText, Sparkles, Timer, TriangleAlert,
} from "lucide-react";
import { Link } from "react-router-dom";

import { api } from "@/lib/api";
import type { Payment, Subscription } from "@/lib/types";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { buttonStyles } from "@/components/ui/button";
import { Badge, ErrorState, LoadingBlock } from "@/components/ui/feedback";
import { StatCard } from "@/components/ui/data";

interface Overview {
  greeting_name: string;
  account_status: string;
  membership: {
    status: string;
    plan: string | null;
    end_date: string | null;
    days_remaining: number | null;
    detail: Subscription | null;
  };
  attendance: { total_visits: number; visits_this_month: number; last_visit: string | null };
  latest_payment: Payment | null;
  pending_dues: { count: number; payments: Payment[] };
  next_workout: { id: number; plan: string; start_date: string } | null;
  announcements: { id: number; title: string; message: string; created_at: string }[];
}

const statusTone = (status: string) =>
  status === "active" ? "success" : status === "pending" ? "warning" : status === "none" ? "neutral" : "danger";

export default function MemberDashboard() {
  const query = useQuery({
    queryKey: ["member-overview"],
    queryFn: () => api.get<Overview>("/members/me/overview/"),
  });

  if (query.isLoading) return <LoadingBlock label="Loading your dashboard" />;
  if (query.isError || !query.data) {
    return <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />;
  }
  const data = query.data;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Member dashboard</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-bone sm:text-3xl">
            {greeting}, {data.greeting_name.split(" ")[0]}.
          </h1>
          <p className="mt-1 text-sm text-muted">Here is where things stand today.</p>
        </div>
        <Link to="/member/attendance" className={buttonStyles("primary", "md")}>
          <CalendarCheck className="size-4" /> Attendance
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Membership"
          value={<span className="capitalize">{data.membership.status}</span>}
          hint={data.membership.plan || "No plan yet"}
          icon={CreditCard}
          tone={data.membership.status === "active" ? "lime" : data.membership.status === "none" ? "default" : "warning"}
        />
        <StatCard
          label="Expires"
          value={data.membership.end_date ? formatDate(data.membership.end_date) : "-"}
          hint={data.membership.days_remaining != null ? `${data.membership.days_remaining} days left` : "Choose a plan"}
          icon={Timer}
        />
        <StatCard
          label="Visits this month"
          value={data.attendance.visits_this_month}
          hint={`${data.attendance.total_visits} total visits`}
          icon={CalendarCheck}
        />
        <StatCard
          label="Pending dues"
          value={data.pending_dues.count}
          hint={data.pending_dues.count ? "Payment needed" : "All clear"}
          icon={ReceiptText}
          tone={data.pending_dues.count ? "warning" : "default"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-bone">Membership</h2>
            <Badge tone={statusTone(data.membership.status)}>{data.membership.status}</Badge>
          </div>
          {data.membership.detail ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-ink-900 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Plan</p>
                <p className="mt-1 font-display text-lg font-bold text-bone">{data.membership.plan}</p>
                <p className="mt-1 text-xs text-muted">
                  {formatDate(data.membership.detail.start_date)} → {formatDate(data.membership.detail.end_date)}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-ink-900 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Payment</p>
                <p className="mt-1 font-display text-lg font-bold capitalize text-bone">
                  {data.membership.detail.payment_status || "unpaid"}
                </p>
                <Link to="/member/membership" className="mt-1 inline-block text-xs font-semibold text-lime-400 hover:underline">
                  Manage membership
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-line p-5 text-sm text-muted">
              You do not have a membership yet.{" "}
              <Link to="/member/membership" className="font-semibold text-lime-400 hover:underline">Choose a plan</Link>.
            </div>
          )}
          {data.membership.status === "expired" && (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs text-amber-200">
              <TriangleAlert className="size-4" /> Your membership has expired. Renew to keep training.
            </p>
          )}
        </div>

        <div className="surface p-5">
          <h2 className="font-display text-lg font-bold text-bone">Latest payment</h2>
          {data.latest_payment ? (
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Amount</span>
                <span className="font-display text-xl font-extrabold text-lime-400">
                  {formatCurrency(data.latest_payment.amount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Status</span>
                <Badge tone={data.latest_payment.status === "success" ? "success" : data.latest_payment.status === "pending" ? "warning" : "danger"}>
                  {data.latest_payment.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Date</span>
                <span className="text-bone">{formatDate(data.latest_payment.paid_at || data.latest_payment.created_at)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Invoice</span>
                <span className="font-mono text-xs text-bone">{data.latest_payment.invoice_number}</span>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">No payments recorded yet.</p>
          )}
          <Link to="/member/payments" className="mt-4 inline-block text-xs font-semibold text-lime-400 hover:underline">
            All payments
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-bone">Next workout</h2>
            <Dumbbell className="size-4 text-lime-400" />
          </div>
          {data.next_workout ? (
            <div className="mt-4">
              <p className="font-display text-xl font-bold text-bone">{data.next_workout.plan}</p>
              <p className="mt-1 text-xs text-muted">Started {formatDate(data.next_workout.start_date)}</p>
              <Link to="/member/workouts" className={buttonStyles("secondary", "sm", "mt-4")}>Open plan</Link>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-line p-5 text-sm text-muted">
              No workout plan assigned yet. Your trainer will publish one here.
            </div>
          )}
        </div>

        <div className="surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-bone">Announcements</h2>
            <Megaphone className="size-4 text-lime-400" />
          </div>
          {data.announcements.length ? (
            <ul className="mt-4 space-y-3">
              {data.announcements.map((item) => (
                <li key={item.id} className="rounded-xl border border-line bg-ink-900 p-4">
                  <p className="text-sm font-semibold text-bone">{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{item.message}</p>
                  <p className="mt-2 text-[10px] uppercase tracking-wider text-muted/70">{formatDateTime(item.created_at)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted">
              <Sparkles className="size-4 text-lime-400" /> Nothing new right now.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
