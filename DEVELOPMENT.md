# Development Guide

This document covers the local development workflow, the seeded administrator account, demo data and how to verify the application.

## Prerequisites

- Windows with PowerShell
- Python 3.12+ (tested on 3.14)
- Node.js 20+ and npm
- No database server required locally (SQLite is the default)

## First run

```powershell
# From the repository root
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt

Copy-Item backend\.env.example backend\.env

cd backend
python manage.py migrate
python manage.py seed_demo_data --demo
cd ..

cd frontend
npm install
Copy-Item .env.example .env
```

Start both servers in separate terminals:

```powershell
# Terminal 1
cd backend
..\.venv\Scripts\python.exe manage.py runserver
```

```powershell
# Terminal 2
cd frontend
npm run dev
```

Open http://localhost:5173.

## Development administrator account

`seed_demo_data` creates this **local-only** account:

| Field | Value |
| --- | --- |
| Username | `admin` |
| Email | `admin@growup.local` |
| Password | `GrowUp@2026!` |

- The command is idempotent and **never resets the password** of an existing administrator.
- It refuses to run when `DJANGO_DEBUG=False`.
- Sign in at `/login` with the username, email or phone. Administrators are redirected to `/admin/dashboard`.
- **Never deploy these credentials.** They are documented here for local development only.

### Create another administrator securely

Preferred, with your own strong password (prompted, never stored in a file):

```powershell
cd backend
..\.venv\Scripts\python.exe manage.py createsuperuser
```

Or create one from **Admin → Staff** in an existing administrator session, choosing a unique password of at least 12 characters that is not reused anywhere else.

If you ever ran the seed command on a shared machine, change or delete the `admin` account before using that database for anything real.

## Demo data

```powershell
cd backend
..\.venv\Scripts\python.exe manage.py seed_demo_data        # admin account only
..\.venv\Scripts\python.exe manage.py seed_demo_data --demo # admin + demonstration data
```

`--demo` creates clearly labelled records:

- Membership plans: Monthly, Quarterly, Annual (descriptions start with `[DEMO]`)
- 8 demonstration members (`@growup.test` emails, fictional `+9190000001xx` numbers, notes marked `[DEMO]`)
- 4 demonstration trainers (bios marked `[DEMO]`)
- Trial bookings, walk-ins and enquiries
- Attendance history for the last ten days
- Two workout plans and two diet plans with assignments
- Four facilities and six gallery images (copied into `backend/media/demo/`)
- Three announcements
- One **pending** payment record explicitly marked `[DEMO] Pending demonstration payment - no money was received.`

The command never creates successful payments, Razorpay transactions or verified gateway records. The admin dashboard revenue therefore stays at zero until someone records a genuine payment.

Everything uses deterministic natural keys, so running it twice creates no duplicates (verified by an automated test).

To start fresh locally, stop the servers, delete `backend/db.sqlite3` and `backend/media/demo`, then run `migrate` and `seed_demo_data --demo` again.

## Images

Curated, optimized gym photography lives in `frontend/public/assets/images/` (see `IMAGE_CREDITS.md`). The frontend never hotlinks external images. Demo facilities, trainers and gallery entries use copies stored under `backend/media/demo/`.

Add or replace imagery through the admin dashboard for real content; the public site falls back to a branded placeholder if an image is missing.

## Login behaviour

- One form accepts email, phone number or username.
- Pending members can sign in but only reach the pending-status page until approved.
- Rejected or suspended accounts receive a generic refusal.
- Role-based landing pages: admin → `/admin/dashboard`, receptionist → `/reception/dashboard`, trainer → `/admin/workouts`, member → `/member/dashboard`.

## Verification commands

```powershell
# Backend
cd backend
..\.venv\Scripts\python.exe manage.py test
..\.venv\Scripts\python.exe manage.py check

# Frontend
cd frontend
npm test
npx tsc -b
npm run lint
npm run build
```

## Mobile testing

Use browser developer tools and check at **360px, 390px and 430px** widths (also 320px as a stress test). Focus pages:

- `/` (hero cards must flow below the image, never overlap the heading)
- `/login` and `/register`
- `/admin/dashboard`
- `/member/dashboard`
- `/reception/dashboard`

Check for horizontal scrolling, clipped cards and overlapping text. Navigation collapses to a drawer below the `lg` breakpoint, metric grids drop to two columns and data tables become labelled cards below `md`.

An automated audit is included:

```powershell
cd frontend
$env:ADMIN_IDENTIFIER = "admin"
$env:ADMIN_PASSWORD = "GrowUp@2026!"
npm run check:responsive
```

It uses Playwright with your installed Chrome (no browser download needed), checks `scrollWidth` against the viewport at 360/390/430/1440 px and saves screenshots. Optional `MEMBER_REFRESH` / `RECEPTION_REFRESH` environment variables add those dashboards to the audit.
