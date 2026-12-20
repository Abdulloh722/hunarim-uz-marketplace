# Hunarim.uz — Tizim arxitekturasi

## Qatlamlar tuzilishi
1. **UI va marshrutlash (`src/pages/`, `src/components/`)**:
   - Ommaviy savdo maydoni (`PublicLayout`), Xaridor/Hunarmand/Admin kabinetlari (`DashboardLayout`).
   - Rolga asoslangan kirish nazorati (`ProtectedRoute` + `canUserAccessRoute`).
2. **Sof biznes mantiq (`src/utils/marketplaceLogic.ts`)**:
   - Savat va ombor tekshiruvi (`validateAndSummarizeCart`).
   - Ko'p hunarmandli buyurtmalarni ajratish (`splitCartByArtisan`).
   - Buyurtma holati o'tishlari (`canArtisanTransitionOrder`, `canCustomerCancelOrder`).
   - To'lov qayta tekshiruvi va idempotentlik (`reconcilePaymentCallback`).
3. **Ma'lumotlar xizmati (`src/services/marketplaceService.ts`)**:
   - `VITE_SUPABASE_URL` va `VITE_SUPABASE_ANON_KEY` mavjud bo'lganda to'g'ridan-to'g'ri `@supabase/supabase-js` orqali ishlaydi.
   - Tashqi kalitlar kiritilmaganda lokal sinov saqlash mexanizmi orqali barcha ish oqimlarini to'liq bajaradi.
4. **Server / Edge Functions (`supabase/functions/`)**:
   - `payment-webhook`: HMAC-SHA256 imzo tekshiruvi va idempotentlik.
   - `admin-actions`: Serverda `user_roles` orqali tasdiqlangan admin amallari va audit jurnali.
