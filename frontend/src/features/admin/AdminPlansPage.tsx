import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import type { MembershipPlan, Paginated } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

const schema = z.object({
  name: z.string().min(2, "Enter a plan name"),
  description: z.string().max(1000).optional(),
  duration_days: z.coerce.number().int().min(1, "At least 1 day").max(3650),
  duration_label: z.string().max(60).optional(),
  price: z.coerce.number().min(0),
  joining_fee: z.coerce.number().min(0),
  benefits: z.string().optional(),
  conditions: z.string().optional(),
  is_active: z.boolean(),
  display_order: z.coerce.number().int().min(0),
});
type PlanForm = z.infer<typeof schema>;

const toForm = (plan: MembershipPlan): PlanForm => ({
  name: plan.name,
  description: plan.description,
  duration_days: plan.duration_days,
  duration_label: plan.duration_label || "",
  price: Number(plan.price),
  joining_fee: Number(plan.joining_fee),
  benefits: (plan.benefits || []).join("\n"),
  conditions: plan.conditions,
  is_active: plan.is_active ?? true,
  display_order: plan.display_order ?? 0,
});

export default function AdminPlansPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<MembershipPlan | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<MembershipPlan | null>(null);

  const query = useQuery({
    queryKey: ["admin-plans"],
    queryFn: () => api.get<Paginated<MembershipPlan>>("/memberships/admin/plans/?page_size=100"),
  });
  const plans = query.data?.results || [];

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<PlanForm>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (open) {
      reset(editing ? toForm(editing) : {
        name: "", description: "", duration_days: 30, duration_label: "", price: 0,
        joining_fee: 0, benefits: "", conditions: "", is_active: true, display_order: 0,
      });
    }
  }, [open, editing, reset]);

  const save = useMutation({
    mutationFn: (values: PlanForm) => {
      const payload = {
        ...values,
        benefits: (values.benefits || "").split("\n").map((line) => line.trim()).filter(Boolean),
      };
      return editing
        ? api.patch(`/memberships/admin/plans/${editing.id}/`, payload)
        : api.post("/memberships/admin/plans/", payload);
    },
    onSuccess: () => {
      setOpen(false);
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-plans"] });
      queryClient.invalidateQueries({ queryKey: ["public-plans"] });
    },
    onError: (error) => applyServerErrors(error, setError),
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/memberships/admin/plans/${id}/`),
    onSuccess: () => {
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["admin-plans"] });
      queryClient.invalidateQueries({ queryKey: ["public-plans"] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Membership plans"
        description="Prices, durations and benefits shown on the website come from here."
        actions={
          <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus className="size-4" /> New plan
          </Button>
        }
      />
      <DataTable
        rows={plans}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        empty={<EmptyState icon={BadgeCheck} title="No plans yet" description="Create your first membership plan to start selling memberships." />}
        columns={[
          {
            key: "name",
            header: "Plan",
            render: (row) => (
              <div>
                <p className="font-semibold text-bone">{row.name}</p>
                <p className="text-xs text-muted">{row.display_duration} · {row.duration_days} days</p>
              </div>
            ),
          },
          { key: "price", header: "Price", render: (row) => <span className="font-semibold text-bone">{formatCurrency(row.price)}</span> },
          { key: "joining", header: "Joining fee", render: (row) => formatCurrency(row.joining_fee) },
          { key: "benefits", header: "Benefits", render: (row) => `${row.benefits?.length || 0} items`, hideOnMobile: true },
          { key: "status", header: "Status", render: (row) => <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "active" : "inactive"}</Badge> },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (row) => (
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="icon" aria-label="Edit plan" onClick={() => { setEditing(row); setOpen(true); }}>
                  <Pencil className="size-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Delete plan" onClick={() => setDeleting(row)}>
                  <Trash2 className="size-4 text-red-300" />
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit plan" : "New plan"} wide>
        <form className="space-y-4" onSubmit={handleSubmit((values) => save.mutate(values))}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Plan name" required error={errors.name?.message}>
              <Input placeholder="e.g. Monthly" {...register("name")} />
            </Field>
            <Field label="Duration label" error={errors.duration_label?.message} hint="Optional display label">
              <Input placeholder="e.g. Monthly" {...register("duration_label")} />
            </Field>
            <Field label="Duration (days)" required error={errors.duration_days?.message}>
              <Input type="number" min={1} {...register("duration_days")} />
            </Field>
            <Field label="Display order" error={errors.display_order?.message}>
              <Input type="number" min={0} {...register("display_order")} />
            </Field>
            <Field label="Price" required error={errors.price?.message}>
              <Input type="number" step="0.01" min={0} {...register("price")} />
            </Field>
            <Field label="Joining fee" error={errors.joining_fee?.message}>
              <Input type="number" step="0.01" min={0} {...register("joining_fee")} />
            </Field>
          </div>
          <Field label="Description" error={errors.description?.message}>
            <Textarea rows={2} {...register("description")} />
          </Field>
          <Field label="Benefits" hint="One benefit per line." error={errors.benefits?.message}>
            <Textarea rows={4} placeholder={"Full gym access\nLocker room\nCoach support"} {...register("benefits")} />
          </Field>
          <Field label="Conditions" error={errors.conditions?.message}>
            <Textarea rows={2} {...register("conditions")} />
          </Field>
          <Field label="Visibility">
            <Select {...register("is_active", { setValueAs: (value) => value === "true" })}>
              <option value="true">Active - visible on website</option>
              <option value="false">Inactive - hidden</option>
            </Select>
          </Field>
          {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>{editing ? "Save changes" : "Create plan"}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete plan?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Plans with existing subscriptions cannot be deleted - deactivate them instead. This action is permanent.
        </p>
        {remove.isError && <div className="mt-3"><Alert tone="danger">{(remove.error as Error).message}</Alert></div>}
      </Modal>
    </div>
  );
}
