import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Pencil, Play, Plus } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import type { Paginated } from "@/lib/types";
import { formatDateTime, titleCase } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

interface ReminderRule {
  id: number;
  name: string;
  trigger: string;
  days_offset: number;
  channels: string[];
  template_title: string;
  template_message: string;
  is_active: boolean;
}

interface ReminderLog {
  id: number;
  rule_name: string;
  member_name: string;
  channel: string;
  status: string;
  error_message: string;
  created_at: string;
}

interface Draft {
  name: string;
  trigger: string;
  days_offset: number;
  channels: string[];
  template_title: string;
  template_message: string;
  is_active: boolean;
}

const EMPTY: Draft = {
  name: "",
  trigger: "expiry_before",
  days_offset: 7,
  channels: ["in_app", "email"],
  template_title: "Your membership is expiring",
  template_message: "Hi {member_name}, your {plan_name} membership ends on {end_date}. Renew to keep training.",
  is_active: true,
};

const TRIGGERS = [
  { value: "expiry_before", label: "Days before membership expiry" },
  { value: "expired", label: "Membership expired" },
  { value: "due_before", label: "Days before payment due" },
  { value: "overdue", label: "Payment overdue" },
];

export default function AdminRemindersPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ReminderRule | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [runResult, setRunResult] = useState<Record<string, number> | null>(null);

  const rules = useQuery({
    queryKey: ["reminder-rules"],
    queryFn: () => api.get<Paginated<ReminderRule>>("/notifications/admin/reminder-rules/"),
  });
  const logs = useQuery({
    queryKey: ["reminder-logs"],
    queryFn: () => api.get<Paginated<ReminderLog>>("/notifications/admin/reminder-logs/"),
  });

  const openEditor = (rule?: ReminderRule) => {
    setEditing(rule || null);
    setDraft(
      rule
        ? {
            name: rule.name, trigger: rule.trigger, days_offset: rule.days_offset,
            channels: rule.channels, template_title: rule.template_title,
            template_message: rule.template_message, is_active: rule.is_active,
          }
        : EMPTY,
    );
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: () =>
      editing
        ? api.patch(`/notifications/admin/reminder-rules/${editing.id}/`, draft)
        : api.post("/notifications/admin/reminder-rules/", draft),
    onSuccess: () => {
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["reminder-rules"] });
    },
  });

  const run = useMutation({
    mutationFn: () => api.post<Record<string, number>>("/notifications/admin/reminder-rules/run-now/"),
    onSuccess: (data) => {
      setRunResult(data);
      queryClient.invalidateQueries({ queryKey: ["reminder-logs"] });
    },
  });

  const toggleChannel = (channel: string) =>
    setDraft((current) => ({
      ...current,
      channels: current.channels.includes(channel)
        ? current.channels.filter((item) => item !== channel)
        : [...current.channels, channel],
    }));

  return (
    <div>
      <PageHeader
        title="Payment reminders"
        description="Automated reminders for expiring memberships and pending payments."
        actions={
          <>
            <Button size="sm" variant="secondary" loading={run.isPending} onClick={() => run.mutate()}>
              <Play className="size-4" /> Run now
            </Button>
            <Button size="sm" onClick={() => openEditor()}><Plus className="size-4" /> New rule</Button>
          </>
        }
      />
      <div className="mb-4 rounded-xl border border-line bg-ink-800 px-4 py-3 text-xs text-muted">
        Reminders are sent by the scheduled job. Locally run{" "}
        <code className="rounded bg-ink-900 px-1.5 py-0.5 text-bone">python manage.py send_reminders</code>; in production schedule it
        (e.g. Render Cron every hour). WhatsApp delivery requires the official Cloud API configuration.
      </div>
      {runResult && (
        <div className="mb-4">
          <Alert tone="success">Run finished: {runResult.sent} sent, {runResult.skipped} skipped, {runResult.expired_memberships} memberships expired.</Alert>
        </div>
      )}
      {run.isError && <div className="mb-4"><Alert tone="danger">{(run.error as Error).message}</Alert></div>}

      <DataTable
        rows={rules.data?.results || []}
        rowKey={(row) => row.id}
        loading={rules.isLoading}
        empty={<EmptyState icon={BellRing} title="No reminder rules" description="Create a rule to remind members before expiry or for unpaid dues." />}
        columns={[
          { key: "name", header: "Rule", render: (row) => <div><p className="font-semibold text-bone">{row.name}</p><p className="text-xs text-muted">{titleCase(row.trigger)} · {row.days_offset} days</p></div> },
          { key: "channels", header: "Channels", render: (row) => <div className="flex flex-wrap gap-1">{row.channels.map((channel) => <Badge key={channel} tone="lime">{channel}</Badge>)}</div> },
          { key: "status", header: "Status", render: (row) => <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "active" : "paused"}</Badge> },
          { key: "actions", header: "", className: "text-right", render: (row) => <Button variant="ghost" size="sm" onClick={() => openEditor(row)}><Pencil className="size-4" /> Edit</Button> },
        ]}
      />

      <h2 className="mb-3 mt-8 font-display text-lg font-bold text-bone">Delivery log</h2>
      <DataTable
        rows={logs.data?.results || []}
        rowKey={(row) => row.id}
        loading={logs.isLoading}
        empty={<EmptyState icon={BellRing} title="No reminders sent" description="Deliveries and their status will appear here." />}
        columns={[
          { key: "member", header: "Member", render: (row) => row.member_name },
          { key: "rule", header: "Rule", render: (row) => row.rule_name || "-" },
          { key: "channel", header: "Channel", render: (row) => <Badge>{row.channel}</Badge> },
          { key: "status", header: "Status", render: (row) => <Badge tone={row.status === "sent" ? "success" : row.status === "skipped" ? "neutral" : "danger"}>{row.status}</Badge> },
          { key: "date", header: "When", render: (row) => formatDateTime(row.created_at) },
        ]}
      />

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit reminder rule" : "New reminder rule"} wide>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rule name" required>
              <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </Field>
            <Field label="Trigger">
              <Select value={draft.trigger} onChange={(event) => setDraft({ ...draft, trigger: event.target.value })}>
                {TRIGGERS.map((trigger) => <option key={trigger.value} value={trigger.value}>{trigger.label}</option>)}
              </Select>
            </Field>
            <Field label="Days offset" hint="e.g. 7 = seven days before expiry">
              <Input type="number" min={0} value={draft.days_offset} onChange={(event) => setDraft({ ...draft, days_offset: Number(event.target.value) })} />
            </Field>
            <Field label="Active">
              <Select value={String(draft.is_active)} onChange={(event) => setDraft({ ...draft, is_active: event.target.value === "true" })}>
                <option value="true">Active</option>
                <option value="false">Paused</option>
              </Select>
            </Field>
          </div>
          <Field label="Channels">
            <div className="flex flex-wrap gap-4 rounded-xl border border-line p-3">
              {["in_app", "email", "whatsapp"].map((channel) => (
                <Checkbox key={channel} label={titleCase(channel)} checked={draft.channels.includes(channel)} onChange={() => toggleChannel(channel)} />
              ))}
            </div>
          </Field>
          <Field label="Title template" required>
            <Input value={draft.template_title} onChange={(event) => setDraft({ ...draft, template_title: event.target.value })} />
          </Field>
          <Field label="Message template" required hint="Placeholders: {member_name}, {plan_name}, {end_date}, {amount}, {invoice_number}">
            <Textarea rows={4} value={draft.template_message} onChange={(event) => setDraft({ ...draft, template_message: event.target.value })} />
          </Field>
          {save.isError && <Alert tone="danger">{(save.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!draft.name || !draft.channels.length} loading={save.isPending} onClick={() => save.mutate()}>Save rule</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
