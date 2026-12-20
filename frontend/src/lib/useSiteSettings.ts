import { useQuery } from "@tanstack/react-query";

import { api } from "./api";
import type { GymSettings } from "./types";

export const DEFAULT_SETTINGS: GymSettings = {
  gym_name: "GROW UP",
  tagline: "GROW STRONGER. EVERY SINGLE DAY.",
  logo_url: null,
  address: "",
  phone: "",
  whatsapp_number: "",
  email: "",
  map_url: "",
  opening_hours: {},
  social_links: {},
  currency: "INR",
  timezone: "Asia/Kolkata",
  trial_booking_rules: {},
  payment_settings: { online_enabled: false, manual_methods: [], gateway: "razorpay" },
};

export function useSiteSettings() {
  const query = useQuery({
    queryKey: ["public-settings"],
    queryFn: () => api.get<GymSettings>("/public/settings/", { auth: false }),
    staleTime: 5 * 60_000,
  });
  return { settings: query.data ?? DEFAULT_SETTINGS, isLoading: query.isLoading };
}
