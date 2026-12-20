import { useQuery } from "@tanstack/react-query";
import {
  Activity, AlertTriangle, CalendarCheck, CreditCard, UserCheck, UsersRound, Wallet, UserPlus,
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Link } from "react-router-dom";

import { api } from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime, titleCase } from "@/lib/utils";
import { buttonStyles } from "@/components/ui/button";
import { PageHeader, StatCard } from "@/components/ui/data";
import { ErrorState, LoadingBlock } from "@/components/ui/feedback";

interface Dashboard {
  cards: {
    total_members: number;
    active_members: number;
    pending_approvals: number;
    expired_memberships: number;
    todays_attendance: number;
    todays_visitors: number;
    monthly_revenue: string | number;
    pending_payments: number;
    pending_payment_amount: string | number;
  };
  upcoming_expiries: { id: number; member: string; plan: string; end_date: string }[];
  revenue_by_month: { month: string; total: string | number }[];
  membership_distribution: { status: string; count: number }[];
  recent_activity: { id: number; action: string; actor: string; entity_type: string; created_at: string }[];
}

const PIE_COLORS = ["#C6F36B", "#8FB84A", "#A0A59F", "#E0A94A", "#E06A6A", "#4C5A4D"];

export default function AdminDashboard() {
  const query = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => api.get<Dashboard>("/admin/dashboard/"),
  });

  if (query.isLoading) return <LoadingBlock label="Loading dashboard" />;
  if (query.isError || !query.data) return <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />;

  const { cards, revenue_by_month, membership_distribution, upcoming_expiries, recent_activity } = query.data;
  const revenue = revenue_by_month.map((row) => ({ month: row.month, total: Number(row.total) }));
  const distribution = membership_distribution.map((row) => ({ ...row, status: titleCase(row.status) }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Dashboard"
        description="Live numbers from the gym database - nothing here is mocked."
        actions={
          <>
            <Link to="/admin/members?status=pending" className={buttonStyles("secondary", "sm")}>
              <UserPlus className="size-4" /> Approvals {cards.pending_approvals > 0 && `(${cards.pending_approvals})`}
            </Link>
            <Link to="/admin/payments" className={buttonStyles("primary", "sm")}>
              <Wallet className="size-4" /> Payments
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total members" value={cards.total_members} icon={UsersRound} />
        <StatCard label="Active members" value={cards.active_members} icon={UserCheck} tone="lime" hint={`${cards.pending_approvals} pending approval`} />
        <StatCard label="Monthly revenue" value={formatCurrency(cards.monthly_revenue)} icon={Wallet} tone="lime" />
        <StatCard
          label="Pending payments"
          value={cards.pending_payments}
          hint={formatCurrency(cards.pending_payment_amount)}
          icon={CreditCard}
          tone={cards.pending_payments ? "warning" : "default"}
        />
        <StatCard label="Today's attendance" value={cards.todays_attendance} icon={CalendarCheck} />
        <StatCard label="Today's visitors" value={cards.todays_visitors} icon={UserPlus} />
        <StatCard label="Expired memberships" value={cards.expired_memberships} icon={AlertTriangle} tone={cards.expired_memberships ? "warning" : "default"} />
        <StatCard label="Approvals waiting" value={cards.pending_approvals} icon={UserCheck} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-bone">Revenue</h2>
            <span className="text-[11px] uppercase tracking-wider text-muted">Successful payments by month</span>
          </div>
          <div className="mt-4 h-64 w-full">
            {revenue.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenue} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C6F36B" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#C6F36B" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#303630" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" stroke="#A0A59F" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#A0A59F" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#191D1A", border: "1px solid #303630", borderRadius: 12, fontSize: 12 }}
                    labelStyle={{ color: "#F5F5F0" }}
                    formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                  />
                  <Area type="monotone" dataKey="total" stroke="#C6F36B" strokeWidth={2} fill="url(#rev)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center text-sm text-muted">No payment data yet.</div>
            )}
          </div>
        </div>

        <div className="surface p-5">
          <h2 className="font-display text-lg font-bold text-bone">Memberships</h2>
          <div className="mt-2 h-52 w-full">
            {distribution.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={distribution} dataKey="count" nameKey="status" innerRadius={50} outerRadius={78} paddingAngle={3}>
                    {distribution.map((entry, index) => (
                      <Cell key={entry.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "#191D1A", border: "1px solid #303630", borderRadius: 12, fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center text-sm text-muted">No memberships yet.</div>
            )}
          </div>
          <ul className="space-y-2 text-xs">
            {distribution.map((entry, index) => (
              <li key={entry.status} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-muted">
                  <span className="size-2 rounded-full" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
                  {entry.status}
                </span>
                <span className="font-semibold text-bone">{entry.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-bone">Expiring soon</h2>
            <Link to="/admin/members" className="text-xs font-semibold text-lime-400 hover:underline">All members</Link>
          </div>
          {upcoming_expiries.length ? (
            <ul className="mt-4 divide-y divide-line text-sm">
              {upcoming_expiries.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div><p className="font-medium text-bone">{item.member}</p><p className="text-xs text-muted">{item.plan}</p></div>
                  <span className="text-xs text-amber-300">{formatDate(item.end_date)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">Nothing expires in the next 7 days.</p>
          )}
        </div>

        <div className="surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-bone">Recent activity</h2>
            <Activity className="size-4 text-lime-400" />
          </div>
          {recent_activity.length ? (
            <ul className="mt-4 space-y-3 text-sm">
              {recent_activity.map((item) => (
                <li key={item.id} className="flex gap-3">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-lime-400" />
                  <div>
                    <p className="text-bone">{titleCase(item.action.replace(".", " · "))}</p>
                    <p className="text-[11px] text-muted">{item.actor} · {formatDateTime(item.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">Administrative actions will be recorded here.</p>
          )}
        </div>
      </div>
    </div>
  );
}
