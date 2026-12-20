import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Clock, Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { whatsappLink } from "@/lib/utils";
import { useSiteSettings } from "@/lib/useSiteSettings";
import { PageHero } from "@/components/marketing";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";

const schema = z.object({
  full_name: z.string().min(2, "Please enter your name"),
  phone: z.string().min(7, "Please enter a valid phone number"),
  email: z.string().email("Enter a valid email").or(z.literal("")),
  message: z.string().min(5, "Tell us what you need").max(2000),
});
type ContactForm = z.infer<typeof schema>;

export default function ContactPage() {
  const { settings } = useSiteSettings();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<ContactForm>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: "", phone: "", email: "", message: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: ContactForm) => api.post("/visitors/public/enquiries/", values, { auth: false }),
    onSuccess: () => reset(),
    onError: (error) => applyServerErrors(error, setError),
  });

  const hours = Object.entries(settings.opening_hours || {});

  return (
    <div>
      <PageHero
        eyebrow="Contact"
        title={<>Come in. <span className="text-lime-400">Say hello.</span></>}
        description="Questions about membership, training or the space? Send a message or reach the gym directly."
      />
      <section className="container-page grid gap-10 py-14 sm:py-20 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-4">
          {settings.address && (
            <div className="rounded-2xl border border-line bg-ink-800 p-5">
              <MapPin className="size-5 text-lime-400" />
              <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Address</p>
              <p className="mt-2 whitespace-pre-line text-sm text-bone">{settings.address}</p>
              {settings.map_url && (
                <a href={settings.map_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-lime-400 underline underline-offset-4">
                  Open in maps
                </a>
              )}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {settings.phone && (
              <a href={`tel:${settings.phone}`} className="rounded-2xl border border-line bg-ink-800 p-5 hover:border-lime-400/40">
                <Phone className="size-5 text-lime-400" />
                <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Phone</p>
                <p className="mt-2 text-sm text-bone">{settings.phone}</p>
              </a>
            )}
            {settings.email && (
              <a href={`mailto:${settings.email}`} className="rounded-2xl border border-line bg-ink-800 p-5 hover:border-lime-400/40">
                <Mail className="size-5 text-lime-400" />
                <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Email</p>
                <p className="mt-2 break-all text-sm text-bone">{settings.email}</p>
              </a>
            )}
          </div>
          {hours.length > 0 && (
            <div className="rounded-2xl border border-line bg-ink-800 p-5">
              <Clock className="size-5 text-lime-400" />
              <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Opening hours</p>
              <ul className="mt-3 space-y-2 text-sm">
                {hours.map(([day, value]) => (
                  <li key={day} className="flex justify-between gap-4 border-b border-line/50 pb-2 last:border-0">
                    <span className="capitalize text-muted">{day}</span>
                    <span className="text-bone">{value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {settings.whatsapp_number && (
            <a
              href={whatsappLink(settings.whatsapp_number, "Hi GROW UP, I have a question about membership.")}
              target="_blank"
              rel="noreferrer"
              className={buttonStyles("lime-outline", "md", "w-full")}
            >
              <MessageCircle className="size-4" /> Chat on WhatsApp
            </a>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-ink-800 p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-bone">Send a message</h2>
          <p className="mt-2 text-sm text-muted">We will get back to you using the details you provide.</p>
          {isSubmitSuccessful && !mutation.isPending && (
            <div className="mt-5">
              <Alert tone="success">Thanks - your message was sent. The gym team will follow up with you.</Alert>
            </div>
          )}
          <form className="mt-6 space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required error={errors.full_name?.message}>
                <Input placeholder="Your name" autoComplete="name" {...register("full_name")} />
              </Field>
              <Field label="Phone" required error={errors.phone?.message}>
                <Input placeholder="Mobile number" inputMode="tel" autoComplete="tel" {...register("phone")} />
              </Field>
            </div>
            <Field label="Email" error={errors.email?.message} hint="Optional, but useful for a reply.">
              <Input type="email" placeholder="you@example.com" autoComplete="email" {...register("email")} />
            </Field>
            <Field label="Message" required error={errors.message?.message}>
              <Textarea placeholder="What would you like to know?" rows={5} {...register("message")} />
            </Field>
            {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}
            <Button type="submit" loading={isSubmitting || mutation.isPending} className="w-full sm:w-auto">
              <Send className="size-4" /> Send message
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
