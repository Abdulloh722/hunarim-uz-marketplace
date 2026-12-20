-- ============================================================================
-- HUNARIM.UZ — ROW LEVEL SECURITY & STORAGE BUCKETS (STAGE 3)
-- ============================================================================

create or replace function public.has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = p_role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('admin');
$$;

create or replace function public.current_artisan_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.artisan_profiles where user_id = auth.uid() limit 1;
$$;

-- Enable RLS across all tables
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.artisan_profiles enable row level security;
alter table public.artisan_verifications enable row level security;
alter table public.artisan_shops enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_favorites enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.addresses enable row level security;
alter table public.checkouts enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.reviews enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.support_tickets enable row level security;
alter table public.featured_items enable row level security;
alter table public.audit_logs enable row level security;
alter table public.platform_settings enable row level security;

-- PROFILES
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles_update_own" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (
    public.is_admin() or (
      id = auth.uid()
      and account_status = (select p.account_status from public.profiles p where p.id = auth.uid())
    )
  );

-- USER ROLES (Only readable by self/admin; only admin can assign admin roles)
create policy "user_roles_select_own_or_admin" on public.user_roles
  for select using (user_id = auth.uid() or public.is_admin());
create policy "user_roles_admin_manage" on public.user_roles
  for all using (public.is_admin()) with check (public.is_admin());

-- ARTISAN PROFILES (Public read approved; owner cannot escalate own verification_status)
create policy "artisan_profiles_public_read" on public.artisan_profiles
  for select using (true);
create policy "artisan_profiles_owner_insert" on public.artisan_profiles
  for insert with check (user_id = auth.uid() and verification_status = 'not_submitted');
create policy "artisan_profiles_owner_update" on public.artisan_profiles
  for update using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin() or (
      user_id = auth.uid()
      and verification_status = (select ap.verification_status from public.artisan_profiles ap where ap.id = artisan_profiles.id)
    )
  );

-- ARTISAN VERIFICATIONS (Private to owner and admin)
create policy "artisan_verifications_owner_or_admin_read" on public.artisan_verifications
  for select using (artisan_id = public.current_artisan_id() or public.is_admin());
create policy "artisan_verifications_owner_insert" on public.artisan_verifications
  for insert with check (artisan_id = public.current_artisan_id() and status = 'pending');
create policy "artisan_verifications_admin_update" on public.artisan_verifications
  for update using (public.is_admin()) with check (public.is_admin());

-- ARTISAN SHOPS
create policy "artisan_shops_public_read" on public.artisan_shops
  for select using (is_active = true or artisan_id = public.current_artisan_id() or public.is_admin());
create policy "artisan_shops_owner_manage" on public.artisan_shops
  for all using (artisan_id = public.current_artisan_id() or public.is_admin())
  with check (artisan_id = public.current_artisan_id() or public.is_admin());

-- CATEGORIES
create policy "categories_public_read" on public.categories
  for select using (is_active = true or public.is_admin());
create policy "categories_admin_manage" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- PRODUCTS
create policy "products_public_read" on public.products
  for select using (status = 'published' or artisan_id = public.current_artisan_id() or public.is_admin());
create policy "products_artisan_manage" on public.products
  for all using (artisan_id = public.current_artisan_id() or public.is_admin())
  with check (artisan_id = public.current_artisan_id() or public.is_admin());

-- PRODUCT IMAGES
create policy "product_images_public_read" on public.product_images
  for select using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id
      and (p.status = 'published' or p.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  );
create policy "product_images_artisan_manage" on public.product_images
  for all using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id
      and (p.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  );

-- FAVORITES, CARTS, ADDRESSES
create policy "favorites_own_manage" on public.product_favorites
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "carts_own_manage" on public.carts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "cart_items_own_manage" on public.cart_items
  for all using (
    exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = auth.uid())
  );
create policy "addresses_own_manage" on public.addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- CHECKOUTS, ORDERS, ORDER ITEMS, PAYMENTS
create policy "checkouts_own_or_admin" on public.checkouts
  for select using (customer_id = auth.uid() or public.is_admin());
create policy "orders_authorized_read" on public.orders
  for select using (
    customer_id = auth.uid()
    or artisan_id = public.current_artisan_id()
    or public.is_admin()
  );
create policy "orders_authorized_update" on public.orders
  for update using (
    artisan_id = public.current_artisan_id()
    or customer_id = auth.uid()
    or public.is_admin()
  );
create policy "order_items_authorized_read" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
      and (o.customer_id = auth.uid() or o.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  );
create policy "payments_authorized_read" on public.payments
  for select using (
    exists (select 1 from public.checkouts c where c.id = payments.checkout_id and c.customer_id = auth.uid())
    or public.is_admin()
  );

-- REVIEWS
create policy "reviews_public_read" on public.reviews
  for select using (is_published = true or customer_id = auth.uid() or public.is_admin());
create policy "reviews_customer_insert" on public.reviews
  for insert with check (customer_id = auth.uid());

-- CONVERSATIONS & MESSAGES (Strictly isolated to participants)
create policy "conversations_participant_access" on public.conversations
  for all using (
    customer_id = auth.uid()
    or artisan_id = public.current_artisan_id()
    or public.is_admin()
  );
create policy "messages_participant_access" on public.messages
  for all using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
      and (c.customer_id = auth.uid() or c.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  );

-- NOTIFICATIONS, REPORTS, SUPPORT, FEATURED, AUDIT LOGS, SETTINGS
create policy "notifications_own" on public.notifications
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "reports_create_and_admin" on public.reports
  for select using (reporter_id = auth.uid() or public.is_admin());
create policy "reports_insert_any_auth" on public.reports
  for insert with check (auth.uid() is not null);
create policy "support_tickets_own_or_admin" on public.support_tickets
  for select using (user_id = auth.uid() or public.is_admin());
create policy "support_tickets_insert" on public.support_tickets
  for insert with check (true);
create policy "featured_items_public_read" on public.featured_items
  for select using (true);
create policy "featured_items_admin_manage" on public.featured_items
  for all using (public.is_admin()) with check (public.is_admin());
create policy "audit_logs_admin_read" on public.audit_logs
  for select using (public.is_admin());
create policy "platform_settings_public_read" on public.platform_settings
  for select using (true);
create policy "platform_settings_admin_manage" on public.platform_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- STORAGE BUCKETS
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('artisan-avatars', 'artisan-avatars', true, 3145728, array['image/jpeg', 'image/png', 'image/webp']),
  ('shop-images', 'shop-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('verification-documents', 'verification-documents', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy "storage_public_images_read" on storage.objects
  for select using (bucket_id in ('product-images', 'artisan-avatars', 'shop-images'));

create policy "storage_auth_upload_own_folder" on storage.objects
  for insert with check (
    auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "storage_verification_private_read" on storage.objects
  for select using (
    bucket_id = 'verification-documents'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
