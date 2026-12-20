import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Download, Pencil } from "lucide-react";
import { useState } from "react";

import { api, downloadFile } from "@/lib/api";
import type { AttendanceRecord, Paginated } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable, Pagination } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/field";
import { Alert, EmptyState, ErrorState } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";

export default function AdminAttendancePage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [date, setDate] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AttendanceRecord | null>(null);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [reason, setReason] = useState("");

  const query = useQuery({
    queryKey: ["admin-attendance", page, date, search],
    queryFn: () =>
      api.get<Paginated<AttendanceRecord>>(
        `/attendance/admin/?page=${page}&date=${date}&q=${encodeURIComponent(search)}`,
      ),
  });

  const correct = useMutation({
    mutationFn: () =>
      api.post(`/attendance/admin/${selected?.id}/correct/`, {
        check_in: checkIn ? new Date(checkIn).toISOString() : undefined,
        check_out: checkOut ? new Date(checkOut).toISOString() : undefined,
        reason,
      }),
    onSuccess: () => {
      setSelected(null);
      setReason("");
      queryClient.invalidateQueries({ queryKey: ["admin-attendance"] });
    },
  });

  const toLocalInput = (value?: string | null) => {
    if (!value) return "";
    const date = new Date(value);
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
  };

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Every check-in, with an audit trail for corrections."
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              void downloadFile(
                `/attendance/admin/export/?date=${date}&q=${encodeURIComponent(search)}`,
                `attendance-${date || "all"}.csv`,
              )
            }
          >
            <Download className="size-4" /> Export CSV
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Input type="date" value={date} onChange={(event) => { setDate(event.target.value); setPage(1); }} className="sm:w-48" />
        <Input placeholder="Search member..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
      </div>

      <DataTable
        rows={query.data?.results || []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        empty={
          query.isError ? <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
            : <EmptyState icon={CalendarCheck} title="No attendance records" description="Check-ins from the front desk appear here." />
        }
        columns={[
          {
            key: "member",
            header: "Member",
            render: (row) => (
              <div><p className="font-semibold text-bone">{row.member_name}</p><p className="text-xs text-muted">{row.member_email}</p></div>
            ),
          },
          { key: "in", header: "Check in", render: (row) => formatDateTime(row.check_in) },
          { key: "out", header: "Check out", render: (row) => (row.check_out ? formatDateTime(row.check_out) : <span className="text-lime-400">In gym</span>) },
          { key: "source", header: "Source", render: (row) => row.source },
          { key: "duration", header: "Duration", render: (row) => (row.duration_minutes ? `${row.duration_minutes} min` : "-"), hideOnMobile: true },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (row) => (
              <Button variant="ghost" size="sm" onClick={() => { setSelected(row); setCheckIn(toLocalInput(row.check_in)); setCheckOut(toLocalInput(row.check_out)); }}>
                <Pencil className="size-4" /> Correct
              </Button>
            ),
          },
        ]}
      />
      {query.data && <Pagination page={page} count={query.data.count} pageSize={20} onChange={setPage} />}

      <Modal open={selected !== null} onClose={() => setSelected(null)} title="Correct attendance" description={selected ? `${selected.member_name} · record #${selected.id}` : ""}>
        <div className="space-y-4">
          <Field label="Check in">
            <Input type="datetime-local" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} />
          </Field>
          <Field label="Check out">
            <Input type="datetime-local" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} />
          </Field>
          <Field label="Reason for correction" required>
            <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. member forgot to check out" />
          </Field>
          {correct.isError && <Alert tone="danger">{(correct.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
            <Button disabled={!reason} loading={correct.isPending} onClick={() => correct.mutate()}>Save correction</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
