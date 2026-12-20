import { useQuery } from "@tanstack/react-query";
import { ImageIcon } from "lucide-react";

import { api } from "@/lib/api";
import type { GalleryImage } from "@/lib/types";
import { PageHero } from "@/components/marketing";
import { EmptyState, LoadingBlock } from "@/components/ui/feedback";

export default function GalleryPage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["public-gallery"],
    queryFn: () => api.get<GalleryImage[]>("/public/gallery/", { auth: false }),
  });

  return (
    <div>
      <PageHero
        eyebrow="Gallery"
        title={<>Inside the <span className="text-lime-400">floor.</span></>}
        description="A look at the space. Photos are uploaded and managed by the gym team."
      />
      <section className="container-page py-14 sm:py-20">
        {isLoading ? (
          <LoadingBlock label="Loading gallery" />
        ) : data.length === 0 ? (
          <EmptyState
            icon={ImageIcon}
            title="No photos published yet"
            description="The gallery is empty for now. Visit the gym or book a trial to see the space in person."
          />
        ) : (
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4">
            {data.map((image) => (
              <figure key={image.id} className="break-inside-avoid overflow-hidden rounded-2xl border border-line bg-ink-800">
                <img src={image.image_url} alt={image.caption || "Gym photo"} loading="lazy" className="w-full object-cover" />
                {image.caption && (
                  <figcaption className="px-4 py-3 text-xs text-muted">{image.caption}</figcaption>
                )}
              </figure>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
