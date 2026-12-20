import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, UserCog } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import type { Paginated, User } from "@/lib/types";
import { formatDate, titleCase } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Field, Input, Select } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

export default function AdminStaffPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [draft, setDraft] = useState({ full_name: "", email: "", phone: "", role: "receptionist", password: "" });
  const [editDraft, setEditDraft] = useState({ role: "receptionist", status: "active" });

  const query = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => api.get<Paginated<User>>("/accounts/staff/"),
  });

  const create = useMutation({
    mutationFn: () => api.post("/accounts/staff/", draft),
    onSuccess: () => {
      setOpen(false);
      setDraft({ full_name: "", email: "", phone: "", role: "receptionist", password: "" });
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
    },
  });

  const update = useMutation({
    mutationFn: () => api.patch(`/accounts/staff/${editing?.id}/`, editDraft),
    onSuccess: () => {
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/accounts/staff/${id}/`),
    onSuccess: () => {
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Staff"
        description="Administrators, receptionists and trainer accounts."
        actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" /> Add staff</Button>}
      />
      <DataTable
        rows={query.data?.results || []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        empty={<EmptyState icon={UserCog} title="No staff accounts" description="Create reception or trainer accounts here." />}
        columns={[
          { key: "name", header: "Staff", render: (row) => <div><p className="font-semibold text-bone">{row.full_name || row.email}</p><p className="text-xs text-muted">{row.email} {row.phone && `· ${row.phone}`}</p></div> },
          { key: "role", header: "Role", render: (row) => <Badge tone={row.role === "admin" ? "lime" : "neutral"}>{titleCase(row.role)}</Badge> },
          { key: "status", header: "Status", render: (row) => <Badge tone={row.status === "active" ? "success" : "danger"}>{row.status}</Badge> },
          { key: "joined", header: "Joined", render: (row) => formatDate(row.date_joined), hideOnMobile: true },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (row) => (
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="icon" aria-label="Edit staff" onClick={() => { setEditing(row); setEditDraft({ role: row.role, status: row.status }); }}>
                  <Pencil className="size-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Delete staff" onClick={() => setDeleting(row)}>
                  <Trash2 className="size-4 text-red-300" />
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Add staff account">
        <div className="space-y-4">
          <Field label="Full name" required><Input value={draft.full_name} onChange={(event) => setDraft({ ...draft, full_name: event.target.value })} /></Field>
          <Field label="Email" required><Input type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></Field>
          <Field label="Phone"><Input value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} /></Field>
          <Field label="Role">
            <Select value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}>
              <option value="receptionist">Receptionist</option>
              <option value="trainer">Trainer</option>
              <option value="admin">Administrator</option>
            </Select>
          </Field>
          <Field label="Temporary password" required hint="At least 8 characters. Share it securely.">
            <Input type="password" value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} />
          </Field>
          {create.isError && <Alert tone="danger">{(create.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!draft.full_name || !draft.email || draft.password.length < 8} loading={create.isPending} onClick={() => create.mutate()}>Create account</Button>
          </div>
        </div>
      </Modal>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={`Edit ${editing?.full_name || editing?.email}`}>
        <div className="space-y-4">
          <Field label="Role">
            <Select value={editDraft.role} onChange={(event) => setEditDraft({ ...editDraft, role: event.target.value })}>
              <option value="receptionist">Receptionist</option>
              <option value="trainer">Trainer</option>
              <option value="admin">Administrator</option>
            </Select>
          </Field>
          <Field label="Status">
            <Select value={editDraft.status} onChange={(event) => setEditDraft({ ...editDraft, status: event.target.value })}>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </Select>
          </Field>
          {update.isError && <Alert tone="danger">{(update.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={update.isPending} onClick={() => update.mutate()}>Save</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete staff account?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>Delete</Button>
          </>
        }
      >
        <p className="text-sm text-muted">This permanently removes {deleting?.email}. Consider suspending instead to retain audit history.</p>
        {remove.isError && <div className="mt-3"><Alert tone="danger">{(remove.error as Error).message}</Alert></div>}
      </Modal>
    </div>
  );
}
