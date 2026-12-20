import { useQuery } from "@tanstack/react-query";
import { Dumbbell } from "lucide-react";

import { api } from "@/lib/api";
import type { Facility } from "@/lib/types";
import { PageHero, CtaBand } from "@/components/marketing";
import { EmptyState, LoadingBlock } from "@/components/ui/feedback";

export default function FacilitiesPage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["public-facilities"],
    queryFn: () => api.get<Facility[]>("/public/facilities/", { auth: false }),
  });

  return (
    <div>
      <PageHero
        eyebrow="Facilities"
        title={<>Everything you need to <span className="text-lime-400">put in the work.</span></>}
        description="The gym floor, the equipment and the spaces you train in. Updated by the GROW UP team."
      />
      <section className="container-page py-14 sm:py-20">
        {isLoading ? (
          <LoadingBlock label="Loading facilities" />
        ) : data.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="Facility details are on the way"
            description="The gym team has not published facility information yet. Check back soon or contact the gym for a tour."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((facility) => (
              <article key={facility.id} className="overflow-hidden rounded-2xl border border-line bg-ink-800">
                {facility.image_url ? (
                  <img
                    src={facility.image_url}
                    alt={facility.name}
                    loading="lazy"
                    className="h-52 w-full object-cover"
                  />
                ) : (
                  <div className="dot-grid flex h-52 items-center justify-center border-b border-line">
                    <Dumbbell className="size-9 text-lime-400/70" />
                  </div>
                )}
                <div className="p-6">
                  <h2 className="font-display text-xl font-bold text-bone">{facility.name}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{facility.description}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <CtaBand title="See it in person." description="Book a trial visit and walk the floor with the team." />
    </div>
  );
}
