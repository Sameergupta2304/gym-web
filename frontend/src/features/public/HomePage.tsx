import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, Dumbbell, HeartPulse, MapPin, Phone, Sparkles, Timer, Users,
} from "lucide-react";
import { Link } from "react-router-dom";

import { api } from "@/lib/api";
import type { Facility, GymSettings, MembershipPlan, Trainer } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { useSiteSettings } from "@/lib/useSiteSettings";
import { buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/feedback";
import { SectionHeading } from "@/components/ui/data";
import { CtaBand, Marquee, Reveal } from "@/components/marketing";

interface PublicTestimonial {
  id: number;
  author_name: string;
  role: string;
  quote: string;
  rating: number;
}

const trainingCategories = [
  { title: "Strength", description: "Progressive resistance work to build durable, usable strength.", icon: Dumbbell },
  { title: "Conditioning", description: "Structured sessions that build capacity without burning you out.", icon: Timer },
  { title: "Mobility", description: "Move better, recover faster and stay in the game longer.", icon: HeartPulse },
  { title: "Coaching", description: "Plan-driven guidance from the people on the floor.", icon: Users },
];

function HeroGraphic() {
  return (
    <div className="relative hidden min-h-[420px] lg:block" aria-hidden>
      <div className="absolute inset-0 rounded-3xl border border-line bg-ink-800/60" />
      <div className="dot-grid absolute inset-0 rounded-3xl opacity-50" />
      <div className="absolute left-8 top-8 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-muted">
        <span className="size-2 rounded-full bg-lime-400" /> The floor
      </div>
      <div className="absolute inset-x-8 top-24 overflow-hidden rounded-2xl border border-line bg-ink-900 p-6">
        <p className="font-display text-[clamp(3rem,6vw,5.5rem)] font-extrabold uppercase leading-[0.85] tracking-tighter text-bone">
          Train.
          <br />
          <span className="text-lime-400">Recover.</span>
          <br />
          Repeat.
        </p>
        <div className="mt-6 h-px w-full lline" />
        <div className="mt-5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
          <span>Discipline</span>
          <span>Consistency</span>
          <span>Progress</span>
        </div>
      </div>
      <div className="absolute bottom-8 left-8 right-8 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-lime-400/30 bg-lime-400 p-5 text-ink-900">
          <Sparkles className="size-5" />
          <p className="mt-6 font-display text-lg font-extrabold uppercase leading-tight">
            Built for the work
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-ink-900 p-5">
          <p className="font-display text-3xl font-extrabold text-bone">01</p>
          <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Show up. Every day.
          </p>
        </div>
      </div>
    </div>
  );
}

function PlanCard({ plan }: { plan: MembershipPlan }) {
  return (
    <div className="group flex h-full flex-col rounded-2xl border border-line bg-ink-800 p-6 transition-colors hover:border-lime-400/40">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-xl font-bold text-bone">{plan.name}</h3>
        <Badge tone="lime">{plan.display_duration}</Badge>
      </div>
      <p className="mt-4 font-display text-3xl font-extrabold text-lime-400">
        {formatCurrency(plan.price)}
        <span className="ml-1 text-xs font-medium uppercase tracking-wider text-muted">/ plan</span>
      </p>
      {plan.description && <p className="mt-3 text-sm leading-relaxed text-muted">{plan.description}</p>}
      {plan.benefits?.length > 0 && (
        <ul className="mt-5 space-y-2 text-sm text-bone/90">
          {plan.benefits.slice(0, 5).map((benefit) => (
            <li key={benefit} className="flex items-start gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-lime-400" />
              {benefit}
            </li>
          ))}
        </ul>
      )}
      <Link to="/register" className={buttonStyles("secondary", "md", "mt-6 w-full group-hover:border-lime-400/50")}>
        Get started <ArrowUpRight className="size-4" />
      </Link>
    </div>
  );
}

export default function HomePage() {
  const { settings } = useSiteSettings();
  const reduce = useReducedMotion();
  const gym = settings as GymSettings;

  const { data: plans = [] } = useQuery({
    queryKey: ["public-plans"],
    queryFn: () => api.get<MembershipPlan[]>("/memberships/public/plans/", { auth: false }),
  });
  const { data: facilities = [] } = useQuery({
    queryKey: ["public-facilities"],
    queryFn: () => api.get<Facility[]>("/public/facilities/", { auth: false }),
  });
  const { data: trainers = [] } = useQuery({
    queryKey: ["public-trainers"],
    queryFn: () => api.get<Trainer[]>("/trainers/public/", { auth: false }),
  });
  const { data: testimonials = [] } = useQuery({
    queryKey: ["public-testimonials"],
    queryFn: () => api.get<PublicTestimonial[]>("/public/testimonials/", { auth: false }),
  });

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_80%_0%,rgba(198,243,107,0.08),transparent_60%)]" aria-hidden />
        <div className="container-page relative grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-20">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <Badge tone="lime" className="mb-6">Premium gym & fitness club</Badge>
            <h1 className="display-title text-[clamp(2.6rem,9vw,5.8rem)]">
              Grow stronger.
              <br />
              <span className="text-lime-400">Every single day.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              {gym.tagline && gym.tagline !== "GROW STRONGER. EVERY SINGLE DAY."
                ? gym.tagline
                : "A training floor built around discipline, smart programming and people who show up. Strength, conditioning and coaching under one roof."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/book-trial" className={buttonStyles("primary", "lg")}>
                Book a trial <ArrowRight className="size-4" />
              </Link>
              <Link to="/membership" className={buttonStyles("secondary", "lg")}>
                Explore membership
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              <span className="flex items-center gap-2"><Dumbbell className="size-4 text-lime-400" /> Strength</span>
              <span className="flex items-center gap-2"><Timer className="size-4 text-lime-400" /> Conditioning</span>
              <span className="flex items-center gap-2"><HeartPulse className="size-4 text-lime-400" /> Recovery</span>
            </div>
          </motion.div>
          <HeroGraphic />
        </div>
      </section>

      <Marquee items={["Strength", "Conditioning", "Mobility", "Coaching", "Consistency", "Progress"]} />

      {/* About preview */}
      <section className="container-page py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <p className="eyebrow mb-4">About GROW UP</p>
            <h2 className="display-title text-3xl sm:text-5xl">
              A gym that takes your goals as seriously as you do.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-muted">
              GROW UP is a fitness club built on a simple idea: progress comes from
              showing up, training with intent and having a plan you can actually follow.
              We pair a serious training floor with coaching, programming and a member
              experience that keeps the focus on your work.
            </p>
            <ul className="mt-6 grid gap-3 text-sm text-bone sm:grid-cols-2">
              {["Plan-driven training", "Coaching on the floor", "Member-first experience", "Progress you can track"].map((item) => (
                <li key={item} className="flex items-center gap-2.5 rounded-xl border border-line bg-ink-800 px-4 py-3">
                  <span className="size-2 rounded-full bg-lime-400" />
                  {item}
                </li>
              ))}
            </ul>
            <Link to="/about" className={buttonStyles("ghost", "md", "mt-6 px-0 hover:bg-transparent hover:text-lime-400")}>
              More about us <ArrowRight className="size-4" />
            </Link>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="relative overflow-hidden rounded-3xl border border-line bg-ink-800 p-6 sm:p-8">
              <div className="dot-grid absolute inset-0 opacity-40" aria-hidden />
              <div className="relative space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">The GROW UP way</span>
                  <span className="grid size-10 place-items-center rounded-full bg-lime-400 text-ink-900"><Dumbbell className="size-5" /></span>
                </div>
                <div className="space-y-3">
                  {[
                    ["01", "Assess", "Understand where you are and what you want."],
                    ["02", "Plan", "Get structured training and nutrition direction."],
                    ["03", "Work", "Show up, execute, adjust. Repeat."],
                    ["04", "Progress", "Track attendance, plans and results over time."],
                  ].map(([step, title, text]) => (
                    <div key={step} className="flex gap-4 rounded-2xl border border-line bg-ink-900/80 p-4">
                      <span className="font-display text-sm font-extrabold text-lime-400">{step}</span>
                      <div>
                        <p className="font-display text-sm font-bold uppercase tracking-wide text-bone">{title}</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted">{text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Facilities */}
      {facilities.length > 0 && (
        <section className="border-y border-line bg-ink-950 py-16 sm:py-20">
          <div className="container-page">
            <SectionHeading
              eyebrow="Facilities"
              title="Room to do the work."
              description="Everything on the floor is managed by the gym team and kept up to date."
              action={<Link to="/facilities" className={buttonStyles("secondary", "md")}>All facilities</Link>}
            />
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {facilities.slice(0, 6).map((facility, index) => (
                <Reveal key={facility.id} delay={index * 0.05}>
                  <div className="group h-full overflow-hidden rounded-2xl border border-line bg-ink-800">
                    {facility.image_url ? (
                      <img
                        src={facility.image_url}
                        alt={facility.name}
                        loading="lazy"
                        className="h-48 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="dot-grid flex h-48 items-center justify-center border-b border-line">
                        <Dumbbell className="size-8 text-lime-400/70" />
                      </div>
                    )}
                    <div className="p-5">
                      <h3 className="font-display text-lg font-bold text-bone">{facility.name}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted">{facility.description}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Training categories */}
      <section className="container-page py-16 sm:py-20">
        <SectionHeading
          eyebrow="Training"
          title="Different goals. Same standard."
          description="Whatever you are here to build, structure beats guesswork."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {trainingCategories.map((category, index) => (
            <Reveal key={category.title} delay={index * 0.05}>
              <div className="h-full rounded-2xl border border-line bg-ink-800 p-6 transition-colors hover:border-lime-400/40">
                <span className="grid size-11 place-items-center rounded-xl bg-lime-400/10 text-lime-400">
                  <category.icon className="size-5" />
                </span>
                <h3 className="mt-5 font-display text-lg font-bold text-bone">{category.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{category.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Membership preview */}
      <section className="border-y border-line bg-ink-950 py-16 sm:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Membership"
            title="Pick a plan that fits the way you train."
            description="Live plans and pricing come straight from the gym. No hidden templates."
            action={<Link to="/membership" className={buttonStyles("secondary", "md")}>Compare plans</Link>}
          />
          {plans.length > 0 ? (
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {plans.slice(0, 3).map((plan, index) => (
                <Reveal key={plan.id} delay={index * 0.05}><PlanCard plan={plan} /></Reveal>
              ))}
            </div>
          ) : (
            <div className="mt-10 rounded-2xl border border-dashed border-line p-8 text-sm text-muted">
              Membership plans will be published here by the gym team.{" "}
              <Link to="/contact" className="text-lime-400 underline underline-offset-4">Get in touch</Link> for details.
            </div>
          )}
        </div>
      </section>

      {/* Trainers */}
      {trainers.length > 0 && (
        <section className="container-page py-16 sm:py-20">
          <SectionHeading
            eyebrow="The team"
            title="Coaches who know the floor."
            action={<Link to="/trainers" className={buttonStyles("secondary", "md")}>Meet the team</Link>}
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {trainers.slice(0, 4).map((trainer) => (
              <div key={trainer.id} className="overflow-hidden rounded-2xl border border-line bg-ink-800">
                {trainer.photo_url ? (
                  <img src={trainer.photo_url} alt={trainer.full_name} loading="lazy" className="aspect-[4/5] w-full object-cover" />
                ) : (
                  <div className="dot-grid flex aspect-[4/5] items-center justify-center border-b border-line">
                    <span className="font-display text-4xl font-extrabold text-line">{trainer.full_name.slice(0, 2).toUpperCase()}</span>
                  </div>
                )}
                <div className="p-5">
                  <h3 className="font-display font-bold text-bone">{trainer.full_name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{trainer.specialties?.join(" • ")}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Testimonials only when genuinely supplied */}
      {testimonials.length > 0 && (
        <section className="border-y border-line bg-ink-950 py-16 sm:py-20">
          <div className="container-page">
            <SectionHeading eyebrow="Members" title="In their words." />
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.slice(0, 6).map((testimonial) => (
                <blockquote key={testimonial.id} className="rounded-2xl border border-line bg-ink-800 p-6">
                  <p className="text-sm leading-relaxed text-bone">“{testimonial.quote}”</p>
                  <footer className="mt-5 text-xs text-muted">
                    <span className="font-semibold text-bone">{testimonial.author_name}</span>
                    {testimonial.role && <span> · {testimonial.role}</span>}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contact strip */}
      {(gym.phone || gym.email || gym.address) && (
        <section className="container-page py-14">
          <div className="grid gap-4 sm:grid-cols-3">
            {gym.address && (
              <div className="rounded-2xl border border-line bg-ink-800 p-5">
                <MapPin className="size-5 text-lime-400" />
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Find us</p>
                <p className="mt-2 whitespace-pre-line text-sm text-bone">{gym.address}</p>
              </div>
            )}
            {gym.phone && (
              <a href={`tel:${gym.phone}`} className="rounded-2xl border border-line bg-ink-800 p-5 transition-colors hover:border-lime-400/40">
                <Phone className="size-5 text-lime-400" />
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Call</p>
                <p className="mt-2 text-sm text-bone">{gym.phone}</p>
              </a>
            )}
            {gym.email && (
              <a href={`mailto:${gym.email}`} className="rounded-2xl border border-line bg-ink-800 p-5 transition-colors hover:border-lime-400/40">
                <ArrowUpRight className="size-5 text-lime-400" />
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Email</p>
                <p className="mt-2 break-all text-sm text-bone">{gym.email}</p>
              </a>
            )}
          </div>
        </section>
      )}

      <CtaBand />
    </div>
  );
}
