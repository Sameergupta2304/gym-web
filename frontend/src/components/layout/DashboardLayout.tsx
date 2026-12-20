import { Bell, LogOut, Menu, X, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn, titleCase } from "@/lib/utils";
import { Avatar } from "@/components/ui/feedback";
import { Logo } from "@/components/ui/logo";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

export function DashboardLayout({
  nav,
  title,
  showNotifications = false,
}: {
  nav: NavGroup[];
  title: string;
  showNotifications?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const { data: unread } = useQuery({
    queryKey: ["unread-notifications"],
    queryFn: () => api.get<{ unread: number }>("/notifications/me/unread-count/"),
    enabled: showNotifications && user?.role === "member",
    refetchInterval: 60_000,
  });

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-line/70 px-5">
        <Logo />
        <button
          className="grid size-9 place-items-center rounded-full text-muted hover:bg-ink-800 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close navigation"
        >
          <X className="size-4" />
        </button>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Dashboard">
        {nav.map((group, index) => (
          <div key={group.label || index}>
            {group.label && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted/70">
                {group.label}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-lime-400/10 text-lime-300"
                          : "text-muted hover:bg-ink-800 hover:text-bone",
                      )
                    }
                  >
                    <item.icon className="size-[18px] shrink-0" aria-hidden />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-line/70 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-ink-800 p-3">
          <Avatar name={user?.full_name || user?.email || "User"} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-bone">{user?.full_name || user?.email}</p>
            <p className="text-[11px] capitalize text-muted">{titleCase(user?.role || "")}</p>
          </div>
          <button
            onClick={() => void logout()}
            className="grid size-9 place-items-center rounded-full text-muted hover:bg-ink-700 hover:text-red-300"
            aria-label="Sign out"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-ink-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-ink-950 lg:block">
        {navContent}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} aria-hidden />
          <aside className="relative h-full w-[85%] max-w-xs border-r border-line bg-ink-950">
            {navContent}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-ink-900/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="grid size-11 place-items-center rounded-full border border-line text-bone lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold uppercase tracking-[0.14em] text-lime-400">
                {title}
              </p>
              <p className="hidden truncate text-xs text-muted sm:block">
                {user?.full_name || user?.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {showNotifications && (
              <NavLink
                to="/member/announcements"
                className="relative grid size-11 place-items-center rounded-full border border-line text-muted hover:text-bone"
                aria-label="Announcements and notifications"
              >
                <Bell className="size-4" />
                {!!unread?.unread && (
                  <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-lime-400 px-1 text-[10px] font-bold text-ink-900">
                    {unread.unread > 9 ? "9+" : unread.unread}
                  </span>
                )}
              </NavLink>
            )}
            <span className="hidden rounded-full border border-line px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted sm:inline-flex">
              {titleCase(user?.role || "")}
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
