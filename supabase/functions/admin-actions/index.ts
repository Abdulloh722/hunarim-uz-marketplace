// Supabase Edge Function: Privileged Server-Verified Admin Actions
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildCorsHeaders,
  handleCorsPreflight,
  isUuidString,
} from '../_shared/cors.ts';

interface AdminActionRequest {
  action: 'verify_artisan' | 'reject_artisan' | 'moderate_product' | 'set_account_status';
  target_id: string;
  note?: string;
  status?: string;
}

const VALID_ACTIONS = new Set([
  'verify_artisan',
  'reject_artisan',
  'moderate_product',
  'set_account_status',
]);

const VALID_PRODUCT_STATUSES = new Set([
  'draft',
  'pending_moderation',
  'published',
  'rejected',
  'archived',
  'out_of_stock',
]);

const VALID_ACCOUNT_STATUSES = new Set(['active', 'suspended', 'pending']);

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
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return jsonResponse(req, { error: 'Service temporarily unavailable' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse(req, { error: 'Unauthorized' }, 401);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userRes, error: authErr } = await callerClient.auth.getUser();
  const actorId = userRes?.user?.id;
  if (authErr || !actorId) {
    return jsonResponse(req, { error: 'Unauthorized' }, 401);
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const [{ data: profileRow, error: profileErr }, { data: adminRoleRow }] = await Promise.all([
    admin.from('profiles').select('role, account_status').eq('id', actorId).maybeSingle(),
    admin.from('user_roles').select('role').eq('user_id', actorId).eq('role', 'admin').maybeSingle(),
  ]);

  const isAdmin =
    !profileErr &&
    profileRow &&
    profileRow.account_status === 'active' &&
    (profileRow.role === 'admin' || Boolean(adminRoleRow));

  if (!isAdmin) {
    return jsonResponse(req, { error: 'Forbidden' }, 403);
  }

  const rawText = await req.text();
  if (!rawText || rawText.length > 8192) {
    return jsonResponse(req, { error: 'Invalid request body size' }, 400);
  }

  let body: AdminActionRequest;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse(req, { error: 'Invalid JSON payload' }, 400);
    }
    body = parsed as AdminActionRequest;
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON payload' }, 400);
  }

  if (!VALID_ACTIONS.has(body.action) || !isUuidString(body.target_id)) {
    return jsonResponse(req, { error: 'Invalid action request fields' }, 400);
  }

  const targetId = body.target_id.trim();
  const sanitizedNote =
    typeof body.note === 'string' ? body.note.trim().slice(0, 1000) || null : null;

  if (body.action === 'verify_artisan' || body.action === 'reject_artisan') {
    const approved = body.action === 'verify_artisan';
    const { error: artisanErr } = await admin
      .from('artisan_profiles')
      .update({ verification_status: approved ? 'approved' : 'rejected' })
      .eq('id', targetId);
    if (artisanErr) {
      return jsonResponse(req, { error: 'Failed to update artisan status' }, 500);
    }

    const { error: verErr } = await admin
      .from('artisan_verifications')
      .update({
        status: approved ? 'approved' : 'rejected',
        rejection_reason: approved ? null : sanitizedNote ?? 'Hujjatlar talabga javob bermadi',
        reviewed_by: actorId,
        reviewed_at: new Date().toISOString(),
      })
      .eq('artisan_id', targetId);
    if (verErr) {
      return jsonResponse(req, { error: 'Failed to update verification record' }, 500);
    }
  } else if (body.action === 'moderate_product') {
    const nextStatus = typeof body.status === 'string' ? body.status.trim() : 'published';
    if (!VALID_PRODUCT_STATUSES.has(nextStatus)) {
      return jsonResponse(req, { error: 'Invalid product status' }, 400);
    }
    const reason =
      nextStatus === 'rejected'
        ? sanitizedNote ?? 'Moderator tomonidan rad etildi'
        : null;
    const { error: prodErr } = await admin
      .from('products')
      .update({
        status: nextStatus,
        moderation_note: reason,
        rejection_reason: reason,
        ...(nextStatus !== 'published' ? { is_featured: false } : {}),
      })
      .eq('id', targetId);
    if (prodErr) {
      return jsonResponse(req, { error: 'Failed to moderate product' }, 500);
    }
  } else if (body.action === 'set_account_status') {
    const nextStatus = typeof body.status === 'string' ? body.status.trim() : '';
    if (!VALID_ACCOUNT_STATUSES.has(nextStatus)) {
      return jsonResponse(req, { error: 'Invalid account status' }, 400);
    }
    if (targetId === actorId && nextStatus !== 'active') {
      return jsonResponse(req, { error: 'Administrators cannot suspend their own account' }, 400);
    }
    const { error: accErr } = await admin
      .from('profiles')
      .update({ account_status: nextStatus })
      .eq('id', targetId);
    if (accErr) {
      return jsonResponse(req, { error: 'Failed to update account status' }, 500);
    }
  }

  await admin.from('audit_logs').insert({
    actor_id: actorId,
    action: body.action,
    entity_type: body.action.includes('artisan')
      ? 'artisan'
      : body.action.includes('product')
        ? 'product'
        : 'profile',
    entity_id: targetId,
    metadata: { note: sanitizedNote, status: body.status ?? null },
  });

  return jsonResponse(req, { ok: true }, 200);
});
