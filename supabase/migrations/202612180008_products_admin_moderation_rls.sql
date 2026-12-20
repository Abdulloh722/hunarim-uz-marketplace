-- ============================================================================
-- HUNARIM.UZ — ADMIN PRODUCT MODERATION RLS & SECURITY-DEFINER RPC (0008)
-- Ensures admin product rejection/approval reliably persists in public.products,
-- clears is_featured on non-published items, and enables realtime updates.
-- ============================================================================

-- 1. Clean up any non-published products still marked as featured
update public.products
set is_featured = false,
    updated_at = timezone('utc', now())
where status <> 'published'
  and is_featured = true;

-- 2. Re-affirm strict public read + explicit admin management RLS on public.products
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select using (
    status = 'published'
    or artisan_id = public.current_artisan_id()
    or public.is_admin()
  );

drop policy if exists "products_artisan_manage" on public.products;
create policy "products_artisan_manage" on public.products
  for all
  using (artisan_id = public.current_artisan_id() or public.is_admin())
  with check (artisan_id = public.current_artisan_id() or public.is_admin());

drop policy if exists "products_admin_manage" on public.products;
create policy "products_admin_manage" on public.products
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- 3. Security-definer RPC for atomic admin product moderation
create or replace function public.admin_moderate_product(
  p_product_id uuid,
  p_status text,
  p_reason text default null
)
returns setof public.products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reason text;
  v_row public.products%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Faqat administratorlar e''lonlarni moderatsiya qila oladi';
  end if;

  if p_status not in ('draft', 'pending_moderation', 'published', 'rejected', 'archived', 'out_of_stock') then
    raise exception 'Noto''g''ri mahsulot holati: %', p_status;
  end if;

  if p_status = 'rejected' then
    v_reason := coalesce(nullif(trim(p_reason), ''), 'Moderator tomonidan bekor qilindi / rad etildi');
  else
    v_reason := null;
  end if;

  update public.products
  set
    status = p_status,
    is_featured = case when p_status <> 'published' then false else is_featured end,
    rejection_reason = v_reason,
    moderation_note = v_reason,
    updated_at = timezone('utc', now())
  where id = p_product_id
  returning * into v_row;

  if not found then
    raise exception 'Mahsulot topilmadi';
  end if;

  return next v_row;
end;
$$;

-- 4. Enable realtime broadcast on public.products and public.platform_settings
do $$
begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object or undefined_object then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.platform_settings;
exception when duplicate_object or undefined_object then
  null;
end $$;
