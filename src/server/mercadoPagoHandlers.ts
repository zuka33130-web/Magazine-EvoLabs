import crypto from 'crypto';
import type { Request, Response } from 'express';
import { EVO_PRICING } from '../data/evoPricing.ts';

export interface MercadoPagoPaymentInfo {
  id: string | number;
  status: string;
  status_detail?: string;
  external_reference?: string | null;
  transaction_amount?: number;
  currency_id?: string;
  date_approved?: string | null;
  payer?: { email?: string | null; id?: string | number | null };
}

export interface OrderStoreAdapter {
  getOrder(orderId: string): Promise<Record<string, any> | null>;
  updateOrder(orderId: string, data: Record<string, any>): Promise<void>;
  grantEntitlements(params: {
    uid: string;
    orderId: string;
    paymentId: string;
    productId: string;
    entitlementType: string;
    selectedItems: string[];
    planId: string | null;
    expiresAt: string | null;
  }): Promise<void>;
}

export interface AuthVerifierAdapter {
  verifyIdToken(token: string): Promise<{ uid: string; role?: string }>;
}

export function computeProductExpiryIso(
  productId: string,
  baseDate: Date = new Date()
): { planId: string | null; expiresAt: string | null } {
  const next = new Date(baseDate.getTime());
  switch (productId) {
    case 'complete-1m':
      next.setMonth(next.getMonth() + 1);
      return { planId: 'COMPLETE_MONTHLY', expiresAt: next.toISOString() };
    case 'complete-3m':
      next.setMonth(next.getMonth() + 3);
      return { planId: 'COMPLETE_QUARTERLY', expiresAt: next.toISOString() };
    case 'complete-6m':
      next.setMonth(next.getMonth() + 6);
      return { planId: 'COMPLETE_SEMIANNUAL', expiresAt: next.toISOString() };
    case 'complete-12m':
      next.setMonth(next.getMonth() + 12);
      return { planId: 'COMPLETE_ANNUAL', expiresAt: next.toISOString() };
    case 'lifetime':
      return { planId: 'LIFETIME', expiresAt: null };
    default:
      return { planId: null, expiresAt: null };
  }
}

export function extractPaymentIdFromWebhook(req: {
  query?: Record<string, any>;
  body?: Record<string, any>;
}): string | null {
  const body = req.body || {};
  const query = req.query || {};

  // Reject bare client-forged payloads like { orderId, status: 'approved' }
  const topic = String(body.type || body.topic || query.type || query.topic || '').toLowerCase();
  if (topic && topic !== 'payment' && topic !== 'payment.created' && topic !== 'payment.updated') {
    return null;
  }

  const candidate =
    body?.data?.id ??
    query['data.id'] ??
    (topic === 'payment' ? query.id ?? body.id : null);

  if (candidate === undefined || candidate === null) return null;
  const normalized = String(candidate).trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(normalized)) return null;
  return normalized;
}

export function verifyMercadoPagoWebhookSignature(params: {
  signatureHeader: string | undefined;
  requestIdHeader: string | undefined;
  dataId: string;
  secret: string;
}): { valid: boolean; reason?: string } {
  const { signatureHeader, requestIdHeader, dataId, secret } = params;
  if (!signatureHeader || !requestIdHeader) {
    return { valid: false, reason: 'Missing x-signature or x-request-id headers' };
  }

  const parts = signatureHeader.split(',');
  let ts = '';
  let v1 = '';
  for (const part of parts) {
    const [k, v] = part.split('=').map((s) => s.trim());
    if (k === 'ts' && v) ts = v;
    if (k === 'v1' && v) v1 = v;
  }

  if (!ts || !v1 || !/^[a-fA-F0-9]+$/.test(v1)) {
    return { valid: false, reason: 'Malformed x-signature header' };
  }

  const manifestSegments: string[] = [];
  if (dataId) manifestSegments.push(`id:${dataId.toLowerCase()}`);
  if (requestIdHeader) manifestSegments.push(`request-id:${requestIdHeader}`);
  if (ts) manifestSegments.push(`ts:${ts}`);
  const manifest = `${manifestSegments.join(';')};`;

  const expectedHex = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const receivedBuf = Buffer.from(v1.toLowerCase(), 'hex');

  if (expectedBuf.length !== receivedBuf.length) {
    return { valid: false, reason: 'Signature digest length mismatch' };
  }

  const matches = crypto.timingSafeEqual(expectedBuf, receivedBuf);
  return matches ? { valid: true } : { valid: false, reason: 'Invalid webhook HMAC signature' };
}

