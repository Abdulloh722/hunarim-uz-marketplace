# Hunarim.uz — Ma'lumotlar bazasi sxemasi (PostgreSQL)

Migratsiya fayllari: `supabase/migrations/202612160001_initial_schema.sql`, `supabase/migrations/202612160002_rls_and_storage.sql`, `supabase/migrations/202612160003_seed_categories.sql`, `supabase/migrations/202612160004_auth_profile_trigger.sql`, `supabase/migrations/202612160005_profiles_role_and_admin_rls.sql`.

## Jadvallar (25 ta)
- `profiles` (`role`: `customer` | `artisan` | `admin`), `user_roles`
- `artisan_profiles`, `artisan_verifications`, `artisan_shops`
- `categories`, `products`, `product_images`, `product_favorites`
- `carts`, `cart_items`, `addresses`
- `checkouts`, `orders`, `order_items`, `payments`
- `reviews`, `conversations`, `messages`, `notifications`
- `reports`, `support_tickets`, `featured_items`, `audit_logs`, `platform_settings`

## Muhim funksiyalar va triggerlar
- `create_marketplace_checkout(...)`: Ko'p hunarmandli savatni bitta `checkouts` yozuvi ostida har bir usta uchun alohida `orders` yozuvlariga ajratadi va `FOR UPDATE` blokirovkasi bilan `products.stock_quantity` qiymatini xavfsiz kamaytiradi.
- `handle_new_auth_user()`: Supabase Auth orqali ro'yxatdan o'tganda avtomatik ravishda `profiles` (`role`: `customer` yoki `artisan` — hech qachon `admin` emas), `user_roles` va hunarmandlar uchun boshlang'ich `artisan_profiles` / `artisan_shops` yozuvlarini yaratadi.
- `prevent_non_admin_profile_role_change()`: Oddiy foydalanuvchilar `profiles.role` yoki `account_status` ustunlarini mustaqil o'zgartira olmasligini ta'minlaydi.
