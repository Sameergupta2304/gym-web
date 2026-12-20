import { useQuery } from "@tanstack/react-query";
import { Dumbbell, Timer } from "lucide-react";

import { api } from "@/lib/api";
import type { WorkoutPlan } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/ui/data";
import { Badge, EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

interface Assignment {
  id: number;
  plan_detail: WorkoutPlan;
  start_date: string;
  end_date: string | null;
  notes: string;
  created_at: string;
}

export default function MemberWorkoutsPage() {
  const query = useQuery({
    queryKey: ["my-workouts"],
    queryFn: () => api.get<{ current: Assignment[]; history: Assignment[] }>("/workouts/me/"),
  });

  if (query.isLoading) return <LoadingBlock label="Loading workouts" />;
  if (query.isError || !query.data) return <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />;

  if (!query.data.history.length) {
    return (
      <div>
        <PageHeader title="Workouts" description="Training plans assigned to you by your coach." />
        <EmptyState
          icon={Dumbbell}
          title="No workout plan yet"
          description="When your trainer assigns a plan, every exercise, set and rest period will appear here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Workouts" description="Training plans assigned to you by your coach." />
      {query.data.history.map((assignment) => (
        <article key={assignment.id} className="surface overflow-hidden">
          <header className="flex flex-col gap-2 border-b border-line bg-ink-900 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold text-bone">{assignment.plan_detail.name}</h2>
                {assignment.end_date && new Date(assignment.end_date) < new Date() ? (
                  <Badge>Archived</Badge>
                ) : (
                  <Badge tone="lime">Active</Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-muted">
                {assignment.plan_detail.trainer_name ? `${assignment.plan_detail.trainer_name} · ` : ""}
                {formatDate(assignment.start_date)} → {assignment.end_date ? formatDate(assignment.end_date) : "ongoing"}
              </p>
              {assignment.plan_detail.description && (
                <p className="mt-2 max-w-2xl text-sm text-muted">{assignment.plan_detail.description}</p>
              )}
            </div>
          </header>
          <div className="divide-y divide-line">
            {assignment.plan_detail.days.map((day) => (
              <details key={day.id ?? day.day_number} className="group p-5 open:bg-ink-700/20" open={day.day_number === 1}>
                <summary className="flex cursor-pointer items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-lime-400/10 font-display text-xs font-extrabold text-lime-400">
                      {String(day.day_number).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-bone">{day.label}</p>
                      <p className="text-[11px] text-muted">{day.exercises.length} exercises</p>
                    </div>
                  </div>
                  <span className="text-lime-400 transition-transform group-open:rotate-45">+</span>
                </summary>
                {day.notes && <p className="mt-3 text-xs text-muted">{day.notes}</p>}
                <ul className="mt-4 space-y-2">
                  {day.exercises.map((exercise, index) => (
                    <li key={exercise.id ?? index} className="rounded-xl border border-line bg-ink-900 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-bone">{exercise.name}</p>
                        <div className="flex flex-wrap gap-2 text-[11px] text-muted">
                          <span className="rounded-full border border-line px-2 py-0.5">{exercise.sets} sets</span>
                          <span className="rounded-full border border-line px-2 py-0.5">{exercise.reps} reps</span>
                          <span className="flex items-center gap-1 rounded-full border border-line px-2 py-0.5">
                            <Timer className="size-3" /> {exercise.rest_seconds}s rest
                          </span>
                        </div>
                      </div>
                      {exercise.notes && <p className="mt-2 text-xs text-muted">{exercise.notes}</p>}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
            {!assignment.plan_detail.days.length && (
              <p className="p-5 text-sm text-muted">This plan has no days yet.</p>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
