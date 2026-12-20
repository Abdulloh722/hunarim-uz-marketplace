-- ============================================================================
-- HUNARIM.UZ — PAYMENT HARDENING, UZUM SUPPORT & WEBHOOK IDEMPOTENCY
-- Adds durable webhook event idempotency tracking, atomic verified payment
-- reconciliation RPC (service_role only), Uzum provider support, and guards
-- preventing client tampering with order payment statuses or terminal states.
-- ============================================================================

-- 1. Extend checkout payment_method & payments provider constraints for Uzum and live modes
alter table public.checkouts
  drop constraint if exists checkouts_payment_method_check;

alter table public.checkouts
  add constraint checkouts_payment_method_check check (
    payment_method in (
      'click_sandbox',
      'payme_sandbox',
      'uzum_sandbox',
      'click',
      'payme',
      'uzum',
      'manual_transfer',
      'cash_on_delivery'
    )
  );

alter table public.payments
  drop constraint if exists payments_provider_check;

alter table public.payments
  add constraint payments_provider_check check (
    provider in ('click', 'payme', 'uzum', 'manual', 'cash_on_delivery')
  );

-- 2. Add provider tracking metadata columns on payments
alter table public.payments
  add column if not exists provider_event_id text,
  add column if not exists external_transaction_id text,
  add column if not exists payment_url text,
  add column if not exists mode text not null default 'sandbox'
    check (mode in ('live', 'sandbox', 'manual')),
  add column if not exists failure_reason text;

create index if not exists idx_payments_checkout_id on public.payments(checkout_id);
create index if not exists idx_payments_external_tx on public.payments(provider, external_transaction_id)
  where external_transaction_id is not null;

-- 3. Dedicated durable idempotency table for incoming provider webhook events
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('click', 'payme', 'uzum')),
  event_id text not null,
  transaction_ref text,
  checkout_id uuid references public.checkouts(id) on delete set null,
  action text not null check (action in ('complete', 'cancel', 'refund', 'check', 'create')),
  amount_uzs bigint not null check (amount_uzs >= 0),
  currency text not null default 'UZS' check (currency = 'UZS'),
  signature_verified boolean not null default false,
  outcome text not null check (outcome in ('processed', 'idempotent', 'rejected')),
  rejection_reason text,
  payload_summary jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default timezone('utc', now()),
  processed_at timestamptz,
  unique (provider, event_id)
);

create index if not exists idx_payment_webhook_events_tx_ref
  on public.payment_webhook_events(transaction_ref);
create index if not exists idx_payment_webhook_events_checkout
  on public.payment_webhook_events(checkout_id);

alter table public.payment_webhook_events enable row level security;

drop policy if exists "payment_webhook_events_admin_read" on public.payment_webhook_events;
create policy "payment_webhook_events_admin_read" on public.payment_webhook_events
  for select using (public.is_admin());

-- Lock down direct mutations to service_role only (Edge Functions)
revoke insert, update, delete on public.payment_webhook_events from public, anon, authenticated;
revoke insert, update, delete on public.payments from public, anon, authenticated;

