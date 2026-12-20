import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";

import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";

const schema = z.object({ email: z.string().email("Enter a valid email") });
type Form = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const mutation = useMutation({
    mutationFn: (values: Form) => api.post<{ detail: string }>("/auth/password-reset/", values, { auth: false }),
    onError: (error) => applyServerErrors(error, setError),
  });

  return (
    <div className="container-page grid min-h-[70dvh] place-items-center py-16">
      <div className="w-full max-w-md rounded-3xl border border-line bg-ink-800 p-6 sm:p-8">
        <p className="eyebrow">Account recovery</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-bone">Reset your password</h1>
        <p className="mt-2 text-sm text-muted">
          Enter your email and we will send a reset link if an account exists.
        </p>
        {mutation.isSuccess ? (
          <div className="mt-6">
            <Alert tone="success">{mutation.data?.detail}</Alert>
            <Link to="/login" className="mt-4 inline-block text-sm font-semibold text-lime-400 hover:underline">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
            <Field label="Email" required error={errors.email?.message}>
              <Input type="email" autoComplete="email" {...register("email")} />
            </Field>
            {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}
            <Button type="submit" className="w-full" loading={isSubmitting || mutation.isPending}>
              <Mail className="size-4" /> Send reset link
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
