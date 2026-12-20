import { useQuery } from "@tanstack/react-query";
import { Apple, Clock } from "lucide-react";

import { api } from "@/lib/api";
import type { DietPlan } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/ui/data";
import { Badge, EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

interface Assignment {
  id: number;
  plan_detail: DietPlan;
  start_date: string;
  end_date: string | null;
  notes: string;
  created_at: string;
}

export default function MemberDietPage() {
  const query = useQuery({
    queryKey: ["my-diet"],
    queryFn: () => api.get<{ current: Assignment[]; history: Assignment[] }>("/nutrition/me/"),
  });

  if (query.isLoading) return <LoadingBlock label="Loading diet plans" />;
  if (query.isError || !query.data) return <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />;

  if (!query.data.history.length) {
    return (
      <div>
        <PageHeader title="Diet" description="Meal plans assigned by your coach." />
        <EmptyState
          icon={Apple}
          title="No diet plan yet"
          description="Assigned meal plans and notes from your trainer will appear here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Diet" description="Meal plans assigned by your coach." />
      <p className="rounded-xl border border-line bg-ink-800 px-4 py-3 text-xs text-muted">
        Plans are provided by the gym team for general fitness guidance. They are not medical or
        nutritional advice - consult a qualified professional for medical conditions.
      </p>
      {query.data.history.map((assignment) => (
        <article key={assignment.id} className="surface overflow-hidden">
          <header className="border-b border-line bg-ink-900 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-bone">{assignment.plan_detail.name}</h2>
              {assignment.end_date && new Date(assignment.end_date) < new Date() ? <Badge>Archived</Badge> : <Badge tone="lime">Active</Badge>}
            </div>
            <p className="mt-1 text-xs text-muted">
              {formatDate(assignment.start_date)} → {assignment.end_date ? formatDate(assignment.end_date) : "ongoing"}
            </p>
            {assignment.plan_detail.description && <p className="mt-2 text-sm text-muted">{assignment.plan_detail.description}</p>}
            {assignment.plan_detail.notes && (
              <p className="mt-3 rounded-xl border border-line bg-ink-800 px-4 py-3 text-xs text-bone/90">
                <span className="font-semibold text-lime-400">Coach notes: </span>
                {assignment.plan_detail.notes}
              </p>
            )}
          </header>
          <div className="p-5">
            <ol className="relative space-y-5 border-l border-line pl-5">
              {assignment.plan_detail.meals.map((meal) => (
                <li key={meal.id ?? meal.name} className="relative">
                  <span className="absolute -left-[26px] top-1.5 size-2.5 rounded-full border-2 border-ink-800 bg-lime-400" />
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-bold uppercase tracking-wide text-bone">{meal.name}</h3>
                    {meal.time && (
                      <span className="flex items-center gap-1 text-[11px] text-muted"><Clock className="size-3" /> {meal.time}</span>
                    )}
                  </div>
                  {meal.notes && <p className="mt-1 text-xs text-muted">{meal.notes}</p>}
                  <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                    {meal.items.map((item) => (
                      <li key={item.id ?? item.name} className="rounded-xl border border-line bg-ink-900 px-3 py-2 text-xs">
                        <span className="font-medium text-bone">{item.name}</span>
                        {item.portion && <span className="text-muted"> · {item.portion}</span>}
                        {item.notes && <p className="mt-0.5 text-[11px] text-muted">{item.notes}</p>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
            {!assignment.plan_detail.meals.length && <p className="text-sm text-muted">No meals configured.</p>}
          </div>
        </article>
      ))}
    </div>
  );
}
