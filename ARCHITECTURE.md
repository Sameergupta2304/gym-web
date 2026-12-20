# Architecture

## Overview

GROW UP is a modular monolith: one Django API (`backend/`) serving one React SPA (`frontend/`). There are no microservices. Each Django app owns one business capability and shares the same database and deployment.

```
Browser (React SPA, mobile-first)
   │  fetch JSON / JWT Bearer
   ▼
Django REST Framework  /api/v1/
   ├── accounts        User identity, roles, statuses, staff accounts
   ├── members         MemberProfile, approval workflow, member overview
   ├── memberships     MembershipPlan, MemberSubscription, MembershipHistory
   ├── payments        Payment, PaymentAttempt, Razorpay adapter + webhooks
   ├── attendance      Attendance records, manual + signed QR check-in
   ├── visitors        Trial bookings, enquiries, walk-in visits
   ├── trainers        TrainerProfile
   ├── workouts        WorkoutPlan → WorkoutDay → Exercise, assignments
   ├── nutrition       DietPlan → Meal → FoodItem, assignments
   ├── notifications   Announcements, Notification, preferences, reminder rules/logs
   └── core            GymSettings singleton, facilities, gallery, testimonials,
                        audit log, one-time tokens, dashboards
   │
   ├──────────────► PostgreSQL (production) / SQLite (local)
   ├──────────────► Razorpay (orders, verification, webhooks)
   ├──────────────► WhatsApp Cloud API (optional notifications)
   └──────────────► SMTP email
```

## Identity and access

`accounts.User` extends `AbstractUser` with email as the login field and two business fields:

- `role`: `admin`, `receptionist`, `trainer`, `member`
- `status`: `pending`, `active`, `suspended`, `rejected`

Permissions are enforced server-side with DRF permission classes (`apps/core/permissions.py`):

| Permission | Allowed |
| --- | --- |
| `IsAdmin` | admin role or superuser |
| `IsReceptionOrAdmin` | admin, receptionist |
| `IsTrainerOrAdmin` | admin, trainer |
| `IsMember` | member role **and** `status == active` |

Pending members can authenticate and read their own account status but cannot reach member features. Suspended/rejected accounts are deactivated and receive a generic 403 at login. Frontend guards are a UX layer only; the API is the authority.

JWT access tokens are short-lived (30 min default); refresh tokens rotate and are blacklisted on rotation/logout.

## Data model summary

- **Core:** `GymSettings` (singleton), `Facility`, `GalleryImage`, `Testimonial` (inactive by default), `AuditLog`, `OneTimeToken`.
- **Members:** `MemberProfile` (1:1 user), approval metadata, internal notes never exposed to members.
- **Memberships:** plans with price/duration/benefits; subscriptions snapshot plan name, price and duration so later plan edits never rewrite history; `MembershipHistory` records every transition.
- **Payments:** `Payment` (invoice number, amount, method, status, gateway reference, recorder) and `PaymentAttempt` (gateway order/payment ids, status, raw response). Deletion is disabled in Django admin; refunds are recorded as a status change, not deletion.
- **Attendance:** check-in/out timestamps, source (`manual`/`qr`), recording staff.
- **Visitors:** bookings with unguessable references, enquiries, walk-ins with conversion links to member profiles.
- **Training:** nested workout/diet plans and dated assignments.
- **Notifications:** announcements, per-user notifications with channel/status, preferences, reminder rules, and deduplicated reminder logs.

## Membership lifecycle

```
plan configured → member requests plan (pending) → payment (manual or Razorpay)
   → admin activates / payment verified → active → expiry job → expired
                                      ↘ suspended / cancelled
```

- Server computes end dates from the plan duration; clients cannot set status.
- Activation refuses overlapping active subscriptions unless an admin explicitly allows it.
- Renewals create a new subscription with a future start date instead of mutating the old one.
- `expire_overdue_subscriptions()` runs from the reminder job and admin dashboard reads.

## Payment flow (Razorpay)

1. Member requests a plan; a pending subscription exists.
2. `POST /payments/create-order/` validates ownership and amount, creates a `Payment` + Razorpay order server-side.
3. Checkout completes in the browser.
4. `POST /payments/verify/` verifies the HMAC signature, re-fetches the payment from Razorpay, checks status and amount.
5. `finalize_payment()` locks the row, marks success once, activates membership if possible.
6. Webhooks (`payment.captured`, `order.paid`, `payment.failed`) verify the webhook signature and call the same idempotent finalizer.

Duplicate frontend submissions, duplicated webhooks and delayed events therefore cannot double-activate a membership or duplicate history.

## Reminders

`ReminderRule` rows configure trigger (before expiry, expired, before due, overdue), offset days, channels and templates. `manage.py send_reminders` evaluates rules and writes a `ReminderLog` with a unique dedupe key per rule/member/subscription/payment/channel before delivery. Re-running is safe. Schedule it with Render Cron or Windows Task Scheduler; Celery is not required.

## Frontend architecture

- React Router route tree with role-guarded layout routes; each feature page is lazy-loaded via `React.lazy` (Vite emits per-page chunks).
- TanStack Query owns server state; React Hook Form + Zod own forms.
- `lib/api.ts` is the single fetch client: Bearer token, one automatic refresh-and-retry on 401, then a global logout event.
- Auth context restores the session from the refresh token on load and caches the current user.
- Shared design tokens live in `src/index.css` via Tailwind v4 `@theme`.

## Design system

Charcoal surfaces (`#111315`, `#191D1A`), electric lime accents (`#C6F36B`), off-white text (`#F5F5F0`), muted grey (`#A0A59F`) and border `#303630`. Manrope for display, Inter for body. Components: buttons, fields, badges, stat cards, data tables with mobile card fallback, modals, tabs, empty/error states.

## Mobile-first strategy

Layouts start at 320px: public navigation collapses to a drawer, dashboard sidebars become off-canvas, metric grids go 2-up, and `DataTable` renders labelled cards below `md`. Touch targets are at least 44px in primary actions. No fixed widths or horizontal overflow are used.

## Key decisions

1. **SQLite locally, PostgreSQL in production.** Keeps Windows onboarding instant while production uses `DATABASE_URL`.
2. **Modular monolith.** One deployable backend; app boundaries keep the domain clean.
3. **Snapshot financial/membership fields.** History stays truthful after plan edits.
4. **Idempotent payment finalization.** Shared by verify endpoint and webhook.
5. **No fake content.** Plans, trainers, facilities, gallery and testimonials are database-driven and empty until the gym supplies real content.
6. **No Celery by default.** A management command plus platform cron is simpler and sufficient at this scale.
