import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";

import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { buttonStyles } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { Logo } from "@/components/ui/logo";

const schema = z
  .object({
    full_name: z.string().min(2, "Enter your full name"),
    email: z.string().email("Enter a valid email"),
    phone: z.string().min(7, "Enter a valid mobile number"),
    date_of_birth: z.string().optional(),
    gender: z.string().optional(),
    address: z.string().max(500).optional(),
    emergency_contact_name: z.string().max(120).optional(),
    emergency_contact_phone: z.string().max(20).optional(),
    password: z.string().min(8, "Use at least 8 characters"),
    password_confirm: z.string(),
    accepted_terms: z.literal(true, { message: "Please accept the terms and privacy policy" }),
  })
  .refine((values) => values.password === values.password_confirm, {
    message: "Passwords do not match",
    path: ["password_confirm"],
  });
type RegisterForm = z.infer<typeof schema>;

export default function RegisterPage() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(schema) });

  const mutation = useMutation({
    mutationFn: (values: RegisterForm) => api.post<{ detail: string }>("/auth/register/", values, { auth: false }),
    onError: (error) => applyServerErrors(error, setError),
  });

  if (mutation.isSuccess) {
    return (
      <div className="container-page flex min-h-[80dvh] items-center justify-center py-16">
        <div className="w-full max-w-md rounded-3xl border border-lime-400/25 bg-ink-800 p-8 text-center">
          <CheckCircle2 className="mx-auto size-12 text-lime-400" />
          <h1 className="mt-5 font-display text-2xl font-extrabold text-bone">Application received</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Your account is pending approval by the gym team. You will be notified once it
            is reviewed. Account approval does not automatically activate a membership.
          </p>
          <Link to="/login" className={buttonStyles("primary", "md", "mt-6 w-full")}>
            Go to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page grid min-h-[80dvh] place-items-center py-12 sm:py-16">
      <div className="w-full max-w-2xl">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <div className="rounded-3xl border border-line bg-ink-800 p-6 sm:p-8">
          <p className="eyebrow">Create account</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-bone sm:text-3xl">Join GROW UP</h1>
          <p className="mt-2 text-sm text-muted">
            Submit your details. An administrator reviews every application before access is granted.
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required error={errors.full_name?.message}>
                <Input autoComplete="name" placeholder="Your name" {...register("full_name")} />
              </Field>
              <Field label="Mobile number" required error={errors.phone?.message}>
                <Input autoComplete="tel" inputMode="tel" placeholder="+91..." {...register("phone")} />
              </Field>
            </div>
            <Field label="Email" required error={errors.email?.message}>
              <Input type="email" autoComplete="email" placeholder="you@example.com" {...register("email")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date of birth" error={errors.date_of_birth?.message}>
                <Input type="date" {...register("date_of_birth")} />
              </Field>
              <Field label="Gender" error={errors.gender?.message} hint="Optional">
                <Select {...register("gender")}>
                  <option value="">Prefer not to say</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </Select>
              </Field>
            </div>
            <Field label="Address" error={errors.address?.message}>
              <Textarea rows={2} placeholder="Street, city, state" {...register("address")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Emergency contact" error={errors.emergency_contact_name?.message} hint="Optional">
                <Input placeholder="Name" {...register("emergency_contact_name")} />
              </Field>
              <Field label="Emergency phone" error={errors.emergency_contact_phone?.message} hint="Optional">
                <Input inputMode="tel" placeholder="Phone" {...register("emergency_contact_phone")} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Password" required error={errors.password?.message}>
                <Input type="password" autoComplete="new-password" {...register("password")} />
              </Field>
              <Field label="Confirm password" required error={errors.password_confirm?.message}>
                <Input type="password" autoComplete="new-password" {...register("password_confirm")} />
              </Field>
            </div>
            <div>
              <Checkbox
                label={<>I agree to the terms of service and privacy policy, and to the gym contacting me about my application.</>}
                {...register("accepted_terms")}
              />
              {errors.accepted_terms?.message && <p className="field-error">{errors.accepted_terms.message}</p>}
            </div>
            {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}
            <Button type="submit" className="w-full" loading={isSubmitting || mutation.isPending}>
              <UserPlus className="size-4" /> Submit application
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-muted">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-lime-400 hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