-- 4. Guard trigger preventing non-service_role clients from altering financial fields or terminal order states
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

    if new.payment_status is distinct from old.payment_status and not public.is_admin() then
      select c.payment_method into v_checkout_payment_method
      from public.checkouts c
      where c.id = old.checkout_id;

      if not (
        v_checkout_payment_method = 'cash_on_delivery'
        and old.artisan_id = public.current_artisan_id()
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

drop trigger if exists trg_orders_guard_financials on public.orders;
create trigger trg_orders_guard_financials
  before update on public.orders
  for each row execute function public.guard_order_financial_fields();

-- Tighten orders update policy with explicit with check
drop policy if exists "orders_authorized_update" on public.orders;
create policy "orders_authorized_update" on public.orders
  for update
  using (
    artisan_id = public.current_artisan_id()
    or customer_id = auth.uid()
    or public.is_admin()
  )
  with check (
    artisan_id = public.current_artisan_id()
    or customer_id = auth.uid()
    or public.is_admin()
  );

-- 5. Update create_marketplace_checkout to support Uzum & live payment methods cleanly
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
  v_provider text;
  v_mode text;
  v_free_threshold bigint := 650000;
begin
  if v_customer_id is null then
    raise exception 'Foydalanuvchi tizimga kirmagan';
  end if;

  if p_idempotency_key is null or length(trim(p_idempotency_key)) < 6 then
    raise exception 'Idempotency key is required';
  end if;

  if p_payment_method not in (
    'click_sandbox', 'payme_sandbox', 'uzum_sandbox',
    'click', 'payme', 'uzum',
    'manual_transfer', 'cash_on_delivery'
  ) then
    raise exception 'Unsupported payment method: %', p_payment_method;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart items cannot be empty';
  end if;

  if exists (select 1 from public.payments where idempotency_key = p_idempotency_key) then
    select checkout_id into v_checkout_id from public.payments where idempotency_key = p_idempotency_key;
    return v_checkout_id;
  end if;

  v_provider := case
    when p_payment_method in ('click_sandbox', 'click') then 'click'
    when p_payment_method in ('payme_sandbox', 'payme') then 'payme'
    when p_payment_method in ('uzum_sandbox', 'uzum') then 'uzum'
    when p_payment_method = 'cash_on_delivery' then 'cash_on_delivery'
    else 'manual'
  end;

  v_mode := case
    when p_payment_method in ('click', 'payme', 'uzum') then 'live'
    when p_payment_method in ('click_sandbox', 'payme_sandbox', 'uzum_sandbox') then 'sandbox'
    else 'manual'
  end;

  v_checkout_ref := 'HNR-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text, 1, 6));

  insert into public.checkouts (
    checkout_reference, customer_id, customer_name, customer_phone,
    delivery_region, delivery_address, delivery_method, payment_method, total_amount_uzs
  ) values (
    v_checkout_ref, v_customer_id, trim(p_customer_name), trim(p_customer_phone),
    p_delivery_region, trim(p_delivery_address), p_delivery_method, p_payment_method, 0
  ) returning id into v_checkout_id;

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
      'pending',
      case when p_payment_method in ('cash_on_delivery') then 'unpaid' else 'pending' end,
      0, 0, 0,
      jsonb_build_array(jsonb_build_object('status', 'pending', 'at', timezone('utc', now()), 'note', 'Buyurtma yaratildi'))
    ) returning id into v_order_id;

    for v_item in
      select x.product_id, x.quantity
      from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
      join public.products p on p.id = x.product_id
      where p.artisan_id = v_artisan.artisan_id
    loop
      if v_item.quantity is null or v_item.quantity <= 0 then
        raise exception 'Invalid item quantity';
      end if;

      select * into v_product from public.products where id = v_item.product_id for update;
      if not found or v_product.status <> 'published' or v_product.stock_quantity < v_item.quantity then
        raise exception 'Mahsulot yetarli emas: %', coalesce(v_product.name, v_item.product_id::text);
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

    v_shipping_fee := case
      when p_delivery_method = 'pickup' then 0
      when v_order_subtotal >= v_free_threshold then 0
      when p_delivery_method = 'postal' then 25000
      else 35000
    end;

    update public.orders
    set subtotal_uzs = v_order_subtotal,
        shipping_fee_uzs = v_shipping_fee,
        total_uzs = v_order_subtotal + v_shipping_fee
    where id = v_order_id;

    v_total_uzs := v_total_uzs + v_order_subtotal + v_shipping_fee;
  end loop;

  if v_total_uzs <= 0 then
    raise exception 'Checkout total must be greater than zero';
  end if;

  update public.checkouts set total_amount_uzs = v_total_uzs where id = v_checkout_id;

  insert into public.payments (
    checkout_id, provider, transaction_ref, idempotency_key, amount_uzs, currency, status, mode
  ) values (
    v_checkout_id,
    v_provider,
    'TX-' || v_checkout_ref,
    p_idempotency_key,
    v_total_uzs,
    'UZS',
    case when p_payment_method = 'cash_on_delivery' then 'initiated' else 'pending' end,
    v_mode
  );

  return v_checkout_id;
end;
$$;

