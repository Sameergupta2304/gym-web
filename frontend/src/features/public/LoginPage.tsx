import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";

import { ApiError } from "@/lib/api";
import { homeForUser, useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { Logo } from "@/components/ui/logo";

const schema = z.object({
  identifier: z.string().min(3, "Enter your email or mobile number"),
  password: z.string().min(1, "Enter your password"),
});
type LoginForm = z.infer<typeof schema>;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(schema), defaultValues: { identifier: "", password: "" } });

  const onSubmit = async (values: LoginForm) => {
    setServerError("");
    try {
      const user = await login(values.identifier, values.password);
      const target = location.state?.from && !location.state.from.startsWith("/login")
        ? location.state.from
        : homeForUser(user);
      navigate(target, { replace: true });
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : "Unable to sign in. Please try again.");
    }
  };

  return (
    <div className="container-page grid min-h-[80dvh] place-items-center py-12 sm:py-16">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <div className="rounded-3xl border border-line bg-ink-800 p-6 sm:p-8">
          <p className="eyebrow">Welcome back</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-bone sm:text-3xl">Sign in</h1>
          <p className="mt-2 text-sm text-muted">Members, front desk and administrators use the same door.</p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Field label="Email or mobile" required error={errors.identifier?.message}>
              <Input autoComplete="username" placeholder="you@example.com" {...register("identifier")} />
            </Field>
            <Field label="Password" required error={errors.password?.message}>
              <Input type="password" autoComplete="current-password" {...register("password")} />
            </Field>
            {serverError && <Alert tone="danger">{serverError}</Alert>}
            <Button type="submit" className="w-full" loading={isSubmitting}>
              <LogIn className="size-4" /> Sign in
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between text-sm">
            <Link to="/register" className="text-muted hover:text-bone">Create account</Link>
            <Link to="/forgot-password" className="text-lime-400 hover:underline">Forgot password?</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
