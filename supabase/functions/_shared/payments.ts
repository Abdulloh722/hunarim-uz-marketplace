// Shared pure payment core for hunarim.uz (Click, Payme, Uzum).
// Zero Node/DOM/Deno globals — safe across Supabase Edge Functions, React, and node:test.

export type OnlinePaymentProvider = 'click' | 'payme' | 'uzum';
export type PaymentProvider = OnlinePaymentProvider | 'manual' | 'cash_on_delivery';
export type PaymentMethod =
  | 'click_sandbox'
  | 'payme_sandbox'
  | 'uzum_sandbox'
  | 'manual_transfer'
  | 'cash_on_delivery';
export type PaymentProviderMode = 'live' | 'sandbox' | 'unconfigured' | 'manual';
export type PaymentAction = 'complete' | 'cancel' | 'refund';
export type PaymentStatus =
  | 'unpaid'
  | 'initiated'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'cancelled';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_shipment'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export const ONLINE_PAYMENT_PROVIDERS = ['click', 'payme', 'uzum'] as const;
export const PAYMENT_ACTIONS = ['complete', 'cancel', 'refund'] as const;
export const TERMINAL_PAYMENT_STATUSES: ReadonlySet<PaymentStatus> = new Set([
  'refunded',
  'cancelled',
]);
export const TERMINAL_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'refunded',
  'cancelled',
]);
export const DEFAULT_WEBHOOK_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes
export const DEFAULT_CURRENCY = 'UZS' as const;

export interface ProviderConfigState {
  provider: OnlinePaymentProvider;
  mode: PaymentProviderMode;
  secretConfigured: boolean;
  sandboxAllowed: boolean;
  checkoutBaseUrlConfigured: boolean;
  webhookSecretEnvName: string;
  requiredEnvNames: string[];
}

export interface NormalizedWebhookEvent {
  provider: OnlinePaymentProvider;
  eventId: string;
  transactionRef: string;
  externalTransactionId?: string;
  checkoutId?: string;
  action: PaymentAction;
  amountUzs: number;
  currency: 'UZS';
  timestamp: string;
  signatureScheme: 'hmac_sha256' | 'click_md5' | 'payme_basic';
  rawSummary: Record<string, string | number | boolean>;
}

export interface ProviderVerificationResult {
  valid: boolean;
  httpStatus: number;
  code: string;
  error?: string;
  mode: PaymentProviderMode;
  event?: NormalizedWebhookEvent;
}

export interface WebhookDecisionInput {
  payment: {
    id: string;
    provider: PaymentProvider;
    checkoutId: string;
    amountUzs: number;
    currency?: string;
    status: PaymentStatus;
  };
  storedOrdersTotalUzs: number;
  orders: Array<{ id: string; status: OrderStatus; paymentStatus: PaymentStatus }>;
  event: NormalizedWebhookEvent;
  signatureVerified: boolean;
  processedEventIds?: ReadonlySet<string>;
}

export interface WebhookDecisionResult {
  accepted: boolean;
  idempotent: boolean;
  httpStatus: number;
  code: string;
  nextPaymentStatus: PaymentStatus;
  nextOrderPaymentStatus?: PaymentStatus;
  nextOrderStatus?: OrderStatus;
  reason?: string;
}

export interface PaymentSessionResult {
  provider: PaymentProvider;
  mode: PaymentProviderMode;
  paymentUrl: string | null;
  checkoutReference: string;
  amountUzs: number;
  currency: 'UZS';
  message?: string;
}

export type EnvReader = (name: string) => string | undefined;

export function isOnlinePaymentProvider(value: unknown): value is OnlinePaymentProvider {
  return value === 'click' || value === 'payme' || value === 'uzum';
}

export function isPaymentAction(value: unknown): value is PaymentAction {
  return value === 'complete' || value === 'cancel' || value === 'refund';
}

export function mapPaymentMethodToProvider(method: PaymentMethod): PaymentProvider {
  if (method === 'click_sandbox') return 'click';
  if (method === 'payme_sandbox') return 'payme';
  if (method === 'uzum_sandbox') return 'uzum';
  if (method === 'cash_on_delivery') return 'cash_on_delivery';
  return 'manual';
}

