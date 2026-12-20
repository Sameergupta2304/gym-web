import {
  BadgeCheck, BellRing, CalendarCheck, Dumbbell, LayoutDashboard, Megaphone,
  Settings, ShoppingBasket, UserCog, UserRound, UsersRound, Wallet,
} from "lucide-react";

import type { NavGroup } from "@/components/layout/DashboardLayout";

export const ADMIN_NAV: NavGroup[] = [
  {
    items: [{ label: "Overview", to: "/admin/dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    label: "People",
    items: [
      { label: "Members", to: "/admin/members", icon: UsersRound },
      { label: "Staff", to: "/admin/staff", icon: UserCog },
      { label: "Trainers", to: "/admin/trainers", icon: UserRound },
    ],
  },
  {
    label: "Business",
    items: [
      { label: "Membership plans", to: "/admin/plans", icon: BadgeCheck },
      { label: "Payments", to: "/admin/payments", icon: Wallet },
      { label: "Attendance", to: "/admin/attendance", icon: CalendarCheck },
      { label: "Visitors", to: "/admin/visitors", icon: UsersRound },
    ],
  },
  {
    label: "Coaching",
    items: [
      { label: "Workout plans", to: "/admin/workouts", icon: Dumbbell },
      { label: "Diet plans", to: "/admin/diet", icon: ShoppingBasket },
    ],
  },
  {
    label: "Communication",
    items: [
      { label: "Announcements", to: "/admin/announcements", icon: Megaphone },
      { label: "Reminders", to: "/admin/reminders", icon: BellRing },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Gym settings", to: "/admin/settings", icon: Settings },
    ],
  },
];

export const TRAINER_NAV: NavGroup[] = [
  {
    label: "Coaching",
    items: [
      { label: "Workout plans", to: "/admin/workouts", icon: Dumbbell },
      { label: "Diet plans", to: "/admin/diet", icon: ShoppingBasket },
    ],
  },
];
