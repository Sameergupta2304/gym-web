import {
  CalendarCheck, ClipboardList, LayoutDashboard, Search, UserPlus, UsersRound,
} from "lucide-react";

import type { NavGroup } from "@/components/layout/DashboardLayout";

export const RECEPTION_NAV: NavGroup[] = [
  {
    items: [{ label: "Overview", to: "/reception/dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    label: "Front desk",
    items: [
      { label: "Check-in", to: "/reception/check-in", icon: CalendarCheck },
      { label: "Member search", to: "/reception/members", icon: Search },
      { label: "Visitors & bookings", to: "/reception/visitors", icon: ClipboardList },
    ],
  },
  {
    label: "Shortcuts",
    items: [
      { label: "Register walk-in", to: "/reception/visitors", icon: UserPlus },
      { label: "All members", to: "/reception/members", icon: UsersRound },
    ],
  },
];
