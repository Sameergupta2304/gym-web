# Deployment Guide

Target architecture: **Vercel** (frontend) + **Render** (Django API) + **PostgreSQL** (Render) + **Cloudinary** (media, optional but recommended).

Everything below is PowerShell friendly for the local parts. Cloud steps are performed in each provider's dashboard.

---

## 0. Pre-flight (local)

```powershell
cd D:\dell\Documents\gym-web-template\backend
..\.venv\Scripts\python.exe manage.py test
..\.venv\Scripts\python.exe manage.py check --deploy
```

`check --deploy` warnings about `DEBUG`/secret key are expected locally; production env vars below address them.

---

## 1. Generate a production secret key

```powershell
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

Keep it out of source control.

---

## 2. Backend on Render

1. Create a **PostgreSQL** instance on Render. Copy its **Internal Database URL**.
2. Create a **Web Service** from this repository:
   - **Root directory:** `backend`
   - **Runtime:** Python
   - **Build command:** `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`
   - **Start command:** `gunicorn config.wsgi:application`
3. Environment variables:

| Variable | Value |
| --- | --- |
| `DJANGO_SECRET_KEY` | generated key |
| `DJANGO_DEBUG` | `False` |
| `DJANGO_ALLOWED_HOSTS` | `your-service.onrender.com,yourdomain.com` |
| `DATABASE_URL` | Render PostgreSQL internal URL |
| `FRONTEND_URL` | `https://your-frontend.vercel.app` |
| `CORS_ALLOWED_ORIGINS` | `https://your-frontend.vercel.app` |
| `CSRF_TRUSTED_ORIGINS` | `https://your-frontend.vercel.app` |
| `GYM_TIMEZONE` | `Asia/Kolkata` |
| `EMAIL_BACKEND`, `EMAIL_HOST`, ... | your transactional email provider |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Razorpay dashboard |
| `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Meta app (optional) |

4. After the first deploy, create the administrator:

```powershell
# Render dashboard → your service → Shell
python manage.py createsuperuser
```

5. Media files on Render's disk are ephemeral. For production, use Cloudinary: install `cloudinary` and `django-cloudinary-storage`, add `"cloudinary_storage"` (before `django.contrib.staticfiles`) and `"cloudinary"` to `INSTALLED_APPS`, set the Cloudinary env vars and configure:

```python
STORAGES = {
    "default": {"BACKEND": "cloudinary_storage.storage.MediaCloudinaryStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
```

Without this, uploaded trainer photos and gallery images disappear when the service redeploys.

### Razorpay webhook

In the Razorpay dashboard, add a webhook pointing to:

```
https://your-service.onrender.com/api/v1/payments/webhook/
```

Subscribe to `payment.captured`, `order.paid` and `payment.failed`, and set the same secret you put in `RAZORPAY_WEBHOOK_SECRET`. The endpoint is CSRF-exempt, signature-verified and idempotent.

### Scheduled reminders on Render

Create a **Cron Job**:

- **Command:** `cd backend && python manage.py send_reminders` (or set root directory to `backend` and use `python manage.py send_reminders`)
- **Schedule:** e.g. hourly (`0 * * * *`).

Locally, use Windows Task Scheduler:

```powershell
cd D:\dell\Documents\gym-web-template\backend
..\.venv\Scripts\python.exe manage.py send_reminders --dry-run   # preview
..\.venv\Scripts\python.exe manage.py send_reminders             # send
```

---

## 3. Frontend on Vercel

1. Import the repository into Vercel.
2. **Root directory:** `frontend`
3. **Framework preset:** Vite
4. **Build command:** `npm run build`
5. **Output directory:** `dist`
6. Environment variables:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://your-service.onrender.com/api/v1` |

7. Deploy. `frontend/vercel.json` rewrites SPA routes to `index.html` so React Router paths work on refresh.

After deploying, update the backend's `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` and `FRONTEND_URL` to the final Vercel domain and redeploy the API.

---

## 4. First production configuration

Sign in to the frontend as the superuser and configure through the UI:

1. **Gym settings:** name, address, phone, WhatsApp number, email, map URL, opening hours, currency, timezone, payment settings.
2. **Membership plans:** create real plans with prices and benefits.
3. **Trainers / facilities / gallery:** add real content and photos.
4. **Reminder rules:** create expiry/payment rules and verify the cron job.
5. **Staff:** create receptionist and trainer accounts.

---

## 5. Optional: PostgreSQL locally

If you want to mirror production locally:

```powershell
# After installing PostgreSQL for Windows and creating a database:
$env:DATABASE_URL = "postgres://postgres:yourpassword@localhost:5432/growup"
cd backend
..\.venv\Scripts\pip.exe install "psycopg[binary]"
..\.venv\Scripts\python.exe manage.py migrate
```

Without `DATABASE_URL`, the app uses SQLite automatically.

---

## 6. Post-deploy verification checklist

- [ ] `GET https://your-service.onrender.com/api/v1/health/` returns `{"status": "ok"}`.
- [ ] Admin can sign in and the dashboard loads real (empty) numbers.
- [ ] Public site loads settings and hides unconfigured contact details.
- [ ] Trial booking creates a reference; status lookup requires reference + phone.
- [ ] Registration creates a pending account; approval unlocks member routes.
- [ ] A plan can be created, assigned and paid manually.
- [ ] Razorpay test payment completes and the webhook marks it successful (check `PaymentAttempt` in Django admin).
- [ ] Check-in works and duplicate check-in is blocked.
- [ ] Reminder cron produces `ReminderLog` rows.
- [ ] `python manage.py test` still passes against your deployed code.

---

## 7. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| CORS error in browser | Add the exact frontend origin (scheme + host, no trailing slash) to `CORS_ALLOWED_ORIGINS`. |
| `DisallowedHost` | Add the hostname to `DJANGO_ALLOWED_HOSTS`. |
| Static/media 404 in production | Run `collectstatic`; configure Cloudinary for media. |
| Online payment returns 503 | Razorpay keys are missing on the backend. |
| Webhook returns 400 | Wrong `RAZORPAY_WEBHOOK_SECRET` or signature header. |
| WhatsApp logs show `skipped` | Cloud API credentials/template not configured. |
| Login works but dashboards 403 | Account role/status not active; approve the member or check the staff role. |
