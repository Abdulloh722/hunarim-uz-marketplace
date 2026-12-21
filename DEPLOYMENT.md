# Hunarim.uz — Joylashtirish va CI/CD yo'riqnomasi (DEPLOYMENT.md)

## 1. Supabase loyihasi (`hunarim-uz-production`)
1. Supabase boshqaruv panelida loyiha yarating va `supabase/migrations/` papkasidagi barcha 11 ta migratsiyani ketma-ket ishga tushiring (yoki `supabase db push`).
2. Edge Functions'ni joylang:
   - `supabase functions deploy admin-actions`
   - `supabase functions deploy create-payment-session`
   - `supabase functions deploy payment-webhook`
   - `supabase functions deploy otp-service`
3. Server-only kalitlarni faqat Supabase Secrets orqali o'rnating (`.env.example` dagi ro'yxatga qarang; `VITE_` prefiksidan foydalanmang).

## 2. GitHub Actions CI (`.github/workflows/ci.yml`)
Har bir `push` va `pull_request` (`main`, `master`, `develop`) da quyidagilar avtomatik tekshiriladi:
1. `npm run typecheck` — TypeScript xatolarini tekshirish (`tsc --noEmit`).
2. `npm run test` — barcha unit testlar (`src/{config,i18n,payments,utils}/*.test.ts`).
3. `npm run check:env` — `VITE_*` o'zgaruvchilari va tasodifiy sir prefikslari tekshiruvi (`STRICT_CI_ENV=true` bo'lsa `check:env:strict` ishlaydi).
4. `npm run build` — Vite production build (`dist/`).
5. `npm run check:secrets` — `src/`, `dist/` va `.env.example` ichida server-only kalit nomlari/tokenlari yo'qligini tekshirish.
6. Ixtiyoriy `edge-functions` jobi — runnerda Deno mavjud bo'lsa Edge Functions sintaksisini tekshiradi (aks holda buildni yiqitmasdan o'tkazib yuboradi).

Mahalliy tekshiruv:
```bash
npm run ci
```

## 3. Vercel branch va deployment oqimi
- **Pull Request / Feature branchlar** -> Vercel avtomatik **Preview Deployment** yaratadi; CI muvaffaqiyatli o'tgachgina merge qiling.
- **`main` branch** -> Vercel avtomatik **Production Deployment** (`https://hunarim.uz`) qiladi.
- **Build sozlamalari** (`vercel.json`): Build Command `npm run build`, Output Directory `dist`.
- **Environment Variables** (Vercel -> Settings -> Environment Variables): `VITE_SUPABASE_PROJECT_NAME`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_APP_URL` (ixtiyoriy: `VITE_SENTRY_DSN`, `VITE_STRICT_ENV="true"`).
