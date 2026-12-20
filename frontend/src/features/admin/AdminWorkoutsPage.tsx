import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardPlus, Dumbbell, Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import { useDebouncedValue } from "@/lib/hooks";
import type { Paginated, Trainer, WorkoutPlan } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

interface ExerciseDraft { name: string; sets: number; reps: string; rest_seconds: number; notes: string }
interface DayDraft { label: string; notes: string; exercises: ExerciseDraft[] }
interface PlanDraft { name: string; description: string; trainer: string; is_active: boolean; days: DayDraft[] }

interface Assignment {
  id: number;
  member: number;
  member_name: string;
  plan: number;
  plan_name: string;
  start_date: string;
  end_date: string | null;
  notes: string;
}

interface MemberOption { id: number; full_name: string; email: string }

const EMPTY_PLAN: PlanDraft = {
  name: "", description: "", trainer: "", is_active: true,
  days: [{ label: "Day 1", notes: "", exercises: [{ name: "", sets: 3, reps: "10", rest_seconds: 60, notes: "" }] }],
};

export default function AdminWorkoutsPage() {
  const queryClient = useQueryClient();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<PlanDraft>(EMPTY_PLAN);
  const [assignOpen, setAssignOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const debouncedMember = useDebouncedValue(memberSearch);
  const [selectedMember, setSelectedMember] = useState<MemberOption | null>(null);
  const [assignPlan, setAssignPlan] = useState("");
  const [assignStart, setAssignStart] = useState(new Date().toISOString().slice(0, 10));
  const [assignEnd, setAssignEnd] = useState("");

  const plans = useQuery({
    queryKey: ["admin-workout-plans"],
    queryFn: () => api.get<Paginated<WorkoutPlan>>("/workouts/admin/plans/?page_size=100"),
  });
  const assignments = useQuery({
    queryKey: ["admin-workout-assignments"],
    queryFn: () => api.get<Paginated<Assignment>>("/workouts/admin/assignments/?page_size=100"),
  });
  const trainers = useQuery({
    queryKey: ["admin-trainers"],
    queryFn: () => api.get<Paginated<Trainer>>("/trainers/admin/?page_size=100"),
  });
  const members = useQuery({
    queryKey: ["member-search", debouncedMember],
    queryFn: () => api.get<Paginated<MemberOption>>(`/members/?q=${encodeURIComponent(debouncedMember)}`),
    enabled: assignOpen && debouncedMember.length >= 2,
  });

  const openEditor = (plan?: WorkoutPlan) => {
    setEditingId(plan?.id ?? null);
    setDraft(
      plan
        ? {
            name: plan.name,
            description: plan.description,
            trainer: plan.trainer ? String(plan.trainer) : "",
            is_active: plan.is_active,
            days: plan.days.map((day) => ({
              label: day.label,
              notes: day.notes,
              exercises: day.exercises.map((exercise) => ({
                name: exercise.name, sets: exercise.sets, reps: exercise.reps,
                rest_seconds: exercise.rest_seconds, notes: exercise.notes,
              })),
            })),
          }
        : EMPTY_PLAN,
    );
    setEditorOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: draft.name,
        description: draft.description,
        trainer: draft.trainer ? Number(draft.trainer) : null,
        is_template: true,
        is_active: draft.is_active,
        days: draft.days.map((day, dayIndex) => ({
          day_number: dayIndex + 1,
          label: day.label || `Day ${dayIndex + 1}`,
          notes: day.notes,
          exercises: day.exercises.map((exercise, exerciseIndex) => ({ ...exercise, order: exerciseIndex })),
        })),
      };
      return editingId
        ? api.patch(`/workouts/admin/plans/${editingId}/`, payload)
        : api.post("/workouts/admin/plans/", payload);
    },
    onSuccess: () => {
      setEditorOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-workout-plans"] });
    },
  });

  const assign = useMutation({
    mutationFn: () =>
      api.post("/workouts/admin/assignments/", {
        member: selectedMember?.id,
        plan: Number(assignPlan),
        start_date: assignStart,
        end_date: assignEnd || null,
        notes: "",
      }),
    onSuccess: () => {
      setAssignOpen(false);
      setSelectedMember(null);
      setMemberSearch("");
      setAssignPlan("");
      queryClient.invalidateQueries({ queryKey: ["admin-workout-assignments"] });
    },
  });

  const removePlan = useMutation({
    mutationFn: (id: number) => api.delete(`/workouts/admin/plans/${id}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-workout-plans"] }),
  });

  const updateDay = (index: number, patch: Partial<DayDraft>) =>
    setDraft((current) => ({ ...current, days: current.days.map((day, i) => (i === index ? { ...day, ...patch } : day)) }));
  const updateExercise = (dayIndex: number, exerciseIndex: number, patch: Partial<ExerciseDraft>) =>
    setDraft((current) => ({
      ...current,
      days: current.days.map((day, i) =>
        i === dayIndex
          ? { ...day, exercises: day.exercises.map((exercise, j) => (j === exerciseIndex ? { ...exercise, ...patch } : exercise)) }
          : day,
      ),
    }));

  return (
    <div>
      <PageHeader
        title="Workout plans"
        description="Build templates and assign them to members."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setAssignOpen(true)}><UserPlus className="size-4" /> Assign</Button>
            <Button size="sm" onClick={() => openEditor()}><Plus className="size-4" /> New plan</Button>
          </>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.isLoading && <p className="text-sm text-muted">Loading plans...</p>}
        {plans.data?.results.map((plan) => (
          <article key={plan.id} className="surface flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-bone">{plan.name}</h2>
              <Badge tone={plan.is_active ? "success" : "neutral"}>{plan.is_active ? "active" : "inactive"}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted">{plan.trainer_name || "No trainer"} · {plan.days.length} days</p>
            {plan.description && <p className="mt-2 line-clamp-2 text-xs text-muted">{plan.description}</p>}
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => openEditor(plan)}><Pencil className="size-4" /> Edit</Button>
              <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Delete ${plan.name}?`)) removePlan.mutate(plan.id); }}><Trash2 className="size-4 text-red-300" /></Button>
            </div>
          </article>
        ))}
        {!plans.isLoading && !plans.data?.results.length && (
          <div className="md:col-span-2 xl:col-span-3">
            <EmptyState icon={Dumbbell} title="No workout plans" description="Create your first training template to assign to members." action={<Button size="sm" onClick={() => openEditor()}>Create plan</Button>} />
          </div>
        )}
      </div>

      <h2 className="mb-3 mt-8 font-display text-lg font-bold text-bone">Assigned plans</h2>
      <DataTable
        rows={assignments.data?.results || []}
        rowKey={(row) => row.id}
        loading={assignments.isLoading}
        empty={<EmptyState icon={ClipboardPlus} title="No assignments" description="Assign a plan to a member to get started." />}
        columns={[
          { key: "member", header: "Member", render: (row) => row.member_name },
          { key: "plan", header: "Plan", render: (row) => row.plan_name },
          { key: "start", header: "Start", render: (row) => formatDate(row.start_date) },
          { key: "end", header: "End", render: (row) => (row.end_date ? formatDate(row.end_date) : "Ongoing") },
        ]}
      />

      <Modal open={editorOpen} onClose={() => setEditorOpen(false)} title={editingId ? "Edit workout plan" : "New workout plan"} wide>
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Plan name" required><Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
            <Field label="Trainer">
              <Select value={draft.trainer} onChange={(event) => setDraft({ ...draft, trainer: event.target.value })}>
                <option value="">Unassigned</option>
                {trainers.data?.results.map((trainer) => <option key={trainer.id} value={trainer.id}>{trainer.full_name}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Description"><Textarea rows={2} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></Field>

          <div className="space-y-3">
            {draft.days.map((day, dayIndex) => (
              <div key={dayIndex} className="rounded-xl border border-line bg-ink-900 p-4">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xs font-extrabold text-lime-400">DAY {dayIndex + 1}</span>
                  <Input className="h-9 flex-1" placeholder="Label e.g. Push day" value={day.label} onChange={(event) => updateDay(dayIndex, { label: event.target.value })} />
                  <Button variant="ghost" size="icon" aria-label="Remove day" onClick={() => setDraft((current) => ({ ...current, days: current.days.filter((_, i) => i !== dayIndex) }))}>
                    <X className="size-4" />
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  {day.exercises.map((exercise, exerciseIndex) => (
                    <div key={exerciseIndex} className="grid gap-2 rounded-lg border border-line/70 p-3 sm:grid-cols-[1.4fr_0.5fr_0.6fr_0.7fr_auto]">
                      <Input placeholder="Exercise name" value={exercise.name} onChange={(event) => updateExercise(dayIndex, exerciseIndex, { name: event.target.value })} />
                      <Input type="number" min={1} placeholder="Sets" value={exercise.sets} onChange={(event) => updateExercise(dayIndex, exerciseIndex, { sets: Number(event.target.value) })} />
                      <Input placeholder="Reps" value={exercise.reps} onChange={(event) => updateExercise(dayIndex, exerciseIndex, { reps: event.target.value })} />
                      <Input type="number" min={0} placeholder="Rest (s)" value={exercise.rest_seconds} onChange={(event) => updateExercise(dayIndex, exerciseIndex, { rest_seconds: Number(event.target.value) })} />
                      <Button variant="ghost" size="icon" aria-label="Remove exercise" onClick={() => updateDay(dayIndex, { exercises: day.exercises.filter((_, i) => i !== exerciseIndex) })}>
                        <X className="size-4 text-red-300" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button size="sm" variant="ghost" className="mt-2" onClick={() => updateDay(dayIndex, { exercises: [...day.exercises, { name: "", sets: 3, reps: "10", rest_seconds: 60, notes: "" }] })}>
                  <Plus className="size-4" /> Add exercise
                </Button>
              </div>
            ))}
            <Button size="sm" variant="secondary" onClick={() => setDraft((current) => ({ ...current, days: [...current.days, { label: `Day ${current.days.length + 1}`, notes: "", exercises: [] }] }))}>
              <Plus className="size-4" /> Add training day
            </Button>
          </div>

          {save.isError && <Alert tone="danger">{(save.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button disabled={!draft.name} loading={save.isPending} onClick={() => save.mutate()}>Save plan</Button>
          </div>
        </div>
      </Modal>

      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign workout plan">
        <div className="space-y-4">
          <Field label="Find member" required>
            <Input placeholder="Search name, email or phone..." value={memberSearch} onChange={(event) => { setMemberSearch(event.target.value); setSelectedMember(null); }} />
          </Field>
          {selectedMember ? (
            <div className="flex items-center justify-between rounded-xl border border-lime-400/30 bg-lime-400/5 p-3 text-sm">
              <div><p className="font-semibold text-bone">{selectedMember.full_name}</p><p className="text-xs text-muted">{selectedMember.email}</p></div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedMember(null)}>Change</Button>
            </div>
          ) : memberSearch.length >= 2 ? (
            <ul className="max-h-40 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {members.data?.results.map((member) => (
                <li key={member.id}>
                  <button type="button" className="w-full px-4 py-2 text-left text-sm hover:bg-ink-700" onClick={() => setSelectedMember(member)}>
                    {member.full_name} <span className="text-xs text-muted">{member.email}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <Field label="Plan" required>
            <Select value={assignPlan} onChange={(event) => setAssignPlan(event.target.value)}>
              <option value="">Choose a plan</option>
              {plans.data?.results.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date"><Input type="date" value={assignStart} onChange={(event) => setAssignStart(event.target.value)} /></Field>
            <Field label="End date"><Input type="date" value={assignEnd} onChange={(event) => setAssignEnd(event.target.value)} /></Field>
          </div>
          {assign.isError && <Alert tone="danger">{(assign.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button disabled={!selectedMember || !assignPlan} loading={assign.isPending} onClick={() => assign.mutate()}>Assign plan</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