export async function processMercadoPagoWebhook(params: {
  req: Pick<Request, 'headers' | 'query' | 'body'>;
  store: OrderStoreAdapter;
  accessToken: string | undefined;
  webhookSecret: string | undefined;
  fetchImpl?: typeof fetch;
}): Promise<{ statusCode: number; payload: Record<string, any> }> {
  const { req, store, accessToken, webhookSecret, fetchImpl = fetch } = params;

  const paymentId = extractPaymentIdFromWebhook(req);
  if (!paymentId) {
    return {
      statusCode: 400,
      payload: {
        error: 'Webhook rejected: valid Mercado Pago payment notification (data.id) is required.',
      },
    };
  }

  if (webhookSecret && webhookSecret.trim() !== '') {
    const sigHeader = req.headers['x-signature'] as string | undefined;
    const reqIdHeader = req.headers['x-request-id'] as string | undefined;
    const queryDataId = String(
      (req.query as Record<string, any>)?.['data.id'] ??
        (req.query as Record<string, any>)?.id ??
        paymentId
    );
    const sigCheck = verifyMercadoPagoWebhookSignature({
      signatureHeader: sigHeader,
      requestIdHeader: reqIdHeader,
      dataId: queryDataId,
      secret: webhookSecret.trim(),
    });
    if (!sigCheck.valid) {
      return {
        statusCode: 401,
        payload: { error: sigCheck.reason || 'Invalid Mercado Pago webhook signature' },
      };
    }
  }

  if (!accessToken || accessToken.trim() === '') {
    return {
      statusCode: 500,
      payload: { error: 'MERCADOPAGO_ACCESS_TOKEN is not configured on server' },
    };
  }

  const mpRes = await fetchImpl(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  if (!mpRes.ok) {
    return {
      statusCode: 502,
      payload: { error: `Mercado Pago payment lookup failed (${mpRes.status})` },
    };
  }

  const payment = (await mpRes.json()) as MercadoPagoPaymentInfo;
  const externalReference = payment.external_reference
    ? String(payment.external_reference).trim()
    : '';
  if (!externalReference) {
    return {
      statusCode: 422,
      payload: { error: 'Payment does not contain external_reference' },
    };
  }

  const order = await store.getOrder(externalReference);
  if (!order) {
    return { statusCode: 404, payload: { error: 'Order not found' } };
  }

  const mpStatus = String(payment.status || '').toLowerCase();
  const paidAmount = Number(payment.transaction_amount ?? 0);
  const expectedAmount = Number(order.amount ?? 0);
  const paidCurrency = String(payment.currency_id || '').toUpperCase();
  const expectedCurrency = String(order.currency || '').toUpperCase();

  if (paidCurrency !== expectedCurrency || !Number.isFinite(paidAmount) || paidAmount + 0.01 < expectedAmount) {
    await store.updateOrder(externalReference, {
      status: 'AMOUNT_MISMATCH',
      providerPaymentId: String(payment.id),
      verifiedAmount: paidAmount,
      verifiedCurrency: paidCurrency,
    });
    return {
      statusCode: 422,
      payload: { error: 'Payment amount or currency mismatch against server order' },
    };
  }

  if (order.status === 'APPROVED') {
    return {
      statusCode: 200,
      payload: { success: true, status: 'APPROVED', message: 'Already approved (idempotent)' },
    };
  }

  if (mpStatus === 'approved') {
    await store.updateOrder(externalReference, {
      status: 'APPROVED',
      providerPaymentId: String(payment.id),
      paymentStatusDetail: payment.status_detail || null,
      verifiedAmount: paidAmount,
      verifiedCurrency: paidCurrency,
      approvedAt: payment.date_approved || new Date().toISOString(),
    });

    const product = Object.values(EVO_PRICING).find((p) => p.id === order.productId);
    const entitlementType = product?.entitlementType || 'TOMO';
    const { planId, expiresAt } = computeProductExpiryIso(order.productId);

    await store.grantEntitlements({
      uid: order.uid,
      orderId: externalReference,
      paymentId: String(payment.id),
      productId: order.productId,
      entitlementType,
      selectedItems: Array.isArray(order.selectedItems) ? order.selectedItems : [],
      planId,
      expiresAt,
    });

    return {
      statusCode: 200,
      payload: { success: true, status: 'APPROVED', orderId: externalReference, paymentId: String(payment.id) },
    };
  }

  if (mpStatus === 'rejected' || mpStatus === 'cancelled' || mpStatus === 'refunded' || mpStatus === 'charged_back') {
    const mappedStatus = mpStatus === 'refunded' || mpStatus === 'charged_back' ? 'REFUNDED' : 'REJECTED';
    await store.updateOrder(externalReference, {
      status: mappedStatus,
      providerPaymentId: String(payment.id),
      paymentStatusDetail: payment.status_detail || null,
    });
    return {
      statusCode: 200,
      payload: { success: true, status: mappedStatus, orderId: externalReference },
    };
  }

  await store.updateOrder(externalReference, {
    status: 'PENDING',
    providerPaymentId: String(payment.id),
    paymentStatusDetail: payment.status_detail || null,
  });

  return {
    statusCode: 200,
    payload: { success: true, status: 'PENDING', orderId: externalReference },
  };
}

export async function handleGetOrderAuthorized(params: {
  orderId: string;
  authorizationHeader: string | undefined;
  authVerifier: AuthVerifierAdapter;
  store: Pick<OrderStoreAdapter, 'getOrder'>;
}): Promise<{ statusCode: number; payload: Record<string, any> }> {
  const { orderId, authorizationHeader, authVerifier, store } = params;

  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    return { statusCode: 401, payload: { error: 'Unauthorized: missing Firebase ID token' } };
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token) {
    return { statusCode: 401, payload: { error: 'Unauthorized: empty token' } };
  }

  let decoded: { uid: string; role?: string };
  try {
    decoded = await authVerifier.verifyIdToken(token);
  } catch {
    return { statusCode: 401, payload: { error: 'Unauthorized: invalid Firebase ID token' } };
  }

  const order = await store.getOrder(orderId);
  if (!order) {
    return { statusCode: 404, payload: { error: 'Order not found' } };
  }

  if (order.uid !== decoded.uid && decoded.role !== 'owner') {
    return { statusCode: 403, payload: { error: 'Forbidden: order belongs to another user' } };
  }

  return { statusCode: 200, payload: order };
}
