# API Documentation

Interactive schema: `GET /api/schema/` and Swagger UI at `/api/docs/` when the backend is running.

## Conventions

- **Base URL:** `/api/v1/`
- **Format:** JSON. File uploads use `multipart/form-data`.
- **Auth:** `Authorization: Bearer <access_token>` for protected endpoints.
- **Errors:** DRF errors are normalized to:

```json
{ "detail": "Human readable message", "errors": { "field": ["Problem"] }, "status": 400 }
```

- **Pagination:** list endpoints return `{ "count", "next", "previous", "results" }` with `?page=` and `?page_size=` (max 100).
- **Filtering/search:** `?search=`, `?ordering=`, and per-endpoint filters listed below.
- **Throttles:** anonymous `60/min`, authenticated `1200/hour`, auth endpoints `10/min`, public writes `20/hour`, payments `30/hour` (configurable in settings).

Roles: `admin`, `receptionist`, `trainer`, `member`. Public endpoints need no token.

---

## Authentication - `/auth/`

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register/` | Public | Create a pending member account. Body: `full_name`, `email`, `phone`, `password`, `password_confirm`, optional `date_of_birth`, `gender`, `address`, emergency contacts, `accepted_terms: true`. |
| POST | `/auth/login/` | Public | `{ "identifier": "email-or-phone", "password": "..." }` → `{ access, refresh, user }`. Returns 401 for bad credentials, 403 for rejected/suspended accounts. |
| POST | `/auth/refresh/` | Public | `{ "refresh": "..." }` → rotated `{ access, refresh }`. |
| POST | `/auth/logout/` | Auth | Blacklists the supplied refresh token. |
| GET/PATCH | `/auth/me/` | Auth | Current user. PATCH allows `first_name`, `last_name`, `phone`. |
| POST | `/auth/change-password/` | Auth | `current_password`, `new_password`, `new_password_confirm`. |
| POST | `/auth/password-reset/` | Public | `{ email }`. Always returns a generic message. Emails a 30-minute link when the account exists. |
| POST | `/auth/password-reset-confirm/` | Public | `{ token, password, password_confirm }`. |

Access tokens last 30 minutes and refresh tokens 7 days by default (`JWT_ACCESS_MINUTES`, `JWT_REFRESH_DAYS`). Refresh tokens rotate and the old one is blacklisted.

---

## Public content

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health/` | Liveness probe. |
| GET | `/public/settings/` | Safe branding/contact subset of gym settings (never business rules or secrets). |
| GET | `/public/facilities/` | Active facilities. |
| GET | `/public/gallery/` | Active gallery images. |
| GET | `/public/testimonials/` | **Only** active, administrator-supplied testimonials. |
| GET | `/memberships/public/plans/` | Active membership plans with live prices. |
| GET | `/trainers/public/` | Active trainer profiles. |

### Visitor endpoints

| Method | Path | Description |
| --- | --- | --- |
| POST | `/visitors/public/trial-bookings/` | `full_name`, `phone`, `email?`, `preferred_date`, `time_slot`, `fitness_goal?`, `notes?`, `consent_contact: true`. Validates dates, slots, duplicates and consent. Returns an unguessable `reference`. |
| POST | `/visitors/public/booking-status/` | `{ reference, phone }` → minimal booking status. Wrong phone returns 404; private fields are never returned. |
| POST | `/visitors/public/enquiries/` | Contact form: `full_name`, `phone`, `email?`, `message`. |

---

## Member area

All endpoints require an **approved** member (`role=member`, `status=active`).

