import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardList, PhoneCall, Plus, UserCheck, X } from "lucide-react";
import { useState } from "react";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Paginated, VisitorBooking, WalkIn } from "@/lib/types";
import { formatDate, formatDateTime, titleCase } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { DataTable } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Modal, Tabs } from "@/components/ui/modal";

type Tab = "bookings" | "walkins" | "enquiries";

interface Enquiry {
  id: number;
  full_name: string;
  phone: string;
  email: string;
  message: string;
  source: string;
  internal_notes: string;
  follow_up_status: string;
  assigned_staff_name: string;
  created_at: string;
}

const bookingTone = (status: string) =>
  status === "confirmed" || status === "completed" ? "success"
    : status === "cancelled" || status === "no_show" ? "danger" : "warning";

export default function AdminVisitorsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [tab, setTab] = useState<Tab>("bookings");
  const [convertTarget, setConvertTarget] = useState<{ kind: "booking" | "walkin"; id: number; name: string; email: string } | null>(null);
  const [convertEmail, setConvertEmail] = useState("");
  const [walkinOpen, setWalkinOpen] = useState(false);
  const [walkin, setWalkin] = useState({ full_name: "", phone: "", purpose: "", enquiry_notes: "" });
  const [message, setMessage] = useState("");

  const bookings = useQuery({
    queryKey: ["admin-bookings"],
    queryFn: () => api.get<Paginated<VisitorBooking>>("/visitors/admin/bookings/?page_size=50"),
    enabled: tab === "bookings",
  });
  const walkins = useQuery({
    queryKey: ["admin-walkins"],
    queryFn: () => api.get<Paginated<WalkIn>>("/visitors/admin/walk-ins/?page_size=50"),
    enabled: tab === "walkins",
  });
  const enquiries = useQuery({
    queryKey: ["admin-enquiries"],
    queryFn: () => api.get<Paginated<Enquiry>>("/visitors/admin/enquiries/?page_size=50"),
    enabled: tab === "enquiries",
  });

  const bookingAction = useMutation({
    mutationFn: ({ id, action }: { id: number; action: string }) =>
      api.post(`/visitors/admin/bookings/${id}/${action}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-bookings"] });
      setMessage("Booking updated.");
    },
  });

  const convert = useMutation({
    mutationFn: () =>
      api.post<{ created: boolean; member_id: number }>(
        `/visitors/admin/${convertTarget?.kind === "booking" ? "bookings" : "walk-ins"}/${convertTarget?.id}/convert/`,
        { email: convertEmail },
      ),
    onSuccess: (data) => {
      setConvertTarget(null);
      setConvertEmail("");
      queryClient.invalidateQueries({ queryKey: ["admin-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["admin-walkins"] });
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
      setMessage(data.created ? "Converted: a pending member account was created." : "Converted: linked to an existing member.");
    },
  });

  const createWalkin = useMutation({
    mutationFn: () =>
      api.post("/visitors/admin/walk-ins/", {
        ...walkin,
        visit_date: new Date().toISOString().slice(0, 10),
      }),
    onSuccess: () => {
      setWalkinOpen(false);
      setWalkin({ full_name: "", phone: "", purpose: "", enquiry_notes: "" });
      queryClient.invalidateQueries({ queryKey: ["admin-walkins"] });
    },
  });

  const updateEnquiry = useMutation({
    mutationFn: ({ id, status, notes }: { id: number; status?: string; notes?: string }) =>
      api.patch(`/visitors/admin/enquiries/${id}/`, {
        ...(status ? { follow_up_status: status } : {}),
        ...(notes !== undefined ? { internal_notes: notes } : {}),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-enquiries"] }),
  });

  return (
    <div>
      <PageHeader
        title="Visitors"
        description="Trial bookings, walk-ins and enquiries in one place."
        actions={
          <Button size="sm" onClick={() => setWalkinOpen(true)}>
            <Plus className="size-4" /> Register walk-in
          </Button>
        }
      />
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "bookings", label: "Trial bookings", count: bookings.data?.count },
            { value: "walkins", label: "Walk-ins", count: walkins.data?.count },
            { value: "enquiries", label: "Enquiries", count: enquiries.data?.count },
          ]}
        />
      </div>
      {message && <div className="mb-4"><Alert tone="success">{message}</Alert></div>}

      {tab === "bookings" && (
        <DataTable
          rows={bookings.data?.results || []}
          rowKey={(row) => row.id}
          loading={bookings.isLoading}
          empty={<EmptyState icon={ClipboardList} title="No trial bookings" description="Bookings from the website appear here." />}
          columns={[
            {
              key: "visitor",
              header: "Visitor",
              render: (row) => (
                <div>
                  <p className="font-semibold text-bone">{row.full_name}</p>
                  <p className="text-xs text-muted">{row.phone} · <span className="font-mono">{row.reference}</span></p>
                </div>
              ),
            },
            { key: "when", header: "Visit", render: (row) => <span>{formatDate(row.preferred_date)}<br /><span className="text-xs text-muted">{row.time_slot}</span></span> },
            { key: "status", header: "Status", render: (row) => <Badge tone={bookingTone(row.status)}>{row.status.replace("_", " ")}</Badge> },
            { key: "created", header: "Requested", render: (row) => formatDateTime(row.created_at), hideOnMobile: true },
            {
              key: "actions",
              header: "",
              className: "text-right",
              render: (row) => (
                <div className="flex flex-wrap justify-end gap-1">
                  {row.status === "pending" && (
                    <Button size="sm" variant="ghost" onClick={() => bookingAction.mutate({ id: row.id, action: "confirm" })}><Check className="size-4" /> Confirm</Button>
                  )}
                  {["pending", "confirmed"].includes(row.status) && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => bookingAction.mutate({ id: row.id, action: "complete" })}>Complete</Button>
                      <Button size="sm" variant="ghost" onClick={() => bookingAction.mutate({ id: row.id, action: "no-show" })}>No-show</Button>
                      <Button size="sm" variant="ghost" className="text-red-300" onClick={() => bookingAction.mutate({ id: row.id, action: "cancel" })}><X className="size-4" /></Button>
                    </>
                  )}
                  {!row.converted_member && isAdmin && (
                    <Button size="sm" variant="lime-outline" onClick={() => { setConvertTarget({ kind: "booking", id: row.id, name: row.full_name, email: row.email }); setConvertEmail(row.email); }}>
                      <UserCheck className="size-4" /> Convert
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === "walkins" && (
        <DataTable
          rows={walkins.data?.results || []}
          rowKey={(row) => row.id}
          loading={walkins.isLoading}
          empty={<EmptyState icon={PhoneCall} title="No walk-ins" description="Register visitors who arrive without a booking." />}
          columns={[
            { key: "name", header: "Visitor", render: (row) => <div><p className="font-semibold text-bone">{row.full_name}</p><p className="text-xs text-muted">{row.phone}</p></div> },
            { key: "date", header: "Visit date", render: (row) => formatDate(row.visit_date) },
            { key: "purpose", header: "Purpose", render: (row) => row.purpose || "-" },
            { key: "followup", header: "Follow-up", render: (row) => <Badge>{row.follow_up_status}</Badge> },
            {
              key: "actions",
              header: "",
              className: "text-right",
              render: (row) =>
                row.converted_member ? (
                  <Badge tone="success">converted</Badge>
                ) : isAdmin ? (
                  <Button size="sm" variant="lime-outline" onClick={() => { setConvertTarget({ kind: "walkin", id: row.id, name: row.full_name, email: "" }); setConvertEmail(""); }}>
                    <UserCheck className="size-4" /> Convert
                  </Button>
                ) : null,
            },
          ]}
        />
      )}

      {tab === "enquiries" && (
        <DataTable
          rows={enquiries.data?.results || []}
          rowKey={(row) => row.id}
          loading={enquiries.isLoading}
          empty={<EmptyState icon={ClipboardList} title="No enquiries" description="Messages from the contact form appear here." />}
          columns={[
            { key: "name", header: "Contact", render: (row) => <div><p className="font-semibold text-bone">{row.full_name}</p><p className="text-xs text-muted">{row.phone} {row.email && `· ${row.email}`}</p></div> },
            { key: "message", header: "Message", render: (row) => <p className="max-w-xs text-xs text-muted">{row.message || "-"}</p>, hideOnMobile: false },
            { key: "source", header: "Source", render: (row) => titleCase(row.source) },
            { key: "created", header: "Received", render: (row) => formatDate(row.created_at), hideOnMobile: true },
            {
              key: "status",
              header: "Follow-up",
              render: (row) => (
                <Select
                  value={row.follow_up_status}
                  onChange={(event) => updateEnquiry.mutate({ id: row.id, status: event.target.value })}
                  className="h-9 py-1 text-xs"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="converted">Converted</option>
                  <option value="closed">Closed</option>
                </Select>
              ),
            },
          ]}
        />
      )}

      <Modal open={walkinOpen} onClose={() => setWalkinOpen(false)} title="Register walk-in visitor">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required><Input value={walkin.full_name} onChange={(e) => setWalkin({ ...walkin, full_name: e.target.value })} /></Field>
            <Field label="Phone" required><Input value={walkin.phone} onChange={(e) => setWalkin({ ...walkin, phone: e.target.value })} /></Field>
          </div>
          <Field label="Purpose"><Input placeholder="Trial, tour, membership enquiry..." value={walkin.purpose} onChange={(e) => setWalkin({ ...walkin, purpose: e.target.value })} /></Field>
          <Field label="Enquiry notes"><Textarea rows={3} value={walkin.enquiry_notes} onChange={(e) => setWalkin({ ...walkin, enquiry_notes: e.target.value })} /></Field>
          {createWalkin.isError && <Alert tone="danger">{(createWalkin.error as Error).message}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setWalkinOpen(false)}>Cancel</Button>
            <Button disabled={!walkin.full_name || !walkin.phone} loading={createWalkin.isPending} onClick={() => createWalkin.mutate()}>Register</Button>
          </div>
        </div>
      </Modal>

      <Modal open={convertTarget !== null} onClose={() => setConvertTarget(null)} title="Convert visitor to member" description={convertTarget?.name}>
        <p className="text-sm text-muted">
          If no member exists for this phone number, a pending member account is created. The visitor
          sets their password using "forgot password" on the sign-in page.
        </p>
        <div className="mt-4">
          <Field label="Email address" required hint="Required when creating a new account.">
            <Input type="email" value={convertEmail} onChange={(event) => setConvertEmail(event.target.value)} />
          </Field>
        </div>
        {convert.isError && <div className="mt-3"><Alert tone="danger">{(convert.error as Error).message}</Alert></div>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConvertTarget(null)}>Cancel</Button>
          <Button loading={convert.isPending} onClick={() => convert.mutate()}>
            <UserCheck className="size-4" /> Convert
          </Button>
        </div>
      </Modal>
    </div>
  );
}
