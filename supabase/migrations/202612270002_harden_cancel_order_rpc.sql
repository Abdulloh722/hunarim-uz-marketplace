-- Harden cancel_order_and_restore_stock RPC: ownership/role check, status guard, search_path, grants
create or replace function public.cancel_order_and_restore_stock(
  p_order_id uuid,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_order public.orders%rowtype;
  v_item record;
begin
  if v_actor is null then
    raise exception 'Autentifikatsiya talab qilinadi' using errcode = '42501';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Buyurtma topilmadi';
  end if;

  if not (
    v_order.customer_id = v_actor
    or v_order.artisan_id = public.current_artisan_id()
    or public.is_admin()
  ) then
    raise exception 'Bu buyurtmani bekor qilishga ruxsat yo''q' using errcode = '42501';
  end if;

  if v_order.status = 'cancelled' then
    return;
  end if;

  if v_order.status not in ('pending', 'confirmed') then
    raise exception 'Faqat kutilayotgan yoki tasdiqlangan buyurtmani bekor qilish mumkin';
  end if;

  for v_item in
    select product_id, quantity
    from public.order_items
    where order_id = p_order_id
  loop
    update public.products
    set
      stock_quantity = coalesce(stock_quantity, 0) + v_item.quantity,
      status = case when status = 'out_of_stock' then 'published' else status end,
      updated_at = now()
    where id = v_item.product_id;
  end loop;

  update public.orders
  set
    status = 'cancelled',
    updated_at = now()
  where id = p_order_id;
end;
$$;

revoke all on function public.cancel_order_and_restore_stock(uuid, text) from public;
revoke all on function public.cancel_order_and_restore_stock(uuid, text) from anon;
grant execute on function public.cancel_order_and_restore_stock(uuid, text) to authenticated;
grant execute on function public.cancel_order_and_restore_stock(uuid, text) to service_role;
