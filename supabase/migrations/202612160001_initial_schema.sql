-- ============================================================================
-- HUNARIM.UZ — INITIAL POSTGRESQL SCHEMA (STAGE 3)
-- Project: hunarim-uz-production
-- ============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  avatar_url text,
  region text default 'Toshkent shahri',
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'pending')),
  email_verified boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. USER ROLES (Server-authoritative RBAC)
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('customer', 'artisan', 'admin')),
  assigned_by uuid references public.profiles(id),
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, role)
);
create index if not exists idx_user_roles_user_id on public.user_roles(user_id);

-- 3. ARTISAN PROFILES
create table if not exists public.artisan_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  username text not null unique,
  craft_specialty text not null,
  experience_years integer not null default 1 check (experience_years >= 0),
  region text not null,
  district text not null,
  bio text not null default '',
  avatar_url text,
  verification_status text not null default 'not_submitted'
    check (verification_status in ('not_submitted', 'pending', 'approved', 'rejected')),
  is_featured boolean not null default false,
  rating_avg numeric(3,2) not null default 0.00,
  reviews_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_artisan_profiles_region on public.artisan_profiles(region);
create index if not exists idx_artisan_profiles_verification on public.artisan_profiles(verification_status);

-- 4. ARTISAN VERIFICATIONS (Private documents & review trail)
create table if not exists public.artisan_verifications (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.artisan_profiles(id) on delete cascade,
  document_type text not null,
  document_number text not null,
  document_storage_path text not null,
  notes text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 5. ARTISAN SHOPS
create table if not exists public.artisan_shops (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null unique references public.artisan_profiles(id) on delete cascade,
  shop_name text not null,
  shop_slug text not null unique,
  description text not null default '',
  banner_url text,
  logo_url text,
  city text not null,
  delivery_policy text default 'O''zbekiston bo''ylab 2-5 ish kunida yetkazib beriladi',
  return_policy text default '7 kun ichida qaytarish imkoniyati',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. CATEGORIES
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  icon_name text not null default 'Shapes',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 7. PRODUCTS
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.artisan_profiles(id) on delete cascade,
  shop_id uuid not null references public.artisan_shops(id) on delete cascade,
  category_id uuid not null references public.categories(id),
  name text not null,
  slug text not null unique,
  description text not null,
  price_uzs bigint not null check (price_uzs > 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  materials text not null default '',
  dimensions text,
  weight_grams integer,
  handmade_note text not null default '100% qo''l mehnati',
  production_days integer not null default 3 check (production_days >= 0),
  shipping_info text not null default 'Maxsus himoyalangan qadoqda yuboriladi',
  region text not null,
  status text not null default 'draft'
    check (status in ('draft', 'pending_moderation', 'published', 'rejected', 'archived', 'out_of_stock')),
  moderation_note text,
  is_featured boolean not null default false,
  views_count integer not null default 0,
  sales_count integer not null default 0,
  rating_avg numeric(3,2) not null default 0.00,
  reviews_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_artisan on public.products(artisan_id);
create index if not exists idx_products_status on public.products(status);
create index if not exists idx_products_region on public.products(region);
create index if not exists idx_products_name_trgm on public.products using gin (name gin_trgm_ops);

-- 8. PRODUCT IMAGES
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  storage_path text,
  alt_text text not null default '',
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

-- 9. PRODUCT FAVORITES
create table if not exists public.product_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, product_id)
);

-- 10. CARTS & 11. CART ITEMS
create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (cart_id, product_id)
);

-- 12. ADDRESSES
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  recipient_name text not null,
  phone text not null,
  region text not null,
  district text not null,
  street_address text not null,
  postal_code text,
  is_default boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 13. CHECKOUTS (Parent multi-artisan checkout reference)