export function normalizeAndValidateCurrency(currency: unknown): {
  valid: boolean;
  value: 'UZS' | null;
  error?: string;
} {
  const normalized =
    typeof currency === 'string' && currency.trim() ? currency.trim().toUpperCase() : 'UZS';
  if (normalized !== 'UZS') {
    return { valid: false, value: null, error: 'Only UZS currency is accepted.' };
  }
  return { valid: true, value: 'UZS' };
}

export function validateUzsAmount(amount: unknown): {
  valid: boolean;
  value: number | null;
  error?: string;
} {
  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    !Number.isInteger(amount) ||
    amount <= 0
  ) {
    return { valid: false, value: null, error: 'Amount must be a positive whole number in UZS.' };
  }
  return { valid: true, value: amount };
}

export function convertTiyinToUzs(amountTiyin: unknown): {
  valid: boolean;
  value: number | null;
  error?: string;
} {
  if (
    typeof amountTiyin !== 'number' ||
    !Number.isFinite(amountTiyin) ||
    !Number.isInteger(amountTiyin) ||
    amountTiyin <= 0
  ) {
    return {
      valid: false,
      value: null,
      error: 'Payme amount (tiyin) must be a positive integer.',
    };
  }
  if (amountTiyin % 100 !== 0) {
    return {
      valid: false,
      value: null,
      error: 'Payme amount (tiyin) must represent a whole UZS sum.',
    };
  }
  return { valid: true, value: amountTiyin / 100 };
}

export function isValidSafePaymentUrl(
  url: string | null | undefined,
  allowLocalhostHttp = false
): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol === 'https:') return true;
  if (
    allowLocalhostHttp &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return true;
  }
  return false;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const codeA = i < a.length ? a.charCodeAt(i) : 0;
    const codeB = i < b.length ? b.charCodeAt(i) : 0;
    diff |= codeA ^ codeB;
  }
  return diff === 0;
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  return timingSafeEqualStrings(a.trim().toLowerCase(), b.trim().toLowerCase());
}

// Pure RFC 1321 MD5 hex implementation (required for Click Shop API sign_string verification across Node/Deno/Browser).
export function md5Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const k = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  }

  for (let offset = 0; offset < paddedLen; offset += 64) {
    const m = new Uint32Array(16);
    for (let j = 0; j < 16; j++) {
      m[j] = view.getUint32(offset + j * 4, true);
    }
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let i = 0; i < 64; i++) {
      let f = 0;
      let g = 0;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      f = (f + a + k[i] + m[g]) >>> 0;
      a = d;
      d = c;
      c = b;
      const rot = s[i];
      b = (b + ((f << rot) | (f >>> (32 - rot)))) >>> 0;
    }

    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, a0, true);
  outView.setUint32(4, b0, true);
  outView.setUint32(8, c0, true);
  outView.setUint32(12, d0, true);
  return Array.from(out)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function buildCanonicalWebhookMessage(input: {
  provider: OnlinePaymentProvider;
  eventId?: string;
  transactionRef: string;
  checkoutId: string;
  amountUzs: number;
  currency?: string;
  action: PaymentAction;
  timestamp: string;
}): string {
  const currency = (input.currency || 'UZS').toUpperCase();
  const base = `${input.provider}:${input.transactionRef}:${input.checkoutId}:${input.amountUzs}:${currency}:${input.action}:${input.timestamp}`;
  return input.eventId ? `${base}:${input.eventId}` : base;
}

export function isSandboxModeAllowed(getEnv: EnvReader): boolean {
  const explicitSandbox = (getEnv('PAYMENT_SANDBOX_MODE') ?? '').trim().toLowerCase() === 'true';
  if (!explicitSandbox) return false;
  const runtimeEnv = (getEnv('APP_ENV') ?? getEnv('DENO_ENV') ?? getEnv('NODE_ENV') ?? '')
    .trim()
    .toLowerCase();
  return runtimeEnv !== 'production' && runtimeEnv !== 'prod';
}

