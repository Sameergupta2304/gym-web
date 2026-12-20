import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, Dumbbell, HeartPulse, MapPin, Phone, Sparkles, Timer, Users,
} from "lucide-react";
import { Link } from "react-router-dom";

import { api } from "@/lib/api";
import { IMAGES } from "@/lib/images";
import type { Facility, GymSettings, MembershipPlan, Trainer } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { useSiteSettings } from "@/lib/useSiteSettings";
import { buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/feedback";
import { SectionHeading } from "@/components/ui/data";
import { Img } from "@/components/ui/image";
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

const steps = [
  { step: "01", title: "Assess", text: "Understand where you are and what you want." },
  { step: "02", title: "Plan", text: "Get structured training and nutrition direction." },
  { step: "03", title: "Work", text: "Show up, execute, adjust. Repeat." },
  { step: "04", title: "Progress", text: "Track attendance, plans and results over time." },
];

function HeroVisual({ plan, trainerCount }: { plan?: MembershipPlan; trainerCount: number }) {
  const infoCards = (
    <>
      <Link
        to="/membership"
        className="group flex flex-col justify-between rounded-2xl border border-line bg-ink-800 p-4 transition-colors hover:border-lime-400/40"
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">
          Membership <ArrowUpRight className="size-3.5 text-lime-400" />
        </div>
        <p className="mt-4 font-display text-lg font-extrabold leading-tight text-bone">
          {plan ? plan.name : "Plans & pricing"}
        </p>
        <p className="mt-1 text-xs text-lime-300">
          {plan ? `${formatCurrency(plan.price)} · ${plan.display_duration}` : "Explore options"}
        </p>
      </Link>
      <Link
        to="/trainers"
        className="group flex flex-col justify-between rounded-2xl border border-line bg-ink-800 p-4 transition-colors hover:border-lime-400/40"
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">
          Coaching <ArrowUpRight className="size-3.5 text-lime-400" />
        </div>
        <p className="mt-4 font-display text-lg font-extrabold leading-tight text-bone">
          {trainerCount > 0 ? `${trainerCount} coach${trainerCount === 1 ? "" : "es"}` : "Trainer-led"}
        </p>
        <p className="mt-1 text-xs text-muted">Plans built around you</p>
      </Link>
    </>
  );

  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="relative overflow-hidden rounded-[2rem] border border-line bg-ink-800 shadow-soft">
        <div className="aspect-[4/5] w-full">
          <Img
            src={IMAGES.hero}
            alt="Athlete pressing a barbell overhead in a dark gym"
            loading="eager"
            className="h-full w-full object-cover object-center"
          />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/15 to-transparent" aria-hidden />
        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/10 bg-ink-950/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-bone backdrop-blur">
          <span className="size-1.5 rounded-full bg-lime-400" /> The floor
        </div>
        <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
          <p className="font-display text-2xl font-extrabold uppercase leading-none text-bone">
            Show up.
            <br />
            Earn it.
          </p>
          <span className="rounded-full bg-lime-400 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-900">
            Discipline
          </span>
        </div>
      </div>

      {/* Floating cards on large screens only */}
      <Link
        to="/membership"
        className="absolute -left-8 top-12 hidden w-44 rounded-2xl border border-line bg-ink-800/95 p-4 shadow-soft backdrop-blur lg:block"
      >
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">Membership</p>
        <p className="mt-2 font-display text-lg font-extrabold text-bone">{plan ? plan.name : "Plans"}</p>
        <p className="mt-0.5 text-xs text-lime-300">
          {plan ? formatCurrency(plan.price) : "View options"}
        </p>
      </Link>
      <Link
        to="/trainers"
        className="absolute -right-6 bottom-20 hidden w-44 rounded-2xl border border-lime-400/30 bg-lime-400 p-4 text-ink-900 shadow-soft lg:block"
      >
        <Sparkles className="size-5" />
        <p className="mt-6 font-display text-lg font-extrabold uppercase leading-tight">Built for the work</p>
        <p className="mt-1 text-[11px] font-semibold">Consistency over intensity</p>
      </Link>

      {/* On mobile the same information flows below the image, never overlapping */}
      <div className="mt-3 grid grid-cols-2 gap-3 lg:hidden">{infoCards}</div>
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
        <div className="grain-overlay absolute inset-0" aria-hidden />
        <div className="container-page relative grid gap-10 py-10 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:py-16">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <Badge tone="lime" className="mb-5 sm:mb-6">Premium gym & fitness club</Badge>
            <h1 className="display-title text-[clamp(3rem,13vw,6.4rem)]">
              Grow
              <br />
              <span className="text-lime-400">Stronger.</span>
              <br />
              Every day.
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
              Build strength. Develop discipline. Become your strongest self.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/membership" className={buttonStyles("primary", "lg")}>
                Explore memberships <ArrowRight className="size-4" />
              </Link>
              <Link to="/book-trial" className={buttonStyles("secondary", "lg")}>
                Book a free trial
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              <span className="flex items-center gap-2"><Dumbbell className="size-4 text-lime-400" /> Strength</span>
              <span className="flex items-center gap-2"><Timer className="size-4 text-lime-400" /> Conditioning</span>
              <span className="flex items-center gap-2"><HeartPulse className="size-4 text-lime-400" /> Recovery</span>
            </div>
          </motion.div>
          <HeroVisual plan={plans[0]} trainerCount={trainers.length} />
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
            <div>
              <div className="overflow-hidden rounded-3xl border border-line">
                <Img
                  src={IMAGES.about}
                  alt="Modern gym interior with strength equipment and large windows"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {steps.map((item) => (
                  <div key={item.step} className="rounded-2xl border border-line bg-ink-800 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-extrabold text-lime-400">{item.step}</span>
                      <Dumbbell className="size-3.5 text-muted" />
                    </div>
                    <p className="mt-2 font-display text-sm font-bold uppercase tracking-wide text-bone">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{item.text}</p>
                  </div>
                ))}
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
                    <div className="aspect-[4/3] w-full overflow-hidden border-b border-line">
                      <Img
                        src={facility.image_url || IMAGES.facilities.weights}
                        alt={`${facility.name} at GROW UP`}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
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
            {trainers.slice(0, 4).map((trainer, index) => (
              <div key={trainer.id} className="overflow-hidden rounded-2xl border border-line bg-ink-800">
                <div className="aspect-[4/5] w-full overflow-hidden border-b border-line">
                  <Img
                    src={trainer.photo_url || IMAGES.trainers[index % IMAGES.trainers.length]}
                    alt={`${trainer.full_name}, GROW UP trainer`}
                    className="h-full w-full object-cover"
                  />
                </div>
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

      <CtaBand
        image={IMAGES.membership}
        title="Your first session is on us."
        description="Book a free trial, meet the team and see the floor for yourself."
      />
    </div>
  );
}
