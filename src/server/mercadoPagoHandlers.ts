import crypto from 'crypto';
import type { Request } from 'express';
import { EVO_PRICING } from '../data/evoPricing.ts';
import { CANONICAL_TOMES } from '../data/evoCatalog.ts';

/**
 * Política monetaria EVO / Mercado Pago:
 * los productos actuales usan USD (dos decimales) y la comparación se realiza en
 * unidades mínimas enteras. La tolerancia es 0 centavos: ni un pago menor ni uno
 * mayor al importe de la orden se aceptan como pago válido. Así se evitan tanto
 * errores de redondeo de floats como sobre-pagos aplicados sin una política de
 * devolución/crédito explícita.
 */
export const MERCADO_PAGO_AMOUNT_TOLERANCE_MINOR_UNITS = 0;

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

export type EvoOrderStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'CHARGED_BACK';

export interface PurchaseEntitlementSpec {
  type: 'TOMO' | 'PLAN_FULL' | 'LIFETIME';
  targetId?: string;
  planId?: string | null;
  productId: string;
  expiresAt: string | null;
}

export interface PaymentTransition {
  provider: 'mercadopago';
  paymentId: string;
  orderId: string;
  uid: string;
  productId: string;
  providerStatus: string;
  orderStatus: EvoOrderStatus;
  entitlementAction: 'GRANT' | 'REVOKE' | 'NONE';
  grants: PurchaseEntitlementSpec[];
  verifiedAmountMinorUnits: number;
  verifiedAmount: number;
  verifiedCurrency: string;
  paymentStatusDetail: string | null;
  approvedAt: string | null;
  processedAt: string;
}

export interface PaymentTransitionResult {
  status: EvoOrderStatus;
  idempotent: boolean;
  repaired?: boolean;
}

export interface OrderStoreAdapter {
  getOrder(orderId: string): Promise<Record<string, any> | null>;
  /**
   * Debe persistir en UNA transacción: ledger por paymentId, orden y bajas/altas
   * de entitlements. Nunca debe marcar APPROVED sin escribir antes los grants en
   * la misma transacción.
   */
  applyPaymentTransition(transition: PaymentTransition): Promise<PaymentTransitionResult>;
}

export interface AuthVerifierAdapter {
  verifyIdToken(token: string): Promise<{ uid: string; role?: string }>;
}

export class PaymentProcessingError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 409,
    public readonly code = 'PAYMENT_TRANSITION_CONFLICT',
    public readonly retryable = false
  ) {
    super(message);
    this.name = 'PaymentProcessingError';
  }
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

export function amountToMinorUnits(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const raw = typeof value === 'number' ? String(value) : value.trim();
  if (!/^\d+(?:\.\d+)?$/.test(raw)) return null;
  const [wholeRaw, fractionRaw = ''] = raw.split('.');
  // USD tiene exponente 2. Se aceptan ceros decimales adicionales, nunca fracciones de centavo.
  if (/[1-9]/.test(fractionRaw.slice(2))) return null;
  const whole = Number(wholeRaw);
  const cents = Number(fractionRaw.padEnd(2, '0').slice(0, 2) || '0');
  if (!Number.isSafeInteger(whole) || whole < 0) return null;
  const minor = whole * 100 + cents;
  return Number.isSafeInteger(minor) ? minor : null;
}

export function validatePaymentAmount(params: {
  paidAmount: unknown;
  expectedAmount: unknown;
  toleranceMinorUnits?: number;
}): { valid: boolean; paidMinorUnits: number | null; expectedMinorUnits: number | null } {
  const paidMinorUnits = amountToMinorUnits(params.paidAmount);
  const expectedMinorUnits = amountToMinorUnits(params.expectedAmount);
  const tolerance = params.toleranceMinorUnits ?? MERCADO_PAGO_AMOUNT_TOLERANCE_MINOR_UNITS;
  return {
    paidMinorUnits,
    expectedMinorUnits,
    valid:
      paidMinorUnits !== null &&
      expectedMinorUnits !== null &&
      expectedMinorUnits > 0 &&
      Math.abs(paidMinorUnits - expectedMinorUnits) <= tolerance,
  };
}

