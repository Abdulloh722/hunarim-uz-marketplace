// Supabase Edge Function: Payment Webhook (Click / Payme / Uzum)
// Enforces strict provider verification, durable event idempotency, UZS amount
// verification against stored order totals, and terminal-state protection.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildCorsHeaders, handleCorsPreflight } from '../_shared/cors.ts';
import {
  evaluatePaymentWebhookDecision,
  type OrderStatus,
  type PaymentProvider,
  type PaymentStatus,
  verifyIncomingWebhook,
} from '../_shared/payments.ts';

const getEnv = (name: string) => Deno.env.get(name);

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  req?: Request
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(req ? buildCorsHeaders(req, getEnv) : {}),
    },
  });
}

function readHeadersMap(headers: Headers): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};
  headers.forEach((value, key) => {
    result[key.toLowerCase()] = value;
  });
  return result;
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req, getEnv);
  if (preflight) return preflight;

  const reply = (body: Record<string, unknown>, status = 200) => jsonResponse(body, status, req);

  if (req.method !== 'POST') {
    return reply({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    return reply({ error: 'Service temporarily unavailable', code: 'SERVER_MISCONFIGURED' }, 500);
  }

  const rawBody = await req.text();
  if (!rawBody || rawBody.length > 65_536) {
    return reply({ error: 'Invalid webhook payload size', code: 'INVALID_PAYLOAD' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return reply({ error: 'Webhook JSON body must be an object', code: 'INVALID_PAYLOAD' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return reply({ error: 'Invalid JSON payload', code: 'INVALID_JSON' }, 400);
  }

  const verification = await verifyIncomingWebhook({
    rawBody,
    body,
    headers: readHeadersMap(req.headers),
    getEnv: (name) => Deno.env.get(name),
  });

  if (!verification.valid || !verification.event) {
    return reply(
      {
        ok: false,
        code: verification.code,
        mode: verification.mode,
        error: verification.error ?? 'Webhook verification failed',
      },
      verification.httpStatus
    );
  }

  const event = verification.event;
  const admin = createClient(supabaseUrl, serviceKey);

  // Preferred path: atomic PostgreSQL RPC enforcing unique (provider, event_id), row locking, and total verification
  const rpcRes = await admin.rpc('apply_verified_payment_event', {
    p_provider: event.provider,
    p_event_id: event.eventId,
    p_transaction_ref: event.transactionRef,
    p_external_transaction_id: event.externalTransactionId ?? null,
    p_checkout_id: event.checkoutId ?? null,
    p_action: event.action,
    p_amount_uzs: event.amountUzs,
    p_currency: event.currency,
    p_payload_summary: event.rawSummary,
  });

  if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === 'object') {
    const data = rpcRes.data as Record<string, unknown>;
    const statusCode = typeof data.status_code === 'number' ? data.status_code : data.ok ? 200 : 400;
    return reply(
      {
        ok: Boolean(data.ok),
        idempotent: Boolean(data.idempotent),
        code: data.code ?? (data.ok ? 'PROCESSED' : 'REJECTED'),
        mode: verification.mode,
        status: data.status,
        event_id: event.eventId,
        ...(data.error ? { error: String(data.error) } : {}),
      },
      statusCode
    );
  }

  // Fallback path if migration 202612200009 has not been applied yet (still strictly verified & amount-checked)
  const { data: existingPayment, error: lookupError } = await admin
    .from('payments')
    .select('id, provider, checkout_id, amount_uzs, currency, status, provider_payload')
    .eq('transaction_ref', event.transactionRef)
    .maybeSingle();

  if (lookupError || !existingPayment) {
    return reply({ ok: false, code: 'PAYMENT_NOT_FOUND', error: 'Payment record not found' }, 404);
  }

  const { data: ordersRows, error: ordersError } = await admin
    .from('orders')
    .select('id, status, payment_status, total_uzs')
    .eq('checkout_id', existingPayment.checkout_id);

  if (ordersError || !ordersRows || ordersRows.length === 0) {
    return reply({ ok: false, code: 'ORDERS_NOT_FOUND', error: 'Orders for checkout not found' }, 404);
  }

  const storedOrdersTotalUzs = ordersRows.reduce((sum, o) => sum + Number(o.total_uzs ?? 0), 0);
  const decision = evaluatePaymentWebhookDecision({
    payment: {
      id: String(existingPayment.id),
      provider: existingPayment.provider as PaymentProvider,
      checkoutId: String(existingPayment.checkout_id),
      amountUzs: Number(existingPayment.amount_uzs),
      currency: String(existingPayment.currency ?? 'UZS'),
      status: existingPayment.status as PaymentStatus,
    },
    storedOrdersTotalUzs,
    orders: ordersRows.map((o) => ({
      id: String(o.id),
      status: o.status as OrderStatus,
      paymentStatus: o.payment_status as PaymentStatus,
    })),
    event,
    signatureVerified: true,
  });

  if (!decision.accepted) {
    return reply(
      { ok: false, code: decision.code, error: decision.reason ?? 'Webhook rejected' },
      decision.httpStatus
    );
  }
  if (decision.idempotent) {
    return reply(
      { ok: true, idempotent: true, code: decision.code, status: decision.nextPaymentStatus, event_id: event.eventId },
      200
    );
  }

  const now = new Date().toISOString();
  const { error: paymentUpdateError } = await admin
    .from('payments')
    .update({
      status: decision.nextPaymentStatus,
      signature_verified: true,
      reconciled_at: now,
      provider_payload: event.rawSummary,
    })
    .eq('id', existingPayment.id);

  if (paymentUpdateError) {
    return reply({ ok: false, code: 'DB_ERROR', error: 'Failed to update payment status' }, 500);
  }

  const { error: orderUpdateError } = await admin
    .from('orders')
    .update({
      payment_status: decision.nextOrderPaymentStatus,
      ...(decision.nextOrderStatus ? { status: decision.nextOrderStatus } : {}),
    })
    .eq('checkout_id', existingPayment.checkout_id)
    .not('status', 'in', '(refunded,cancelled)');

  if (orderUpdateError) {
    return reply({ ok: false, code: 'DB_ERROR', error: 'Failed to update order status' }, 500);
  }

  return reply(
    {
      ok: true,
      idempotent: false,
      code: decision.code,
      mode: verification.mode,
      status: decision.nextPaymentStatus,
      event_id: event.eventId,
    },
    200
  );
});