export function getProviderConfig(
  provider: OnlinePaymentProvider,
  getEnv: EnvReader
): ProviderConfigState {
  const sandboxAllowed = isSandboxModeAllowed(getEnv);
  const sandboxSecret = (getEnv('PAYMENT_SANDBOX_SECRET') ?? '').trim();

  if (provider === 'click') {
    const secret = (getEnv('CLICK_SECRET_KEY') ?? '').trim();
    const merchantId = (getEnv('CLICK_MERCHANT_ID') ?? '').trim();
    const serviceId = (getEnv('CLICK_SERVICE_ID') ?? '').trim();
    const baseUrl = (getEnv('CLICK_CHECKOUT_URL') ?? '').trim();
    const secretConfigured = Boolean(secret);
    const mode: PaymentProviderMode = secretConfigured
      ? 'live'
      : sandboxAllowed && Boolean(sandboxSecret)
      ? 'sandbox'
      : 'unconfigured';
    return {
      provider,
      mode,
      secretConfigured,
      sandboxAllowed,
      checkoutBaseUrlConfigured: Boolean(baseUrl && merchantId && serviceId),
      webhookSecretEnvName: 'CLICK_SECRET_KEY',
      requiredEnvNames: ['CLICK_MERCHANT_ID', 'CLICK_SERVICE_ID', 'CLICK_SECRET_KEY'],
    };
  }

  if (provider === 'payme') {
    const secret = (getEnv('PAYME_SECRET_KEY') ?? '').trim();
    const merchantId = (getEnv('PAYME_MERCHANT_ID') ?? '').trim();
    const baseUrl = (getEnv('PAYME_CHECKOUT_URL') ?? '').trim();
    const secretConfigured = Boolean(secret);
    const mode: PaymentProviderMode = secretConfigured
      ? 'live'
      : sandboxAllowed && Boolean(sandboxSecret)
      ? 'sandbox'
      : 'unconfigured';
    return {
      provider,
      mode,
      secretConfigured,
      sandboxAllowed,
      checkoutBaseUrlConfigured: Boolean(baseUrl && merchantId),
      webhookSecretEnvName: 'PAYME_SECRET_KEY',
      requiredEnvNames: ['PAYME_MERCHANT_ID', 'PAYME_SECRET_KEY'],
    };
  }

  const secret = (getEnv('UZUM_WEBHOOK_SECRET') ?? '').trim();
  const serviceId = (getEnv('UZUM_SERVICE_ID') ?? '').trim();
  const baseUrl = (getEnv('UZUM_CHECKOUT_URL') ?? '').trim();
  const secretConfigured = Boolean(secret);
  const mode: PaymentProviderMode = secretConfigured
    ? 'live'
    : sandboxAllowed && Boolean(sandboxSecret)
    ? 'sandbox'
    : 'unconfigured';
  return {
    provider,
    mode,
    secretConfigured,
    sandboxAllowed,
    checkoutBaseUrlConfigured: Boolean(baseUrl && serviceId),
    webhookSecretEnvName: 'UZUM_WEBHOOK_SECRET',
    requiredEnvNames: ['UZUM_SERVICE_ID', 'UZUM_WEBHOOK_SECRET'],
  };
}

export function isTimestampFresh(
  timestamp: string,
  nowMs = Date.now(),
  maxAgeMs = DEFAULT_WEBHOOK_MAX_AGE_MS
): boolean {
  if (!timestamp || typeof timestamp !== 'string') return false;
  let parsedMs = Date.parse(timestamp);
  if (Number.isNaN(parsedMs) && /^\d+$/.test(timestamp.trim())) {
    const numeric = Number(timestamp.trim());
    parsedMs = numeric > 1e12 ? numeric : numeric * 1000;
  }
  if (!Number.isFinite(parsedMs)) return false;
  return Math.abs(nowMs - parsedMs) <= maxAgeMs;
}

function decodeBase64Utf8(input: string): string | null {
  try {
    if (typeof globalThis.atob === 'function') {
      return globalThis.atob(input);
    }
    const maybeBuffer = (
      globalThis as {
        Buffer?: { from: (s: string, enc: string) => { toString: (enc: string) => string } };
      }
    ).Buffer;
    if (maybeBuffer) {
      return maybeBuffer.from(input, 'base64').toString('utf8');
    }
    return null;
  } catch {
    return null;
  }
}

function buildCanonicalEventId(
  provider: OnlinePaymentProvider,
  explicitEventId: unknown,
  transactionRef: string,
  action: PaymentAction,
  timestamp: string
): string {
  if (typeof explicitEventId === 'string' && explicitEventId.trim().length >= 4) {
    return explicitEventId.trim();
  }
  return `${provider}:${transactionRef}:${action}:${timestamp}`;
}

