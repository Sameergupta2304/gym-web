import { Suspense, lazy, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ProtectedRoute, PublicOnlyRoute } from "@/components/layout/guards";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { LoadingBlock } from "@/components/ui/feedback";
import { useAuth } from "@/lib/auth";
import { ADMIN_NAV, TRAINER_NAV } from "@/features/admin/nav";
import { MEMBER_NAV } from "@/features/member/nav";
import { RECEPTION_NAV } from "@/features/reception/nav";

const HomePage = lazy(() => import("@/features/public/HomePage"));
const AboutPage = lazy(() => import("@/features/public/AboutPage"));
const FacilitiesPage = lazy(() => import("@/features/public/FacilitiesPage"));
const MembershipPage = lazy(() => import("@/features/public/MembershipPage"));
const TrainersPage = lazy(() => import("@/features/public/TrainersPage"));
const GalleryPage = lazy(() => import("@/features/public/GalleryPage"));
const ContactPage = lazy(() => import("@/features/public/ContactPage"));
const BookTrialPage = lazy(() => import("@/features/public/BookTrialPage"));
const BookingStatusPage = lazy(() => import("@/features/public/BookingStatusPage"));
const RegisterPage = lazy(() => import("@/features/public/RegisterPage"));
const LoginPage = lazy(() => import("@/features/public/LoginPage"));
const ForgotPasswordPage = lazy(() => import("@/features/public/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/features/public/ResetPasswordPage"));
const PendingPage = lazy(() => import("@/features/public/PendingPage"));
const NotFoundPage = lazy(() => import("@/features/public/NotFoundPage"));

const MemberDashboard = lazy(() => import("@/features/member/MemberDashboard"));
const MemberProfilePage = lazy(() => import("@/features/member/MemberProfilePage"));
const MemberMembershipPage = lazy(() => import("@/features/member/MemberMembershipPage"));
const MemberPaymentsPage = lazy(() => import("@/features/member/MemberPaymentsPage"));
const MemberAttendancePage = lazy(() => import("@/features/member/MemberAttendancePage"));
const MemberWorkoutsPage = lazy(() => import("@/features/member/MemberWorkoutsPage"));
const MemberDietPage = lazy(() => import("@/features/member/MemberDietPage"));
const MemberAnnouncementsPage = lazy(() => import("@/features/member/MemberAnnouncementsPage"));
const MemberSettingsPage = lazy(() => import("@/features/member/MemberSettingsPage"));

const AdminDashboard = lazy(() => import("@/features/admin/AdminDashboard"));
const AdminMembersPage = lazy(() => import("@/features/admin/AdminMembersPage"));
const AdminPlansPage = lazy(() => import("@/features/admin/AdminPlansPage"));
const AdminPaymentsPage = lazy(() => import("@/features/admin/AdminPaymentsPage"));
const AdminAttendancePage = lazy(() => import("@/features/admin/AdminAttendancePage"));
const AdminVisitorsPage = lazy(() => import("@/features/admin/AdminVisitorsPage"));
const AdminTrainersPage = lazy(() => import("@/features/admin/AdminTrainersPage"));
const AdminWorkoutsPage = lazy(() => import("@/features/admin/AdminWorkoutsPage"));
const AdminDietPage = lazy(() => import("@/features/admin/AdminDietPage"));
const AdminAnnouncementsPage = lazy(() => import("@/features/admin/AdminAnnouncementsPage"));
const AdminRemindersPage = lazy(() => import("@/features/admin/AdminRemindersPage"));
const AdminStaffPage = lazy(() => import("@/features/admin/AdminStaffPage"));
const AdminSettingsPage = lazy(() => import("@/features/admin/AdminSettingsPage"));

const ReceptionDashboard = lazy(() => import("@/features/reception/ReceptionDashboard"));
const ReceptionCheckInPage = lazy(() => import("@/features/reception/ReceptionCheckInPage"));
const ReceptionMembersPage = lazy(() => import("@/features/reception/ReceptionMembersPage"));

