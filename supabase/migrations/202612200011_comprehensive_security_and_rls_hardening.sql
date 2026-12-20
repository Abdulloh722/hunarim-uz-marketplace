-- ============================================================================
-- HUNARIM.UZ — COMPREHENSIVE SECURITY, RLS & STORAGE HARDENING (MIGRATION 0011)
-- Closes remaining least-privilege gaps across profiles, orders, products,
-- reviews, messages, notifications, reports, support tickets, RPC grants,
-- and Supabase Storage buckets/objects.
-- ============================================================================

-- 1. Guarantee RLS is enabled on every application table (including newer tables)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_roles', 'artisan_profiles', 'artisan_verifications',
    'artisan_shops', 'categories', 'products', 'product_images',
    'product_favorites', 'carts', 'cart_items', 'addresses', 'checkouts',
    'orders', 'order_items', 'payments', 'payment_webhook_events',
    'reviews', 'conversations', 'messages', 'notifications', 'reports',
    'support_tickets', 'featured_items', 'audit_logs', 'platform_settings',
    'otp_challenges', 'otp_rate_events'
  ]
  loop
    if to_regclass('public.' || tbl) is not null then
      execute format('alter table public.%I enable row level security;', tbl);
    end if;
  end loop;
end $$;

-- Re-affirm service_role-only lockouts on internal payment & OTP tables
revoke insert, update, delete on public.payment_webhook_events from public, anon, authenticated;
revoke insert, update, delete on public.payments from public, anon, authenticated;
revoke all on public.otp_challenges from public, anon, authenticated;
revoke all on public.otp_rate_events from public, anon, authenticated;

-- Re-affirm audit_logs cannot be altered or deleted by clients
revoke update, delete on public.audit_logs from public, anon, authenticated;

-- 2. Harden profiles INSERT/UPDATE privilege escalation guard (defense-in-depth)
create or replace function public.prevent_non_admin_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_is_service boolean := (v_jwt_role = 'service_role' or current_user in ('postgres', 'service_role'));
begin
  if v_is_service then
    return new;
  end if;

  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      if new.role is distinct from 'customer' then
        raise exception 'Yangi foydalanuvchi rolini oshirish taqiqlangan';
      end if;
      if new.account_status is distinct from 'active' then
        raise exception 'Hisob holatini mustaqil belgilash taqiqlangan';
      end if;
    else
      if new.role is distinct from old.role then
        raise exception 'Foydalanuvchi rolini mustaqil o''zgartirish taqiqlangan';
      end if;
      if new.account_status is distinct from old.account_status then
        raise exception 'Hisob holatini mustaqil o''zgartirish taqiqlangan';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_lock_role on public.profiles;
create trigger trg_profiles_lock_role
  before insert or update on public.profiles
  for each row execute function public.prevent_non_admin_profile_role_change();

-- 3. Harden artisan_profiles against self-featuring / rating tampering
drop policy if exists "artisan_profiles_owner_update" on public.artisan_profiles;
create policy "artisan_profiles_owner_update" on public.artisan_profiles
  for update
  using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin() or (
      user_id = auth.uid()
      and verification_status = (select ap.verification_status from public.artisan_profiles ap where ap.id = artisan_profiles.id)
      and is_featured = (select ap.is_featured from public.artisan_profiles ap where ap.id = artisan_profiles.id)
      and rating_avg = (select ap.rating_avg from public.artisan_profiles ap where ap.id = artisan_profiles.id)
      and reviews_count = (select ap.reviews_count from public.artisan_profiles ap where ap.id = artisan_profiles.id)
    )
  );

drop policy if exists "artisan_verifications_admin_delete" on public.artisan_verifications;
create policy "artisan_verifications_admin_delete" on public.artisan_verifications
  for delete using (public.is_admin());

-- 4. Fix INSERT-safe trigger on products & lock server-managed metrics/ownership
create or replace function public.enforce_product_moderation_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_is_service boolean := (v_jwt_role = 'service_role' or current_user in ('postgres', 'service_role'));
begin
  if v_is_service then
    return new;
  end if;

  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending_moderation';
      new.rejection_reason := null;
      new.moderation_note := null;
      new.is_featured := false;
      new.views_count := 0;
      new.sales_count := 0;
      new.rating_avg := 0.00;
      new.reviews_count := 0;
      return new;
    end if;

    -- Prevent ownership transfer & metric spoofing on UPDATE
    new.artisan_id := old.artisan_id;
    new.shop_id := old.shop_id;
    new.is_featured := old.is_featured;
    new.views_count := old.views_count;
    new.sales_count := old.sales_count;
    new.rating_avg := old.rating_avg;
    new.reviews_count := old.reviews_count;

    -- Never allow owner self-approving ('published') or forging 'rejected'
    if new.status not in ('pending_moderation', 'archived', 'draft', 'out_of_stock') then
      new.status := 'pending_moderation';
    end if;

    -- Re-trigger moderation if listing content changes
    if (
      new.name is distinct from old.name
      or new.description is distinct from old.description
      or new.price_uzs is distinct from old.price_uzs
      or new.category_id is distinct from old.category_id
      or new.stock_quantity is distinct from old.stock_quantity
      or new.made_to_order is distinct from old.made_to_order
      or new.lead_time_text is distinct from old.lead_time_text
      or new.delivery_options is distinct from old.delivery_options
      or new.materials is distinct from old.materials
    ) then
      new.status := 'pending_moderation';
      new.rejection_reason := null;
      new.moderation_note := null;
    elsif old.status = 'rejected' and new.status <> 'rejected' then
      new.status := 'pending_moderation';
      new.rejection_reason := null;
      new.moderation_note := null;
    elsif old.status = 'archived' and new.status <> 'archived' then
      new.status := 'pending_moderation';
      new.rejection_reason := null;
      new.moderation_note := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_products_enforce_moderation on public.products;
