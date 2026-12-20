import { ArrowRight, Check, Dumbbell, HeartPulse, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

import { IMAGES } from "@/lib/images";
import { CtaBand, PageHero, Reveal } from "@/components/marketing";
import { buttonStyles } from "@/components/ui/button";
import { Img } from "@/components/ui/image";

const pillars = [
  { title: "Train with intent", text: "Every session should have a purpose. We build around structure, not random effort.", icon: Dumbbell },
  { title: "Recover like it matters", text: "Progress is made when work and recovery are balanced. Mobility and rest are part of the plan.", icon: HeartPulse },
  { title: "Stay accountable", text: "Plans, attendance and coaching keep the work visible and the momentum honest.", icon: ShieldCheck },
  { title: "Keep it sustainable", text: "We aim for habits that last longer than a season of motivation.", icon: Sparkles },
];

export default function AboutPage() {
  return (
    <div>
      <PageHero
        eyebrow="About"
        title={<>We are here for the <span className="text-lime-400">long game.</span></>}
        description="GROW UP is a fitness club for people who want a serious training environment without the noise. Good equipment, clear programming and coaches who pay attention."
      >
        <Link to="/book-trial" className={buttonStyles("primary", "lg")}>
          Visit the gym <ArrowRight className="size-4" />
        </Link>
        <Link to="/membership" className={buttonStyles("secondary", "lg")}>See membership</Link>
      </PageHero>

      <section className="container-page py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <p className="eyebrow mb-4">Our mission</p>
            <h2 className="display-title text-3xl sm:text-5xl">
              Make getting stronger the most normal thing you do.
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="space-y-5 text-base leading-relaxed text-muted">
            <p>
              We believe fitness should be demanding, not intimidating. The mission is
              simple: give members a clean, well-equipped space, a plan that makes sense
              and people who notice when they show up.
            </p>
            <p>
              Whether the goal is strength, conditioning, body composition or simply
              feeling better, the work is the same: show up consistently, train with
              intent and adjust with guidance. That is the culture we build.
            </p>
            <ul className="grid gap-3 pt-2 text-sm text-bone sm:grid-cols-2">
              {["Coaching-led training", "Member-first experience", "Clear plans", "Respectful community"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="size-4 text-lime-400" /> {item}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-line bg-ink-950 py-16 sm:py-20">
        <div className="container-page">
          <p className="eyebrow mb-4">Philosophy</p>
          <h2 className="display-title max-w-3xl text-3xl sm:text-5xl">Four ideas we keep coming back to.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {pillars.map((pillar, index) => (
              <Reveal key={pillar.title} delay={index * 0.05}>
                <div className="h-full rounded-2xl border border-line bg-ink-800 p-6">
                  <span className="grid size-11 place-items-center rounded-xl bg-lime-400/10 text-lime-400">
                    <pillar.icon className="size-5" />
                  </span>
                  <h3 className="mt-5 font-display text-lg font-bold text-bone">{pillar.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{pillar.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="rounded-3xl border border-line bg-ink-800 p-8 sm:p-10">
            <p className="font-display text-[clamp(2.5rem,6vw,4.5rem)] font-extrabold uppercase leading-[0.9] tracking-tighter text-bone">
              No shortcuts.
              <br />
              <span className="text-lime-400">No excuses.</span>
              <br />
              Just work.
            </p>
          </div>
          <div>
            <p className="eyebrow mb-4">The environment</p>
            <h2 className="display-title text-3xl sm:text-4xl">A space that respects your time.</h2>
            <div className="mt-5 overflow-hidden rounded-2xl border border-line">
              <Img
                src={IMAGES.training}
                alt="Barbell being loaded on a gym floor"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
            <p className="mt-5 text-base leading-relaxed text-muted">
              The floor is laid out to train without waiting in line. Equipment is
              maintained. Music is not the whole experience. Staff are there to help,
              and members are expected to treat the space and each other well.
            </p>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Facility details, photos and trainer profiles are published by the gym team
              as they are configured, so this page always reflects the real club.
            </p>
            <Link to="/facilities" className={buttonStyles("secondary", "md", "mt-6")}>
              Explore facilities
            </Link>
          </div>
        </div>
      </section>

      <CtaBand />
    </div>
  );
}
