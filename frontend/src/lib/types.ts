export type Role = "admin" | "receptionist" | "trainer" | "member";
export type AccountStatus = "pending" | "active" | "suspended" | "rejected";

export interface User {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: Role;
  status: AccountStatus;
  member_profile?: MemberProfile | null;
  trainer_profile?: Trainer | null;
  date_joined?: string;
  last_login?: string | null;
}

export interface MemberProfile {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  full_name: string;
  date_of_birth?: string | null;
  gender?: string;
  address?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  profile_photo_url?: string | null;
  account_status: AccountStatus;
  approved_at?: string | null;
  created_at?: string;
}

export interface GymSettings {
  gym_name: string;
  tagline: string;
  logo_url: string | null;
  address: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  map_url: string;
  opening_hours: Record<string, string>;
  social_links: Record<string, string>;
  currency: string;
  timezone: string;
  trial_booking_rules: Record<string, unknown>;
  payment_settings: {
    online_enabled: boolean;
    manual_methods: string[];
    gateway: string;
  };
}

export interface MembershipPlan {
  id: number;
  name: string;
  description: string;
  duration_days: number;
  duration_label?: string;
  display_duration: string;
  price: string;
  joining_fee: string;
  benefits: string[];
  conditions: string;
  is_active?: boolean;
  display_order?: number;
}

export interface Subscription {
  id: number;
  plan: number;
  plan_name: string;
  benefits?: string[];
  status: "pending" | "active" | "expired" | "suspended" | "cancelled";
  start_date: string;
  end_date: string;
  price_snapshot: string;
  duration_days_snapshot: number;
  days_remaining?: number;
  payment_status?: string;
  activated_at?: string | null;
  created_at: string;
}

export interface Payment {
  id: number;
  invoice_number: string;
  amount: string;
  currency: string;
  method: string;
  status: "pending" | "success" | "failed" | "refunded";
  transaction_reference: string;
  plan_name?: string;
  member_name?: string;
  member_email?: string;
  paid_at: string | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: number;
  member?: number;
  member_name?: string;
  member_email?: string;
  check_in: string;
  check_out: string | null;
  source: string;
  notes?: string;
  duration_minutes?: number | null;
}

export interface Exercise {
  id?: number;
  name: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  notes: string;
  order: number;
}

export interface WorkoutDay {
  id?: number;
  day_number: number;
  label: string;
  notes: string;
  exercises: Exercise[];
}

export interface WorkoutPlan {
  id: number;
  name: string;
  description: string;
  trainer: number | null;
  trainer_name?: string;
  is_template: boolean;
  is_active: boolean;
  days: WorkoutDay[];
  created_at?: string;
}

export interface FoodItem {
  id?: number;
  name: string;
  portion: string;
  notes: string;
  order: number;
}

export interface Meal {
  id?: number;
  name: string;
  time: string;
  notes: string;
  order: number;
  items: FoodItem[];
}

export interface DietPlan {
  id: number;
  name: string;
  description: string;
  notes: string;
  is_template: boolean;
  is_active: boolean;
  meals: Meal[];
  created_at?: string;
}

export interface Trainer {
  id: number;
  user?: number | null;
  full_name: string;
  slug: string;
  bio: string;
  specialties: string[];
  photo?: string;
  photo_url: string | null;
  is_active: boolean;
  display_order: number;
}

export interface Facility {
  id: number;
  name: string;
  description: string;
  image_url: string | null;
  icon: string;
  display_order: number;
  is_active: boolean;
}

export interface GalleryImage {
  id: number;
  image_url: string;
  caption: string;
  display_order: number;
  is_active: boolean;
}

export interface VisitorBooking {
  id: number;
  reference: string;
  full_name: string;
  phone: string;
  email: string;
  preferred_date: string;
  time_slot: string;
  fitness_goal: string;
  notes: string;
  consent_contact: boolean;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  source: string;
  admin_notes: string;
  handled_by_name?: string;
  converted_member?: number | null;
  created_at: string;
}

export interface WalkIn {
  id: number;
  full_name: string;
  phone: string;
  visit_date: string;
  purpose: string;
  enquiry_notes: string;
  assigned_staff: number | null;
  assigned_staff_name?: string;
  follow_up_status: string;
  converted_member?: number | null;
  created_at: string;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  audience: string;
  publish_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_by_name?: string;
  created_at: string;
}

export interface Notification {
  id: number;
  channel: string;
  title: string;
  message: string;
  status: string;
  read_at: string | null;
  related_type: string;
  related_id: string;
  created_at: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
