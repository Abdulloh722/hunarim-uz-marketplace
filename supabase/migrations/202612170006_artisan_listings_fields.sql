-- ============================================================================
-- HUNARIM.UZ — ARTISAN ONBOARDING & LISTINGS MODERATION FIELDS (MIGRATION 0006)
-- Adds missing artisan profile & product listing fields, enforces Zero-Spam
-- pending_moderation rules via trigger/RLS, and supports safe artisan onboarding.
-- ============================================================================

-- 1. Extend public.artisan_profiles with contact & social fields
alter table public.artisan_profiles
  add column if not exists full_name text,
  add column if not exists phone text,
  add column if not exists telegram_username text,
  add column if not exists instagram_url text;

-- 2. Extend public.products with listing workflow & moderation fields
alter table public.products
  add column if not exists rejection_reason text,
  add column if not exists delivery_options text[] not null default array['pickup', 'postal', 'courier']::text[],
  add column if not exists lead_time_text text not null default 'Tayyor, 1-3 kunda chiqaramiz',
  add column if not exists made_to_order boolean not null default false;

-- Backfill rejection_reason from moderation_note where rejected
update public.products
set rejection_reason = moderation_note
where status = 'rejected' and rejection_reason is null and moderation_note is not null;

-- 3. Enforce Zero-Spam moderation on public.products for non-admin writes
create or replace function public.enforce_product_moderation_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_featured := coalesce(old.is_featured, false);

    if tg_op = 'INSERT' then
      new.status := 'pending_moderation';
      new.rejection_reason := null;
      new.moderation_note := null;
      new.is_featured := false;
      return new;
    end if;

    -- On UPDATE by owner: never allow self-approving ('published') or forging rejection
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
      -- Owner reactivating/submitting a rejected product must go through moderation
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

-- 4. Tighten product_images write policy with explicit WITH CHECK
drop policy if exists "product_images_artisan_manage" on public.product_images;
create policy "product_images_artisan_manage" on public.product_images
  for all
  using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id
      and (p.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id
      and (p.artisan_id = public.current_artisan_id() or public.is_admin())
    )
  );

-- 5. Safe RPC for first-time artisan onboarding & profile updates (never grants admin)
create or replace function public.upsert_artisan_onboarding(
  p_full_name text,
  p_shop_name text,
  p_phone text,
  p_region text,
  p_district text,
  p_specialty text,
  p_bio text default '',
  p_avatar_url text default null,
  p_telegram_username text default null,
  p_instagram_url text default null,
  p_experience_years integer default 1
)
returns table (artisan_id uuid, shop_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_artisan_id uuid;
  v_shop_id uuid;
  v_slug text;
  v_current_role text;
begin
  if v_user_id is null then
    raise exception 'Avval tizimga kiring';
  end if;

  if char_length(trim(coalesce(p_full_name, ''))) < 3 then
    raise exception 'Ism-familiya kamida 3 ta belgidan iborat bo''lishi kerak';
  end if;

  if char_length(trim(coalesce(p_shop_name, ''))) < 3 then
    raise exception 'Ustaxona nomi kamida 3 ta belgidan iborat bo''lishi kerak';
  end if;

  v_slug := regexp_replace(lower(trim(p_shop_name)), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug = '' then
    v_slug := 'ustaxona';
  end if;
  v_slug := v_slug || '-' || substr(v_user_id::text, 1, 6);

  select role into v_current_role from public.profiles where id = v_user_id;

  -- Safely sync profile contact fields; promote only customer -> artisan (never admin)
  update public.profiles
  set
    full_name = trim(p_full_name),
    phone = trim(p_phone),
    region = trim(p_region),
    avatar_url = coalesce(nullif(trim(p_avatar_url), ''), avatar_url),
    role = case when v_current_role = 'customer' then 'artisan' else v_current_role end,
    updated_at = timezone('utc', now())
  where id = v_user_id;

  if v_current_role = 'customer' then
    insert into public.user_roles (user_id, role)
    values (v_user_id, 'artisan')
    on conflict (user_id, role) do nothing;
  end if;

  insert into public.artisan_profiles (
    user_id, username, full_name, phone, craft_specialty,
    experience_years, region, district, bio, avatar_url,
    telegram_username, instagram_url
  )
  values (
    v_user_id, v_slug, trim(p_full_name), trim(p_phone), trim(p_specialty),
    greatest(0, coalesce(p_experience_years, 1)), trim(p_region), trim(p_district),
    coalesce(trim(p_bio), ''), nullif(trim(p_avatar_url), ''),
    nullif(trim(p_telegram_username), ''), nullif(trim(p_instagram_url), '')
  )
  on conflict (user_id) do update
    set
      full_name = excluded.full_name,
      phone = excluded.phone,
      craft_specialty = excluded.craft_specialty,
      experience_years = excluded.experience_years,
      region = excluded.region,
      district = excluded.district,
      bio = excluded.bio,
      avatar_url = coalesce(excluded.avatar_url, public.artisan_profiles.avatar_url),
      telegram_username = excluded.telegram_username,
      instagram_url = excluded.instagram_url,
      updated_at = timezone('utc', now())
  returning id into v_artisan_id;

  insert into public.artisan_shops (
    artisan_id, shop_name, shop_slug, description, city, logo_url
  )
  values (
    v_artisan_id, trim(p_shop_name), v_slug, coalesce(trim(p_bio), ''),
    trim(p_district), nullif(trim(p_avatar_url), '')
  )
  on conflict (artisan_id) do update
    set
      shop_name = excluded.shop_name,
      description = case when trim(coalesce(p_bio, '')) <> '' then trim(p_bio) else public.artisan_shops.description end,
      city = excluded.city,
      logo_url = coalesce(nullif(trim(p_avatar_url), ''), public.artisan_shops.logo_url),
      updated_at = timezone('utc', now())
  returning id into v_shop_id;

  return query select v_artisan_id, v_shop_id;
end;
$$;

-- 6. Storage: 2 MB cap on artisan-avatars and owner delete policy
update storage.buckets
set file_size_limit = 2097152,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'artisan-avatars';

drop policy if exists "storage_auth_delete_own_folder" on storage.objects;
create policy "storage_auth_delete_own_folder" on storage.objects
  for delete using (
    auth.uid() is not null
    and bucket_id in ('product-images', 'artisan-avatars', 'shop-images')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
