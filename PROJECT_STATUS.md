# Hunarim.uz — Loyiha holati (PROJECT_STATUS.md)

## Bajarilgan bosqichlar
- **Stage 1 (Tekshiruv va izolyatsiya):** Konteyner muhiti tekshirildi; mavjud loyihalar bilan bog'liqlik yo'qligi tasdiqlandi.
- **Stage 2 (Loyiha va lokal Git):** Yangi `main` tarmog'i bilan lokal Git ombori yaratildi, barcha paketlar (`react-router-dom`, `@tanstack/react-query`, `react-hook-form`, `zod`, `@supabase/supabase-js`) o'rnatildi.
- **Stage 3 (Ma'lumotlar bazasi, trigger va RLS):** `supabase/migrations/` ichida 25 ta jadval, atomar `create_marketplace_checkout` funksiyasi, `handle_new_auth_user()` xavfsiz rol triggery (`202612160004_auth_profile_trigger.sql`), RLS siyosatlari va 4 ta Storage bucket siyosatlari yozildi.
- **Stage 4–13 (Ilova modullari va SEO):** Barcha 20+ ommaviy sahifa, 6 ta autentifikatsiya sahifasi, 11 ta xaridor kabineti sahifasi, 16 ta hunarmand kabineti sahifasi (fayl yuklash bilan), 18+ admin panel sahifasi (`:id` batafsil ko'rishlari bilan), savat, ko'p hunarmandli buyurtma bo'lish (`supabaseSync` + lokal adapter), xabar almashish, bildirishnomalar, Click/Payme webhook Edge Function va SEO teglari yaratildi.

## Tashqi infratuzilma holati (Foydalanuvchi harakati talab etiladi)
Ushbu muhitda GitHub, Supabase va Vercel tokenlari mavjud emasligi sababli quyidagi masofaviy resurslar hali yaratilmagan:
- GitHub masofaviy ombori (`hunarim-uz-marketplace`) — `git remote add origin ...` va push foydalanuvchi tokeni bilan bajarilishi kerak.
- Supabase masofaviy loyihasi (`hunarim-uz`) — `VITE_SUPABASE_PROJECT_NAME="hunarim-uz"`, `VITE_SUPABASE_URL` va `VITE_SUPABASE_ANON_KEY` kiritilib migratsiyalar ishga tushirilgach ulanadi (Click/Payme kalitlari hozircha talab qilinmaydi).
- Vercel loyihasi (`hunarim-uz-marketplace`) — `vercel.json` tayyor, GitHub ulangach deploy qilinadi.