create table if not exists public.checkouts (
  id uuid primary key default gen_random_uuid(),
  checkout_reference text not null unique,
  customer_id uuid not null references public.profiles(id),
  customer_name text not null,
  customer_phone text not null,
  delivery_region text not null,
  delivery_address text not null,
  delivery_method text not null check (delivery_method in ('courier', 'pickup', 'postal')),
  payment_method text not null check (payment_method in ('click_sandbox', 'payme_sandbox', 'manual_transfer', 'cash_on_delivery')),
  total_amount_uzs bigint not null check (total_amount_uzs >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

-- 14. ORDERS (Split per artisan)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  checkout_id uuid not null references public.checkouts(id) on delete cascade,
  customer_id uuid not null references public.profiles(id),
  artisan_id uuid not null references public.artisan_profiles(id),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'preparing', 'ready_for_shipment', 'shipped', 'delivered', 'cancelled', 'refunded')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'pending', 'paid', 'failed', 'refunded')),
  subtotal_uzs bigint not null check (subtotal_uzs >= 0),
  shipping_fee_uzs bigint not null default 0 check (shipping_fee_uzs >= 0),
  total_uzs bigint not null check (total_uzs >= 0),
  customer_note text,
  status_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_orders_customer on public.orders(customer_id);
create index if not exists idx_orders_artisan on public.orders(artisan_id);

-- 15. ORDER ITEMS
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name text not null,
  unit_price_uzs bigint not null check (unit_price_uzs > 0),
  quantity integer not null check (quantity > 0),
  line_total_uzs bigint not null check (line_total_uzs > 0),
  created_at timestamptz not null default timezone('utc', now())
);

-- 16. PAYMENTS
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  checkout_id uuid not null references public.checkouts(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  provider text not null check (provider in ('click', 'payme', 'manual', 'cash_on_delivery')),
  transaction_ref text not null unique,
  idempotency_key text not null unique,
  amount_uzs bigint not null check (amount_uzs >= 0),
  currency text not null default 'UZS',
  status text not null default 'initiated'
    check (status in ('initiated', 'pending', 'paid', 'failed', 'refunded', 'cancelled')),
  signature_verified boolean not null default false,
  provider_payload jsonb default '{}'::jsonb,
  reconciled_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 17. REVIEWS
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  artisan_id uuid not null references public.artisan_profiles(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (product_id, customer_id)
);

-- 18. CONVERSATIONS & 19. MESSAGES
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  artisan_id uuid not null references public.artisan_profiles(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  last_message_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  unique (customer_id, artisan_id, product_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_messages_conversation on public.messages(conversation_id);

-- 20. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('order', 'verification', 'moderation', 'message', 'system')),
  title text not null,
  body text not null,
  link_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_notifications_user on public.notifications(user_id);

-- 21. REPORTS
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  target_type text not null check (target_type in ('product', 'artisan', 'review', 'order', 'other')),
  target_id text,
  reason text not null,
  description text not null,
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 22. SUPPORT TICKETS
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  admin_reply text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 23. FEATURED ITEMS
create table if not exists public.featured_items (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('product', 'artisan')),
  item_id uuid not null,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default timezone('utc', now())
);

-- 24. AUDIT LOGS
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- 25. PLATFORM SETTINGS
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Triggers for updated_at
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles','artisan_profiles','artisan_verifications','artisan_shops',
    'categories','products','carts','cart_items','addresses','orders',
    'payments','reviews','reports','support_tickets','platform_settings'
  ]
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();', tbl, tbl);
  end loop;
end $$;

