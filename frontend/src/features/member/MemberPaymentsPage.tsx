import { useQuery } from "@tanstack/react-query";
import { Eye, ReceiptText } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import type { Payment } from "@/lib/types";
import { formatCurrency, formatDate, titleCase } from "@/lib/utils";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Badge, EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

interface ReceiptDetail extends Payment {
  receipt: {
    invoice_number: string;
    gym: string;
    member_name: string;
    member_email: string;
    amount: string;
    currency: string;
    method: string;
    status: string;
    paid_at: string | null;
    transaction_reference: string;
  };
}

const tone = (status: string) =>
  status === "success" ? "success" : status === "pending" ? "warning" : status === "refunded" ? "info" : "danger";

export default function MemberPaymentsPage() {
  const [selected, setSelected] = useState<number | null>(null);
  const query = useQuery({
    queryKey: ["my-payments"],
    queryFn: () => api.get<Payment[]>("/payments/me/"),
  });
  const detail = useQuery({
    queryKey: ["my-payment", selected],
    queryFn: () => api.get<ReceiptDetail>(`/payments/me/${selected}/`),
    enabled: selected !== null,
  });

  if (query.isLoading) return <LoadingBlock label="Loading payments" />;
  if (query.isError) return <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />;
  const payments = query.data || [];

  return (
    <div>
      <PageHeader title="Payments" description="Every transaction recorded against your membership." />
      <DataTable
        rows={payments}
        rowKey={(row) => row.id}
        empty={<EmptyState icon={ReceiptText} title="No payments yet" description="Payments you make at the gym or online will show here." />}
        columns={[
          {
            key: "invoice",
            header: "Invoice",
            render: (row) => <span className="font-mono text-xs text-bone">{row.invoice_number}</span>,
          },
          { key: "plan", header: "Plan", render: (row) => row.plan_name || "-" },
          {
            key: "amount",
            header: "Amount",
            render: (row) => <span className="font-semibold text-bone">{formatCurrency(row.amount)}</span>,
          },
          { key: "method", header: "Method", render: (row) => titleCase(row.method) },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge tone={tone(row.status)}>{row.status}</Badge>,
          },
          { key: "date", header: "Date", render: (row) => formatDate(row.paid_at || row.created_at) },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (row) => (
              <Button variant="ghost" size="sm" onClick={() => setSelected(row.id)}>
                <Eye className="size-4" /> Receipt
              </Button>
            ),
          },
        ]}
      />

      <Modal open={selected !== null} onClose={() => setSelected(null)} title="Payment receipt">
        {detail.isLoading ? (
          <LoadingBlock label="Loading receipt" />
        ) : detail.data ? (
          <div className="rounded-xl border border-line bg-ink-900 p-5 text-sm">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-display text-lg font-extrabold text-bone">GROW UP</span>
              <Badge tone={tone(detail.data.receipt.status)}>{detail.data.receipt.status}</Badge>
            </div>
            <dl className="mt-4 space-y-2.5">
              {[
                ["Invoice", detail.data.receipt.invoice_number],
                ["Member", detail.data.receipt.member_name],
                ["Email", detail.data.receipt.member_email],
                ["Amount", formatCurrency(detail.data.receipt.amount, detail.data.receipt.currency)],
                ["Method", detail.data.receipt.method],
                ["Reference", detail.data.receipt.transaction_reference || "-"],
                ["Paid", formatDate(detail.data.receipt.paid_at)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right text-bone">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <ErrorState message={(detail.error as Error)?.message} />
        )}
      </Modal>
    </div>
  );
}
