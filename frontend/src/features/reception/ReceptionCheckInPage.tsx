import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DoorOpen, LogOut, QrCode, Search, ShieldAlert, UserCheck } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import type { AttendanceRecord, Paginated } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { Field, Input } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";

interface MemberResult {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  account_status: string;
}

interface TodayResponse {
  date: string;
  count: number;
  currently_in: number;
  records: AttendanceRecord[];
}

export default function ReceptionCheckInPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<MemberResult | null>(null);
  const [qrToken, setQrToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const members = useQuery({
    queryKey: ["reception-member-search", search],
    queryFn: () => api.get<Paginated<MemberResult>>(`/members/?q=${encodeURIComponent(search)}`),
    enabled: search.trim().length >= 2 && !selected,
  });

  const today = useQuery({
    queryKey: ["attendance-today"],
    queryFn: () => api.get<TodayResponse>("/attendance/today/"),
    refetchInterval: 30_000,
  });

  const checkIn = useMutation({
    mutationFn: (memberId: number) => api.post<{ detail: string }>("/attendance/check-in/", { member_id: memberId }),
    onSuccess: (data) => {
      setMessage(data.detail);
      setError("");
      setSelected(null);
      setSearch("");
      queryClient.invalidateQueries({ queryKey: ["attendance-today"] });
      queryClient.invalidateQueries({ queryKey: ["reception-dashboard"] });
    },
    onError: (err) => { setError((err as Error).message); setMessage(""); },
  });

  const qrCheckIn = useMutation({
    mutationFn: () => api.post<{ detail: string }>("/attendance/qr-check-in/", { token: qrToken.trim() }),
    onSuccess: (data) => {
      setMessage(data.detail);
      setError("");
      setQrToken("");
      queryClient.invalidateQueries({ queryKey: ["attendance-today"] });
    },
    onError: (err) => { setError((err as Error).message); setMessage(""); },
  });

  const checkOut = useMutation({
    mutationFn: (attendanceId: number) => api.post("/attendance/check-out/", { attendance_id: attendanceId }),
    onSuccess: () => {
      setMessage("Checked out.");
      queryClient.invalidateQueries({ queryKey: ["attendance-today"] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Check-in" description="Search a member, verify membership and check them in." />

      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-bone">
            <Search className="size-4 text-lime-400" /> Member check-in
          </h2>
          <Field label="Search member" hint="Name, email or phone">
            <Input
              placeholder="Start typing..."
              value={selected ? selected.full_name : search}
              onChange={(event) => { setSelected(null); setSearch(event.target.value); }}
              autoFocus
            />
          </Field>
          {!selected && search.trim().length >= 2 && (
            <ul className="mt-3 max-h-60 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {members.data?.results.map((member) => (
                <li key={member.id}>
                  <button
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-ink-700"
                    onClick={() => setSelected(member)}
                  >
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
          {selected && (
            <div className="mt-4 rounded-xl border border-lime-400/30 bg-lime-400/5 p-4">
              <p className="font-display text-lg font-bold text-bone">{selected.full_name}</p>
              <p className="text-xs text-muted">{selected.email} · {selected.phone}</p>
              <Button className="mt-4 w-full" loading={checkIn.isPending} onClick={() => checkIn.mutate(selected.id)}>
                <DoorOpen className="size-4" /> Check in {selected.full_name.split(" ")[0]}
              </Button>
            </div>
          )}
        </div>

        <div className="surface p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-bone">
            <QrCode className="size-4 text-lime-400" /> QR check-in
          </h2>
          <p className="mt-1 text-xs text-muted">
            Paste the signed code from the member's dashboard. Tokens are verified on the server and cannot be replayed.
          </p>
          <Field label="Member code" className="mt-3">
            <Input placeholder="Paste signed token..." value={qrToken} onChange={(event) => setQrToken(event.target.value)} />
          </Field>
          <Button className="mt-3" variant="secondary" disabled={!qrToken.trim()} loading={qrCheckIn.isPending} onClick={() => qrCheckIn.mutate()}>
            <UserCheck className="size-4" /> Verify & check in
          </Button>
        </div>
      </div>

      <div className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-bone">Today's check-ins</h2>
          <span className="text-xs text-muted">{today.data?.currently_in || 0} currently in the gym</span>
        </div>
        {today.data?.records.length ? (
          <ul className="mt-4 divide-y divide-line">
            {today.data.records.map((record) => (
              <li key={record.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-bone">{record.member_name}</p>
                  <p className="text-xs text-muted">In {formatDateTime(record.check_in)} {record.check_out && `· Out ${formatDateTime(record.check_out)}`}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={record.check_out ? "neutral" : "lime"}>{record.check_out ? "completed" : "in gym"}</Badge>
                  {!record.check_out && (
                    <Button size="sm" variant="secondary" loading={checkOut.isPending} onClick={() => checkOut.mutate(record.id)}>
                      <LogOut className="size-3.5" /> Check out
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4">
            <EmptyState icon={ShieldAlert} title="No check-ins yet today" description="Scanned or searched members will appear here." />
          </div>
        )}
      </div>
    </div>
  );
}