-- 6. Atomic, idempotent server-side webhook reconciliation RPC (service_role only)
create or replace function public.apply_verified_payment_event(
  p_provider text,
  p_event_id text,
  p_transaction_ref text,
  p_external_transaction_id text,
  p_checkout_id uuid,
  p_action text,
  p_amount_uzs bigint,
  p_currency text,
  p_payload_summary jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_event public.payment_webhook_events%rowtype;
  v_payment public.payments%rowtype;
  v_orders_total bigint := 0;
  v_order_count integer := 0;
  v_next_payment_status text;
  v_next_order_payment_status text;
  v_now timestamptz := timezone('utc', now());
begin
  if p_provider not in ('click', 'payme', 'uzum') then
    return jsonb_build_object('ok', false, 'status_code', 400, 'code', 'INVALID_PROVIDER', 'error', 'Unsupported payment provider');
  end if;

  if p_action not in ('complete', 'cancel', 'refund') then
    return jsonb_build_object('ok', false, 'status_code', 400, 'code', 'INVALID_ACTION', 'error', 'Unsupported payment action');
  end if;

  if upper(coalesce(p_currency, '')) <> 'UZS' then
    return jsonb_build_object('ok', false, 'status_code', 400, 'code', 'INVALID_CURRENCY', 'error', 'Only UZS currency is accepted');
  end if;

  if p_amount_uzs is null or p_amount_uzs <= 0 then
    return jsonb_build_object('ok', false, 'status_code', 400, 'code', 'INVALID_AMOUNT', 'error', 'Amount must be a positive integer in UZS');
  end if;

  -- Check durable event idempotency first
  select * into v_existing_event
  from public.payment_webhook_events
  where provider = p_provider and event_id = p_event_id;

  if found then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'status_code', 200,
      'outcome', v_existing_event.outcome,
      'event_id', p_event_id
    );
  end if;

  -- Lock payment record
  select * into v_payment
  from public.payments
  where transaction_ref = p_transaction_ref
  for update;

  if not found then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, rejection_reason, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, p_checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'rejected', 'Payment record not found', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', false, 'status_code', 404, 'code', 'PAYMENT_NOT_FOUND', 'error', 'Payment record not found');
  end if;

  if v_payment.provider <> p_provider then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, rejection_reason, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'rejected', 'Provider mismatch', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', false, 'status_code', 400, 'code', 'PROVIDER_MISMATCH', 'error', 'Webhook provider does not match payment record');
  end if;

  if p_checkout_id is not null and v_payment.checkout_id <> p_checkout_id then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, rejection_reason, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'rejected', 'Checkout ID mismatch', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', false, 'status_code', 400, 'code', 'CHECKOUT_MISMATCH', 'error', 'Webhook checkout_id does not match payment record');
  end if;

  -- Lock associated orders and verify stored total matches both payment and webhook amount
  perform 1 from public.orders where checkout_id = v_payment.checkout_id for update;
  select coalesce(sum(total_uzs), 0), count(*)
    into v_orders_total, v_order_count
  from public.orders
  where checkout_id = v_payment.checkout_id;

  if v_order_count = 0 or v_payment.amount_uzs <> p_amount_uzs or v_orders_total <> p_amount_uzs then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, rejection_reason, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'rejected', 'Amount mismatch against stored order total', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', false, 'status_code', 400, 'code', 'AMOUNT_MISMATCH', 'error', 'Paid amount does not match stored order total');
  end if;

  -- Idempotent repeat on finalized payment
  if (p_action = 'complete' and v_payment.status = 'paid')
     or (p_action = 'refund' and v_payment.status = 'refunded')
     or (p_action = 'cancel' and v_payment.status = 'cancelled') then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'idempotent', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', true, 'idempotent', true, 'status_code', 200, 'status', v_payment.status);
  end if;

  -- Terminal state protection: never overwrite refunded or cancelled with stale events
  if v_payment.status in ('refunded', 'cancelled') then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, rejection_reason, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'rejected', 'Terminal payment state cannot be overwritten', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', false, 'status_code', 409, 'code', 'TERMINAL_STATE', 'error', 'Payment is already in a terminal state');
  end if;

  -- Prevent cancel after paid (must use refund)
  if p_action = 'cancel' and v_payment.status = 'paid' then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, rejection_reason, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'rejected', 'Paid payment cannot be cancelled; use refund', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', false, 'status_code', 409, 'code', 'INVALID_TRANSITION', 'error', 'Paid payment cannot be cancelled; issue a refund instead');
  end if;

  -- Prevent refund before paid
  if p_action = 'refund' and v_payment.status <> 'paid' then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, rejection_reason, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'rejected', 'Only paid payments can be refunded', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', false, 'status_code', 409, 'code', 'INVALID_TRANSITION', 'error', 'Only paid payments can be refunded');
  end if;

  -- Also verify no order under this checkout is already terminal when applying complete
  if p_action = 'complete' and exists (
    select 1 from public.orders
    where checkout_id = v_payment.checkout_id and status in ('refunded', 'cancelled')
  ) then
    insert into public.payment_webhook_events (
      provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
      signature_verified, outcome, rejection_reason, payload_summary, processed_at
    ) values (
      p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
      true, 'rejected', 'Order is already cancelled or refunded', coalesce(p_payload_summary, '{}'::jsonb), v_now
    ) on conflict (provider, event_id) do nothing;

    return jsonb_build_object('ok', false, 'status_code', 409, 'code', 'ORDER_TERMINAL_STATE', 'error', 'Order is already in a terminal state');
  end if;

  v_next_payment_status := case
    when p_action = 'complete' then 'paid'
    when p_action = 'refund' then 'refunded'
    else 'cancelled'
  end;

  v_next_order_payment_status := case
    when p_action = 'complete' then 'paid'
    when p_action = 'refund' then 'refunded'
    else 'failed'
  end;

  update public.payments
  set status = v_next_payment_status,
      signature_verified = true,
      provider_event_id = p_event_id,
      external_transaction_id = coalesce(p_external_transaction_id, external_transaction_id),
      reconciled_at = v_now,
      provider_payload = coalesce(p_payload_summary, '{}'::jsonb),
      failure_reason = case when p_action = 'cancel' then 'Cancelled by provider webhook' else null end
  where id = v_payment.id;

  update public.orders
  set payment_status = v_next_order_payment_status,
      status = case
        when p_action = 'refund' and status not in ('refunded', 'cancelled') then 'refunded'
        when p_action = 'cancel' and status in ('pending', 'confirmed') then 'cancelled'
        else status
      end,
      status_history = status_history || jsonb_build_array(
        jsonb_build_object(
          'status',
          case
            when p_action = 'refund' then 'refunded'
            when p_action = 'cancel' and status in ('pending', 'confirmed') then 'cancelled'
            else status
          end,
          'at', v_now,
          'note',
          case
            when p_action = 'complete' then 'To''lov tasdiqlandi (' || upper(p_provider) || ')'
            when p_action = 'refund' then 'To''lov qaytarildi (' || upper(p_provider) || ')'
            else 'To''lov bekor qilindi (' || upper(p_provider) || ')'
          end
        )
      )
  where checkout_id = v_payment.checkout_id
    and status not in ('refunded', 'cancelled');

  insert into public.payment_webhook_events (
    provider, event_id, transaction_ref, checkout_id, action, amount_uzs, currency,
    signature_verified, outcome, payload_summary, processed_at
  ) values (
    p_provider, p_event_id, p_transaction_ref, v_payment.checkout_id, p_action, p_amount_uzs, 'UZS',
    true, 'processed', coalesce(p_payload_summary, '{}'::jsonb), v_now
  );

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'status_code', 200,
    'status', v_next_payment_status,
    'checkout_id', v_payment.checkout_id,
    'event_id', p_event_id
  );
end;
$$;

-- Restrict RPC strictly to service_role (Edge Functions)
revoke all on function public.apply_verified_payment_event(
  text, text, text, text, uuid, text, bigint, text, jsonb
) from public, anon, authenticated;
grant execute on function public.apply_verified_payment_event(
  text, text, text, text, uuid, text, bigint, text, jsonb
) to service_role;
