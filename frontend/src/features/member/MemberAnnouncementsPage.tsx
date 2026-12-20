import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Megaphone } from "lucide-react";

import { api } from "@/lib/api";
import type { Announcement, Notification, Paginated } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/data";
import { Badge, EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

export default function MemberAnnouncementsPage() {
  const queryClient = useQueryClient();
  const announcements = useQuery({
    queryKey: ["my-announcements"],
    queryFn: () => api.get<Announcement[]>("/notifications/announcements/"),
  });
  const notifications = useQuery({
    queryKey: ["my-notifications"],
    queryFn: () => api.get<Paginated<Notification>>("/notifications/me/"),
  });

  const markRead = useMutation({
    mutationFn: (id: number) => api.post(`/notifications/me/${id}/read/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications"] });
    },
  });
  const markAll = useMutation({
    mutationFn: () => api.post("/notifications/me/mark-all-read/"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications"] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Announcements" description="Gym updates, notices and your in-app notifications." />

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-bone">
          <Megaphone className="size-4 text-lime-400" /> From the gym
        </h2>
        {announcements.isLoading ? (
          <LoadingBlock label="Loading announcements" />
        ) : announcements.isError ? (
          <ErrorState message={(announcements.error as Error).message} onRetry={() => announcements.refetch()} />
        ) : announcements.data?.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {announcements.data.map((item) => (
              <article key={item.id} className="surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-base font-bold text-bone">{item.title}</h3>
                  <Badge tone="lime">{item.audience}</Badge>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">{item.message}</p>
                <p className="mt-3 text-[10px] uppercase tracking-wider text-muted/70">{formatDateTime(item.created_at)}</p>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState icon={Megaphone} title="No announcements" description="Gym announcements will appear here." />
        )}
      </section>

      <section className="surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-bone">
            <Bell className="size-4 text-lime-400" /> Notifications
          </h2>
          <Button variant="ghost" size="sm" onClick={() => markAll.mutate()} loading={markAll.isPending}>
            <CheckCheck className="size-4" /> Mark all read
          </Button>
        </div>
        {notifications.isLoading ? (
          <LoadingBlock label="Loading notifications" />
        ) : notifications.isError ? (
          <ErrorState message={(notifications.error as Error).message} onRetry={() => notifications.refetch()} />
        ) : notifications.data?.results.length ? (
          <ul className="mt-4 divide-y divide-line">
            {notifications.data.results.map((item) => (
              <li key={item.id} className={`flex items-start justify-between gap-4 py-4 ${item.read_at ? "opacity-60" : ""}`}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-bone">{item.title}</p>
                  <p className="mt-1 text-xs text-muted">{item.message}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-muted/70">{formatDateTime(item.created_at)}</p>
                </div>
                {!item.read_at && (
                  <Button variant="ghost" size="sm" onClick={() => markRead.mutate(item.id)}>
                    Mark read
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">No notifications yet.</p>
        )}
      </section>
    </div>
  );
}