export async function verifyIncomingWebhook(input: {
  rawBody: string;
  body: Record<string, unknown>;
  headers: Record<string, string | undefined>;
  getEnv: EnvReader;
  nowMs?: number;
  enforceTimestampFreshness?: boolean;
}): Promise<ProviderVerificationResult> {
  const { rawBody, body, headers, getEnv, nowMs = Date.now(), enforceTimestampFreshness = true } =
    input;
  const lowerHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string') {
      lowerHeaders[key.toLowerCase()] = value;
    }
  }

  const headerProvider = lowerHeaders['x-payment-provider']?.trim().toLowerCase();
  let providerCandidate: unknown = body.provider ?? headerProvider;
  if (!providerCandidate) {
    if (typeof body.click_trans_id !== 'undefined' && typeof body.sign_string === 'string') {
      providerCandidate = 'click';
    } else if (body.jsonrpc === '2.0' && typeof body.method === 'string') {
      providerCandidate = 'payme';
    } else if (lowerHeaders['x-uzum-signature']) {
      providerCandidate = 'uzum';
    }
  }

  if (!isOnlinePaymentProvider(providerCandidate)) {
    return {
      valid: false,
      httpStatus: 400,
      code: 'INVALID_PROVIDER',
      error: 'Unsupported or missing payment provider.',
      mode: 'unconfigured',
    };
  }
  const provider: OnlinePaymentProvider = providerCandidate;
  const config = getProviderConfig(provider, getEnv);

  const secret = config.secretConfigured
    ? (getEnv(config.webhookSecretEnvName) ?? '').trim()
    : config.mode === 'sandbox'
    ? (getEnv('PAYMENT_SANDBOX_SECRET') ?? '').trim()
    : '';

  if (!secret) {
    return {
      valid: false,
      httpStatus: 503,
      code: 'PROVIDER_NOT_CONFIGURED',
      error: `Payment provider "${provider}" webhook secret is not configured. Configure ${config.webhookSecretEnvName} (or enable explicit non-production sandbox mode).`,
      mode: 'unconfigured',
    };
  }

  // 1) Native Click Shop API MD5 callback
  if (
    provider === 'click' &&
    typeof body.click_trans_id !== 'undefined' &&
    typeof body.sign_string === 'string'
  ) {
    const clickTransId = String(body.click_trans_id ?? '');
    const serviceId = String(body.service_id ?? '');
    const merchantTransId = String(body.merchant_trans_id ?? '');
    const merchantPrepareId =
      body.merchant_prepare_id !== undefined ? String(body.merchant_prepare_id) : '';
    const rawAmount = Number(body.amount);
    const clickAction = Number(body.action);
    const clickError = Number(body.error ?? 0);
    const signTime = String(body.sign_time ?? '');
    const signString = String(body.sign_string ?? '');

    const amountCheck = validateUzsAmount(rawAmount);
    if (
      !clickTransId ||
      !serviceId ||
      !merchantTransId ||
      !signTime ||
      !signString ||
      !amountCheck.valid
    ) {
      return {
        valid: false,
        httpStatus: 400,
        code: 'INVALID_CLICK_PAYLOAD',
        error: 'Invalid Click webhook payload.',
        mode: config.mode,
      };
    }

    const expectedServiceId = (getEnv('CLICK_SERVICE_ID') ?? '').trim();
    if (expectedServiceId && !timingSafeEqualStrings(serviceId, expectedServiceId)) {
      return {
        valid: false,
        httpStatus: 401,
        code: 'INVALID_CLICK_SERVICE',
        error: 'Click service_id mismatch.',
        mode: config.mode,
      };
    }

    const rawSignInput =
      clickAction === 1
        ? `${clickTransId}${serviceId}${secret}${merchantTransId}${merchantPrepareId}${body.amount}${body.action}${signTime}`
        : `${clickTransId}${serviceId}${secret}${merchantTransId}${body.amount}${body.action}${signTime}`;
    const expectedMd5 = md5Hex(rawSignInput);
    if (!timingSafeEqualHex(expectedMd5, signString)) {
      return {
        valid: false,
        httpStatus: 401,
        code: 'INVALID_SIGNATURE',
        error: 'Invalid Click signature.',
        mode: config.mode,
      };
    }

    const mappedAction: PaymentAction =
      clickError < 0 ? 'cancel' : clickAction === 1 ? 'complete' : 'cancel';
    if (clickAction !== 1 && clickError >= 0) {
      return {
        valid: false,
        httpStatus: 400,
        code: 'CLICK_PREPARE_ONLY',
        error:
          'Click prepare events require a separate prepare handler; only finalize/cancel actions mutate orders.',
        mode: config.mode,
      };
    }

    return {
      valid: true,
      httpStatus: 200,
      code: 'VERIFIED',
      mode: config.mode,
      event: {
        provider: 'click',
        eventId: `click:${clickTransId}:${clickAction}:${clickError}`,
        transactionRef: merchantTransId,
        externalTransactionId: clickTransId,
        action: mappedAction,
        amountUzs: amountCheck.value!,
        currency: 'UZS',
        timestamp: signTime,
        signatureScheme: 'click_md5',
        rawSummary: {
          click_trans_id: clickTransId,
          merchant_trans_id: merchantTransId,
          amount_uzs: amountCheck.value!,
          click_action: clickAction,
          click_error: clickError,
          mode: config.mode,
        },
      },
    };
  }

  // 2) Native Payme Merchant API JSON-RPC callback
  if (provider === 'payme' && body.jsonrpc === '2.0' && typeof body.method === 'string') {
    const authHeader = lowerHeaders['authorization'] ?? '';
    if (!authHeader.startsWith('Basic ')) {
      return {
        valid: false,
        httpStatus: 401,
        code: 'UNAUTHORIZED',
        error: 'Missing Payme Basic authorization header.',
        mode: config.mode,
      };
    }
    const decoded = decodeBase64Utf8(authHeader.slice(6).trim());
    const expectedCred = `Paycom:${secret}`;
    if (!decoded || !timingSafeEqualStrings(decoded, expectedCred)) {
      return {
        valid: false,
        httpStatus: 401,
        code: 'INVALID_CREDENTIALS',
        error: 'Invalid Payme Basic credentials.',
        mode: config.mode,
      };
    }

    const params = (
      body.params && typeof body.params === 'object' ? body.params : {}
    ) as Record<string, unknown>;
    const account = (
      params.account && typeof params.account === 'object' ? params.account : {}
    ) as Record<string, unknown>;
    const paymeMethod = body.method;
    const paymeTxId = typeof params.id === 'string' ? params.id : String(body.id ?? '');
    const txRef =
      typeof account.transaction_ref === 'string'
        ? account.transaction_ref
        : typeof account.order_id === 'string'
        ? account.order_id
        : '';
    const amountCheck = convertTiyinToUzs(params.amount);

    if (!txRef || !paymeTxId || !amountCheck.valid) {
      return {
        valid: false,
        httpStatus: 400,
        code: 'INVALID_PAYME_PAYLOAD',
        error: amountCheck.error ?? 'Invalid Payme JSON-RPC params.',
        mode: config.mode,
      };
    }

    let action: PaymentAction;
    if (paymeMethod === 'PerformTransaction') {
      action = 'complete';
    } else if (paymeMethod === 'CancelTransaction') {
      action = params.was_paid === true || params.reason === 5 ? 'refund' : 'cancel';
    } else {
      return {
        valid: false,
        httpStatus: 400,
        code: 'UNSUPPORTED_PAYME_METHOD',
        error: `Payme method "${paymeMethod}" does not finalize payment state.`,
        mode: config.mode,
      };
    }

    return {
      valid: true,
      httpStatus: 200,
      code: 'VERIFIED',
      mode: config.mode,
      event: {
        provider: 'payme',
        eventId: `payme:${paymeTxId}:${paymeMethod}`,
        transactionRef: txRef,
        externalTransactionId: paymeTxId,
        action,
        amountUzs: amountCheck.value!,
        currency: 'UZS',
        timestamp: new Date(nowMs).toISOString(),
        signatureScheme: 'payme_basic',
        rawSummary: {
          method: paymeMethod,
          payme_tx_id: paymeTxId,
          transaction_ref: txRef,
          amount_uzs: amountCheck.value!,
          mode: config.mode,
        },
      },
    };
  }

  // 3) Unified HMAC-SHA256 webhook contract (used by Uzum + canonical Click/Payme gateway adapters)
  const transactionRef = typeof body.transaction_ref === 'string' ? body.transaction_ref.trim() : '';
  const checkoutId = typeof body.checkout_id === 'string' ? body.checkout_id.trim() : '';
  const action = body.action;
  const timestamp = typeof body.timestamp === 'string' ? body.timestamp.trim() : '';
  const amountCheck = validateUzsAmount(body.amount_uzs);
  const currencyCheck = normalizeAndValidateCurrency(body.currency);
  const signature =
    (typeof body.signature === 'string' && body.signature.trim()) ||
    lowerHeaders['x-uzum-signature']?.trim() ||
    lowerHeaders['x-webhook-signature']?.trim() ||
    '';

  if (
    !transactionRef ||
    !checkoutId ||
    !isPaymentAction(action) ||
    !timestamp ||
    !amountCheck.valid ||
    !currencyCheck.valid
  ) {
    return {
      valid: false,
      httpStatus: 400,
      code: 'INVALID_PAYLOAD',
      error: amountCheck.error ?? currencyCheck.error ?? 'Missing or invalid webhook payload fields.',
      mode: config.mode,
    };
  }

  if (!signature) {
    return {
      valid: false,
      httpStatus: 401,
      code: 'MISSING_SIGNATURE',
      error: 'Webhook signature is required.',
      mode: config.mode,
    };
  }

  if (enforceTimestampFreshness && !isTimestampFresh(timestamp, nowMs)) {
    return {
      valid: false,
      httpStatus: 401,
      code: 'STALE_TIMESTAMP',
      error: 'Webhook timestamp is missing, invalid, or outside the allowed replay window.',
      mode: config.mode,
    };
  }

  const eventId = buildCanonicalEventId(provider, body.event_id, transactionRef, action, timestamp);
  const canonicalWithEvent = buildCanonicalWebhookMessage({
    provider,
    eventId: typeof body.event_id === 'string' && body.event_id.trim() ? body.event_id.trim() : undefined,
    transactionRef,
    checkoutId,
    amountUzs: amountCheck.value!,
    currency: currencyCheck.value!,
    action,
    timestamp,
  });
  const canonicalBase = buildCanonicalWebhookMessage({
    provider,
    transactionRef,
    checkoutId,
    amountUzs: amountCheck.value!,
    currency: currencyCheck.value!,
    action,
    timestamp,
  });

  const expectedCanonical = await hmacSha256Hex(canonicalWithEvent, secret);
  const expectedBase =
    canonicalBase !== canonicalWithEvent ? await hmacSha256Hex(canonicalBase, secret) : '';
  const expectedRawBody =
    provider === 'uzum' && rawBody && lowerHeaders['x-uzum-signature']
      ? await hmacSha256Hex(rawBody, secret)
      : '';

  const signatureMatches =
    timingSafeEqualHex(expectedCanonical, signature) ||
    (expectedBase ? timingSafeEqualHex(expectedBase, signature) : false) ||
    (expectedRawBody ? timingSafeEqualHex(expectedRawBody, signature) : false);

  if (!signatureMatches) {
    return {
      valid: false,
      httpStatus: 401,
      code: 'INVALID_SIGNATURE',
      error: 'Invalid webhook signature.',
      mode: config.mode,
    };
  }

  const externalTxId =
    typeof body.external_transaction_id === 'string' && body.external_transaction_id.trim()
      ? body.external_transaction_id.trim()
      : undefined;

  return {
    valid: true,
    httpStatus: 200,
    code: 'VERIFIED',
    mode: config.mode,
    event: {
      provider,
      eventId,
      transactionRef,
      externalTransactionId: externalTxId,
      checkoutId,
      action,
      amountUzs: amountCheck.value!,
      currency: 'UZS',
      timestamp,
      signatureScheme: 'hmac_sha256',
      rawSummary: {
        provider,
        event_id: eventId,
        transaction_ref: transactionRef,
        checkout_id: checkoutId,
        amount_uzs: amountCheck.value!,
        currency: 'UZS',
        action,
        mode: config.mode,
      },
    },
  };
}

