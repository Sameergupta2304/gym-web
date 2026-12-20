import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

import { api } from "@/lib/api";
import { IMAGES } from "@/lib/images";
import type { MembershipPlan } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { CtaBand, PageHero, Reveal } from "@/components/marketing";
import { buttonStyles } from "@/components/ui/button";
import { Badge, EmptyState, LoadingBlock } from "@/components/ui/feedback";
import { Img } from "@/components/ui/image";

const faqs = [
  {
    q: "How do I become a member?",
    a: "Create an account, wait for the gym team to approve it, then choose a membership plan from your member dashboard. Membership activation is separate from account approval.",
  },
  {
    q: "Can I pay online?",
    a: "When the gym has enabled online payments, you can pay for your membership from the member dashboard. You can always pay at the front desk by cash, UPI or bank transfer.",
  },
  {
    q: "What if my plan expires?",
    a: "Your membership history is kept. Renew from your dashboard or at the front desk and your new period continues from there.",
  },
  {
    q: "Do you offer trials?",
    a: "Use the book a trial page to request a visit. The team will confirm the slot with you.",
  },
];

export default function MembershipPage() {
  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["public-plans"],
    queryFn: () => api.get<MembershipPlan[]>("/memberships/public/plans/", { auth: false }),
  });

  return (
    <div>
      <PageHero
        eyebrow="Membership"
        title={<>Choose how you <span className="text-lime-400">commit.</span></>}
        description="Flexible durations, transparent pricing and a plan for every level of commitment. Prices shown are live from the gym."
      />
      <section className="container-page pt-12 sm:pt-16">
        <div className="relative overflow-hidden rounded-3xl border border-line">
          <Img
            src={IMAGES.membership}
            alt="Athlete loading a barbell on the gym floor"
            className="h-56 w-full object-cover sm:h-72"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/70 to-transparent" aria-hidden />
          <div className="absolute inset-y-0 left-0 flex max-w-md flex-col justify-center p-6 sm:p-10">
            <p className="eyebrow">Commit</p>
            <p className="mt-2 font-display text-2xl font-extrabold uppercase leading-tight text-bone sm:text-4xl">
              Show up.
              <br />
              Get stronger.
            </p>
          </div>
        </div>
      </section>
      <section className="container-page pb-14 pt-10 sm:pb-20 sm:pt-12">
        {isLoading ? (
          <LoadingBlock label="Loading plans" />
        ) : plans.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="Plans are being prepared"
            description="No membership plans are published right now. Please contact the gym team for current options."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan, index) => (
              <Reveal key={plan.id} delay={index * 0.05}>
                <article className="flex h-full flex-col rounded-2xl border border-line bg-ink-800 p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-xl font-bold text-bone">{plan.name}</h2>
                    <Badge tone="lime">{plan.display_duration}</Badge>
                  </div>
                  <p className="mt-5 font-display text-4xl font-extrabold text-lime-400">
                    {formatCurrency(plan.price)}
                  </p>
                  {Number(plan.joining_fee) > 0 && (
                    <p className="mt-1 text-xs text-muted">+ {formatCurrency(plan.joining_fee)} joining fee</p>
                  )}
                  {plan.description && <p className="mt-4 text-sm leading-relaxed text-muted">{plan.description}</p>}
                  {plan.benefits?.length > 0 && (
                    <ul className="mt-5 space-y-2.5 text-sm text-bone/90">
                      {plan.benefits.map((benefit) => (
                        <li key={benefit} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-lime-400" /> {benefit}
                        </li>
                      ))}
                    </ul>
                  )}
                  {plan.conditions && <p className="mt-5 text-xs leading-relaxed text-muted">{plan.conditions}</p>}
                  <Link to="/register" className={buttonStyles("primary", "md", "mt-auto w-full pt-0")}>
                    Join GROW UP <ArrowRight className="size-4" />
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </section>

      <section className="border-y border-line bg-ink-950 py-16 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow mb-4">Questions</p>
            <h2 className="display-title text-3xl sm:text-4xl">Before you commit.</h2>
          </div>
          <div className="divide-y divide-line rounded-2xl border border-line bg-ink-800">
            {faqs.map((faq) => (
              <details key={faq.q} className="group p-5 open:bg-ink-700/30">
                <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold text-bone">
                  {faq.q}
                  <span className="text-lime-400 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <CtaBand title="Not sure yet?" description="Book a trial and train with us before choosing a plan." />
    </div>
  );
}
