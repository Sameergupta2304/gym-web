# Security

This document describes what is implemented, the reasoning behind the trade-offs, and what remains for a production deployment.

## Implemented controls

### Authentication

- Django's password hashing (PBKDF2 by default with a strong iteration count) through `set_password`.
- Password validators enforced on registration, reset and change (minimum 8 characters, common-password and numeric checks).
- JWT access tokens (30 min) with rotating, blacklisted refresh tokens (7 days).
- Login accepts email or phone through a custom backend; failures return the same generic message and run the password hasher to reduce timing differences.
- Pending accounts may sign in only to see their status. Rejected/suspended accounts are deactivated and refused.
- Password reset uses a single-use UUID token with a 30-minute expiry; responses are identical whether or not the account exists (no account enumeration).
- Login, registration and password-reset endpoints are rate limited.

### Authorization

- Every endpoint declares a DRF permission class. Member features require `role=member` **and** `status=active`.
- Object-level isolation: member endpoints always filter by `request.user.member_profile`; fetching another member's payment returns 404.
- Reception cannot reach admin settings, financial reports, plan CRUD, staff management, refunds or membership activation. Trainers can only manage workout/diet content.
- Frontend route guards are convenience only; the API enforces everything.

### Data protection

- Passwords and secrets are never serialized. `MeSerializer` exposes only safe fields.
- Member internal notes are excluded from member-facing serializers.
- Public settings expose a safe subset; business rules and full settings require admin.
- Public booking lookup needs both the unguessable reference and the phone number, and returns a minimal object.
- QR check-in uses `django.core.signing` (server-side secret) with a 90-day maximum age; invalid or expired tokens are rejected and duplicate check-ins are blocked.
- Uploaded images are handled by Django's `ImageField` (Pillow validates they are images). Configure a file-size limit at the proxy for production.
- Media/static separation; authenticated dashboards are excluded from `robots.txt`.

### Web and transport

- `SECRET_KEY` and all integration credentials come from environment variables. No secrets are committed.
- CORS is restricted to configured origins; CSRF trusted origins are explicit.
- In production (`DEBUG=False`): SSL redirect, secure cookies, HSTS (1 year, subdomains, preload), `X-Frame-Options: DENY`, nosniff and same-origin referrer policy.
- ORM-only database access (no raw SQL with user input), so SQL injection is mitigated.
- React escapes output by default; no `dangerouslySetInnerHTML` is used.
- Generic error envelopes never include stack traces or internal details.

### Auditing

- `AuditLog` records administrative actions: approvals, suspensions, membership assignment/activation/extension, attendance corrections, manual payments, refunds, announcement creation, staff changes.
- Payments are never deleted from the admin (deletion disabled); refunds are status changes with a reason.
- Membership transitions are preserved in `MembershipHistory`; plan name/price/duration are snapshotted on subscriptions.

### Financial integrity

- Payment success is finalized inside a transaction with `select_for_update`, exactly once.
- Frontend success messages are not trusted: the signature is verified and the payment is re-fetched from Razorpay with amount/status checks.
- Webhooks verify HMAC-SHA256 over the raw body before parsing; duplicates are no-ops.
- Amounts are `Decimal`, validated positive by a database constraint.

### Rate limiting

DRF throttling is enabled globally: `60/min` anonymous, `1200/hour` authenticated, `10/min` auth endpoints, `20/hour` public writes, `30/hour` payments. Production should use Redis-backed caching for shared counters across workers.

## Trade-offs you should know

1. **Refresh token storage.** The SPA keeps the access token in memory and the refresh token in `localStorage`. This is common for JWT SPAs but is readable by JavaScript if an XSS exists. A stricter design stores the refresh token in an HttpOnly, Secure, SameSite cookie with CSRF protection. The API already accepts the refresh token in the request body, so this can be migrated without touching business logic. Treat it as a hardening step for high-risk deployments.
2. **SQLite locally.** Development only; PostgreSQL is used in production.
3. **No MFA.** Not implemented. Recommended for administrator accounts in production.
4. **Media storage.** Local filesystem by default. Use Cloudinary (or S3) in production so uploads survive redeploys.

## Production checklist

- [ ] Never deploy the development `admin` / `GrowUp@2026!` credentials. Delete or rotate that account on any shared or production database.
- [ ] `DJANGO_DEBUG=False`, a long random `DJANGO_SECRET_KEY`, correct `ALLOWED_HOSTS`.
- [ ] HTTPS only, HSTS enabled, frontend and API on trusted domains.
- [ ] PostgreSQL with automated backups and restricted credentials.
- [ ] CORS/CSRF origins limited to the real frontend domain.
- [ ] Razorpay live keys only in the server environment; webhook secret configured and tested.
- [ ] WhatsApp token stored server-side; approved templates only.
- [ ] Cloudinary or equivalent media storage.
- [ ] Redis cache for throttling in multi-worker deployments.
- [ ] Regular `python manage.py check --deploy` runs.
- [ ] Backups tested, audit logs retained, administrator accounts reviewed.
- [ ] Consider MFA and HttpOnly refresh cookies for administrators.

## Reporting a vulnerability

Contact the gym administrator or the maintainer privately with reproduction steps. Do not open a public issue containing personal data or exploit details.

## What is never logged

Passwords, access/refresh tokens, Razorpay secrets, webhook signatures and unnecessary personal data. Gateway errors are logged by class/status only.
