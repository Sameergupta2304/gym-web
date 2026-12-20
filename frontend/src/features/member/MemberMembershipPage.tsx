import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, CreditCard, History, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

import { api } from "@/lib/api";
import type { MembershipPlan, Subscription } from "@/lib/types";
import { formatCurrency, formatDate, formatDateTime, titleCase } from "@/lib/utils";
import { useSiteSettings } from "@/lib/useSiteSettings";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { Alert, Badge, EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";
import { usePaySubscription } from "./useMembershipPayment";

interface MembershipResponse {
  current: Subscription | null;
  latest: Subscription | null;
  subscriptions: Subscription[];
  history: { id: number; action: string; from_status: string; to_status: string; note: string; actor_name: string; created_at: string }[];
}

const tone = (status: string) =>
  status === "active" ? "success" : status === "pending" ? "warning" : status === "expired" ? "danger" : "neutral";

export default function MemberMembershipPage() {
  const queryClient = useQueryClient();
  const { settings } = useSiteSettings();
  const pay = usePaySubscription();
  const query = useQuery({
    queryKey: ["my-membership"],
    queryFn: () => api.get<MembershipResponse>("/memberships/me/"),
  });
  const plansQuery = useQuery({
    queryKey: ["public-plans"],
    queryFn: () => api.get<MembershipPlan[]>("/memberships/public/plans/", { auth: false }),
  });

  const subscribe = useMutation({
    mutationFn: (planId: number) => api.post<Subscription>("/memberships/subscribe/", { plan_id: planId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["my-membership"] }),
  });

  if (query.isLoading) return <LoadingBlock label="Loading membership" />;
  if (query.isError || !query.data) {
    return <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />;
  }
  const data = query.data;
  const current = data.current || data.latest;
  const onlineEnabled = settings.payment_settings.online_enabled;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Membership"
        description="Your current plan, renewal options and membership history."
        actions={
          <Link to="/member/payments" className="text-xs font-semibold text-lime-400 hover:underline">
            View payments
          </Link>
        }
      />

      {current ? (
        <div className="surface overflow-hidden">
          <div className="flex flex-col gap-4 border-b border-line bg-ink-900 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone={tone(current.status)}>{current.status}</Badge>
                {current.payment_status && <Badge tone={current.payment_status === "paid" ? "success" : "warning"}>{current.payment_status}</Badge>}
              </div>
              <h2 className="mt-3 font-display text-2xl font-extrabold text-bone">{current.plan_name}</h2>
              <p className="mt-1 text-sm text-muted">
                {formatDate(current.start_date)} → {formatDate(current.end_date)}
                {current.days_remaining !== undefined && current.status === "active" && (
                  <span className="ml-2 text-lime-400">({current.days_remaining} days left)</span>
                )}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="font-display text-3xl font-extrabold text-lime-400">{formatCurrency(current.price_snapshot)}</p>
              <p className="text-xs text-muted">{current.duration_days_snapshot} day plan</p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Included</p>
              {current.benefits?.length ? (
                <ul className="mt-3 space-y-2 text-sm text-bone/90">
                  {current.benefits.map((benefit) => (
                    <li key={benefit} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime-400" />{benefit}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">Benefits are listed on the plan at the gym.</p>
              )}
            </div>
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-ink-900 p-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Payment</p>
                <p className="mt-2 text-sm text-muted">
                  {current.payment_status === "paid"
                    ? "This membership has been paid."
                    : onlineEnabled
                      ? "Pay online to activate this membership."
                      : "Online payments are not enabled. Pay at the front desk."}
                </p>
              </div>
              {current.payment_status !== "paid" && (
                <Button
                  onClick={() => pay.mutate(current.id)}
                  loading={pay.isPending}
                  disabled={!onlineEnabled}
                >
                  <CreditCard className="size-4" /> {onlineEnabled ? "Pay online" : "Pay at the gym"}
                </Button>
              )}
              {pay.isError && <p className="text-xs text-red-400">{(pay.error as Error).message}</p>}
              {pay.isSuccess && <Alert tone="success">Payment verified.</Alert>}
            </div>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={CreditCard}
          title="No membership yet"
          description="Choose a plan below to request a membership."
        />
      )}

      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-bone">Available plans</h2>
          <Sparkles className="size-4 text-lime-400" />
        </div>
        {plansQuery.isLoading ? (
          <LoadingBlock label="Loading plans" />
        ) : plansQuery.data?.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plansQuery.data.map((plan) => (
              <div key={plan.id} className="surface flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-bone">{plan.name}</h3>
                  <Badge tone="lime">{plan.display_duration}</Badge>
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-lime-400">{formatCurrency(plan.price)}</p>
                {plan.description && <p className="mt-2 text-xs leading-relaxed text-muted">{plan.description}</p>}
                {plan.benefits?.length > 0 && (
                  <ul className="mt-3 space-y-1.5 text-xs text-bone/90">
                    {plan.benefits.slice(0, 4).map((benefit) => (
                      <li key={benefit} className="flex gap-2"><span className="mt-1 size-1 shrink-0 rounded-full bg-lime-400" />{benefit}</li>
                    ))}
                  </ul>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4 w-full"
                  loading={subscribe.isPending && subscribe.variables === plan.id}
                  onClick={() => subscribe.mutate(plan.id)}
                >
                  Request plan <ArrowRight className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-5 text-sm text-muted">
            No plans are published right now. Ask the front desk.
          </p>
        )}
        {subscribe.isSuccess && <div className="mt-4"><Alert tone="success">Plan requested. Pay at the gym or online to activate it.</Alert></div>}
        {subscribe.isError && <div className="mt-4"><Alert tone="danger">{(subscribe.error as Error).message}</Alert></div>}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-bone"><History className="size-4 text-lime-400" /> Subscription history</h2>
          {data.subscriptions.length ? (
            <ul className="mt-4 divide-y divide-line text-sm">
              {data.subscriptions.map((sub) => (
                <li key={sub.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-bone">{sub.plan_name}</p>
                    <p className="text-xs text-muted">{formatDate(sub.start_date)} → {formatDate(sub.end_date)}</p>
                  </div>
                  <Badge tone={tone(sub.status)}>{sub.status}</Badge>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-muted">No subscriptions yet.</p>}
        </div>
        <div className="surface p-5">
          <h2 className="font-display text-lg font-bold text-bone">Membership activity</h2>
          {data.history.length ? (
            <ul className="mt-4 space-y-3 text-sm">
              {data.history.map((item) => (
                <li key={item.id} className="flex gap-3">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-lime-400" />
                  <div>
                    <p className="text-bone">{titleCase(item.action)} {item.to_status && <span className="text-muted">→ {item.to_status}</span>}</p>
                    <p className="text-[11px] text-muted">{formatDateTime(item.created_at)} {item.note && `· ${item.note}`}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-muted">No activity yet.</p>}
        </div>
      </section>
    </div>
  );
}
