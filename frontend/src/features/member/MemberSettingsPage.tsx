import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut, MessageCircle, Save, ShieldCheck } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { applyServerErrors } from "@/lib/forms";
import { whatsappLink } from "@/lib/utils";
import { useSiteSettings } from "@/lib/useSiteSettings";
import { Button, buttonStyles } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Alert, ErrorState, LoadingBlock } from "@/components/ui/feedback";

interface Preferences {
  in_app: boolean;
  email: boolean;
  whatsapp: boolean;
  marketing_consent: boolean;
}

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: z.string().min(8, "Use at least 8 characters"),
    new_password_confirm: z.string(),
  })
  .refine((values) => values.new_password === values.new_password_confirm, {
    message: "Passwords do not match",
    path: ["new_password_confirm"],
  });
type PasswordForm = z.infer<typeof passwordSchema>;

export default function MemberSettingsPage() {
  const { user, logout } = useAuth();
  const { settings } = useSiteSettings();
  const queryClient = useQueryClient();
  const prefsQuery = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: () => api.get<Preferences>("/notifications/preferences/"),
  });

  const {
    register: registerPassword,
    handleSubmit,
    reset,
    setError,
    formState: { errors: passwordErrors, isSubmitting },
  } = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });

  const prefsForm = useForm<Preferences>({ defaultValues: { in_app: true, email: true, whatsapp: false, marketing_consent: false } });

  useEffect(() => {
    if (prefsQuery.data) prefsForm.reset(prefsQuery.data);
  }, [prefsQuery.data, prefsForm]);

  const prefsMutation = useMutation({
    mutationFn: (values: Preferences) => api.patch<Preferences>("/notifications/preferences/", values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      prefsQuery.refetch();
    },
  });

  const passwordMutation = useMutation({
    mutationFn: (values: PasswordForm) => api.post("/auth/change-password/", values),
    onSuccess: () => reset(),
    onError: (error) => applyServerErrors(error, setError),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Notifications, password and account details." />
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          className="surface p-5"
          onSubmit={prefsForm.handleSubmit((values) => prefsMutation.mutate(values))}
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-bone">
            <ShieldCheck className="size-4 text-lime-400" /> Communication preferences
          </h2>
          {prefsQuery.isLoading ? (
            <LoadingBlock label="Loading preferences" />
          ) : prefsQuery.isError ? (
            <ErrorState message={(prefsQuery.error as Error).message} onRetry={() => prefsQuery.refetch()} />
          ) : (
            <div className="mt-4 space-y-3">
              <Checkbox label="In-app notifications" {...prefsForm.register("in_app")} />
              <Checkbox label="Email notifications" {...prefsForm.register("email")} />
              <Checkbox label="WhatsApp notifications (where enabled by the gym)" {...prefsForm.register("whatsapp")} />
              <Checkbox label="I agree to receive occasional gym updates" {...prefsForm.register("marketing_consent")} />
            </div>
          )}
          {prefsMutation.isSuccess && <div className="mt-4"><Alert tone="success">Preferences saved.</Alert></div>}
          <Button type="submit" size="sm" className="mt-4" loading={prefsMutation.isPending}>
            <Save className="size-4" /> Save preferences
          </Button>
        </form>

        <form className="surface p-5" onSubmit={handleSubmit((values) => passwordMutation.mutate(values))} noValidate>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-bone">
            <KeyRound className="size-4 text-lime-400" /> Change password
          </h2>
          <div className="mt-4 space-y-3">
            <Field label="Current password" required error={passwordErrors.current_password?.message}>
              <Input type="password" autoComplete="current-password" {...registerPassword("current_password")} />
            </Field>
            <Field label="New password" required error={passwordErrors.new_password?.message}>
              <Input type="password" autoComplete="new-password" {...registerPassword("new_password")} />
            </Field>
            <Field label="Confirm new password" required error={passwordErrors.new_password_confirm?.message}>
              <Input type="password" autoComplete="new-password" {...registerPassword("new_password_confirm")} />
            </Field>
          </div>
          {passwordErrors.root?.message && <div className="mt-3"><Alert tone="danger">{passwordErrors.root.message}</Alert></div>}
          {passwordMutation.isSuccess && <div className="mt-3"><Alert tone="success">Password updated.</Alert></div>}
          <Button type="submit" size="sm" className="mt-4" loading={isSubmitting || passwordMutation.isPending}>
            Update password
          </Button>
        </form>

        <div className="surface p-5 lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-bone">Account</h2>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-muted">Name</dt><dd className="mt-1 text-bone">{user?.full_name || "-"}</dd></div>
            <div><dt className="text-xs text-muted">Email</dt><dd className="mt-1 break-all text-bone">{user?.email}</dd></div>
            <div><dt className="text-xs text-muted">Phone</dt><dd className="mt-1 text-bone">{user?.phone || "-"}</dd></div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            {settings.whatsapp_number && (
              <a href={whatsappLink(settings.whatsapp_number, "Hi GROW UP, I need help with my account.")} target="_blank" rel="noreferrer" className={buttonStyles("secondary", "sm")}>
                <MessageCircle className="size-4" /> Contact support
              </a>
            )}
            <button onClick={() => void logout()} className={buttonStyles("ghost", "sm")}>
              <LogOut className="size-4" /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
