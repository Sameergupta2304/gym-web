# GROW UP

**Grow stronger. Every single day.**

A production-oriented gym management and fitness platform: public marketing site, visitor trial booking, member portal, front-desk console and administrator dashboard, backed by Django REST Framework.

---

## What is included

| Area | Status |
| --- | --- |
| Premium public website (home, about, facilities, membership, trainers, gallery, contact) | Working |
| Trial booking + secure booking status lookup | Working |
| Public member registration with admin approval | Working |
| JWT authentication, roles and server-side permissions | Working |
| Member dashboard (membership, payments, attendance, workouts, diet, announcements, profile, settings) | Working |
| Admin dashboard (members, staff, plans, payments, attendance, visitors, trainers, workout/diet builders, announcements, reminders, settings) | Working |
| Reception console (check-in/out, QR token check-in, member lookup, manual payments, visitors) | Working |
| Membership lifecycle + history + overlap prevention | Working |
| Manual payments and auditable financial records | Working |
| Razorpay order creation / signature verification / idempotent webhooks | Implemented; requires Razorpay credentials to transact |
| WhatsApp click-to-chat | Working when a WhatsApp number is configured |
| WhatsApp Cloud API notifications | Implemented; requires Meta Business credentials and approved templates |
| Automated reminders | Working via `manage.py send_reminders` (schedule with cron/Task Scheduler) |
| QR check-in | Signed tokens verified server-side (code-based UI) |
| Automated tests | 46 backend tests, 9 frontend tests |
| Responsive / mobile-first layouts | Yes (drawer nav, stacked cards, card-based tables) |

Nothing pretends to be configured that is not. Online payments and automated WhatsApp messages only work with real credentials and successful testing.

---

## Tech stack

- **Frontend:** React 19, Vite 6, TypeScript, Tailwind CSS v4, React Router 7, TanStack Query, React Hook Form, Zod, Recharts, Lucide, Framer Motion.
- **Backend:** Python 3.14, Django 6.1, Django REST Framework, SimpleJWT, drf-spectacular.
- **Database:** SQLite for local development; PostgreSQL in production via `DATABASE_URL`.
- **Integrations:** Razorpay, WhatsApp Business Cloud API, SMTP email, optional Cloudinary media.

---

## Repository layout

```
gym-web-template/
├── backend/                 Django API
│   ├── config/              settings, urls, wsgi/asgi
│   ├── apps/
│   │   ├── accounts/        User model, auth, staff accounts
│   │   ├── members/         Member profiles, approval, member overview
│   │   ├── memberships/     Plans, subscriptions, lifecycle, history
│   │   ├── payments/        Payments, Razorpay, webhooks, invoices
│   │   ├── attendance/       Check-in/out, QR tokens, corrections
│   │   ├── visitors/        Trial bookings, enquiries, walk-ins
│   │   ├── trainers/        Trainer profiles
│   │   ├── workouts/        Workout plans and assignments
│   │   ├── nutrition/       Diet plans and assignments
│   │   ├── notifications/   Announcements, notifications, reminders
│   │   └── core/            Settings singleton, facilities, gallery, audit
│   ├── manage.py
│   └── .env.example
├── frontend/                React app
│   ├── src/features/        public, member, admin, reception
│   ├── src/components/      UI + layouts
│   ├── src/lib/             API client, auth, types, utilities
│   └── .env.example
├── README.md
├── ARCHITECTURE.md
├── DEPLOYMENT.md
├── API_DOCUMENTATION.md
├── SECURITY.md
└── IMPLEMENTATION_PROGRESS.md
```

---

## Local setup (Windows PowerShell)

**Prerequisites:** Python 3.12+ (tested on 3.14), Node.js 20+ and npm. PostgreSQL is optional locally.

```powershell
# From the repository root
python -m venv .venv
.\.venv\Scripts\Activate.ps1

pip install -r backend\requirements.txt

Copy-Item backend\.env.example backend\.env
# Edit backend\.env if you want to change anything. Defaults work out of the box.

cd backend
python manage.py migrate
python manage.py seed_demo_data --demo   # local admin + demo content (see DEVELOPMENT.md)
# or create your own admin:
# python manage.py createsuperuser
cd ..

# In a second terminal
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open **http://localhost:5173** for the website and **http://127.0.0.1:8000/api/docs/** for the API explorer. Start the backend in its own terminal:

```powershell
cd backend
..\.venv\Scripts\python.exe manage.py runserver
```

Both servers must be running: Vite proxies `/api` and `/media` to `127.0.0.1:8000`.

### First run checklist

1. Sign in at `/login` with the seeded development admin (`admin` / `GrowUp@2026!`) or your own superuser. These credentials are for local development only - see DEVELOPMENT.md.
2. Open **Admin → Gym settings** and fill in the address, phone, WhatsApp number, email and opening hours. These are never hardcoded.
3. Create **membership plans**, **trainers**, **facilities** and **gallery images** (already populated when you ran `--demo`).
4. Register at `/register` to test the member approval flow, then approve the account in **Admin → Members**.
5. Assign a membership in the same screen and try check-in from the reception console.

No business details, prices, certifications or testimonials are seeded - the administrator supplies all real content. Demonstration records created by `--demo` are clearly labelled `[DEMO]`. Testimonials only appear publicly after an admin marks them active.

---

## Tests and quality checks

```powershell
# Backend (46 tests)
cd backend
..\.venv\Scripts\python.exe manage.py test

# Frontend (9 tests), typecheck, lint, production build
cd frontend
npm test
npx tsc -b
npm run lint
npm run build
```

---

## Integrations

| Integration | Requires | Behaviour without credentials |
| --- | --- | --- |
| Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Online payment endpoints return `503` with a clear message; manual payments still work |
| WhatsApp Cloud API | `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, approved template | Reminder logs record `skipped`; click-to-chat still works from the public site |
| Email | SMTP variables (or console backend in dev) | Email prints to the terminal / is logged as failed |
| Cloudinary | Cloudinary credentials + storage package | Local filesystem media (fine for development) |

Payment flow: member picks a plan → order created server-side → Razorpay checkout → signature verified server-side → gateway payment re-fetched and amount checked → payment marked successful once → membership activated. Webhooks are signature-verified and idempotent. The frontend success callback is never trusted on its own.

---

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) - system design, apps, data model, lifecycles.
- [DEVELOPMENT.md](DEVELOPMENT.md) - local admin account, demo data, verification workflow.
- [IMAGE_CREDITS.md](IMAGE_CREDITS.md) - sources and licences for bundled photography.
- [DEPLOYMENT.md](DEPLOYMENT.md) - Vercel + Render + PostgreSQL production setup.
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md) - endpoint reference and conventions.
- [SECURITY.md](SECURITY.md) - controls, threat notes, production checklist.
- [IMPLEMENTATION_PROGRESS.md](IMPLEMENTATION_PROGRESS.md) - what is complete and what needs credentials.

---

## Known limitations

- Online payments and automated WhatsApp notifications are coded but **not verified against live services** in this repository because no credentials were provided.
- Media storage defaults to the local filesystem; Cloudinary must be wired in production (see DEPLOYMENT.md).
- Reminder delivery is a scheduled management command rather than Celery, which keeps deployment simpler; see DEPLOYMENT.md for the cron setup.
- The member QR check-in UI displays the signed code for the desk to paste; a camera-based scanner can be added without changing the backend contract.
