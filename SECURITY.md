# Hunarim.uz — Xavfsizlik siyosati (SECURITY.md)

1. **Rolga asoslangan kirish nazorati (RBAC):** Frontend'dan kelgan rol ma'lumotiga hech qachon ishonilmaydi. Barcha jadvallarda PostgreSQL Row Level Security (RLS) yoqilgan va `is_admin()` hamda `current_artisan_id()` server funksiyalari orqali tekshiriladi.
2. **Kalitlar xavfsizligi:** `SUPABASE_SERVICE_ROLE_KEY`, `CLICK_SECRET_KEY` va `PAYME_SECRET_KEY` hech qachon frontend kodiga kiritilmaydi; faqat Edge Functions muhitida saqlanadi.
3. **Tasdiqlash hujjatlari:** `verification-documents` bucket yopiq (`public = false`) bo'lib, faqat hujjat egasi va `admin` rolidagi foydalanuvchilar uchun ruxsat beriladi.
4. **To'lovlar xavfsizligi:** Buyurtma hech qachon faqat frontend xabariga tayanib `"paid"` holatiga o'tkazilmaydi; faqat imzosi tekshirilgan webhook orqali tasdiqlanadi.
