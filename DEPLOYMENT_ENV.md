# hunarim.uz — Production Environment & Secrets Guide

Zero code changes are required when switching from preview/sandbox to live production credentials on `https://hunarim.uz`. Configure the variables below in **Vercel** (public browser vars) and **Supabase Edge Functions Secrets** (server-only secrets).

## 1. Vercel Environment Variables (Public `VITE_*` Only)

Set these under **Vercel → Project Settings → Environment Variables** (Production):

| Variable | Required | Example / Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | `https://<project-ref>.supabase.co` (must use `https://`) |
| `VITE_SUPABASE_ANON_KEY` | Yes | Public `anon` / publishable key only (**never** the `service_role` key) |
| `VITE_SUPABASE_PROJECT_NAME` | Recommended | `hunarim-uz-production` (or `hunarim-uz`) |
| `VITE_APP_URL` | Recommended | `https://hunarim.uz` |
| `VITE_SENTRY_DSN` | Optional | Public Sentry browser DSN (`https://...`) |
| `VITE_STRICT_ENV` | Recommended | `true` (fails fast if required `VITE_*` vars are missing in prod) |

Optional pre-build check command for CI/Vercel:

```bash
npm run check:env:strict && npm run build
```

## 2. Supabase Edge Functions Secrets (Server-Only)

**Never** prefix any of these with `VITE_` or add them to Vercel client settings. Set them via **Supabase Dashboard → Edge Functions → Secrets** or the Supabase CLI:

```bash
supabase secrets set \
  APP_URL="https://hunarim.uz" \
  CLICK_MERCHANT_ID="..." \
  CLICK_SERVICE_ID="..." \
  CLICK_MERCHANT_USER_ID="..." \
  CLICK_SECRET_KEY="..." \
  PAYME_MERCHANT_ID="..." \
  PAYME_SECRET_KEY="..." \
  UZUM_SERVICE_ID="..." \
  UZUM_API_KEY="..." \
  UZUM_WEBHOOK_SECRET="..." \
  ESKIZ_EMAIL="..." \
  ESKIZ_PASSWORD="..." \
  ESKIZ_SENDER="4546" \
  SMTP_HOST="..." \
  SMTP_PORT="587" \
  SMTP_USER="..." \
  SMTP_PASS="..." \
  SMTP_FROM="no-reply@hunarim.uz"
```

Note: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically inside Supabase Edge Functions.

## 3. Domain & Auth Redirect Setup (`.uz`)

In **Supabase → Authentication → URL Configuration**:

- **Site URL**: `https://hunarim.uz`
- **Additional Redirect URLs**:
  - `https://hunarim.uz/auth/callback`
  - `https://www.hunarim.uz/auth/callback`
  - `http://localhost:3000/auth/callback` (local development only)
