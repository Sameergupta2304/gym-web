import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, BadgeCheck, Search, ShieldAlert, Wallet } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import type { Paginated, Payment, Subscription } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";

interface MemberResult {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  account_status: string;
}

interface LookupResponse {
  member: { id: number; name: string; email: string; phone: string; account_status: string };
  membership: Subscription | null;
  valid: boolean;
}

export default function ReceptionMembersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<MemberResult | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");

  const members = useQuery({
    queryKey: ["reception-member-search", search],
    queryFn: () => api.get<Paginated<MemberResult>>(`/members/?q=${encodeURIComponent(search)}`),
    enabled: search.trim().length >= 2 && !selected,
  });

  const lookup = useQuery({
    queryKey: ["membership-lookup", selected?.email],
    queryFn: () => api.get<LookupResponse>(`/memberships/lookup/?q=${encodeURIComponent(selected!.email)}`),
    enabled: !!selected,
  });

  const history = useQuery({
    queryKey: ["member-payments", selected?.id],
    queryFn: () => api.get<Payment[]>(`/payments/member-lookup/?member_id=${selected!.id}`),
    enabled: !!selected,
  });

  const record = useMutation({
    mutationFn: () =>
      api.post("/payments/manual/", {
        member_id: selected?.id,
        subscription_id: lookup.data?.membership?.id || null,
        amount,
        method,
        transaction_reference: reference,
        notes,
        activate_membership: false,
      }),
    onSuccess: () => {
      setMessage("Payment recorded.");
      setAmount("");
      setReference("");
      setNotes("");
      queryClient.invalidateQueries({ queryKey: ["member-payments"] });
      queryClient.invalidateQueries({ queryKey: ["membership-lookup"] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Member search" description="Verify membership and record authorised payments." />
      {message && <Alert tone="success">{message}</Alert>}

      <div className="surface p-5">
        <Field label="Search member" hint="Name, email or phone">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              className="pl-9"
              placeholder="Start typing..."
              value={selected ? selected.full_name : search}
              onChange={(event) => { setSelected(null); setSearch(event.target.value); }}
            />
          </div>
        </Field>
        {!selected && search.trim().length >= 2 && (
          <ul className="mt-3 max-h-60 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {members.data?.results.map((member) => (
              <li key={member.id}>
                <button className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-ink-700" onClick={() => setSelected(member)}>
                  <span>
                    <span className="block font-medium text-bone">{member.full_name}</span>
                    <span className="text-xs text-muted">{member.email} · {member.phone}</span>
                  </span>
                  <Badge tone={member.account_status === "active" ? "success" : "warning"}>{member.account_status}</Badge>
                </button>
              </li>
            ))}
            {members.data && !members.data.results.length && <li className="px-4 py-3 text-xs text-muted">No members found.</li>}
          </ul>
        )}
      </div>

      {selected && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-bone">{selected.full_name}</h2>
                <p className="text-xs text-muted">{selected.email} · {selected.phone}</p>
              </div>
              <Badge tone={selected.account_status === "active" ? "success" : "warning"}>{selected.account_status}</Badge>
            </div>
            <div className="mt-5 rounded-xl border border-line bg-ink-900 p-4">
              {lookup.isLoading ? (
                <p className="text-sm text-muted">Checking membership...</p>
              ) : lookup.data?.membership ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display font-bold text-bone">{lookup.data.membership.plan_name}</p>
                    <Badge tone={lookup.data.valid ? "success" : "danger"}>{lookup.data.valid ? "valid" : lookup.data.membership.status}</Badge>
                  </div>
                  <dl className="mt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between"><dt className="text-muted">Valid until</dt><dd className="text-bone">{formatDate(lookup.data.membership.end_date)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">Days remaining</dt><dd className="text-bone">{lookup.data.membership.days_remaining ?? "-"}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">Payment</dt><dd className="capitalize text-bone">{lookup.data.membership.payment_status || "-"}</dd></div>
                  </dl>
                </>
              ) : lookup.isError ? (
                <p className="text-sm text-muted">No membership record found for this member.</p>
              ) : (
                <p className="flex items-center gap-2 text-sm text-amber-300"><ShieldAlert className="size-4" /> No active membership.</p>
              )}
            </div>

            <h3 className="mt-5 flex items-center gap-2 text-sm font-semibold text-bone"><Wallet className="size-4 text-lime-400" /> Payment history</h3>
            {history.data?.length ? (
              <ul className="mt-3 divide-y divide-line text-sm">
                {history.data.slice(0, 8).map((payment) => (
                  <li key={payment.id} className="flex items-center justify-between gap-3 py-2">
                    <div><p className="font-mono text-[11px] text-bone">{payment.invoice_number}</p><p className="text-[11px] text-muted">{formatDate(payment.paid_at || payment.created_at)}</p></div>
                    <div className="text-right"><p className="font-semibold text-bone">{formatCurrency(payment.amount)}</p><Badge tone={payment.status === "success" ? "success" : "warning"}>{payment.status}</Badge></div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted">No payments recorded for this member yet.</p>
            )}
          </div>

          <div className="surface p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-bone"><Banknote className="size-4 text-lime-400" /> Record payment</h2>
            <p className="mt-1 text-xs text-muted">Reception can record payments but cannot activate memberships or issue refunds.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Amount" required><Input type="number" min={1} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
              <Field label="Method"><Select value={method} onChange={(event) => setMethod(event.target.value)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></Select></Field>
            </div>
            <Field label="Reference" className="mt-3"><Input placeholder="Receipt / UPI reference" value={reference} onChange={(event) => setReference(event.target.value)} /></Field>
            <Field label="Notes" className="mt-3"><Textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></Field>
            {record.isError && <div className="mt-3"><Alert tone="danger">{(record.error as Error).message}</Alert></div>}
            <Button className="mt-4 w-full" disabled={!amount} loading={record.isPending} onClick={() => record.mutate()}>
              <BadgeCheck className="size-4" /> Record payment
            </Button>
          </div>
        </div>
      )}

      {!selected && (
        <EmptyState icon={Search} title="Search a member to begin" description="Verify membership validity before checking anyone in or taking payment." />
      )}
    </div>
  );
}