function normalizeTomeId(value: unknown): string | null {
  const normalized = String(value ?? '').replace(/^tomo-?/i, '').padStart(2, '0');
  return CANONICAL_TOMES.some((tome) => tome.id === normalized) ? normalized : null;
}

export function validateOrderAgainstCatalog(order: Record<string, any>): string | null {
  const product = Object.values(EVO_PRICING).find((item) => item.id === order.productId);
  if (!product) return 'ORDER_PRODUCT_INVALID';
  if (typeof order.uid !== 'string' || !order.uid.trim()) return 'ORDER_OWNER_INVALID';
  if (order.provider && order.provider !== 'mercadopago') return 'ORDER_PROVIDER_MISMATCH';

  const items = Array.isArray(order.selectedItems) ? order.selectedItems.map(String) : [];
  const normalizedItems = items.map(normalizeTomeId);
  if (normalizedItems.some((item) => item === null) || new Set(items).size !== items.length) {
    return 'ORDER_ITEMS_INVALID';
  }
  if (product.selectionRule?.type === 'TOMES' && items.length !== product.selectionRule.exact) {
    return 'ORDER_ITEMS_COUNT_INVALID';
  }
  if (product.purchaseType === 'TOMO' && items.length !== 1) {
    return 'ORDER_ITEMS_COUNT_INVALID';
  }
  if (product.purchaseType !== 'TOMO' && product.purchaseType !== 'PACK' && items.length !== 0) {
    return 'ORDER_ITEMS_NOT_ALLOWED';
  }
  if (String(order.currency || '').toUpperCase() !== product.currency.toUpperCase()) {
    return 'ORDER_CURRENCY_CATALOG_MISMATCH';
  }
  const catalogCheck = validatePaymentAmount({
    paidAmount: order.amount,
    expectedAmount: product.price,
  });
  if (!catalogCheck.valid) return 'ORDER_AMOUNT_CATALOG_MISMATCH';
  return null;
}

export function buildPurchaseEntitlements(
  order: Record<string, any>,
  approvedAt: Date
): PurchaseEntitlementSpec[] {
  const product = Object.values(EVO_PRICING).find((item) => item.id === order.productId);
  if (!product) return [];
  const { planId, expiresAt } = computeProductExpiryIso(product.id, approvedAt);

  if (product.entitlementType === 'TOMO' || product.entitlementType === 'TOMO_PACK') {
    return (Array.isArray(order.selectedItems) ? order.selectedItems : [])
      .map(normalizeTomeId)
      .filter((id): id is string => id !== null)
      .map((targetId) => ({
        type: 'TOMO' as const,
        targetId,
        productId: product.id,
        expiresAt: null,
      }));
  }

  if (product.entitlementType === 'LIFETIME') {
    return [{ type: 'LIFETIME', planId: 'LIFETIME', productId: product.id, expiresAt: null }];
  }

  if (product.entitlementType === 'PLAN_FULL' && planId && expiresAt) {
    return [{ type: 'PLAN_FULL', planId, productId: product.id, expiresAt }];
  }
  return [];
}