create trigger trg_products_enforce_moderation
  before insert or update on public.products
  for each row execute function public.enforce_product_moderation_rules();

-- 5. Enforce order status transition boundaries by role (customer cancel only)
create or replace function public.guard_order_financial_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_is_service boolean := (v_jwt_role = 'service_role' or current_user in ('postgres', 'service_role'));
  v_checkout_payment_method text;
  v_is_owner_customer boolean := (old.customer_id = auth.uid());
  v_is_owner_artisan boolean := (old.artisan_id = public.current_artisan_id());
begin
  if old.status in ('refunded', 'cancelled') and new.status is distinct from old.status then
    raise exception 'Terminal order state (%) cannot be changed to %', old.status, new.status;
  end if;

  if not v_is_service then
    if new.total_uzs is distinct from old.total_uzs
       or new.subtotal_uzs is distinct from old.subtotal_uzs
       or new.shipping_fee_uzs is distinct from old.shipping_fee_uzs
       or new.checkout_id is distinct from old.checkout_id
       or new.customer_id is distinct from old.customer_id
       or new.artisan_id is distinct from old.artisan_id then
      raise exception 'Order financial amounts and ownership cannot be modified directly';
    end if;

    -- Customer (non-artisan, non-admin) can only cancel pending/confirmed orders
    if v_is_owner_customer and not v_is_owner_artisan and not public.is_admin() then
      if new.status is distinct from old.status then
        if not (old.status in ('pending', 'confirmed') and new.status = 'cancelled') then
          raise exception 'Xaridor faqat kutilayotgan buyurtmani bekor qilishi mumkin';
        end if;
      end if;
    end if;

    if new.payment_status is distinct from old.payment_status and not public.is_admin() then
      select c.payment_method into v_checkout_payment_method
      from public.checkouts c
      where c.id = old.checkout_id;

      if not (
        v_checkout_payment_method = 'cash_on_delivery'
        and v_is_owner_artisan
        and new.status = 'delivered'
        and new.payment_status = 'paid'
      ) then
        raise exception 'Order payment_status can only be updated by verified server webhook';
      end if;
    end if;
  end if;

  return new;
end;
$$;

-- 6. Explicit WITH CHECK on cart_items, tightened reviews, conversations, messages, notifications, reports & support_tickets
drop policy if exists "cart_items_own_manage" on public.cart_items;
create policy "cart_items_own_manage" on public.cart_items
  for all
  using (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = auth.uid()));

drop policy if exists "reviews_customer_insert" on public.reviews;
create policy "reviews_customer_insert" on public.reviews
  for insert with check (
    customer_id = auth.uid()
    and is_published = true
    and exists (
      select 1 from public.products p
      where p.id = reviews.product_id
        and p.artisan_id = reviews.artisan_id
    )
  );

drop policy if exists "reviews_customer_update_own" on public.reviews;
create policy "reviews_customer_update_own" on public.reviews
  for update
  using (customer_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin() or (
      customer_id = auth.uid()
      and product_id = (select r.product_id from public.reviews r where r.id = reviews.id)
      and artisan_id = (select r.artisan_id from public.reviews r where r.id = reviews.id)
      and is_published = (select r.is_published from public.reviews r where r.id = reviews.id)
    )
  );

drop policy if exists "reviews_customer_delete_own" on public.reviews;
create policy "reviews_customer_delete_own" on public.reviews
  for delete using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "conversations_participant_access" on public.conversations;
create policy "conversations_participant_select" on public.conversations
  for select using (
    customer_id = auth.uid()
    or artisan_id = public.current_artisan_id()
    or public.is_admin()
  );
create policy "conversations_participant_insert" on public.conversations
  for insert with check (
    customer_id = auth.uid()
    or artisan_id = public.current_artisan_id()
    or public.is_admin()
  );
create policy "conversations_participant_update" on public.conversations
  for update
  using (
    customer_id = auth.uid()
    or artisan_id = public.current_artisan_id()
    or public.is_admin()
  )
  with check (
    customer_id = auth.uid()
    or artisan_id = public.current_artisan_id()
    or public.is_admin()
  );

