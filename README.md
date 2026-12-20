# Hunarim.uz — O'zbekiston qo'l mehnati mahsulotlari savdo maydoni

Hunarim.uz — O'zbekiston hunarmandlari (kulollar, ipak to'quvchilar, kashtachilar, temirchilar, yog'och o'ymakorlari) hamda xaridorlarni bog'lovchi tijoriy savdo maydoni. Barcha foydalanuvchi interfeysi o'zbek lotin alifbosida yaratilgan.

## Texnologiyalar
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, React Hook Form, Zod, Lucide Icons
- **Backend & Ma'lumotlar bazasi:** Supabase (PostgreSQL, Supabase Auth, Storage, Realtime, Edge Functions)
- **To'lov arxitekturasi:** Click / Payme webhook va imzo tekshiruvi uchun tayyor provayder-mustaqil arxitektura (sinov/qo'lda to'lov rejimi)
- **Joylashtirish:** Vercel (`vercel.json`)

## Ishga tushirish
```bash
npm install
cp .env.example .env
npm run dev
```

## Testlar
```bash
npx --yes tsx --test src/utils/marketplaceLogic.test.ts
```