export function extractPaymentIdFromWebhook(req: {
  query?: Record<string, any>;
  body?: Record<string, any>;
}): string | null {
  const body = req.body || {};
  const query = req.query || {};
  const topic = String(body.type || body.topic || query.type || query.topic || '').toLowerCase();
  if (topic && !['payment', 'payment.created', 'payment.updated'].includes(topic)) return null;

  const bodyId = body?.data?.id;
  const queryDataId = query['data.id'];
  if (bodyId !== undefined && queryDataId !== undefined && String(bodyId) !== String(queryDataId)) {
    return null;
  }

  const candidate =
    bodyId ??
    queryDataId ??
    (topic.startsWith('payment') ? query.id ?? body.id : null);
  if (candidate === undefined || candidate === null) return null;
  const normalized = String(candidate).trim();
  // Los identificadores de pagos de Mercado Pago son numéricos.
  return /^\d{1,32}$/.test(normalized) ? normalized : null;
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function verifyMercadoPagoWebhookSignature(params: {
  signatureHeader: string | undefined;
  requestIdHeader: string | undefined;
  dataId: string;
  secret: string;
}): { valid: boolean; reason?: string } {
  const { signatureHeader, requestIdHeader, dataId, secret } = params;
  if (!secret.trim()) return { valid: false, reason: 'Webhook secret is empty' };
  if (!signatureHeader || !requestIdHeader?.trim()) {
    return { valid: false, reason: 'Missing x-signature or x-request-id headers' };
  }

  let ts = '';
  let v1 = '';
  for (const part of signatureHeader.split(',')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === 'ts') ts = value;
    if (key === 'v1') v1 = value;
  }
  if (!/^\d+$/.test(ts) || !/^[a-fA-F0-9]{64}$/.test(v1)) {
    return { valid: false, reason: 'Malformed x-signature header' };
  }

  const manifest = `id:${dataId.toLowerCase()};request-id:${requestIdHeader.trim()};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret.trim()).update(manifest).digest();
  const received = Buffer.from(v1.toLowerCase(), 'hex');
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    return { valid: false, reason: 'Invalid webhook HMAC signature' };
  }
  return { valid: true };
}

function mapProviderStatus(status: string): EvoOrderStatus | null {
  switch (status) {
    case 'approved': return 'APPROVED';
    case 'pending':
    case 'in_process':
    case 'authorized': return 'PENDING';
    case 'rejected': return 'REJECTED';
    case 'cancelled': return 'CANCELLED';
    case 'refunded': return 'REFUNDED';
    case 'charged_back': return 'CHARGED_BACK';
    default: return null;
  }
}

export async function processMercadoPagoWebhook(params: {
  req: Pick<Request, 'headers' | 'query' | 'body'>;
  store: OrderStoreAdapter;
  accessToken: string | undefined;
  webhookSecret: string | undefined;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}): Promise<{ statusCode: number; payload: Record<string, any> }> {
  const { req, store, accessToken, webhookSecret, fetchImpl = fetch, now = () => new Date() } = params;

  // Fail closed en todos los entornos: una omisión de configuración jamás desactiva HMAC.
  if (!webhookSecret?.trim()) {
    console.error('[MercadoPago][CONFIGURATION_ERROR] MERCADOPAGO_WEBHOOK_SECRET es obligatorio; webhook rechazado.');
    return {
      statusCode: 503,
      payload: { error: 'WEBHOOK_SECRET_NOT_CONFIGURED', retryable: true },
    };
  }

  const paymentId = extractPaymentIdFromWebhook(req);
  if (!paymentId) {
    return {
      statusCode: 400,
      payload: { error: 'INVALID_PAYMENT_NOTIFICATION', message: 'A valid Mercado Pago payment data.id is required.' },
    };
  }

  const sigCheck = verifyMercadoPagoWebhookSignature({
    signatureHeader: firstHeader(req.headers['x-signature'] as string | string[] | undefined),
    requestIdHeader: firstHeader(req.headers['x-request-id'] as string | string[] | undefined),
    dataId: paymentId,
    secret: webhookSecret,
  });
  if (!sigCheck.valid) {
    return { statusCode: 401, payload: { error: 'INVALID_WEBHOOK_SIGNATURE', message: sigCheck.reason } };
  }

  if (!accessToken?.trim()) {
    console.error('[MercadoPago][CONFIGURATION_ERROR] MERCADOPAGO_ACCESS_TOKEN no está configurado.');
    return { statusCode: 503, payload: { error: 'MERCADOPAGO_ACCESS_TOKEN_NOT_CONFIGURED', retryable: true } };
  }

  let payment: MercadoPagoPaymentInfo;
  try {
    const mpRes = await fetchImpl(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken.trim()}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!mpRes.ok) {
      return {
        statusCode: 502,
        payload: { error: 'MERCADOPAGO_LOOKUP_FAILED', providerStatus: mpRes.status, retryable: mpRes.status >= 500 },
      };
    }
    payment = (await mpRes.json()) as MercadoPagoPaymentInfo;
  } catch (error) {
    console.error('[MercadoPago] Payment lookup failed:', error);
    return { statusCode: 502, payload: { error: 'MERCADOPAGO_LOOKUP_UNAVAILABLE', retryable: true } };
  }

  if (String(payment.id ?? '').trim() !== paymentId) {
    return { statusCode: 422, payload: { error: 'PAYMENT_ID_MISMATCH' } };
  }
  const externalReference = String(payment.external_reference ?? '').trim();
  if (!externalReference || !/^[a-zA-Z0-9_-]{1,128}$/.test(externalReference)) {
    return { statusCode: 422, payload: { error: 'EXTERNAL_REFERENCE_INVALID' } };
  }

  let order: Record<string, any> | null;
  try {
    order = await store.getOrder(externalReference);
  } catch (error) {
    console.error('[MercadoPago] Order lookup failed:', error);
    return { statusCode: 503, payload: { error: 'ORDER_STORE_UNAVAILABLE', retryable: true } };
  }
  if (!order) return { statusCode: 404, payload: { error: 'ORDER_NOT_FOUND' } };

  const orderValidationError = validateOrderAgainstCatalog(order);
  if (orderValidationError) {
    console.error(`[MercadoPago] Order ${externalReference} rejected: ${orderValidationError}`);
    return { statusCode: 422, payload: { error: orderValidationError } };
  }

  const boundPaymentId = order.providerPaymentId ? String(order.providerPaymentId) : null;
  if (boundPaymentId && boundPaymentId !== paymentId) {
    return { statusCode: 409, payload: { error: 'ORDER_PAYMENT_BINDING_CONFLICT' } };
  }

  const mpStatus = String(payment.status || '').toLowerCase();
  const mappedStatus = mapProviderStatus(mpStatus);
  if (!mappedStatus) {
    return { statusCode: 422, payload: { error: 'UNSUPPORTED_PAYMENT_STATUS', status: mpStatus || 'UNKNOWN' } };
  }

  const paidCurrency = String(payment.currency_id || '').toUpperCase();
  const expectedCurrency = String(order.currency || '').toUpperCase();
  const amountCheck = validatePaymentAmount({
    paidAmount: payment.transaction_amount,
    expectedAmount: order.amount,
  });
  if (!paidCurrency || paidCurrency !== expectedCurrency || !amountCheck.valid) {
    return {
      statusCode: 422,
      payload: {
        error: 'PAYMENT_AMOUNT_OR_CURRENCY_MISMATCH',
        toleranceMinorUnits: MERCADO_PAGO_AMOUNT_TOLERANCE_MINOR_UNITS,
      },
    };
  }

  const processedAt = now().toISOString();
  const existingApprovedRaw = order.approvedAt;
  const existingApprovedDate =
    typeof existingApprovedRaw === 'string'
      ? Date.parse(existingApprovedRaw)
      : existingApprovedRaw && typeof existingApprovedRaw.toDate === 'function'
      ? existingApprovedRaw.toDate().getTime()
      : NaN;
  const approvedDate = payment.date_approved && Number.isFinite(Date.parse(payment.date_approved))
    ? new Date(payment.date_approved)
    : Number.isFinite(existingApprovedDate)
    ? new Date(existingApprovedDate)
    : now();
  const approvedAt = mappedStatus === 'APPROVED' ? approvedDate.toISOString() : null;

  // Un pago aprobado sólo cambia por una transición terminal real. Un pending atrasado
  // no borra acceso; rejected/cancelled/refunded/chargeback sí invalidan esa compra.
  const wasApproved = order.status === 'APPROVED';
  const revokesApprovedPurchase =
    wasApproved && ['REJECTED', 'CANCELLED', 'REFUNDED', 'CHARGED_BACK'].includes(mappedStatus);
  const effectiveStatus: EvoOrderStatus =
    wasApproved && mappedStatus === 'PENDING' ? 'APPROVED' : mappedStatus;
  const entitlementAction: PaymentTransition['entitlementAction'] =
    effectiveStatus === 'APPROVED' && !wasApproved
      ? 'GRANT'
      : effectiveStatus === 'APPROVED' && wasApproved
      ? 'GRANT' // también repara órdenes APPROVED históricas sin grants
      : revokesApprovedPurchase
      ? 'REVOKE'
      : 'NONE';

  const grants = entitlementAction === 'GRANT' ? buildPurchaseEntitlements(order, approvedDate) : [];
  if (entitlementAction === 'GRANT' && grants.length === 0) {
    return { statusCode: 422, payload: { error: 'ENTITLEMENT_SPECIFICATION_EMPTY' } };
  }

  try {
    const result = await store.applyPaymentTransition({
      provider: 'mercadopago',
      paymentId,
      orderId: externalReference,
      uid: order.uid,
      productId: order.productId,
      providerStatus: mpStatus,
      orderStatus: effectiveStatus,
      entitlementAction,
      grants,
      verifiedAmountMinorUnits: amountCheck.paidMinorUnits!,
      verifiedAmount: Number(payment.transaction_amount),
      verifiedCurrency: paidCurrency,
      paymentStatusDetail: payment.status_detail || null,
      approvedAt,
      processedAt,
    });
    return {
      statusCode: 200,
      payload: {
        success: true,
        status: result.status,
        providerStatus: mpStatus,
        orderId: externalReference,
        paymentId,
        idempotent: result.idempotent,
        repaired: Boolean(result.repaired),
      },
    };
  } catch (error) {
    if (error instanceof PaymentProcessingError) {
      return {
        statusCode: error.statusCode,
        payload: { error: error.code, message: error.message, retryable: error.retryable },
      };
    }
    // La transacción Firestore hace rollback completo. 5xx permite que MP reintente y repare.
    console.error(`[MercadoPago] Atomic transition failed for payment ${paymentId}:`, error);
    return { statusCode: 500, payload: { error: 'PAYMENT_TRANSITION_FAILED', retryable: true } };
  }
}

export async function handleGetOrderAuthorized(params: {
  orderId: string;
  authorizationHeader: string | undefined;
  authVerifier: AuthVerifierAdapter;
  store: Pick<OrderStoreAdapter, 'getOrder'>;
}): Promise<{ statusCode: number; payload: Record<string, any> }> {
  const { orderId, authorizationHeader, authVerifier, store } = params;
  if (!authorizationHeader?.startsWith('Bearer ')) {
    return { statusCode: 401, payload: { error: 'Unauthorized: missing Firebase ID token' } };
  }
  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token) return { statusCode: 401, payload: { error: 'Unauthorized: empty token' } };

  let decoded: { uid: string; role?: string };
  try {
    decoded = await authVerifier.verifyIdToken(token);
  } catch {
    return { statusCode: 401, payload: { error: 'Unauthorized: invalid Firebase ID token' } };
  }

  const order = await store.getOrder(orderId);
  if (!order) return { statusCode: 404, payload: { error: 'Order not found' } };
  if (order.uid !== decoded.uid && decoded.role !== 'owner') {
    return { statusCode: 403, payload: { error: 'Forbidden: order belongs to another user' } };
  }
  return { statusCode: 200, payload: order };
}