| Method | Path | Description |
| --- | --- | --- |
| GET/PATCH | `/members/me/` | Own profile. Editable: name, phone, DOB, gender, address, emergency contact, photo. |
| GET | `/members/me/overview/` | Dashboard summary: membership, attendance, latest payment, dues, next workout, announcements. |
| GET | `/memberships/me/` | Current/latest subscription, all subscriptions and history. |
| POST | `/memberships/subscribe/` | `{ plan_id }` → pending subscription (status is server-controlled). |
| GET | `/payments/me/` | Own payment history. |
| GET | `/payments/me/{id}/` | Own payment receipt (404 for others). |
| GET | `/payments/config/` | Gateway availability and publishable key id only. |
| POST | `/payments/create-order/` | `{ subscription_id }` → Razorpay order. 503 when not configured. |
| POST | `/payments/verify/` | `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`. Verified server-side. |
| GET | `/attendance/me/` | Recent visits, totals and monthly calendar. |
| GET | `/attendance/qr-token/` | Signed check-in token (90 days). |
| GET | `/workouts/me/` | Assigned plans (current + history). |
| GET | `/nutrition/me/` | Assigned diet plans (current + history). |
| GET | `/notifications/announcements/` | Active announcements for members/all. |
| GET | `/notifications/me/` | In-app notifications (paginated). |
| GET | `/notifications/me/unread-count/` | `{ unread }`. |
| POST | `/notifications/me/{id}/read/` | Mark one read. |
| POST | `/notifications/me/mark-all-read/` | Mark all read. |
| GET/PATCH | `/notifications/preferences/` | `in_app`, `email`, `whatsapp`, `marketing_consent`. |

---

## Administration

### Core & settings

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/admin/dashboard/` | Admin | Live cards, revenue by month, membership distribution, upcoming expiries, recent audit activity. |
| GET/PATCH | `/admin/settings/` | Admin | Full gym settings (branding, contact, hours, currency, timezone, rules JSON, payment/notification settings). |
| CRUD | `/admin/facilities/` | Admin | Facility records with image upload. |
| CRUD | `/admin/gallery/` | Admin | Gallery images. |
| CRUD | `/admin/testimonials/` | Admin | Testimonials (inactive by default). |

### People

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/members/` | Admin/Reception | Member directory. Filters: `status`, `membership_status`, `q`. Reception receives a limited serializer. |
| GET | `/members/{id}/` | Admin/Reception | Member detail. |
| POST | `/members/{id}/approve/` | Admin | Approve a pending registration. |
| POST | `/members/{id}/reject/` | Admin | `{ reason }`. |
| POST | `/members/{id}/suspend/` | Admin | `{ reason? }`. |
| POST | `/members/{id}/reactivate/` | Admin | Restore access. |
| PATCH | `/members/{id}/notes/` | Admin | Internal notes. |
| CRUD | `/accounts/staff/` | Admin | Staff accounts (admin/receptionist/trainer). |

### Memberships

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| CRUD | `/memberships/admin/plans/` | Admin | Plans: name, description, duration days/label, price, joining fee, benefits, conditions, active, order. |
| GET | `/memberships/admin/subscriptions/` | Admin | Subscriptions. Filters: `status`, `plan`; search member. |
| POST | `/memberships/admin/subscriptions/{id}/activate/` | Admin | Activate; rejects overlaps (optional `allow_overlap`). |
| POST | `/memberships/admin/subscriptions/{id}/suspend/` | Admin | |
| POST | `/memberships/admin/subscriptions/{id}/cancel/` | Admin | |
| POST | `/memberships/admin/subscriptions/{id}/extend/` | Admin | `{ days, note? }`. |
| POST | `/memberships/admin/subscriptions/{id}/renew/` | Admin | Creates a new subscription after the current period. |
| POST | `/memberships/admin/assign/` | Admin | `{ member_id, plan_id, start_date?, price?, activate?, notes? }`. |
| GET | `/memberships/lookup/?q=` | Admin/Reception | Membership validity by email, phone or name. |