function AdminLayout() {
  const { user } = useAuth();
  const isTrainer = user?.role === "trainer";
  return (
    <DashboardLayout nav={isTrainer ? TRAINER_NAV : ADMIN_NAV} title={isTrainer ? "Trainer" : "Admin"} />
  );
}

function AdminOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== "admin") return <Navigate to="/admin/workouts" replace />;
  return <>{children}</>;
}

function PageFallback() {
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <LoadingBlock label="Loading" />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/facilities" element={<FacilitiesPage />} />
          <Route path="/membership" element={<MembershipPage />} />
          <Route path="/trainers" element={<TrainersPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/book-trial" element={<BookTrialPage />} />
          <Route path="/visitor/booking-status" element={<BookingStatusPage />} />
          <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />
          <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/pending"
            element={
              <ProtectedRoute allowPendingMember>
                <PendingPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route
          element={
            <ProtectedRoute roles={["member"]}>
              <DashboardLayout nav={MEMBER_NAV} title="Member" showNotifications />
            </ProtectedRoute>
          }
        >
          <Route path="/member" element={<Navigate to="/member/dashboard" replace />} />
          <Route path="/member/dashboard" element={<MemberDashboard />} />
          <Route path="/member/profile" element={<MemberProfilePage />} />
          <Route path="/member/membership" element={<MemberMembershipPage />} />
          <Route path="/member/payments" element={<MemberPaymentsPage />} />
          <Route path="/member/attendance" element={<MemberAttendancePage />} />
          <Route path="/member/workouts" element={<MemberWorkoutsPage />} />
          <Route path="/member/diet" element={<MemberDietPage />} />
          <Route path="/member/announcements" element={<MemberAnnouncementsPage />} />
          <Route path="/member/settings" element={<MemberSettingsPage />} />
        </Route>

        <Route
          element={
            <ProtectedRoute roles={["admin", "trainer"]}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<AdminOnly><AdminDashboard /></AdminOnly>} />
          <Route path="/admin/members" element={<AdminOnly><AdminMembersPage /></AdminOnly>} />
          <Route path="/admin/plans" element={<AdminOnly><AdminPlansPage /></AdminOnly>} />
          <Route path="/admin/payments" element={<AdminOnly><AdminPaymentsPage /></AdminOnly>} />
          <Route path="/admin/attendance" element={<AdminOnly><AdminAttendancePage /></AdminOnly>} />
          <Route path="/admin/visitors" element={<AdminOnly><AdminVisitorsPage /></AdminOnly>} />
          <Route path="/admin/trainers" element={<AdminOnly><AdminTrainersPage /></AdminOnly>} />
          <Route path="/admin/workouts" element={<AdminWorkoutsPage />} />
          <Route path="/admin/diet" element={<AdminDietPage />} />
          <Route path="/admin/announcements" element={<AdminOnly><AdminAnnouncementsPage /></AdminOnly>} />
          <Route path="/admin/reminders" element={<AdminOnly><AdminRemindersPage /></AdminOnly>} />
          <Route path="/admin/staff" element={<AdminOnly><AdminStaffPage /></AdminOnly>} />
          <Route path="/admin/settings" element={<AdminOnly><AdminSettingsPage /></AdminOnly>} />
        </Route>

        <Route
          element={
            <ProtectedRoute roles={["receptionist"]}>
              <DashboardLayout nav={RECEPTION_NAV} title="Front desk" />
            </ProtectedRoute>
          }
        >
          <Route path="/reception" element={<Navigate to="/reception/dashboard" replace />} />
          <Route path="/reception/dashboard" element={<ReceptionDashboard />} />
          <Route path="/reception/check-in" element={<ReceptionCheckInPage />} />
          <Route path="/reception/members" element={<ReceptionMembersPage />} />
          <Route path="/reception/visitors" element={<AdminVisitorsPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
