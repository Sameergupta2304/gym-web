import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Plus, RotateCcw, Search, Wallet } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import { useDebouncedValue } from "@/lib/hooks";
import type { Paginated, Payment } from "@/lib/types";
import { formatCurrency, formatDate, titleCase } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable, Pagination } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState, ErrorState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

interface MemberOption {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  current_subscription_id: number | null;
  current_plan: string | null;
}

const tone = (status: string) =>
  status === "success" ? "success" : status === "pending" ? "warning" : status === "refunded" ? "info" : "danger";

export default function AdminPaymentsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search);
  const [manualOpen, setManualOpen] = useState(false);
  const [refunding, setRefunding] = useState<Payment | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const memberQuery = useDebouncedValue(memberSearch);
  const [selectedMember, setSelectedMember] = useState<MemberOption | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [activate, setActivate] = useState(false);

  const query = useQuery({
    queryKey: ["admin-payments", page, status, debounced],
    queryFn: () =>
      api.get<Paginated<Payment>>(
        `/payments/admin/?page=${page}&status=${status}&search=${encodeURIComponent(debounced)}`,
      ),
  });

  const members = useQuery({
    queryKey: ["member-search", memberQuery],
    queryFn: () => api.get<Paginated<MemberOption>>(`/members/?q=${encodeURIComponent(memberQuery)}`),
    enabled: manualOpen && memberQuery.length >= 2,
  });

  const manual = useMutation({
    mutationFn: () =>
      api.post("/payments/manual/", {
        member_id: selectedMember?.id,
        subscription_id: selectedMember?.current_subscription_id || null,
        amount,
        method,
        transaction_reference: reference,
        notes,
        activate_membership: activate,
      }),
    onSuccess: () => {
      setManualOpen(false);
      setSelectedMember(null);
      setAmount("");
      setReference("");
      setNotes("");
      setMemberSearch("");
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
  });

  const refund = useMutation({
    mutationFn: () => api.post(`/payments/admin/${refunding?.id}/refund/`, { reason: refundReason }),
    onSuccess: () => {
      setRefunding(null);
      setRefundReason("");
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Every transaction, manual or online. Financial records are never deleted."
        actions={
          <Button size="sm" onClick={() => setManualOpen(true)}>
            <Plus className="size-4" /> Record payment
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input placeholder="Invoice, member or reference..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="pl-9" />
        </div>
        <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="sm:w-44">
          <option value="">All statuses</option>
          <option value="success">Success</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </Select>
      </div>

      <DataTable
        rows={query.data?.results || []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        empty={
          query.isError ? <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
            : <EmptyState icon={Wallet} title="No payments yet" description="Manual and online payments will show here." />
        }
        columns={[
          { key: "invoice", header: "Invoice", render: (row) => <span className="font-mono text-xs text-bone">{row.invoice_number}</span> },
          {
            key: "member",
            header: "Member",
            render: (row) => (
              <div><p className="text-sm text-bone">{row.member_name}</p><p className="text-[11px] text-muted">{row.member_email}</p></div>
            ),
          },
          { key: "amount", header: "Amount", render: (row) => <span className="font-semibold text-bone">{formatCurrency(row.amount)}</span> },
          { key: "method", header: "Method", render: (row) => titleCase(row.method) },
          { key: "status", header: "Status", render: (row) => <Badge tone={tone(row.status)}>{row.status}</Badge> },
          { key: "date", header: "Date", render: (row) => formatDate(row.paid_at || row.created_at) },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (row) =>
              row.status === "success" ? (
                <Button variant="ghost" size="sm" onClick={() => setRefunding(row)}>
                  <RotateCcw className="size-4" /> Refund
                </Button>
              ) : null,
          },
        ]}
      />
      {query.data && <Pagination page={page} count={query.data.count} pageSize={20} onChange={setPage} />}

      <Modal open={manualOpen} onClose={() => setManualOpen(false)} title="Record a payment" description="Use for cash, UPI or bank transfers received at the desk." wide>
        <div className="space-y-4">
          <Field label="Find member" required>
            <Input placeholder="Search name, email or phone..." value={memberSearch} onChange={(event) => { setMemberSearch(event.target.value); setSelectedMember(null); }} />
          </Field>
          {selectedMember ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-lime-400/30 bg-lime-400/5 p-3 text-sm">
              <div>
                <p className="font-semibold text-bone">{selectedMember.full_name}</p>
                <p className="text-xs text-muted">{selectedMember.email} · {selectedMember.current_plan || "no active plan"}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedMember(null)}>Change</Button>
            </div>
          ) : memberQuery.length >= 2 ? (
            <ul className="max-h-44 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {(members.data?.results || []).map((member) => (
                <li key={member.id}>
                  <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-ink-700" onClick={() => setSelectedMember(member)}>
                    <span><span className="text-bone">{member.full_name}</span> <span className="text-xs text-muted">{member.email}</span></span>
                    <span className="text-[11px] text-muted">{member.current_plan || "no plan"}</span>
                  </button>
                </li>
              ))}
              {!members.data?.results.length && <li className="px-4 py-3 text-xs text-muted">No members found.</li>}
            </ul>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount" required>
              <Input type="number" min={1} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
            </Field>
            <Field label="Method" required>
              <Select value={method} onChange={(event) => setMethod(event.target.value)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="other">Other</option>
              </Select>
            </Field>
          </div>
          <Field label="Transaction reference">
            <Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="UPI / receipt reference" />
          </Field>
          <Field label="Notes">
            <Textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={activate} onChange={(event) => setActivate(event.target.checked)} disabled={!selectedMember?.current_subscription_id} className="size-4 accent-lime-400" />
            Activate the member's current membership after recording
            {!selectedMember?.current_subscription_id && <span className="text-xs">(no pending subscription)</span>}
          </label>
          {manual.isError && <Alert tone="danger">{(manual.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setManualOpen(false)}>Cancel</Button>
            <Button
              disabled={!selectedMember || !amount}
              loading={manual.isPending}
              onClick={() => manual.mutate()}
            >
              <Banknote className="size-4" /> Record payment
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={refunding !== null}
        onClose={() => setRefunding(null)}
        title="Mark payment as refunded"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRefunding(null)}>Cancel</Button>
            <Button variant="danger" loading={refund.isPending} onClick={() => refund.mutate()}>Confirm refund</Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          This records a refund against <span className="font-mono text-bone">{refunding?.invoice_number}</span> ({refunding && formatCurrency(refunding.amount)}).
          It does not automatically cancel the member's membership.
        </p>
        <div className="mt-4">
          <Field label="Reason">
            <Textarea rows={2} value={refundReason} onChange={(event) => setRefundReason(event.target.value)} />
          </Field>
        </div>
        {refund.isError && <div className="mt-3"><Alert tone="danger">{(refund.error as Error).message}</Alert></div>}
      </Modal>
    </div>
  );
}