### Payments

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/payments/admin/` | Admin | All payments. Filters: `status`, `method`, `date_from`, `date_to`, `search`. |
| GET | `/payments/admin/{id}/` | Admin | Payment detail. |
| GET | `/payments/admin/{id}/attempts/` | Admin | Gateway attempts. |
| POST | `/payments/admin/{id}/refund/` | Admin | `{ reason }` marks the payment refunded (never deletes it). |
| POST | `/payments/manual/` | Admin/Reception | Record cash/UPI/bank payment. Reception cannot activate memberships or refund. |
| GET | `/payments/member-lookup/?member_id=` | Admin/Reception | One member's payment status. |
| POST | `/payments/webhook/` | Razorpay | Signature-verified, idempotent gateway events. |

### Attendance

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/attendance/admin/` | Admin | Records. Filters: `date`, `date_from`, `date_to`, `member`, `q`, `source`. |
| GET | `/attendance/admin/export/` | Admin | CSV export with the same filters. |
| POST | `/attendance/admin/{id}/correct/` | Admin | `{ check_in?, check_out?, reason }` - audited. |
| POST | `/attendance/check-in/` | Admin/Reception | `{ member_id or query, override?, note? }`. Override is admin-only. |
| POST | `/attendance/check-out/` | Admin/Reception | `{ attendance_id }`. |
| POST | `/attendance/qr-check-in/` | Admin/Reception | `{ token }` - signed token, server-verified. |
| GET | `/attendance/today/` | Admin/Reception | Today's records and who is in the gym. |

### Visitors

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| CRUD | `/visitors/admin/bookings/` | Admin/Reception | Trial bookings. Search reference/name/phone. |
| POST | `.../{id}/confirm/`, `/cancel/`, `/complete/`, `/no-show/` | Admin/Reception | Status transitions. |
| POST | `.../{id}/convert/` | Admin | `{ email? }` → link or create a pending member without duplicating data. |
| CRUD | `/visitors/admin/walk-ins/` | Admin/Reception | Walk-in visits. |
| POST | `/visitors/admin/walk-ins/{id}/convert/` | Admin | Convert to member. |
| GET/PATCH | `/visitors/admin/enquiries/` | Admin/Reception | Enquiry follow-up. |
| GET | `/visitors/reception/today/` | Admin/Reception | Today's bookings, walk-ins and new enquiries. |

### Training

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| CRUD | `/trainers/admin/` | Admin | Trainer profiles with photo upload. |
| CRUD | `/workouts/admin/plans/` | Admin/Trainer | Workout plans with nested days and exercises. |
| CRUD | `/workouts/admin/assignments/` | Admin/Trainer | Assign plans to members. |
| CRUD | `/nutrition/admin/plans/` | Admin/Trainer | Diet plans with nested meals and food items. |
| CRUD | `/nutrition/admin/assignments/` | Admin/Trainer | Assign diet plans. |

### Communication

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| CRUD | `/notifications/admin/announcements/` | Admin | Title, message, audience, publish/expiry dates, active. |
| CRUD | `/notifications/admin/reminder-rules/` | Admin | Trigger, offset days, channels, templates, active. |
| POST | `/notifications/admin/reminder-rules/run-now/` | Admin | Runs the reminder engine immediately. |
| GET | `/notifications/admin/reminder-logs/` | Admin | Delivery log. |

---

## Reception

Reception accounts can call: `/reception/dashboard/`, `/visitors/reception/today/`, member search (`/members/`), membership lookup, attendance check-in/out/today/QR, manual payment recording, member payment lookup and visitor management. They cannot access `/admin/dashboard/`, `/admin/settings/`, `/payments/admin/`, staff management, plan CRUD, refunds or membership activation.

---

## Payment webhook

```
POST /payments/webhook/
X-Razorpay-Signature: <hmac sha256 of raw body using RAZORPAY_WEBHOOK_SECRET>
```

Handled events: `payment.captured`, `order.paid`, `payment.failed`. Behaviour:

- Invalid signature → `400`.
- Unknown/unrelated order → `200 {"status": "ignored"}` (prevents retries).
- Amount mismatch → `200 {"status": "amount_mismatch"}` and no state change.
- Duplicate events → no-op (row lock + already-success check).
- Success activates the linked membership exactly once and writes membership history.

## Status codes

`200` OK · `201` Created · `204` No content · `400` Validation · `401` Unauthenticated · `403` Permission denied · `404` Not found · `429` Throttled · `500` Server error · `502` Gateway error · `503` Integration not configured.
