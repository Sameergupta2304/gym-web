import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { useRef, useState } from "react";

import { api } from "@/lib/api";
import type { Paginated, Trainer } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Avatar, Badge, EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

interface Draft {
  full_name: string;
  bio: string;
  specialties: string;
  is_active: string;
  display_order: string;
}

const EMPTY: Draft = { full_name: "", bio: "", specialties: "", is_active: "true", display_order: "0" };

export default function AdminTrainersPage() {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Trainer | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [deleting, setDeleting] = useState<Trainer | null>(null);

  const query = useQuery({
    queryKey: ["admin-trainers"],
    queryFn: () => api.get<Paginated<Trainer>>("/trainers/admin/?page_size=100"),
  });

  const openEditor = (trainer?: Trainer) => {
    setEditing(trainer || null);
    setDraft(
      trainer
        ? {
            full_name: trainer.full_name,
            bio: trainer.bio,
            specialties: (trainer.specialties || []).join(", "),
            is_active: String(trainer.is_active),
            display_order: String(trainer.display_order),
          }
        : EMPTY,
    );
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append("full_name", draft.full_name);
      form.append("bio", draft.bio);
      form.append("specialties", JSON.stringify(draft.specialties.split(",").map((s) => s.trim()).filter(Boolean)));
      form.append("is_active", draft.is_active);
      form.append("display_order", draft.display_order);
      const file = fileRef.current?.files?.[0];
      if (file) form.append("photo", file);
      return editing
        ? api.patch(`/trainers/admin/${editing.id}/`, form)
        : api.post("/trainers/admin/", form);
    },
    onSuccess: () => {
      setOpen(false);
      setEditing(null);
      if (fileRef.current) fileRef.current.value = "";
      queryClient.invalidateQueries({ queryKey: ["admin-trainers"] });
      queryClient.invalidateQueries({ queryKey: ["public-trainers"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/trainers/admin/${id}/`),
    onSuccess: () => {
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["admin-trainers"] });
      queryClient.invalidateQueries({ queryKey: ["public-trainers"] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Trainers"
        description="Profiles shown on the public trainers page."
        actions={<Button size="sm" onClick={() => openEditor()}><Plus className="size-4" /> New trainer</Button>}
      />
      <DataTable
        rows={query.data?.results || []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        empty={<EmptyState icon={UserRound} title="No trainers yet" description="Add the coaching team to show them on the website." />}
        columns={[
          {
            key: "trainer",
            header: "Trainer",
            render: (row) => (
              <div className="flex items-center gap-3">
                <Avatar name={row.full_name} src={row.photo_url} size="sm" />
                <div><p className="font-semibold text-bone">{row.full_name}</p><p className="text-xs text-muted">{row.specialties?.join(" • ") || "No specialties"}</p></div>
              </div>
            ),
          },
          { key: "status", header: "Status", render: (row) => <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "active" : "inactive"}</Badge> },
          { key: "order", header: "Order", render: (row) => row.display_order },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (row) => (
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="icon" aria-label="Edit trainer" onClick={() => openEditor(row)}><Pencil className="size-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Delete trainer" onClick={() => setDeleting(row)}><Trash2 className="size-4 text-red-300" /></Button>
              </div>
            ),
          },
        ]}
      />

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit trainer" : "New trainer"}>
        <div className="space-y-4">
          <Field label="Full name" required>
            <Input value={draft.full_name} onChange={(event) => setDraft({ ...draft, full_name: event.target.value })} />
          </Field>
          <Field label="Specialties" hint="Comma separated, e.g. Strength, Mobility">
            <Input value={draft.specialties} onChange={(event) => setDraft({ ...draft, specialties: event.target.value })} />
          </Field>
          <Field label="Bio">
            <Textarea rows={4} value={draft.bio} onChange={(event) => setDraft({ ...draft, bio: event.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status">
              <Select value={draft.is_active} onChange={(event) => setDraft({ ...draft, is_active: event.target.value })}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </Select>
            </Field>
            <Field label="Display order">
              <Input type="number" min={0} value={draft.display_order} onChange={(event) => setDraft({ ...draft, display_order: event.target.value })} />
            </Field>
          </div>
          <Field label="Photo" hint="JPG, PNG or WebP.">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="field-input file:mr-3 file:rounded-full file:border-0 file:bg-lime-400 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-ink-900" />
          </Field>
          {save.isError && <Alert tone="danger">{(save.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!draft.full_name} loading={save.isPending} onClick={() => save.mutate()}>Save trainer</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete trainer?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>Delete</Button>
          </>
        }
      >
        <p className="text-sm text-muted">Trainers linked to workout plans cannot be deleted without reassigning those plans.</p>
        {remove.isError && <div className="mt-3"><Alert tone="danger">{(remove.error as Error).message}</Alert></div>}
      </Modal>
    </div>
  );
}
