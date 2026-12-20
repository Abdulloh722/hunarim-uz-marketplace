# Hunarim.uz — API va Edge Function hujjatlari

## 1. Supabase RPC
- `create_marketplace_checkout(p_customer_name, p_customer_phone, p_delivery_region, p_delivery_address, p_delivery_method, p_payment_method, p_items, p_idempotency_key)`

## 2. Edge Functions
- `POST /functions/v1/payment-webhook`
  - Click va Payme callback so'rovlarini qabul qiladi.
  - `HMAC-SHA256` imzosini tekshiradi, summa mosligini tasdiqlaydi va `transaction_ref` bo'yicha idempotentlikni ta'minlaydi.
- `POST /functions/v1/admin-actions`
  - Bearer token orqali foydalanuvchini aniqlaydi va `user_roles` jadvalida `admin` rolini tekshiradi.
  - Hunarmand tasdiqlash, mahsulot moderatsiyasi, hisobni to'xtatish/tiklash va `audit_logs` yozish amallarini bajaradi.
