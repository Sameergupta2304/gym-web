import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, MoreHorizontal, Search, ShieldOff, UserCheck, UserPlus, X } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import { useDebouncedValue } from "@/lib/hooks";
import type { MembershipPlan, Paginated } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable, Pagination } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState, ErrorState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

interface AdminMember {
  id: number;
  user_id: number;
  email: string;
  phone: string;
  full_name: string;
  date_of_birth: string | null;
  gender: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  account_status: string;
  role: string;
  membership_status: string;
  current_plan: string | null;
  membership_end: string | null;
  notes: string;
  source: string;
  approved_at: string | null;
  rejected_reason: string;
  created_at: string;
}

const PAGE_SIZE = 20;

const statusTone = (status: string) =>
  status === "active" ? "success" : status === "pending" ? "warning" : status === "suspended" || status === "rejected" ? "danger" : "neutral";

export default function AdminMembersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminMember | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [planId, setPlanId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [activate, setActivate] = useState(true);
  const debounced = useDebouncedValue(search);
  const [actionMessage, setActionMessage] = useState("");

  const query = useQuery({
    queryKey: ["admin-members", page, debounced, status],
    queryFn: () =>
      api.get<Paginated<AdminMember>>(
        `/members/?page=${page}&q=${encodeURIComponent(debounced)}&status=${status}`,
      ),
  });
  const plans = useQuery({
    queryKey: ["admin-plans"],
    queryFn: () => api.get<Paginated<MembershipPlan> | MembershipPlan[]>("/memberships/admin/plans/"),
  });
  const planList = Array.isArray(plans.data) ? plans.data : plans.data?.results || [];

  const refresh = (message: string) => {
    setActionMessage(message);
    queryClient.invalidateQueries({ queryKey: ["admin-members"] });
    queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
  };

  const action = useMutation({
    mutationFn: ({ id, path, body }: { id: number; path: string; body?: unknown }) =>
      api.post(`/members/${id}/${path}/`, body),
    onSuccess: (_data, variables) => {
      setRejecting(false);
      setReason("");
      refresh(`Member ${variables.path.replace("-", " ")} completed.`);
      setSelected(null);
    },
  });

  const assign = useMutation({
    mutationFn: () =>
      api.post("/memberships/admin/assign/", {
        member_id: selected?.id,
        plan_id: Number(planId),
        start_date: startDate,
        activate,
      }),
    onSuccess: () => {
      setAssigning(false);
      setPlanId("");
      refresh("Membership assigned.");
      setSelected(null);
    },
  });

  const noteSave = useMutation({
    mutationFn: (notes: string) => api.patch(`/members/${selected?.id}/notes/`, { notes }),
    onSuccess: () => refresh("Notes saved."),
  });

  return (
    <div>
      <PageHeader
        title="Members"
        description="Approve registrations, manage accounts and assign memberships."
      />
      {actionMessage && (
        <div className="mb-4">
          <Alert tone="success">{actionMessage}</Alert>
        </div>
      )}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            placeholder="Search name, email or phone..."
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="sm:w-48">
          <option value="">All account statuses</option>
          <option value="pending">Pending approval</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="rejected">Rejected</option>
        </Select>
      </div>

      <DataTable
        rows={query.data?.results || []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        empty={
          query.isError ? (
            <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
          ) : (
            <EmptyState icon={UserPlus} title="No members found" description="Registrations and member accounts will appear here." />
          )
        }
        columns={[
          {
            key: "member",
            header: "Member",
            render: (row) => (
              <div>
                <p className="font-semibold text-bone">{row.full_name || "Unnamed"}</p>
                <p className="text-xs text-muted">{row.email}</p>
              </div>
            ),
          },
          { key: "phone", header: "Phone", render: (row) => row.phone || "-" },
          {
            key: "account",
            header: "Account",
            render: (row) => <Badge tone={statusTone(row.account_status)}>{row.account_status}</Badge>,
          },
          {
            key: "membership",
            header: "Membership",
            render: (row) => (
              <div>
                <p className="text-xs text-bone">{row.current_plan || "-"}</p>
                <p className="text-[11px] text-muted">{row.membership_status} {row.membership_end ? `· ${formatDate(row.membership_end)}` : ""}</p>
              </div>
            ),
          },
          { key: "joined", header: "Joined", render: (row) => formatDate(row.created_at), hideOnMobile: true },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (row) => (
              <Button variant="ghost" size="sm" onClick={() => { setSelected(row); setAssigning(false); setRejecting(false); }}>
                <MoreHorizontal className="size-4" /> Manage
              </Button>
            ),
          },
        ]}
      />
      {query.data && (
        <Pagination page={page} count={query.data.count} pageSize={PAGE_SIZE} onChange={setPage} />
      )}

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.full_name || "Member"}
        description={`${selected?.email} · ${selected?.phone || "no phone"}`}
        wide
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-xl border border-line bg-ink-900 p-4 text-sm sm:grid-cols-2">
              <div><p className="text-[11px] uppercase tracking-wider text-muted">Account</p><Badge tone={statusTone(selected.account_status)}>{selected.account_status}</Badge></div>
              <div><p className="text-[11px] uppercase tracking-wider text-muted">Membership</p><p className="mt-1 text-bone">{selected.current_plan || "None"} · {selected.membership_status}</p></div>
              <div><p className="text-[11px] uppercase tracking-wider text-muted">Joined</p><p className="mt-1 text-bone">{formatDate(selected.created_at)}</p></div>
              <div><p className="text-[11px] uppercase tracking-wider text-muted">Source</p><p className="mt-1 capitalize text-bone">{selected.source}</p></div>
              {selected.address && <div className="sm:col-span-2"><p className="text-[11px] uppercase tracking-wider text-muted">Address</p><p className="mt-1 text-bone">{selected.address}</p></div>}
              {selected.emergency_contact_name && <div className="sm:col-span-2"><p className="text-[11px] uppercase tracking-wider text-muted">Emergency contact</p><p className="mt-1 text-bone">{selected.emergency_contact_name} · {selected.emergency_contact_phone}</p></div>}
              {selected.rejected_reason && <div className="sm:col-span-2"><p className="text-[11px] uppercase tracking-wider text-muted">Rejection reason</p><p className="mt-1 text-red-300">{selected.rejected_reason}</p></div>}
            </div>

            <div className="flex flex-wrap gap-2">
              {selected.account_status === "pending" && (
                <>
                  <Button size="sm" onClick={() => action.mutate({ id: selected.id, path: "approve" })} loading={action.isPending}>
                    <Check className="size-4" /> Approve account
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setRejecting((value) => !value)}>
                    <X className="size-4" /> Reject
                  </Button>
                </>
              )}
              {selected.account_status === "active" && (
                <Button size="sm" variant="secondary" onClick={() => action.mutate({ id: selected.id, path: "suspend", body: { reason: "Suspended by admin" } })}>
                  <ShieldOff className="size-4" /> Suspend
                </Button>
              )}
              {(selected.account_status === "suspended" || selected.account_status === "rejected") && (
                <Button size="sm" variant="secondary" onClick={() => action.mutate({ id: selected.id, path: "reactivate" })}>
                  <UserCheck className="size-4" /> Reactivate
                </Button>
              )}
              <Button size="sm" variant="lime-outline" onClick={() => setAssigning((value) => !value)}>
                <UserPlus className="size-4" /> Assign membership
              </Button>
            </div>

            {rejecting && (
              <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4">
                <Field label="Reason (shown to the member)">
                  <Textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
                </Field>
                <Button
                  size="sm"
                  variant="danger"
                  className="mt-3"
                  loading={action.isPending}
                  onClick={() => action.mutate({ id: selected.id, path: "reject", body: { reason } })}
                >
                  Confirm rejection
                </Button>
              </div>
            )}

            {assigning && (
              <div className="rounded-xl border border-lime-400/20 bg-lime-400/5 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Plan" required>
                    <Select value={planId} onChange={(event) => setPlanId(event.target.value)}>
                      <option value="">Choose a plan</option>
                      {planList.filter((plan) => plan.is_active !== false).map((plan) => (
                        <option key={plan.id} value={plan.id}>{plan.name} · {plan.display_duration}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Start date">
                    <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
                  </Field>
                </div>
                <label className="mt-3 flex items-center gap-2 text-sm text-muted">
                  <input type="checkbox" checked={activate} onChange={(event) => setActivate(event.target.checked)} className="size-4 accent-lime-400" />
                  Activate immediately
                </label>
                {assign.isError && <p className="mt-2 text-xs text-red-400">{(assign.error as Error).message}</p>}
                <Button size="sm" className="mt-3" disabled={!planId} loading={assign.isPending} onClick={() => assign.mutate()}>
                  Assign membership
                </Button>
              </div>
            )}

            <div>
              <Field label="Internal notes">
                <Textarea rows={3} defaultValue={selected.notes} onBlur={(event) => noteSave.mutate(event.target.value)} placeholder="Notes for staff only..." />
              </Field>
              <p className="mt-1 text-[11px] text-muted">Saved automatically when you leave the field. Members never see these notes.</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
