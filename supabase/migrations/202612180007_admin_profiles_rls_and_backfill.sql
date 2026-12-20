-- ============================================================================
-- HUNARIM.UZ — ADMIN PROFILES VISIBILITY, ROLE SYNC & BACKFILL (MIGRATION 0007)
-- Ensures verified admins (via profiles.role or user_roles) can list/manage all
-- registered profiles, backfills any auth.users missing from public.profiles,
-- and keeps profiles.role strictly synchronized with highest RBAC priority.
-- ============================================================================

-- 1. Check both public.profiles and public.user_roles in RBAC helper functions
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
  ) or exists (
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
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  ) or exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

-- 2. Backfill any auth.users rows that do not yet exist in public.profiles
insert into public.profiles (id, full_name, email, phone, role, email_verified, created_at)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(u.email, ''), '@', 1), 'Foydalanuvchi'),
  coalesce(u.email, u.id::text || '@unknown.local'),
  coalesce(u.raw_user_meta_data ->> 'phone', ''),
  coalesce(
    (
      select ur.role
      from public.user_roles ur
      where ur.user_id = u.id
      order by case ur.role when 'admin' then 1 when 'artisan' then 2 else 3 end
      limit 1
    ),
    case
      when exists (select 1 from public.artisan_profiles ap where ap.user_id = u.id) then 'artisan'
      when (u.raw_user_meta_data ->> 'account_type') = 'artisan' then 'artisan'
      else 'customer'
    end
  ),
  u.email_confirmed_at is not null,
  coalesce(u.created_at, timezone('utc', now()))
from auth.users u
on conflict (id) do update
  set
    email = case
      when coalesce(trim(public.profiles.email), '') = '' and coalesce(trim(excluded.email), '') <> ''
      then excluded.email
      else public.profiles.email
    end,
    full_name = case
      when coalesce(trim(public.profiles.full_name), '') = '' and coalesce(trim(excluded.full_name), '') <> ''
      then excluded.full_name
      else public.profiles.full_name
    end,
    email_verified = public.profiles.email_verified or excluded.email_verified,
    updated_at = timezone('utc', now());

-- 3. Ensure user_roles has matching rows for existing profiles (including admins)
insert into public.user_roles (user_id, role)
select p.id, p.role
from public.profiles p
where p.role in ('customer', 'artisan', 'admin')
on conflict (user_id, role) do nothing;

-- 4. Reconcile profiles.role strictly by RBAC precedence: admin > artisan > customer
update public.profiles p
set role = case
  when exists (
    select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'admin'
  ) or p.role = 'admin' then 'admin'
  when exists (
    select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'artisan'
  ) or exists (
    select 1 from public.artisan_profiles ap where ap.user_id = p.id
  ) or p.role = 'artisan' then 'artisan'
  else 'customer'
end,
updated_at = timezone('utc', now())
where p.role is distinct from (
  case
    when exists (
      select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'admin'
    ) or p.role = 'admin' then 'admin'
    when exists (
      select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'artisan'
    ) or exists (
      select 1 from public.artisan_profiles ap where ap.user_id = p.id
    ) or p.role = 'artisan' then 'artisan'
    else 'customer'
  end
);

-- 5. Keep profiles.role synced whenever user_roles changes
create or replace function public.sync_user_roles_to_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_user_id uuid;
  v_next_role text;
begin
  v_target_user_id := coalesce(new.user_id, old.user_id);
  if v_target_user_id is null then
    return coalesce(new, old);
  end if;

  select coalesce(
    (
      select ur.role
      from public.user_roles ur
      where ur.user_id = v_target_user_id
      order by case ur.role when 'admin' then 1 when 'artisan' then 2 else 3 end
      limit 1
    ),
    case
      when exists (select 1 from public.artisan_profiles ap where ap.user_id = v_target_user_id) then 'artisan'
      else 'customer'
    end
  ) into v_next_role;

  update public.profiles
  set role = v_next_role,
      updated_at = timezone('utc', now())
  where id = v_target_user_id
    and role is distinct from v_next_role;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_user_roles_sync_profile_role on public.user_roles;
create trigger trg_user_roles_sync_profile_role
  after insert or update or delete on public.user_roles
  for each row execute function public.sync_user_roles_to_profile_role();

-- 6. Guarantee admin SELECT / UPDATE RLS policies on public.profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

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

-- 7. Security-definer RPC for admins to list all profiles with authoritative auth.users email fallback
create or replace function public.admin_list_all_profiles()
returns table (
  id uuid,
  full_name text,
  email text,
  phone text,
  avatar_url text,
  region text,
  role text,
  account_status text,
  email_verified boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Faqat administratorlar barcha foydalanuvchilarni ko''ra oladi';
  end if;

  return query
  select
    p.id,
    coalesce(nullif(trim(p.full_name), ''), nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(p.email, u.email, ''), '@', 1), 'Foydalanuvchi') as full_name,
    coalesce(nullif(trim(p.email), ''), u.email, '') as email,
    coalesce(p.phone, '') as phone,
    p.avatar_url,
    coalesce(nullif(trim(p.region), ''), 'Toshkent shahri') as region,
    case
      when p.role = 'admin' or exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'admin') then 'admin'
      when p.role = 'artisan' or exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'artisan') or exists (select 1 from public.artisan_profiles ap where ap.user_id = p.id) then 'artisan'
      else 'customer'
    end as role,
    p.account_status,
    (p.email_verified or u.email_confirmed_at is not null) as email_verified,
    p.created_at
  from public.profiles p
  left join auth.users u on u.id = p.id
  order by p.created_at desc;
end;
$$;
