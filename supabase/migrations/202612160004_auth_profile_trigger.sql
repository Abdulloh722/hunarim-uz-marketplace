-- ============================================================================
-- HUNARIM.UZ — AUTH USER PROFILE & ROLE TRIGGER (SECURITY HARDENED)
-- Automatically creates profile and safe role ('customer' or 'artisan' only)
-- when a user confirms or signs up via Supabase Auth.
-- ============================================================================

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
  -- Never trust 'admin' from client signup metadata
  v_safe_role := case when v_requested_role = 'artisan' then 'artisan' else 'customer' end;
  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1));
  v_phone := coalesce(new.raw_user_meta_data ->> 'phone', '');

  insert into public.profiles (id, full_name, email, phone, email_verified)
  values (
    new.id,
    v_full_name,
    new.email,
    v_phone,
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
