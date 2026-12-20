import { Clock, LogOut, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

import { useAuth } from "@/lib/auth";
import { buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/feedback";

export default function PendingPage() {
  const { user, logout } = useAuth();
  const status = user?.status || "pending";
  const content = {
    pending: {
      icon: Clock,
      tone: "warning" as const,
      title: "Your application is under review",
      text: "An administrator will approve or reject your account. You will be notified. Once approved you can choose a membership from your dashboard.",
    },
    rejected: {
      icon: ShieldAlert,
      tone: "danger" as const,
      title: "Your registration was not approved",
      text: "Please contact the gym if you believe this is a mistake or want to provide more information.",
    },
    suspended: {
      icon: ShieldAlert,
      tone: "danger" as const,
      title: "Your account is suspended",
      text: "Contact the gym front desk to resolve your account status.",
    },
    active: {
      icon: ShieldAlert,
      tone: "success" as const,
      title: "Your account is active",
      text: "Head to your dashboard to continue.",
    },
  }[status] ?? {
    icon: Clock,
    tone: "warning" as const,
    title: "Account status",
    text: "Contact the gym for more information.",
  };

  return (
    <div className="container-page grid min-h-[70dvh] place-items-center py-16">
      <div className="w-full max-w-lg rounded-3xl border border-line bg-ink-800 p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-ink-900 text-lime-400">
          <content.icon className="size-7" />
        </span>
        <div className="mt-4"><Badge tone={content.tone}>{status}</Badge></div>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-bone">{content.title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{content.text}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {status === "active" && (
            <Link to="/member/dashboard" className={buttonStyles("primary", "md")}>Go to dashboard</Link>
          )}
          <Link to="/contact" className={buttonStyles("secondary", "md")}>Contact the gym</Link>
          <button onClick={() => void logout()} className={buttonStyles("ghost", "md")}>
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
