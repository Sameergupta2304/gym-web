import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { buttonStyles } from "@/components/ui/button";
import { Img } from "@/components/ui/image";
import { cn } from "@/lib/utils";

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function PageHero({
  eyebrow,
  title,
  description,
  children,
  align = "left",
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  align?: "left" | "center";
}) {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden />
      <div className="container-page relative py-14 sm:py-20 lg:py-24">
        <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center")}>
          <p className="eyebrow mb-4">{eyebrow}</p>
          <h1 className="display-title text-4xl sm:text-6xl lg:text-7xl">{title}</h1>
          {description && (
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              {description}
            </p>
          )}
          {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
        </div>
      </div>
    </section>
  );
}

export function CtaBand({
  title = "Your first session is on us.",
  description = "Book a trial visit, meet the team and see the floor for yourself.",
  image,
}: {
  title?: string;
  description?: string;
  image?: string;
}) {
  return (
    <section className="container-page py-16 sm:py-20">
      <div className="relative overflow-hidden rounded-3xl border border-lime-400/25 bg-ink-800 px-6 py-12 sm:px-12 sm:py-16">
        {image && (
          <>
            <Img
              src={image}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/85 to-ink-950/40" aria-hidden />
          </>
        )}
        {!image && <div className="dot-grid pointer-events-none absolute inset-0 opacity-30" aria-hidden />}
        <div className="relative flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="eyebrow mb-3">Start today</p>
            <h2 className="display-title text-3xl sm:text-5xl">{title}</h2>
            <p className="mt-4 text-sm text-muted sm:text-base">{description}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/book-trial" className={buttonStyles("primary", "lg")}>
              Book a trial <ArrowRight className="size-4" />
            </Link>
            <Link to="/membership" className={buttonStyles("secondary", "lg")}>
              See plans
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Marquee({ items }: { items: string[] }) {
  const reduce = useReducedMotion();
  const content = (
    <div className="flex shrink-0 items-center gap-8 pr-8">
      {items.map((item) => (
        <span key={item} className="flex items-center gap-8 font-display text-sm font-bold uppercase tracking-[0.24em] text-muted">
          {item}
          <span className="size-1.5 rounded-full bg-lime-400" aria-hidden />
        </span>
      ))}
    </div>
  );
  return (
    <div className="overflow-hidden border-y border-line bg-ink-950 py-4" aria-hidden>
      {reduce ? (
        <div className="container-page flex flex-wrap gap-6 text-xs uppercase tracking-widest text-muted">
          {items.join("  •  ")}
        </div>
      ) : (
        <motion.div
          className="flex w-max"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: 28, ease: "linear", repeat: Infinity }}
        >
          {content}
          {content}
        </motion.div>
      )}
    </div>
  );
}
