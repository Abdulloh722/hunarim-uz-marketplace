-- ============================================================================
-- HUNARIM.UZ — SERVER-SIDE OTP CHALLENGES, RATE LIMITING & SINGLE-USE GUARD
-- Stores ONLY salted SHA-256 OTP hashes (never plaintext codes).
-- Access is strictly locked down to service_role (Edge Functions).
-- ============================================================================

create table if not exists public.otp_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  channel text not null check (channel in ('email', 'sms')),
  destination text not null,
  destination_hash text not null,
  purpose text not null default 'verify_account'
    check (purpose in ('verify_account', 'login', 'reset_password')),
  code_hash text not null,
  code_salt text not null,
  digits smallint not null default 6 check (digits in (4, 6)),
  attempts smallint not null default 0 check (attempts >= 0),
  max_attempts smallint not null default 5 check (max_attempts between 1 and 10),
  delivery_mode text not null default 'live'
    check (delivery_mode in ('live', 'preview', 'unconfigured')),
  provider_name text,
  ip_hash text,
  resend_available_at timestamptz not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  invalidated_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint otp_expires_after_created check (expires_at > created_at)
);

create index if not exists idx_otp_challenges_dest_created
  on public.otp_challenges(destination_hash, created_at desc);
create index if not exists idx_otp_challenges_ip_created
  on public.otp_challenges(ip_hash, created_at desc)
  where ip_hash is not null;
create index if not exists idx_otp_challenges_user_created
  on public.otp_challenges(user_id, created_at desc)
  where user_id is not null;
create index if not exists idx_otp_challenges_active
  on public.otp_challenges(destination_hash, channel, expires_at desc)
  where consumed_at is null and invalidated_at is null;

alter table public.otp_challenges enable row level security;
revoke all on public.otp_challenges from public, anon, authenticated;

-- Dedicated audit/rate-limit log table (tracks send/verify attempts without storing secrets or codes)
create table if not exists public.otp_rate_events (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('email', 'sms')),
  destination_hash text not null,
  ip_hash text,
  user_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('send', 'send_blocked', 'verify_ok', 'verify_fail', 'verify_locked')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_otp_rate_events_dest_time
  on public.otp_rate_events(destination_hash, event_type, created_at desc);
create index if not exists idx_otp_rate_events_ip_time
  on public.otp_rate_events(ip_hash, event_type, created_at desc)
  where ip_hash is not null;
create index if not exists idx_otp_rate_events_user_time
  on public.otp_rate_events(user_id, event_type, created_at desc)
  where user_id is not null;

alter table public.otp_rate_events enable row level security;
revoke all on public.otp_rate_events from public, anon, authenticated;

-- Atomic server-side verification step preventing race-condition replay attacks
create or replace function public.record_otp_verify_outcome(
  p_challenge_id uuid,
  p_hash_matched boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.otp_challenges%rowtype;
  v_now timestamptz := timezone('utc', now());
  v_next_attempts integer;
begin
  select * into v_row
  from public.otp_challenges
  where id = p_challenge_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'missing_challenge', 'status_code', 404);
  end if;

  if v_row.consumed_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'already_used', 'status_code', 409);
  end if;

  if v_row.invalidated_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'invalidated', 'status_code', 409);
  end if;

  if v_now > v_row.expires_at then
    return jsonb_build_object('ok', false, 'reason', 'expired', 'status_code', 410);
  end if;

  if v_row.attempts >= v_row.max_attempts then
    return jsonb_build_object(
      'ok', false,
      'reason', 'max_attempts',
      'status_code', 429,
      'attempts', v_row.attempts,
      'max_attempts', v_row.max_attempts,
      'attempts_remaining', 0
    );
  end if;

  if p_hash_matched then
    update public.otp_challenges
    set consumed_at = v_now,
        attempts = attempts + 1
    where id = p_challenge_id;

    insert into public.otp_rate_events (channel, destination_hash, ip_hash, user_id, event_type)
    values (v_row.channel, v_row.destination_hash, v_row.ip_hash, v_row.user_id, 'verify_ok');

    if v_row.channel = 'email' then
      update public.profiles
      set email_verified = true
      where lower(email) = lower(v_row.destination);
    end if;

    return jsonb_build_object(
      'ok', true,
      'status_code', 200,
      'channel', v_row.channel,
      'destination', v_row.destination,
      'purpose', v_row.purpose
    );
  end if;

  v_next_attempts := v_row.attempts + 1;
  update public.otp_challenges
  set attempts = v_next_attempts,
      invalidated_at = case when v_next_attempts >= v_row.max_attempts then v_now else invalidated_at end
  where id = p_challenge_id;

  insert into public.otp_rate_events (channel, destination_hash, ip_hash, user_id, event_type)
  values (
    v_row.channel,
    v_row.destination_hash,
    v_row.ip_hash,
    v_row.user_id,
    case when v_next_attempts >= v_row.max_attempts then 'verify_locked' else 'verify_fail' end
  );

  return jsonb_build_object(
    'ok', false,
    'reason', case when v_next_attempts >= v_row.max_attempts then 'max_attempts' else 'mismatch' end,
    'status_code', case when v_next_attempts >= v_row.max_attempts then 429 else 400 end,
    'attempts', v_next_attempts,
    'max_attempts', v_row.max_attempts,
    'attempts_remaining', greatest(0, v_row.max_attempts - v_next_attempts)
  );
end;
$$;

revoke all on function public.record_otp_verify_outcome(uuid, boolean) from public, anon, authenticated;
grant execute on function public.record_otp_verify_outcome(uuid, boolean) to service_role;
