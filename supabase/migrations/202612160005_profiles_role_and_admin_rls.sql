-- ============================================================================
-- HUNARIM.UZ — PROFILES.ROLE & ADMIN RLS HARDENING
-- Derives verified roles strictly from public.profiles.role, blocks self-escalation
-- to admin, and enforces role = 'admin' across privileged tables and actions.
-- ============================================================================

-- 1. Add authoritative role column on public.profiles
alter table public.profiles
  add column if not exists role text not null default 'customer'
  check (role in ('customer', 'artisan', 'admin'));

-- Backfill profiles.role from user_roles (prioritizing admin > artisan > customer)
update public.profiles p
set role = coalesce(
  (
    select ur.role
    from public.user_roles ur
    where ur.user_id = p.id
    order by case ur.role when 'admin' then 1 when 'artisan' then 2 else 3 end
    limit 1
  ),
  'customer'
);

-- 2. Verify roles strictly from public.profiles
create or replace function public.has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = p_role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- 3. Update auth signup trigger so new accounts default to 'customer' (or 'artisan'), never 'admin'
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_requested_role text;
  v_safe_role text;
  v_full_name text;
  v_phone text;
  v_username text;
  v_artisan_id uuid;
begin
  v_requested_role := coalesce(new.raw_user_meta_data ->> 'account_type', 'customer');
  -- Strictly disallow 'admin' from client signup metadata
  v_safe_role := case when v_requested_role = 'artisan' then 'artisan' else 'customer' end;
  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1));
  v_phone := coalesce(new.raw_user_meta_data ->> 'phone', '');

  insert into public.profiles (id, full_name, email, phone, role, email_verified)
  values (
    new.id,
    v_full_name,
    new.email,
    v_phone,
    v_safe_role,
    new.email_confirmed_at is not null
  )
  on conflict (id) do update
    set email_verified = excluded.email_verified,
        updated_at = timezone('utc', now());

  insert into public.user_roles (user_id, role)
  values (new.id, v_safe_role)
  on conflict (user_id, role) do nothing;

  if v_safe_role = 'artisan' then
    v_username := lower(regexp_replace(v_full_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(new.id::text, 1, 6);
    insert into public.artisan_profiles (user_id, username, craft_specialty, region, district)
    values (new.id, v_username, 'An''anaviy hunarmandchilik', 'Toshkent shahri', 'Markaz')
    on conflict (user_id) do nothing
    returning id into v_artisan_id;

    if v_artisan_id is not null then
      insert into public.artisan_shops (artisan_id, shop_name, shop_slug, city)
      values (v_artisan_id, v_full_name || ' ustaxonasi', v_username, 'Toshkent')
      on conflict (artisan_id) do nothing;
    end if;
  end if;

  return new;
end;
$$;

-- 4. Defense-in-depth trigger preventing non-admins from altering profiles.role or account_status
create or replace function public.prevent_non_admin_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Foydalanuvchi rolini mustaqil o''zgartirish taqiqlangan';
    end if;
    if new.account_status is distinct from old.account_status then
      raise exception 'Hisob holatini mustaqil o''zgartirish taqiqlangan';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_lock_role on public.profiles;
create trigger trg_profiles_lock_role
  before update on public.profiles
  for each row execute function public.prevent_non_admin_profile_role_change();

-- 5. Tighten RLS policies on profiles, reports, support_tickets, and audit_logs
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (
    public.is_admin() or (
      id = auth.uid()
      and role = (select p.role from public.profiles p where p.id = auth.uid())
      and account_status = (select p.account_status from public.profiles p where p.id = auth.uid())
    )
  );

drop policy if exists "reports_admin_update" on public.reports;
create policy "reports_admin_update" on public.reports
  for update using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "support_tickets_admin_update" on public.support_tickets;
create policy "support_tickets_admin_update" on public.support_tickets
  for update using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "audit_logs_admin_insert" on public.audit_logs;
create policy "audit_logs_admin_insert" on public.audit_logs
  for insert with check (public.is_admin());
