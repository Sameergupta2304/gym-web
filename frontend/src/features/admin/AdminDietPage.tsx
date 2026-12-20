import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Apple, Pencil, Plus, ShoppingBasket, Trash2, UserPlus, X } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import { useDebouncedValue } from "@/lib/hooks";
import type { DietPlan, Paginated } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

interface ItemDraft { name: string; portion: string; notes: string }
interface MealDraft { name: string; time: string; notes: string; items: ItemDraft[] }
interface PlanDraft { name: string; description: string; notes: string; is_active: boolean; meals: MealDraft[] }
interface Assignment { id: number; member_name: string; plan_name: string; start_date: string; end_date: string | null }
interface MemberOption { id: number; full_name: string; email: string }

const EMPTY: PlanDraft = {
  name: "", description: "", notes: "", is_active: true,
  meals: [{ name: "Breakfast", time: "08:00", notes: "", items: [{ name: "", portion: "", notes: "" }] }],
};

export default function AdminDietPage() {
  const queryClient = useQueryClient();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<PlanDraft>(EMPTY);
  const [assignOpen, setAssignOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const debounced = useDebouncedValue(memberSearch);
  const [selectedMember, setSelectedMember] = useState<MemberOption | null>(null);
  const [assignPlan, setAssignPlan] = useState("");

  const plans = useQuery({
    queryKey: ["admin-diet-plans"],
    queryFn: () => api.get<Paginated<DietPlan>>("/nutrition/admin/plans/?page_size=100"),
  });
  const assignments = useQuery({
    queryKey: ["admin-diet-assignments"],
    queryFn: () => api.get<Paginated<Assignment>>("/nutrition/admin/assignments/?page_size=100"),
  });
  const members = useQuery({
    queryKey: ["member-search", debounced],
    queryFn: () => api.get<Paginated<MemberOption>>(`/members/?q=${encodeURIComponent(debounced)}`),
    enabled: assignOpen && debounced.length >= 2,
  });

  const openEditor = (plan?: DietPlan) => {
    setEditingId(plan?.id ?? null);
    setDraft(
      plan
        ? {
            name: plan.name, description: plan.description, notes: plan.notes, is_active: plan.is_active,
            meals: plan.meals.map((meal) => ({
              name: meal.name, time: meal.time, notes: meal.notes,
              items: meal.items.map((item) => ({ name: item.name, portion: item.portion, notes: item.notes })),
            })),
          }
        : EMPTY,
    );
    setEditorOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: draft.name, description: draft.description, notes: draft.notes,
        is_template: true, is_active: draft.is_active,
        meals: draft.meals.map((meal, index) => ({
          ...meal, order: index,
          items: meal.items.map((item, itemIndex) => ({ ...item, order: itemIndex })),
        })),
      };
      return editingId
        ? api.patch(`/nutrition/admin/plans/${editingId}/`, payload)
        : api.post("/nutrition/admin/plans/", payload);
    },
    onSuccess: () => {
      setEditorOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-diet-plans"] });
    },
  });

  const assign = useMutation({
    mutationFn: () =>
      api.post("/nutrition/admin/assignments/", {
        member: selectedMember?.id,
        plan: Number(assignPlan),
        start_date: new Date().toISOString().slice(0, 10),
      }),
    onSuccess: () => {
      setAssignOpen(false);
      setSelectedMember(null);
      setMemberSearch("");
      setAssignPlan("");
      queryClient.invalidateQueries({ queryKey: ["admin-diet-assignments"] });
    },
  });

  const removePlan = useMutation({
    mutationFn: (id: number) => api.delete(`/nutrition/admin/plans/${id}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-diet-plans"] }),
  });

  const updateMeal = (index: number, patch: Partial<MealDraft>) =>
    setDraft((current) => ({ ...current, meals: current.meals.map((meal, i) => (i === index ? { ...meal, ...patch } : meal)) }));

  return (
    <div>
      <PageHeader
        title="Diet plans"
        description="Meal templates for members, kept separate from medical advice."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setAssignOpen(true)}><UserPlus className="size-4" /> Assign</Button>
            <Button size="sm" onClick={() => openEditor()}><Plus className="size-4" /> New plan</Button>
          </>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.data?.results.map((plan) => (
          <article key={plan.id} className="surface flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-bone">{plan.name}</h2>
              <Badge tone={plan.is_active ? "success" : "neutral"}>{plan.is_active ? "active" : "inactive"}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted">{plan.meals.length} meals</p>
            {plan.description && <p className="mt-2 line-clamp-2 text-xs text-muted">{plan.description}</p>}
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => openEditor(plan)}><Pencil className="size-4" /> Edit</Button>
              <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Delete ${plan.name}?`)) removePlan.mutate(plan.id); }}><Trash2 className="size-4 text-red-300" /></Button>
            </div>
          </article>
        ))}
        {!plans.isLoading && !plans.data?.results.length && (
          <div className="md:col-span-2 xl:col-span-3">
            <EmptyState icon={Apple} title="No diet plans" description="Create a meal template and assign it to members." action={<Button size="sm" onClick={() => openEditor()}>Create plan</Button>} />
          </div>
        )}
      </div>

      <h2 className="mb-3 mt-8 font-display text-lg font-bold text-bone">Assigned plans</h2>
      <DataTable
        rows={assignments.data?.results || []}
        rowKey={(row) => row.id}
        loading={assignments.isLoading}
        empty={<EmptyState icon={ShoppingBasket} title="No assignments" description="Assign a diet plan to a member." />}
        columns={[
          { key: "member", header: "Member", render: (row) => row.member_name },
          { key: "plan", header: "Plan", render: (row) => row.plan_name },
          { key: "start", header: "Start", render: (row) => formatDate(row.start_date) },
          { key: "end", header: "End", render: (row) => (row.end_date ? formatDate(row.end_date) : "Ongoing") },
        ]}
      />

      <Modal open={editorOpen} onClose={() => setEditorOpen(false)} title={editingId ? "Edit diet plan" : "New diet plan"} wide>
        <div className="space-y-5">
          <Field label="Plan name" required><Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
          <Field label="Description"><Textarea rows={2} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></Field>
          <Field label="Coach notes" hint="General guidance only - no medical claims."><Textarea rows={2} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></Field>

          <div className="space-y-3">
            {draft.meals.map((meal, mealIndex) => (
              <div key={mealIndex} className="rounded-xl border border-line bg-ink-900 p-4">
                <div className="grid gap-2 sm:grid-cols-[1fr_0.5fr_auto]">
                  <Input placeholder="Meal name" value={meal.name} onChange={(event) => updateMeal(mealIndex, { name: event.target.value })} />
                  <Input placeholder="Time e.g. 08:00" value={meal.time} onChange={(event) => updateMeal(mealIndex, { time: event.target.value })} />
                  <Button variant="ghost" size="icon" aria-label="Remove meal" onClick={() => setDraft((current) => ({ ...current, meals: current.meals.filter((_, i) => i !== mealIndex) }))}>
                    <X className="size-4" />
                  </Button>
                </div>
                <div className="mt-2 space-y-2">
                  {meal.items.map((item, itemIndex) => (
                    <div key={itemIndex} className="grid gap-2 sm:grid-cols-[1.5fr_1fr_auto]">
                      <Input placeholder="Food item" value={item.name} onChange={(event) => updateMeal(mealIndex, { items: meal.items.map((it, i) => (i === itemIndex ? { ...it, name: event.target.value } : it)) })} />
                      <Input placeholder="Portion" value={item.portion} onChange={(event) => updateMeal(mealIndex, { items: meal.items.map((it, i) => (i === itemIndex ? { ...it, portion: event.target.value } : it)) })} />
                      <Button variant="ghost" size="icon" aria-label="Remove item" onClick={() => updateMeal(mealIndex, { items: meal.items.filter((_, i) => i !== itemIndex) })}>
                        <X className="size-4 text-red-300" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button size="sm" variant="ghost" className="mt-2" onClick={() => updateMeal(mealIndex, { items: [...meal.items, { name: "", portion: "", notes: "" }] })}>
                  <Plus className="size-4" /> Add food item
                </Button>
              </div>
            ))}
            <Button size="sm" variant="secondary" onClick={() => setDraft((current) => ({ ...current, meals: [...current.meals, { name: "", time: "", notes: "", items: [] }] }))}>
              <Plus className="size-4" /> Add meal
            </Button>
          </div>

          {save.isError && <Alert tone="danger">{(save.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button disabled={!draft.name} loading={save.isPending} onClick={() => save.mutate()}>Save plan</Button>
          </div>
        </div>
      </Modal>

      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign diet plan">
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
