import { Menu, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { useAuth, homeForUser } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { useSiteSettings } from "@/lib/useSiteSettings";
import { Logo } from "@/components/ui/logo";
import { buttonStyles } from "@/components/ui/button";

const NAV = [
  { label: "Home", to: "/" },
  { label: "About", to: "/about" },
  { label: "Facilities", to: "/facilities" },
  { label: "Membership", to: "/membership" },
  { label: "Trainers", to: "/trainers" },
  { label: "Gallery", to: "/gallery" },
  { label: "Contact", to: "/contact" },
];

export function PublicLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();
  const { settings } = useSiteSettings();

  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);

  return (
    <div className="flex min-h-dvh flex-col bg-ink-900">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-ink-900/90 backdrop-blur-md">
        <div className="container-page flex h-16 items-center justify-between gap-4 sm:h-18">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                    isActive ? "text-lime-400" : "text-muted hover:text-bone",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            {user ? (
              <Link to={homeForUser(user)} className={buttonStyles("secondary", "sm")}>
                My dashboard
              </Link>
            ) : (
              <Link to="/login" className={buttonStyles("ghost", "sm")}>
                Sign in
              </Link>
            )}
            <Link to="/book-trial" className={buttonStyles("primary", "sm")}>
              Book a trial
            </Link>
          </div>
          <button
            className="grid size-11 place-items-center rounded-full border border-line text-bone lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-line bg-ink-900 lg:hidden">
            <nav className="container-page flex flex-col py-4" aria-label="Mobile">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    cn(
                      "rounded-xl px-3 py-3 text-base font-medium",
                      isActive ? "bg-ink-800 text-lime-400" : "text-muted hover:bg-ink-800 hover:text-bone",
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-4">
                <Link to={user ? homeForUser(user) : "/login"} className={buttonStyles("secondary", "md")}>
                  {user ? "Dashboard" : "Sign in"}
                </Link>
                <Link to="/book-trial" className={buttonStyles("primary", "md")}>
                  Book trial
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-ink-950">
        <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:py-16">
          <div className="space-y-4">
            <Logo />
            <p className="max-w-xs text-sm leading-relaxed text-muted">{settings.tagline || "Grow stronger. Every single day."}</p>
            {settings.phone && (
              <a href={`tel:${settings.phone}`} className="inline-flex items-center gap-2 text-sm text-bone hover:text-lime-400">
                <Phone className="size-4" /> {settings.phone}
              </a>
            )}
          </div>
          <div>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-bone">Explore</h3>
            <ul className="space-y-2.5 text-sm text-muted">
              {NAV.slice(1, 6).map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="hover:text-lime-400">{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-bone">Members</h3>
            <ul className="space-y-2.5 text-sm text-muted">
              <li><Link to="/book-trial" className="hover:text-lime-400">Book a trial</Link></li>
              <li><Link to="/visitor/booking-status" className="hover:text-lime-400">Booking status</Link></li>
              <li><Link to="/register" className="hover:text-lime-400">Create account</Link></li>
              <li><Link to="/login" className="hover:text-lime-400">Member sign in</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-bone">Visit</h3>
            <address className="space-y-2.5 text-sm not-italic text-muted">
              {settings.address ? <p className="whitespace-pre-line">{settings.address}</p> : <p className="text-muted/70">Address is configured by the gym administrator.</p>}
              {settings.email && <p><a href={`mailto:${settings.email}`} className="hover:text-lime-400">{settings.email}</a></p>}
              {settings.opening_hours && Object.keys(settings.opening_hours).length > 0 && (
                <ul className="space-y-1">
                  {Object.entries(settings.opening_hours).map(([day, hours]) => (
                    <li key={day} className="flex justify-between gap-3">
                      <span className="capitalize">{day}</span><span>{hours}</span>
                    </li>
                  ))}
                </ul>
              )}
            </address>
          </div>
        </div>
        <div className="border-t border-line/70">
          <div className="container-page flex flex-col items-center justify-between gap-3 py-5 text-xs text-muted sm:flex-row">
            <p>© {new Date().getFullYear()} {settings.gym_name}. All rights reserved.</p>
            <p className="flex items-center gap-4">
              <Link to="/contact" className="hover:text-bone">Privacy & contact</Link>
              <span className="text-line">•</span>
              <span>Built for discipline.</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
