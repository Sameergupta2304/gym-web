import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";

import { api } from "@/lib/api";
import type { Trainer } from "@/lib/types";
import { CtaBand, PageHero } from "@/components/marketing";
import { EmptyState, LoadingBlock } from "@/components/ui/feedback";

export default function TrainersPage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["public-trainers"],
    queryFn: () => api.get<Trainer[]>("/trainers/public/", { auth: false }),
  });

  return (
    <div>
      <PageHero
        eyebrow="Trainers"
        title={<>People who will <span className="text-lime-400">hold the standard.</span></>}
        description="Meet the coaching team. Profiles, specialties and photos are maintained by the gym."
      />
      <section className="container-page py-14 sm:py-20">
        {isLoading ? (
          <LoadingBlock label="Loading trainers" />
        ) : data.length === 0 ? (
          <EmptyState
            icon={UserRound}
            title="Trainer profiles coming soon"
            description="The gym team has not published trainer profiles yet. Contact the gym to learn who is on the floor."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((trainer) => (
              <article key={trainer.id} className="overflow-hidden rounded-2xl border border-line bg-ink-800">
                {trainer.photo_url ? (
                  <img src={trainer.photo_url} alt={trainer.full_name} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <div className="dot-grid flex aspect-[4/3] items-center justify-center border-b border-line">
                    <span className="font-display text-4xl font-extrabold text-line">
                      {trainer.full_name.slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className="p-6">
                  <h2 className="font-display text-xl font-bold text-bone">{trainer.full_name}</h2>
                  {trainer.specialties?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {trainer.specialties.map((specialty) => (
                        <span key={specialty} className="rounded-full border border-line px-2.5 py-0.5 text-[11px] text-muted">
                          {specialty}
                        </span>
                      ))}
                    </div>
                  )}
                  {trainer.bio && <p className="mt-4 text-sm leading-relaxed text-muted">{trainer.bio}</p>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <CtaBand title="Train with a coach." description="Book a trial and get matched with the right plan for your goal." />
    </div>
  );
}
