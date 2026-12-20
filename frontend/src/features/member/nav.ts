import {
  Apple, Bell, CalendarCheck, CreditCard, Dumbbell, LayoutDashboard, ReceiptText,
  Settings, UserRound,
} from "lucide-react";

import type { NavGroup } from "@/components/layout/DashboardLayout";

export const MEMBER_NAV: NavGroup[] = [
  {
    items: [{ label: "Dashboard", to: "/member/dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    label: "Training",
    items: [
      { label: "Workouts", to: "/member/workouts", icon: Dumbbell },
      { label: "Diet", to: "/member/diet", icon: Apple },
      { label: "Attendance", to: "/member/attendance", icon: CalendarCheck },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Membership", to: "/member/membership", icon: CreditCard },
      { label: "Payments", to: "/member/payments", icon: ReceiptText },
      { label: "Announcements", to: "/member/announcements", icon: Bell },
      { label: "Profile", to: "/member/profile", icon: UserRound },
      { label: "Settings", to: "/member/settings", icon: Settings },
    ],
  },
];
