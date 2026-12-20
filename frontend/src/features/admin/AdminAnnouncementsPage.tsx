import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import type { Announcement, Paginated } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

interface Draft {
  title: string;
  message: string;
  audience: string;
  publish_at: string;
  expires_at: string;
  is_active: boolean;
}

const EMPTY: Draft = { title: "", message: "", audience: "members", publish_at: "", expires_at: "", is_active: true };

const toLocal = (value: string | null) => (value ? new Date(value).toISOString().slice(0, 16) : "");
const toIso = (value: string) => (value ? new Date(value).toISOString() : null);

export default function AdminAnnouncementsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [deleting, setDeleting] = useState<Announcement | null>(null);

  const query = useQuery({
    queryKey: ["admin-announcements"],
    queryFn: () => api.get<Paginated<Announcement>>("/notifications/admin/announcements/?page_size=100"),
  });

  const openEditor = (item?: Announcement) => {
    setEditing(item || null);
    setDraft(
      item
        ? {
            title: item.title,
            message: item.message,
            audience: item.audience,
            publish_at: toLocal(item.publish_at),
            expires_at: toLocal(item.expires_at),
            is_active: item.is_active,
          }
        : EMPTY,
    );
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        ...draft,
        publish_at: toIso(draft.publish_at),
        expires_at: toIso(draft.expires_at),
      };
      return editing
        ? api.patch(`/notifications/admin/announcements/${editing.id}/`, payload)
        : api.post("/notifications/admin/announcements/", payload);
    },
    onSuccess: () => {
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
      queryClient.invalidateQueries({ queryKey: ["my-announcements"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/notifications/admin/announcements/${id}/`),
    onSuccess: () => {
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Announcements"
        description="Notices for members and staff, shown in their dashboards."
        actions={<Button size="sm" onClick={() => openEditor()}><Plus className="size-4" /> New announcement</Button>}
      />
      <DataTable
        rows={query.data?.results || []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        empty={<EmptyState icon={Megaphone} title="No announcements" description="Publish gym updates and members will see them in their dashboard." />}
        columns={[
          { key: "title", header: "Title", render: (row) => <div><p className="font-semibold text-bone">{row.title}</p><p className="line-clamp-1 max-w-sm text-xs text-muted">{row.message}</p></div> },
          { key: "audience", header: "Audience", render: (row) => <Badge tone="lime">{row.audience}</Badge> },
          { key: "status", header: "Status", render: (row) => <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "active" : "inactive"}</Badge> },
          { key: "published", header: "Published", render: (row) => formatDateTime(row.publish_at || row.created_at), hideOnMobile: true },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (row) => (
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="icon" aria-label="Edit announcement" onClick={() => openEditor(row)}><Pencil className="size-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Delete announcement" onClick={() => setDeleting(row)}><Trash2 className="size-4 text-red-300" /></Button>
              </div>
            ),
          },
        ]}
      />

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit announcement" : "New announcement"}>
        <div className="space-y-4">
          <Field label="Title" required>
            <Input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </Field>
          <Field label="Message" required>
            <Textarea rows={5} value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} />
          </Field>
          <Field label="Audience">
            <Select value={draft.audience} onChange={(event) => setDraft({ ...draft, audience: event.target.value })}>
              <option value="members">Members</option>
              <option value="all">Everyone</option>
              <option value="trainers">Trainers</option>
              <option value="staff">Staff</option>
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Publish at" hint="Optional - defaults to now">
              <Input type="datetime-local" value={draft.publish_at} onChange={(event) => setDraft({ ...draft, publish_at: event.target.value })} />
            </Field>
            <Field label="Expires at" hint="Optional">
              <Input type="datetime-local" value={draft.expires_at} onChange={(event) => setDraft({ ...draft, expires_at: event.target.value })} />
            </Field>
          </div>
          <Checkbox label="Active" checked={draft.is_active} onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} />
          {save.isError && <Alert tone="danger">{(save.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!draft.title || !draft.message} loading={save.isPending} onClick={() => save.mutate()}>Publish</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete announcement?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>Delete</Button>
          </>
        }
      >
        <p className="text-sm text-muted">Members will no longer see this announcement.</p>
      </Modal>
    </div>
  );
}
