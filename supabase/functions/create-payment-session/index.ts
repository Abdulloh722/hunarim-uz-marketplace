// Supabase Edge Function: Create Payment Session (Click / Payme / Uzum)
// Builds a provider redirect URL strictly from server-stored payment totals, or returns
// an explicit sandbox/unconfigured state when live provider secrets are not set yet.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildCorsHeaders,
  handleCorsPreflight,
  isTrustedRedirectUrl,
  isUuidString,
} from '../_shared/cors.ts';
import {
  buildProviderCheckoutUrl,
  isOnlinePaymentProvider,
} from '../_shared/payments.ts';

const getEnv = (name: string) => Deno.env.get(name);

function jsonResponse(
  req: Request,
  body: Record<string, unknown>,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...buildCorsHeaders(req, getEnv),
    },
  });
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req, getEnv);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return jsonResponse(req, { error: 'Service temporarily unavailable', code: 'SERVER_MISCONFIGURED' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse(req, { error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: authErr } = await callerClient.auth.getUser();
  const userId = userData?.user?.id;
  if (authErr || !userId) {
    return jsonResponse(req, { error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
  }

  const rawText = await req.text();
  if (!rawText || rawText.length > 4096) {
    return jsonResponse(req, { error: 'Invalid request body size', code: 'INVALID_PAYLOAD' }, 400);
  }

  let body: { checkout_id?: string; return_url?: string };
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse(req, { error: 'Invalid JSON payload', code: 'INVALID_JSON' }, 400);
    }
    body = parsed as { checkout_id?: string; return_url?: string };
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON payload', code: 'INVALID_JSON' }, 400);
  }

  if (!isUuidString(body?.checkout_id)) {
    return jsonResponse(req, { error: 'Valid checkout_id is required', code: 'INVALID_PAYLOAD' }, 400);
  }
  const checkoutId = body.checkout_id.trim();

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: checkout, error: checkoutErr } = await admin
    .from('checkouts')
    .select('id, checkout_reference, customer_id, total_amount_uzs')
    .eq('id', checkoutId)
    .maybeSingle();

  if (checkoutErr || !checkout) {
    return jsonResponse(req, { error: 'Checkout not found', code: 'CHECKOUT_NOT_FOUND' }, 404);
  }
  if (checkout.customer_id !== userId) {
    return jsonResponse(req, { error: 'Forbidden', code: 'FORBIDDEN' }, 403);
  }

  const { data: payment, error: paymentErr } = await admin
    .from('payments')
    .select('id, provider, transaction_ref, amount_uzs, currency, status')
    .eq('checkout_id', checkoutId)
    .maybeSingle();

  if (paymentErr || !payment) {
    return jsonResponse(req, { error: 'Payment record not found', code: 'PAYMENT_NOT_FOUND' }, 404);
  }

  if (!isOnlinePaymentProvider(payment.provider)) {
    return jsonResponse(
      req,
      {
        provider: payment.provider,
        mode: 'manual',
        paymentUrl: null,
        checkoutReference: checkout.checkout_reference,
        amountUzs: Number(payment.amount_uzs),
        currency: 'UZS',
        message: 'Manual or cash-on-delivery payment does not require an online redirect.',
      },
      200
    );
  }

  if (payment.status === 'paid' || payment.status === 'refunded' || payment.status === 'cancelled') {
    return jsonResponse(
      req,
      { error: `Payment is already ${payment.status}`, code: 'INVALID_PAYMENT_STATE' },
      409
    );
  }

  const defaultReturnUrl = `${(Deno.env.get('APP_URL') ?? 'https://hunarim.uz').replace(/\/$/, '')}/account/orders`;
  const requestedReturnUrl = typeof body.return_url === 'string' ? body.return_url.trim() : '';
  const returnUrl = isTrustedRedirectUrl(requestedReturnUrl, getEnv)
    ? requestedReturnUrl
    : defaultReturnUrl;

  const session = buildProviderCheckoutUrl({
    provider: payment.provider,
    transactionRef: String(payment.transaction_ref),
    amountUzs: Number(payment.amount_uzs),
    returnUrl,
    getEnv,
  });

  if (session.paymentUrl) {
    await admin
      .from('payments')
      .update({ payment_url: session.paymentUrl, mode: session.mode })
      .eq('id', payment.id);
  }

  return jsonResponse(req, session as unknown as Record<string, unknown>, 200);
});
