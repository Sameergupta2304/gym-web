import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Alert, ErrorState, LoadingBlock } from "@/components/ui/feedback";

interface SettingsPayload {
  gym_name: string;
  tagline: string;
  logo: string | null;
  address: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  map_url: string;
  opening_hours: Record<string, string>;
  social_links: Record<string, string>;
  currency: string;
  timezone: string;
  membership_rules: Record<string, unknown>;
  trial_booking_rules: Record<string, unknown>;
  payment_settings: Record<string, unknown>;
  notification_settings: Record<string, unknown>;
}

type Draft = Omit<
  SettingsPayload,
  "logo" | "opening_hours" | "social_links" | "membership_rules" | "trial_booking_rules" | "payment_settings" | "notification_settings"
> & {
  opening_hours: string;
  social_links: string;
  membership_rules: string;
  trial_booking_rules: string;
  payment_settings: string;
  notification_settings: string;
};

const JSON_FIELDS = [
  ["opening_hours", "Opening hours", '{"monday": "06:00 - 22:00", "sunday": "Closed"}'],
  ["social_links", "Social links", '{"instagram": "https://...", "facebook": "https://..."}'],
  ["membership_rules", "Membership rules", '{"allow_overlap": false}'],
  ["trial_booking_rules", "Trial booking rules", '{"max_days_ahead": 30, "min_notice_hours": 2}'],
  ["payment_settings", "Payment settings", '{"online_enabled": false, "manual_methods": ["cash", "upi"]}'],
  ["notification_settings", "Notification settings", '{"whatsapp_template_name": ""}'],
] as const;

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [jsonError, setJsonError] = useState("");

  const query = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => api.get<SettingsPayload>("/admin/settings/"),
  });

  useEffect(() => {
    if (!query.data) return;
    const data = query.data;
    setDraft({
      ...data,
      opening_hours: JSON.stringify(data.opening_hours || {}, null, 2),
      social_links: JSON.stringify(data.social_links || {}, null, 2),
      membership_rules: JSON.stringify(data.membership_rules || {}, null, 2),
      trial_booking_rules: JSON.stringify(data.trial_booking_rules || {}, null, 2),
      payment_settings: JSON.stringify(data.payment_settings || {}, null, 2),
      notification_settings: JSON.stringify(data.notification_settings || {}, null, 2),
    });
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => {
      if (!draft) throw new Error("Nothing to save");
      const parsed: Record<string, unknown> = {};
      for (const [key] of JSON_FIELDS) {
        try {
          parsed[key] = JSON.parse(draft[key] || "{}");
        } catch {
          throw new Error(`"${key.replace("_", " ")}" is not valid JSON.`);
        }
      }
      const form = new FormData();
      const simpleKeys = ["gym_name", "tagline", "address", "phone", "whatsapp_number", "email", "map_url", "currency", "timezone"] as const;
      simpleKeys.forEach((key) => form.append(key, draft[key] ?? ""));
      Object.entries(parsed).forEach(([key, value]) => form.append(key, JSON.stringify(value)));
      const file = fileRef.current?.files?.[0];
      if (file) form.append("logo", file);
      return api.patch("/admin/settings/", form);
    },
    onSuccess: () => {
      setJsonError("");
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      queryClient.invalidateQueries({ queryKey: ["public-settings"] });
    },
    onError: (error) => setJsonError((error as Error).message),
  });

  if (query.isLoading || !draft) return <LoadingBlock label="Loading settings" />;
  if (query.isError) return <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />;

  const set = (key: keyof Draft, value: string) => setDraft({ ...draft, [key]: value });

  return (
    <div>
      <PageHeader
        title="Gym settings"
        description="Business details shown across the website and used by the platform."
        actions={<Button size="sm" loading={save.isPending} onClick={() => save.mutate()}><Save className="size-4" /> Save settings</Button>}
      />
      <div className="space-y-4">
        <section className="surface p-5">
          <h2 className="font-display text-lg font-bold text-bone">Brand & contact</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Gym name"><Input value={draft.gym_name} onChange={(event) => set("gym_name", event.target.value)} /></Field>
            <Field label="Tagline"><Input value={draft.tagline} onChange={(event) => set("tagline", event.target.value)} /></Field>
            <Field label="Phone"><Input value={draft.phone} onChange={(event) => set("phone", event.target.value)} /></Field>
            <Field label="WhatsApp number" hint="Used for click-to-chat and notifications."><Input value={draft.whatsapp_number} onChange={(event) => set("whatsapp_number", event.target.value)} /></Field>
            <Field label="Email"><Input type="email" value={draft.email} onChange={(event) => set("email", event.target.value)} /></Field>
            <Field label="Map URL"><Input value={draft.map_url} onChange={(event) => set("map_url", event.target.value)} /></Field>
            <Field label="Currency"><Input value={draft.currency} onChange={(event) => set("currency", event.target.value)} /></Field>
            <Field label="Timezone"><Input value={draft.timezone} onChange={(event) => set("timezone", event.target.value)} /></Field>
          </div>
          <div className="mt-4">
            <Field label="Address"><Textarea rows={2} value={draft.address} onChange={(event) => set("address", event.target.value)} /></Field>
          </div>
          <div className="mt-4">
            <Field label="Logo" hint="Optional. Square PNG/SVG works best.">
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="field-input file:mr-3 file:rounded-full file:border-0 file:bg-lime-400 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-ink-900" />
            </Field>
          </div>
        </section>

        <section className="surface p-5">
          <h2 className="font-display text-lg font-bold text-bone">Structured configuration</h2>
          <p className="mt-1 text-xs text-muted">Advanced rules are stored as JSON. Keep entries valid or the save is rejected.</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {JSON_FIELDS.map(([key, label, placeholder]) => (
              <Field key={key} label={label}>
                <Textarea
                  rows={5}
                  className="font-mono text-xs"
                  placeholder={placeholder}
                  value={draft[key]}
                  onChange={(event) => set(key, event.target.value)}
                />
              </Field>
            ))}
          </div>
        </section>

        {jsonError && <Alert tone={save.isError ? "danger" : "success"}>{jsonError}</Alert>}
        {save.isSuccess && <Alert tone="success">Settings saved.</Alert>}
        <div className="flex justify-end">
          <Button loading={save.isPending} onClick={() => save.mutate()}><Save className="size-4" /> Save settings</Button>
        </div>
      </div>
    </div>
  );
}
