# Hunarim.uz — RLS & Role Security Matrix

Applied across migrations `202612160001`–`202612200011`. Verify in staging/production after applying all migrations in order.

## 1. Table Access Matrix

| Table | `anon` | `customer` | `artisan` | `admin` | `service_role` |
|---|---|---|---|---|---|
| `profiles` | None | SELECT/UPDATE own (`role`, `account_status` locked) | SELECT/UPDATE own (`role`, `account_status` locked) | SELECT/UPDATE all | Full |
| `user_roles` | None | SELECT own | SELECT own | Full | Full |
| `artisan_profiles` | SELECT public | SELECT public; INSERT own (`not_submitted`) | SELECT public; UPDATE own (`verification_status`, `is_featured`, `rating_avg`, `reviews_count` locked) | Full | Full |
| `artisan_verifications` | None | None | SELECT own; INSERT own (`pending`) | SELECT/UPDATE/DELETE | Full |
| `artisan_shops` | SELECT active | SELECT active | Manage own | Full | Full |
| `categories` | SELECT active | SELECT active | SELECT active | Full | Full |
| `products` | SELECT `published` | SELECT `published` | Manage own (non-published forced on write; ownership & metrics locked) | Full + `admin_moderate_product` | Full |
| `product_images` | SELECT on `published` | SELECT on `published` | Manage on own products | Full | Full |
| `product_favorites` | None | Manage own | Manage own | Manage own | Full |
| `carts`, `cart_items` | None | Manage own (`WITH CHECK`) | Manage own (`WITH CHECK`) | Manage own | Full |
| `addresses` | None | Manage own | Manage own | Manage own | Full |
| `checkouts` | None | SELECT own; create via RPC | SELECT own | SELECT all | Full |
| `orders` | None | SELECT own; cancel own `pending`/`confirmed` only | SELECT own; status update own (`COD delivered+paid` exception only) | SELECT/UPDATE all (financials guarded) | Full |
| `order_items` | None | SELECT own orders | SELECT own orders | SELECT all | Full |
| `payments` | None | SELECT own checkouts | SELECT own checkouts | SELECT all | Full (writes locked) |
| `payment_webhook_events` | None | None | None | SELECT all | Full (writes locked) |
| `reviews` | SELECT published | SELECT published; INSERT/UPDATE/DELETE own | SELECT published; manage own if buyer | Full | Full |
| `conversations` | None | SELECT/INSERT/UPDATE participant | SELECT/INSERT/UPDATE participant | Full | Full |
| `messages` | None | SELECT/INSERT (`sender_id = auth.uid()`)/UPDATE read-flag only | Same as customer (participant) | Full + DELETE | Full |
| `notifications` | None | SELECT/UPDATE read-flag/DELETE own (no client INSERT) | Same as customer | Full + INSERT | Full |
| `reports` | None | SELECT own; INSERT own (`open`, `resolved_by` null) | Same as customer | SELECT/UPDATE all | Full |
| `support_tickets` | INSERT (`user_id` null, `open`, `admin_reply` null) | SELECT own; INSERT own (`open`) | Same as customer | SELECT/UPDATE all | Full |
| `featured_items` | SELECT | SELECT | SELECT | Full | Full |
| `audit_logs` | None | None | None | SELECT/INSERT (immutable) | Full |
| `platform_settings` | SELECT (non-secret config only) | SELECT | SELECT | Full | Full |
| `otp_challenges` | None | None | None | None | Full (Edge Function only) |
| `otp_rate_events` | None | None | None | None | Full (Edge Function only) |

## 2. Supabase Storage Matrix

| Bucket | Public Read | Size Limit | Allowed MIME / Ext | Insert / Update / Delete |
|---|---|---|---|---|
| `product-images` | Yes | 5 MB | `jpeg`, `png`, `webp` | Auth own `{uid}/*` folder only; no `..`; admin DELETE |
| `artisan-avatars` | Yes | 2 MB | `jpeg`, `png`, `webp` | Auth own `{uid}/*` folder only; no `..`; admin DELETE |
| `shop-images` | Yes | 5 MB | `jpeg`, `png`, `webp` | Auth own `{uid}/*` folder only; no `..`; admin DELETE |
| `verification-documents` | No (private) | 5 MB | `jpeg`, `png`, `pdf` | INSERT own `{uid}/*` only; SELECT own or admin; no client UPDATE/DELETE |

## 3. Edge Functions Auth & CORS Matrix

- Shared allowlist (`supabase/functions/_shared/cors.ts`): permits `https://hunarim.uz`, `https://www.hunarim.uz`, `https://*.hunarim.uz`, `https://*.vercel.app`, `APP_URL`, `CORS_ALLOWED_ORIGINS`, and `localhost`/`127.0.0.1` only in non-production. Disallowed `OPTIONS` preflights return `403`. No wildcard `*` CORS is emitted.
- `admin-actions`: requires valid Bearer JWT + active `profiles.account_status = 'active'` + `admin` role (`profiles.role` or `user_roles`). Validates UUID `target_id`, status allowlists, and blocks admin self-suspension.
- `create-payment-session`: requires valid Bearer JWT + checkout ownership (`customer_id === userId`) + UUID `checkout_id` + trusted `return_url` allowlist.
- `payment-webhook`: server-to-server signature verification (Click / Payme / Uzum) + atomic idempotency RPC (`service_role` only).
- `otp-service`: rate-limited (`destination` / `IP` / `user`) + CSPRNG salted SHA-256 hashing + UUID `challenge_id` + atomic single-use RPC (`service_role` only).

## 4. Verification Checklist

1. `anon` calls `SELECT * FROM profiles`, `payments`, `payment_webhook_events`, `otp_challenges`, `otp_rate_events`, `audit_logs` -> **0 rows / permission denied**.
2. `customer` calls `UPDATE profiles SET role = 'admin' WHERE id = auth.uid()` -> **rejected** by trigger + RLS `WITH CHECK`.
3. `customer` calls `INSERT INTO notifications ...` or `UPDATE orders SET status = 'delivered'` -> **rejected**.
4. `artisan` calls `UPDATE products SET status = 'published', is_featured = true, sales_count = 999` -> **status forced to `pending_moderation`, metrics/featured unchanged**.
5. `artisan` uploads to `{other_uid}/test.jpg` or uploads `.svg` / `.html` -> **rejected** by Storage policy + MIME check.
6. `admin` calls `admin-actions` with valid JWT -> **allowed & recorded in `audit_logs`**; non-admin JWT -> **`403 Forbidden`**.
7. `curl -X OPTIONS` with `Origin: https://evil.example.com` against any Edge Function -> **`403`**.
