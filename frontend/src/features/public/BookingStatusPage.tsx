import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { formatDate } from "@/lib/utils";
import { PageHero } from "@/components/marketing";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert, Badge } from "@/components/ui/feedback";

const schema = z.object({
  reference: z.string().min(4, "Enter your booking reference"),
  phone: z.string().min(7, "Enter the phone number used for the booking"),
});
type Form = z.infer<typeof schema>;

interface StatusResult {
  reference: string;
  status: string;
  preferred_date: string;
  time_slot: string;
  full_name: string;
}

const tone = (status: string) =>
  status === "confirmed" || status === "completed"
    ? "success"
    : status === "cancelled" || status === "no_show"
      ? "danger"
      : "warning";

export default function BookingStatusPage() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { reference: "", phone: "" } });

  const mutation = useMutation({
    mutationFn: (values: Form) =>
      api.post<StatusResult>("/visitors/public/booking-status/", values, { auth: false }),
    onError: (error) => applyServerErrors(error, setError),
  });

  const result = mutation.data;

  return (
    <div>
      <PageHero
        eyebrow="Booking status"
        title={<>Where is my <span className="text-lime-400">booking?</span></>}
        description="Enter the reference from your confirmation and the phone number you booked with."
      />
      <section className="container-page py-14 sm:py-20">
        <div className="mx-auto max-w-lg">
          <form
            className="rounded-2xl border border-line bg-ink-800 p-6 sm:p-8"
            onSubmit={handleSubmit((values) => mutation.mutate(values))}
            noValidate
          >
            <Field label="Booking reference" required error={errors.reference?.message}>
              <Input placeholder="TRL-XXXX-XXXX" className="font-mono uppercase" {...register("reference")} />
            </Field>
            <div className="mt-4">
              <Field label="Phone number" required error={errors.phone?.message}>
                <Input placeholder="Phone used for the booking" inputMode="tel" {...register("phone")} />
              </Field>
            </div>
            {errors.root?.message && <div className="mt-4"><Alert tone="danger">{errors.root.message}</Alert></div>}
            <Button type="submit" className="mt-6 w-full" loading={isSubmitting || mutation.isPending}>
              <Search className="size-4" /> Check status
            </Button>
          </form>

          {result && (
            <div className="mt-5 rounded-2xl border border-line bg-ink-800 p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Booking</p>
                  <p className="mt-1 font-mono text-lg font-bold text-bone">{result.reference}</p>
                </div>
                <Badge tone={tone(result.status)}>{result.status.replace("_", " ")}</Badge>
              </div>
              <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-muted">Name</dt><dd className="text-bone">{result.full_name}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-muted">Date</dt><dd className="text-bone">{formatDate(result.preferred_date)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-muted">Time</dt><dd className="text-bone">{result.time_slot}</dd></div>
              </dl>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
