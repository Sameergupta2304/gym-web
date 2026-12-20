import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Save } from "lucide-react";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/forms";
import type { MemberProfile } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Avatar, ErrorState, LoadingBlock } from "@/components/ui/feedback";

const schema = z.object({
  first_name: z.string().max(150).optional(),
  last_name: z.string().max(150).optional(),
  phone: z.string().max(20).optional(),
  date_of_birth: z.string().optional(),
  gender: z.string().optional(),
  address: z.string().max(500).optional(),
  emergency_contact_name: z.string().max(120).optional(),
  emergency_contact_phone: z.string().max(20).optional(),
});
type Form = z.infer<typeof schema>;

export default function MemberProfilePage() {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const query = useQuery({
    queryKey: ["member-profile"],
    queryFn: () => api.get<MemberProfile>("/members/me/"),
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Form>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (query.data) {
      reset({
        first_name: query.data.first_name,
        last_name: query.data.last_name,
        phone: query.data.phone,
        date_of_birth: query.data.date_of_birth || "",
        gender: query.data.gender || "",
        address: query.data.address || "",
        emergency_contact_name: query.data.emergency_contact_name || "",
        emergency_contact_phone: query.data.emergency_contact_phone || "",
      });
    }
  }, [query.data, reset]);

  const mutation = useMutation({
    mutationFn: (values: Form) => api.patch<MemberProfile>("/members/me/", values),
    onSuccess: (data) => {
      queryClient.setQueryData(["member-profile"], data);
      queryClient.invalidateQueries({ queryKey: ["member-overview"] });
    },
    onError: (error) => applyServerErrors(error, setError),
  });

  const photoMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append("profile_photo", file);
      return api.patch<MemberProfile>("/members/me/", formData);
    },
    onSuccess: (data) => queryClient.setQueryData(["member-profile"], data),
  });

  if (query.isLoading) return <LoadingBlock label="Loading profile" />;
  if (query.isError || !query.data) {
    return <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />;
  }
  const profile = query.data;

  return (
    <div>
      <PageHeader title="My profile" description="Update the details the gym uses to reach you." />
      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="surface h-fit p-5">
          <div className="flex items-center gap-4">
            <Avatar name={profile.full_name} src={profile.profile_photo_url} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold text-bone">{profile.full_name}</p>
              <p className="truncate text-xs text-muted">{profile.email}</p>
              <p className="mt-1 text-[11px] uppercase tracking-wider text-lime-400">{profile.account_status}</p>
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) photoMutation.mutate(file);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-5 w-full"
            loading={photoMutation.isPending}
            onClick={() => fileRef.current?.click()}
          >
            <Camera className="size-4" /> Change photo
          </Button>
          {photoMutation.isError && (
            <p className="mt-2 text-xs text-red-400">{(photoMutation.error as Error).message}</p>
          )}
          <dl className="mt-6 space-y-2 border-t border-line pt-4 text-xs">
            <div className="flex justify-between gap-3"><dt className="text-muted">Member since</dt><dd className="text-bone">{formatDate(profile.created_at)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Approved</dt><dd className="text-bone">{formatDate(profile.approved_at)}</dd></div>
          </dl>
        </div>

        <form className="surface p-5 sm:p-6" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
          {mutation.isSuccess && !isDirty && (
            <div className="mb-4"><Alert tone="success">Profile updated.</Alert></div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" error={errors.first_name?.message}>
              <Input {...register("first_name")} />
            </Field>
            <Field label="Last name" error={errors.last_name?.message}>
              <Input {...register("last_name")} />
            </Field>
            <Field label="Phone" error={errors.phone?.message}>
              <Input inputMode="tel" {...register("phone")} />
            </Field>
            <Field label="Date of birth" error={errors.date_of_birth?.message}>
              <Input type="date" {...register("date_of_birth")} />
            </Field>
            <Field label="Gender" error={errors.gender?.message}>
              <Select {...register("gender")}>
                <option value="">Prefer not to say</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </Select>
            </Field>
            <Field label="Email" hint="Contact the gym to change your email.">
              <Input value={profile.email} disabled />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Address" error={errors.address?.message}>
              <Textarea rows={2} {...register("address")} />
            </Field>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Emergency contact" error={errors.emergency_contact_name?.message}>
              <Input {...register("emergency_contact_name")} />
            </Field>
            <Field label="Emergency phone" error={errors.emergency_contact_phone?.message}>
              <Input inputMode="tel" {...register("emergency_contact_phone")} />
            </Field>
          </div>
          {errors.root?.message && <div className="mt-4"><Alert tone="danger">{errors.root.message}</Alert></div>}
          <Button type="submit" className="mt-6" loading={isSubmitting || mutation.isPending}>
            <Save className="size-4" /> Save changes
          </Button>
        </form>
      </div>
    </div>
  );
}
