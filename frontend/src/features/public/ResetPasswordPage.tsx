import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { z } from "zod";

import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";

const schema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters"),
    password_confirm: z.string(),
  })
  .refine((values) => values.password === values.password_confirm, {
    message: "Passwords do not match",
    path: ["password_confirm"],
  });
type Form = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema) });

  const mutation = useMutation({
    mutationFn: (values: Form) =>
      api.post<{ detail: string }>(
        "/auth/password-reset-confirm/",
        { token, password: values.password, password_confirm: values.password_confirm },
        { auth: false },
      ),
    onError: (error) => applyServerErrors(error, setError),
  });

  return (
    <div className="container-page grid min-h-[70dvh] place-items-center py-16">
      <div className="w-full max-w-md rounded-3xl border border-line bg-ink-800 p-6 sm:p-8">
        <p className="eyebrow">Account recovery</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-bone">Choose a new password</h1>
        {!token ? (
          <div className="mt-6"><Alert tone="danger">This reset link is missing its token. Request a new link.</Alert></div>
        ) : mutation.isSuccess ? (
          <div className="mt-6">
            <Alert tone="success">{mutation.data?.detail}</Alert>
            <Link to="/login" className="mt-4 inline-block text-sm font-semibold text-lime-400 hover:underline">Sign in</Link>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
            <Field label="New password" required error={errors.password?.message}>
              <Input type="password" autoComplete="new-password" {...register("password")} />
            </Field>
            <Field label="Confirm new password" required error={errors.password_confirm?.message}>
              <Input type="password" autoComplete="new-password" {...register("password_confirm")} />
            </Field>
            {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}
            <Button type="submit" className="w-full" loading={isSubmitting || mutation.isPending}>
              <KeyRound className="size-4" /> Update password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