export function evaluatePaymentWebhookDecision(
  input: WebhookDecisionInput
): WebhookDecisionResult {
  const { payment, storedOrdersTotalUzs, orders, event, signatureVerified, processedEventIds } =
    input;

  if (!signatureVerified) {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 401,
      code: 'UNVERIFIED_SIGNATURE',
      nextPaymentStatus: payment.status,
      reason: 'Imzo tasdiqlanmadi',
    };
  }

  if (processedEventIds?.has(`${event.provider}:${event.eventId}`)) {
    return {
      accepted: true,
      idempotent: true,
      httpStatus: 200,
      code: 'IDEMPOTENT_EVENT',
      nextPaymentStatus: payment.status,
    };
  }

  if (payment.provider !== event.provider) {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 400,
      code: 'PROVIDER_MISMATCH',
      nextPaymentStatus: payment.status,
      reason: "To'lov provayderi mos kelmadi",
    };
  }

  if (event.checkoutId && payment.checkoutId !== event.checkoutId) {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 400,
      code: 'CHECKOUT_MISMATCH',
      nextPaymentStatus: payment.status,
      reason: 'Buyurtma identifikatori mos kelmadi',
    };
  }

  const currencyCheck = normalizeAndValidateCurrency(event.currency);
  const paymentCurrencyCheck = normalizeAndValidateCurrency(payment.currency ?? 'UZS');
  if (!currencyCheck.valid || !paymentCurrencyCheck.valid) {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 400,
      code: 'INVALID_CURRENCY',
      nextPaymentStatus: payment.status,
      reason: 'Faqat UZS valyutasi qabul qilinadi',
    };
  }

  const amountCheck = validateUzsAmount(event.amountUzs);
  if (
    !amountCheck.valid ||
    payment.amountUzs !== amountCheck.value ||
    storedOrdersTotalUzs !== amountCheck.value
  ) {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 400,
      code: 'AMOUNT_MISMATCH',
      nextPaymentStatus: payment.status,
      reason: 'Summa mos kelmadi',
    };
  }

  if (
    (event.action === 'complete' && payment.status === 'paid') ||
    (event.action === 'refund' && payment.status === 'refunded') ||
    (event.action === 'cancel' && payment.status === 'cancelled')
  ) {
    return {
      accepted: true,
      idempotent: true,
      httpStatus: 200,
      code: 'IDEMPOTENT_STATE',
      nextPaymentStatus: payment.status,
    };
  }

  if (TERMINAL_PAYMENT_STATUSES.has(payment.status)) {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 409,
      code: 'TERMINAL_STATE',
      nextPaymentStatus: payment.status,
      reason: "Yakunlangan to'lov holatini o'zgartirib bo'lmaydi",
    };
  }

  if (event.action === 'cancel' && payment.status === 'paid') {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 409,
      code: 'INVALID_TRANSITION',
      nextPaymentStatus: payment.status,
      reason: "To'langan buyurtmani bekor qilish uchun qaytarish (refund) amalidan foydalaning",
    };
  }

  if (event.action === 'refund' && payment.status !== 'paid') {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 409,
      code: 'INVALID_TRANSITION',
      nextPaymentStatus: payment.status,
      reason: "Faqat to'langan buyurtmani qaytarish mumkin",
    };
  }

  if (event.action === 'complete' && orders.some((o) => TERMINAL_ORDER_STATUSES.has(o.status))) {
    return {
      accepted: false,
      idempotent: false,
      httpStatus: 409,
      code: 'ORDER_TERMINAL_STATE',
      nextPaymentStatus: payment.status,
      reason: "Bekor qilingan yoki qaytarilgan buyurtmani to'langan deb belgilab bo'lmaydi",
    };
  }

  if (event.action === 'complete') {
    return {
      accepted: true,
      idempotent: false,
      httpStatus: 200,
      code: 'PROCESSED',
      nextPaymentStatus: 'paid',
      nextOrderPaymentStatus: 'paid',
    };
  }

  if (event.action === 'refund') {
    return {
      accepted: true,
      idempotent: false,
      httpStatus: 200,
      code: 'PROCESSED',
      nextPaymentStatus: 'refunded',
      nextOrderPaymentStatus: 'refunded',
      nextOrderStatus: 'refunded',
    };
  }

  return {
    accepted: true,
    idempotent: false,
    httpStatus: 200,
    code: 'PROCESSED',
    nextPaymentStatus: 'cancelled',
    nextOrderPaymentStatus: 'failed',
    nextOrderStatus: 'cancelled',
  };
}

