import { useQuery } from "@tanstack/react-query";
import {
  CalendarCheck, ClipboardList, DoorOpen, UserPlus, UsersRound, Wallet, AlertTriangle,
} from "lucide-react";
import { Link } from "react-router-dom";

import { api } from "@/lib/api";
import { buttonStyles } from "@/components/ui/button";
import { PageHeader, StatCard } from "@/components/ui/data";
import { ErrorState, LoadingBlock } from "@/components/ui/feedback";

interface ReceptionDashboard {
  date: string;
  cards: {
    today_checkins: number;
    currently_in_gym: number;
    expected_trial_visitors: number;
    walk_in_visitors: number;
    pending_enquiries: number;
    memberships_expiring: number;
  };
}

const actions = [
  { label: "Check in member", to: "/reception/check-in", icon: DoorOpen, primary: true },
  { label: "Register walk-in", to: "/reception/visitors", icon: UserPlus },
  { label: "Member search", to: "/reception/members", icon: UsersRound },
  { label: "Today's bookings", to: "/reception/visitors", icon: ClipboardList },
];

export default function ReceptionDashboard() {
  const query = useQuery({
    queryKey: ["reception-dashboard"],
    queryFn: () => api.get<ReceptionDashboard>("/reception/dashboard/"),
  });

  if (query.isLoading) return <LoadingBlock label="Loading front desk" />;
  if (query.isError || !query.data) return <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />;
  const { cards } = query.data;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Front desk" title="Today at GROW UP" description={`Operational overview for ${query.data.date}.`} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StatCard label="Check-ins today" value={cards.today_checkins} icon={CalendarCheck} tone="lime" />
        <StatCard label="In the gym now" value={cards.currently_in_gym} icon={DoorOpen} />
        <StatCard label="Trial visitors expected" value={cards.expected_trial_visitors} icon={UserPlus} />
        <StatCard label="Walk-ins today" value={cards.walk_in_visitors} icon={UsersRound} />
        <StatCard label="New enquiries" value={cards.pending_enquiries} icon={ClipboardList} />
        <StatCard label="Memberships expiring" value={cards.memberships_expiring} icon={AlertTriangle} tone={cards.memberships_expiring ? "warning" : "default"} />
      </div>

      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-bone">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {actions.map((action) => (
            <Link
              key={action.label}
              to={action.to}
              className={`flex min-h-28 flex-col justify-between rounded-2xl border p-5 transition-colors ${
                action.primary
                  ? "border-lime-400 bg-lime-400 text-ink-900 hover:bg-lime-300"
                  : "border-line bg-ink-800 text-bone hover:border-lime-400/40"
              }`}
            >
              <action.icon className="size-6" />
              <span className="font-display text-sm font-bold uppercase tracking-wide">{action.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="rounded-2xl border border-line bg-ink-800 p-5">
        <div className="flex items-center gap-2">
          <Wallet className="size-4 text-lime-400" />
          <h2 className="font-display text-lg font-bold text-bone">At the desk</h2>
        </div>
        <p className="mt-2 text-sm text-muted">
          Search a member to verify membership and record an authorised manual payment. Reception
          accounts cannot access full financial reports or system settings.
        </p>
        <Link to="/reception/members" className={buttonStyles("secondary", "sm", "mt-4")}>
          Open member search
        </Link>
      </div>
    </div>
  );
}
