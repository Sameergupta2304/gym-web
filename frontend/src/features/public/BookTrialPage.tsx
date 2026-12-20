import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CalendarCheck, CheckCircle2, Clock, MessageCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";

import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { formatDate, whatsappLink } from "@/lib/utils";
import { useSiteSettings } from "@/lib/useSiteSettings";
import { PageHero } from "@/components/marketing";
import { Button, buttonStyles } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge } from "@/components/ui/feedback";

const DEFAULT_SLOTS = ["06:00 - 08:00", "08:00 - 10:00", "10:00 - 12:00", "16:00 - 18:00", "18:00 - 20:00", "20:00 - 22:00"];

const schema = z.object({
  full_name: z.string().min(2, "Enter your full name"),
  phone: z.string().min(7, "Enter a valid mobile number"),
  email: z.string().email("Enter a valid email").or(z.literal("")),
  preferred_date: z.string().min(1, "Choose a date"),
  time_slot: z.string().min(1, "Choose a time slot"),
  fitness_goal: z.string().max(200).optional(),
  notes: z.string().max(1000).optional(),
  consent_contact: z.literal(true, { message: "Please consent to being contacted" }),
});
type TrialForm = z.infer<typeof schema>;

interface BookingResult {
  reference: string;
  status: string;
  preferred_date: string;
  time_slot: string;
  full_name: string;
}

export default function BookTrialPage() {
  const { settings } = useSiteSettings();
  const rules = settings.trial_booking_rules as { allowed_slots?: string[] } | undefined;
  const slots = rules?.allowed_slots?.length ? rules.allowed_slots : DEFAULT_SLOTS;
  const today = new Date().toISOString().slice(0, 10);
  const [result, setResult] = useState<BookingResult | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TrialForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: "",
      phone: "",
      email: "",
      preferred_date: today,
      time_slot: "",
      fitness_goal: "",
      notes: "",
      consent_contact: undefined,
    },
  });

  const mutation = useMutation({
    mutationFn: (values: TrialForm) =>
      api.post<{ detail: string; booking: BookingResult }>(
        "/visitors/public/trial-bookings/",
        values,
        { auth: false },
      ),
    onSuccess: (data) => setResult(data.booking),
    onError: (error) => applyServerErrors(error, setError),
  });

  if (result) {
    return (
      <div className="container-page flex min-h-[70dvh] items-center justify-center py-16">
        <div className="w-full max-w-lg rounded-3xl border border-lime-400/25 bg-ink-800 p-8 text-center">
          <CheckCircle2 className="mx-auto size-12 text-lime-400" />
          <h1 className="mt-5 font-display text-2xl font-extrabold text-bone">Trial booked</h1>
          <p className="mt-2 text-sm text-muted">
            Thanks {result.full_name.split(" ")[0]} - the team will confirm your visit.
          </p>
          <div className="mt-6 rounded-2xl border border-line bg-ink-900 p-5 text-left text-sm">
            <div className="flex items-center justify-between gap-3 border-b border-line/60 pb-3">
              <span className="text-muted">Reference</span>
              <span className="font-mono font-bold tracking-wider text-lime-400">{result.reference}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/60 py-3">
              <span className="text-muted">Date</span>
              <span className="text-bone">{formatDate(result.preferred_date)}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-line/60 py-3">
              <span className="text-muted">Time</span>
              <span className="text-bone">{result.time_slot}</span>
            </div>
            <div className="flex items-center justify-between gap-3 pt-3">
              <span className="text-muted">Status</span>
              <Badge tone="warning">{result.status}</Badge>
            </div>
          </div>
          <p className="mt-4 text-xs text-muted">Keep your reference and phone number handy to check the booking status.</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link to="/visitor/booking-status" className={buttonStyles("primary", "md")}>Check booking status</Link>
            <Link to="/" className={buttonStyles("ghost", "md")}>Back to home</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHero
        eyebrow="Trial visit"
        title={<>Try the floor. <span className="text-lime-400">No pressure.</span></>}
        description="Pick a date and time. We will confirm your slot and you can meet the team, see the space and ask anything."
      />
      <section className="container-page grid gap-8 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr]">
        <form className="rounded-2xl border border-line bg-ink-800 p-6 sm:p-8" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
          <h2 className="font-display text-xl font-bold text-bone">Book your visit</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required error={errors.full_name?.message}>
              <Input placeholder="Your name" autoComplete="name" {...register("full_name")} />
            </Field>
            <Field label="Mobile number" required error={errors.phone?.message}>
              <Input placeholder="+91..." inputMode="tel" autoComplete="tel" {...register("phone")} />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Email" error={errors.email?.message} hint="Optional - useful for confirmation.">
              <Input type="email" placeholder="you@example.com" autoComplete="email" {...register("email")} />
            </Field>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Preferred date" required error={errors.preferred_date?.message}>
              <Input type="date" min={today} {...register("preferred_date")} />
            </Field>
            <Field label="Time slot" required error={errors.time_slot?.message}>
              <Select {...register("time_slot")}>
                <option value="">Choose a slot</option>
                {slots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
              </Select>
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Fitness goal" error={errors.fitness_goal?.message} hint="Optional - helps us prepare for your visit.">
              <Select {...register("fitness_goal")}>
                <option value="">Select a goal</option>
                <option value="strength">Build strength</option>
                <option value="fat_loss">Lose fat / get leaner</option>
                <option value="conditioning">Improve conditioning</option>
                <option value="mobility">Mobility & recovery</option>
                <option value="general">General fitness</option>
              </Select>
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Anything else?" error={errors.notes?.message}>
              <Textarea rows={3} placeholder="Injuries, questions or what you want from the visit..." {...register("notes")} />
            </Field>
          </div>
          <div className="mt-5">
            <Checkbox
              label="I consent to being contacted about this trial visit."
              {...register("consent_contact")}
            />
            {errors.consent_contact?.message && <p className="field-error">{errors.consent_contact.message}</p>}
          </div>
          {errors.root?.message && <div className="mt-4"><Alert tone="danger">{errors.root.message}</Alert></div>}
          <Button type="submit" className="mt-6 w-full sm:w-auto" loading={isSubmitting || mutation.isPending}>
            <CalendarCheck className="size-4" /> Request trial
          </Button>
        </form>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-ink-800 p-6">
            <Clock className="size-5 text-lime-400" />
            <h3 className="mt-4 font-display font-bold text-bone">What happens next?</h3>
            <ol className="mt-3 space-y-3 text-sm text-muted">
              {["You request a slot.", "The team confirms availability.", "You arrive, meet the coaches and train."].map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="font-display text-xs font-extrabold text-lime-400">0{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          {settings.whatsapp_number && (
            <a
              href={whatsappLink(settings.whatsapp_number, "Hi GROW UP, I'd like to book a trial visit.")}
              target="_blank"
              rel="noreferrer"
              className={buttonStyles("lime-outline", "md", "w-full")}
            >
              <MessageCircle className="size-4" /> Prefer WhatsApp?
            </a>
          )}
        </aside>
      </section>
    </div>
  );
}