export function buildProviderCheckoutUrl(input: {
  provider: OnlinePaymentProvider;
  transactionRef: string;
  amountUzs: number;
  returnUrl: string;
  getEnv: EnvReader;
}): PaymentSessionResult {
  const { provider, transactionRef, amountUzs, returnUrl, getEnv } = input;
  const amountCheck = validateUzsAmount(amountUzs);
  if (!amountCheck.valid) {
    return {
      provider,
      mode: 'unconfigured',
      paymentUrl: null,
      checkoutReference: transactionRef,
      amountUzs: 0,
      currency: 'UZS',
      message: amountCheck.error,
    };
  }

  const config = getProviderConfig(provider, getEnv);
  const allowLocalhost = config.sandboxAllowed;
  const safeReturnUrl = isValidSafePaymentUrl(returnUrl, allowLocalhost) ? returnUrl : '';

  if (provider === 'click') {
    const baseUrl = (getEnv('CLICK_CHECKOUT_URL') ?? '').trim();
    const merchantId = (getEnv('CLICK_MERCHANT_ID') ?? '').trim();
    const serviceId = (getEnv('CLICK_SERVICE_ID') ?? '').trim();
    if (
      !config.secretConfigured ||
      !baseUrl ||
      !merchantId ||
      !serviceId ||
      !isValidSafePaymentUrl(baseUrl, allowLocalhost)
    ) {
      return {
        provider,
        mode: config.mode === 'sandbox' ? 'sandbox' : 'unconfigured',
        paymentUrl: null,
        checkoutReference: transactionRef,
        amountUzs,
        currency: 'UZS',
        message: 'Click live checkout URL is not configured yet.',
      };
    }
    const url = new URL(baseUrl);
    url.searchParams.set('service_id', serviceId);
    url.searchParams.set('merchant_id', merchantId);
    url.searchParams.set('amount', String(amountUzs));
    url.searchParams.set('transaction_param', transactionRef);
    if (safeReturnUrl) url.searchParams.set('return_url', safeReturnUrl);
    return {
      provider,
      mode: 'live',
      paymentUrl: url.toString(),
      checkoutReference: transactionRef,
      amountUzs,
      currency: 'UZS',
    };
  }

  if (provider === 'payme') {
    const baseUrl = (getEnv('PAYME_CHECKOUT_URL') ?? '').trim();
    const merchantId = (getEnv('PAYME_MERCHANT_ID') ?? '').trim();
    if (
      !config.secretConfigured ||
      !baseUrl ||
      !merchantId ||
      !isValidSafePaymentUrl(baseUrl, allowLocalhost)
    ) {
      return {
        provider,
        mode: config.mode === 'sandbox' ? 'sandbox' : 'unconfigured',
        paymentUrl: null,
        checkoutReference: transactionRef,
        amountUzs,
        currency: 'UZS',
        message: 'Payme live checkout URL is not configured yet.',
      };
    }
    const params = `m=${merchantId};ac.transaction_ref=${transactionRef};a=${amountUzs * 100}${
      safeReturnUrl ? `;c=${safeReturnUrl}` : ''
    }`;
    const encoded =
      typeof globalThis.btoa === 'function'
        ? globalThis.btoa(params)
        : (
            globalThis as {
              Buffer?: { from: (s: string, enc: string) => { toString: (enc: string) => string } };
            }
          ).Buffer?.from(params, 'utf8').toString('base64') ?? '';
    const trimmedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    return {
      provider,
      mode: 'live',
      paymentUrl: encoded ? `${trimmedBase}/${encoded}` : null,
      checkoutReference: transactionRef,
      amountUzs,
      currency: 'UZS',
    };
  }

  const baseUrl = (getEnv('UZUM_CHECKOUT_URL') ?? '').trim();
  const serviceId = (getEnv('UZUM_SERVICE_ID') ?? '').trim();
  if (
    !config.secretConfigured ||
    !baseUrl ||
    !serviceId ||
    !isValidSafePaymentUrl(baseUrl, allowLocalhost)
  ) {
    return {
      provider,
      mode: config.mode === 'sandbox' ? 'sandbox' : 'unconfigured',
      paymentUrl: null,
      checkoutReference: transactionRef,
      amountUzs,
      currency: 'UZS',
      message: 'Uzum live checkout URL is not configured yet.',
    };
  }
  const url = new URL(baseUrl);
  url.searchParams.set('service_id', serviceId);
  url.searchParams.set('order_id', transactionRef);
  url.searchParams.set('amount', String(amountUzs * 100));
  url.searchParams.set('currency', 'UZS');
  if (safeReturnUrl) url.searchParams.set('return_url', safeReturnUrl);
  return {
    provider,
    mode: 'live',
    paymentUrl: url.toString(),
    checkoutReference: transactionRef,
    amountUzs,
    currency: 'UZS',
  };
}