drop policy if exists "messages_participant_access" on public.messages;
create policy "messages_participant_select" on public.messages
  for select using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.customer_id = auth.uid() or c.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  );
create policy "messages_participant_insert" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.customer_id = auth.uid() or c.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  );
create policy "messages_participant_update_read" on public.messages
  for update
  using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.customer_id = auth.uid() or c.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  )
  with check (
    public.is_admin() or (
      body = (select m.body from public.messages m where m.id = messages.id)
      and sender_id = (select m.sender_id from public.messages m where m.id = messages.id)
      and conversation_id = (select m.conversation_id from public.messages m where m.id = messages.id)
    )
  );
create policy "messages_admin_delete" on public.messages
  for delete using (public.is_admin());

-- Notifications: users read/update-read/delete own; only admin/service_role inserts
drop policy if exists "notifications_own" on public.notifications;
create policy "notifications_own_select" on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());
create policy "notifications_own_update" on public.notifications
  for update using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin() or (
      user_id = auth.uid()
      and category = (select n.category from public.notifications n where n.id = notifications.id)
      and title = (select n.title from public.notifications n where n.id = notifications.id)
      and body = (select n.body from public.notifications n where n.id = notifications.id)
    )
  );
create policy "notifications_own_delete" on public.notifications
  for delete using (user_id = auth.uid() or public.is_admin());
create policy "notifications_admin_insert" on public.notifications
  for insert with check (public.is_admin());

-- Reports: bind reporter_id and force initial open status
drop policy if exists "reports_insert_any_auth" on public.reports;
create policy "reports_insert_any_auth" on public.reports
  for insert with check (
    auth.uid() is not null
    and reporter_id = auth.uid()
    and status = 'open'
    and resolved_by is null
  );

-- Support tickets: prevent user_id spoofing and forged admin replies
drop policy if exists "support_tickets_insert" on public.support_tickets;
create policy "support_tickets_insert" on public.support_tickets
  for insert with check (
    (user_id is null or user_id = auth.uid())
    and status = 'open'
    and admin_reply is null
    and char_length(trim(subject)) between 2 and 200
    and char_length(trim(message)) between 5 and 4000
  );

-- 7. Tighten RPC execute permissions (revoke from public/anon where auth is required)
revoke all on function public.admin_list_all_profiles() from public, anon;
grant execute on function public.admin_list_all_profiles() to authenticated;

revoke all on function public.admin_moderate_product(uuid, text, text) from public, anon;
grant execute on function public.admin_moderate_product(uuid, text, text) to authenticated;

revoke all on function public.upsert_artisan_onboarding(text, text, text, text, text, text, text, text, text, text, integer) from public, anon;
grant execute on function public.upsert_artisan_onboarding(text, text, text, text, text, text, text, text, text, text, integer) to authenticated;

revoke all on function public.create_marketplace_checkout(text, text, text, text, text, text, jsonb, text) from public, anon;
grant execute on function public.create_marketplace_checkout(text, text, text, text, text, text, jsonb, text) to authenticated;

-- 8. Harden Supabase Storage buckets & policies
update storage.buckets
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('product-images', 'shop-images');

update storage.buckets
set public = true,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'artisan-avatars';

update storage.buckets
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'application/pdf']
where id = 'verification-documents';

drop policy if exists "storage_public_images_read" on storage.objects;
create policy "storage_public_images_read" on storage.objects
  for select using (bucket_id in ('product-images', 'artisan-avatars', 'shop-images'));

drop policy if exists "storage_verification_private_read" on storage.objects;
create policy "storage_verification_private_read" on storage.objects
  for select using (
    bucket_id = 'verification-documents'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "storage_auth_upload_own_folder" on storage.objects;
create policy "storage_auth_upload_own_folder" on storage.objects
  for insert with check (
    auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
    and position('..' in name) = 0
    and (
      (
        bucket_id in ('product-images', 'artisan-avatars', 'shop-images')
        and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
      )
      or (
        bucket_id = 'verification-documents'
        and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'pdf')
      )
    )
  );

drop policy if exists "storage_auth_update_own_folder" on storage.objects;
create policy "storage_auth_update_own_folder" on storage.objects
  for update
  using (
    auth.uid() is not null
    and bucket_id in ('product-images', 'artisan-avatars', 'shop-images')
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    auth.uid() is not null
    and bucket_id in ('product-images', 'artisan-avatars', 'shop-images')
    and (storage.foldername(name))[1] = auth.uid()::text
    and position('..' in name) = 0
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

drop policy if exists "storage_auth_delete_own_folder" on storage.objects;
create policy "storage_auth_delete_own_folder" on storage.objects
  for delete using (
    auth.uid() is not null
    and (
      (
        bucket_id in ('product-images', 'artisan-avatars', 'shop-images')
        and (storage.foldername(name))[1] = auth.uid()::text
      )
      or public.is_admin()
    )
  );