-- Atomic transactional checkout function (splits cart into artisan-specific orders and decrements stock safely)
create or replace function public.create_marketplace_checkout(
  p_customer_name text,
  p_customer_phone text,
  p_delivery_region text,
  p_delivery_address text,
  p_delivery_method text,
  p_payment_method text,
  p_items jsonb,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid := auth.uid();
  v_checkout_id uuid;
  v_checkout_ref text;
  v_total_uzs bigint := 0;
  v_artisan record;
  v_item record;
  v_product record;
  v_order_id uuid;
  v_order_num text;
  v_order_subtotal bigint;
  v_shipping_fee bigint;
begin
  if v_customer_id is null then
    raise exception 'Foydalanuvchi tizimga kirmagan';
  end if;

  if exists (select 1 from public.payments where idempotency_key = p_idempotency_key) then
    select checkout_id into v_checkout_id from public.payments where idempotency_key = p_idempotency_key;
    return v_checkout_id;
  end if;

  v_checkout_ref := 'HNR-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text, 1, 6));

  insert into public.checkouts (
    checkout_reference, customer_id, customer_name, customer_phone,
    delivery_region, delivery_address, delivery_method, payment_method, total_amount_uzs
  ) values (
    v_checkout_ref, v_customer_id, p_customer_name, p_customer_phone,
    p_delivery_region, p_delivery_address, p_delivery_method, p_payment_method, 0
  ) returning id into v_checkout_id;

  v_shipping_fee := case
    when p_delivery_method = 'pickup' then 0
    when p_delivery_method = 'postal' then 25000
    else 35000
  end;

  for v_artisan in
    select distinct p.artisan_id
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    join public.products p on p.id = x.product_id
  loop
    v_order_subtotal := 0;
    v_order_num := 'ORD-' || upper(substr(gen_random_uuid()::text, 1, 8));

    insert into public.orders (
      order_number, checkout_id, customer_id, artisan_id,
      status, payment_status, subtotal_uzs, shipping_fee_uzs, total_uzs,
      status_history
    ) values (
      v_order_num, v_checkout_id, v_customer_id, v_artisan.artisan_id,
      'pending', 'unpaid', 0, v_shipping_fee, 0,
      jsonb_build_array(jsonb_build_object('status', 'pending', 'at', timezone('utc', now()), 'note', 'Buyurtma yaratildi'))
    ) returning id into v_order_id;

    for v_item in
      select x.product_id, x.quantity
      from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
      join public.products p on p.id = x.product_id
      where p.artisan_id = v_artisan.artisan_id
    loop
      select * into v_product from public.products where id = v_item.product_id for update;
      if v_product.status <> 'published' or v_product.stock_quantity < v_item.quantity then
        raise exception 'Mahsulot yetarli emas: %', v_product.name;
      end if;

      update public.products
      set stock_quantity = stock_quantity - v_item.quantity,
          sales_count = sales_count + v_item.quantity,
          status = case when stock_quantity - v_item.quantity = 0 then 'out_of_stock' else status end
      where id = v_product.id;

      insert into public.order_items (
        order_id, product_id, product_name, unit_price_uzs, quantity, line_total_uzs
      ) values (
        v_order_id, v_product.id, v_product.name, v_product.price_uzs, v_item.quantity, v_product.price_uzs * v_item.quantity
      );

      v_order_subtotal := v_order_subtotal + (v_product.price_uzs * v_item.quantity);
    end loop;

    update public.orders
    set subtotal_uzs = v_order_subtotal,
        total_uzs = v_order_subtotal + v_shipping_fee
    where id = v_order_id;

    v_total_uzs := v_total_uzs + v_order_subtotal + v_shipping_fee;
  end loop;

  update public.checkouts set total_amount_uzs = v_total_uzs where id = v_checkout_id;

  insert into public.payments (
    checkout_id, provider, transaction_ref, idempotency_key, amount_uzs, status
  ) values (
    v_checkout_id,
    case
      when p_payment_method = 'click_sandbox' then 'click'
      when p_payment_method = 'payme_sandbox' then 'payme'
      when p_payment_method = 'cash_on_delivery' then 'cash_on_delivery'
      else 'manual'
    end,
    'TX-' || v_checkout_ref,
    p_idempotency_key,
    v_total_uzs,
    'initiated'
  );

  return v_checkout_id;
end;
$$;
