import { useEffect, useState, type ImgHTMLAttributes } from "react";

import { IMAGES } from "@/lib/images";
import { cn } from "@/lib/utils";

interface ImgProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  fallback?: string;
}

/** Image that degrades to a branded local placeholder instead of a broken icon. */
export function Img({ src, alt, fallback = IMAGES.placeholder, className, loading = "lazy", ...props }: ImgProps) {
  const [current, setCurrent] = useState(src || fallback);

  useEffect(() => {
    setCurrent(src || fallback);
  }, [src, fallback]);

  return (
    <img
      src={current}
      alt={alt}
      loading={loading}
      decoding="async"
      className={cn(className)}
      onError={() => {
        if (current !== fallback) setCurrent(fallback);
      }}
      {...props}
    />
  );
}
