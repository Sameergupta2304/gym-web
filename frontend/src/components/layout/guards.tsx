import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { homeForUser, useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { LoadingBlock } from "@/components/ui/feedback";

export function ProtectedRoute({
  children,
  roles,
  allowPendingMember = false,
}: {
  children: ReactNode;
  roles?: Role[];
  allowPendingMember?: boolean;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-ink-900">
        <LoadingBlock label="Checking your session" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homeForUser(user)} replace />;
  }
  if (
    user.role === "member" &&
    user.status !== "active" &&
    !allowPendingMember &&
    !location.pathname.startsWith("/pending")
  ) {
    return <Navigate to="/pending" replace />;
  }
  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock />;
  if (user) return <Navigate to={homeForUser(user)} replace />;
  return <>{children}</>;
}
