import { Link } from "react-router-dom";

import { buttonStyles } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function NotFoundPage() {
  return (
    <div className="container-page grid min-h-[75dvh] place-items-center py-16 text-center">
      <div>
        <Logo className="justify-center" />
        <p className="mt-8 font-display text-[clamp(4rem,18vw,10rem)] font-extrabold leading-none text-line">404</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-bone">This rep doesn't exist.</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
          The page you were looking for moved or never existed.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link to="/" className={buttonStyles("primary", "md")}>Back home</Link>
          <Link to="/contact" className={buttonStyles("secondary", "md")}>Contact us</Link>
        </div>
      </div>
    </div>
  );
}
