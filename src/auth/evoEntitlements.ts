/**
 * EVO LABS — Cálculo puro de Entitlements desde Firestore
 * Separa la resolución de plan, tomos adquiridos y vencimientos
 * para permitir verificación unitaria y reutilización en el contexto de acceso.
 */

export type EvoPlanId =
  | 'FREE'
  | 'COMPLETE_MONTHLY'
  | 'COMPLETE_QUARTERLY'
  | 'COMPLETE_SEMIANNUAL'
  | 'COMPLETE_ANNUAL'
  | 'LIFETIME'
  | 'OWNER';

export interface EvoUserEntitlements {
  plan: EvoPlanId;
  isOwner: boolean;
  hasCompleteAccess: boolean;
  ownedTomes: string[]; // ['01', '02', ...]
  expiresAt: string | null;
}

export interface RawEntitlementDoc {
  id?: string;
  uid?: string;
  type?: string;
  targetId?: string;
  planId?: string;
  productId?: string;
  source?: string;
  orderId?: string;
  paymentId?: string;
  purchaseSchemaVersion?: number;
  status?: string;
  expiresAt?: string | { toDate?: () => Date } | null;
}

const PLAN_PRIORITY: Record<EvoPlanId, number> = {
  FREE: 0,
  COMPLETE_MONTHLY: 1,
  COMPLETE_QUARTERLY: 2,
  COMPLETE_SEMIANNUAL: 3,
  COMPLETE_ANNUAL: 4,
  LIFETIME: 5,
  OWNER: 6,
};

export function normalizeExpiryIso(
  expiresAt: RawEntitlementDoc['expiresAt']
): string | null {
  if (!expiresAt) return null;
  if (typeof expiresAt === 'string') {
    const parsed = Date.parse(expiresAt);
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }
  if (typeof expiresAt === 'object' && typeof expiresAt.toDate === 'function') {
    const d = expiresAt.toDate();
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

export function resolvePlanFromDoc(doc: RawEntitlementDoc): EvoPlanId | null {
  const explicitPlan = String(doc.planId || '').toUpperCase();
  if (
    explicitPlan === 'COMPLETE_MONTHLY' ||
    explicitPlan === 'COMPLETE_QUARTERLY' ||
    explicitPlan === 'COMPLETE_SEMIANNUAL' ||
    explicitPlan === 'COMPLETE_ANNUAL' ||
    explicitPlan === 'LIFETIME'
  ) {
    return explicitPlan;
  }

  const productId = String(doc.productId || '').toLowerCase();
  if (productId === 'complete-1m') return 'COMPLETE_MONTHLY';
  if (productId === 'complete-3m') return 'COMPLETE_QUARTERLY';
  if (productId === 'complete-6m') return 'COMPLETE_SEMIANNUAL';
  if (productId === 'complete-12m') return 'COMPLETE_ANNUAL';
  if (productId === 'lifetime') return 'LIFETIME';

  const type = String(doc.type || '').toUpperCase();
  if (type === 'LIFETIME') return 'LIFETIME';
  if (type === 'PLAN_FULL') return 'COMPLETE_MONTHLY';

  return null;
}

export function computeUserEntitlements(params: {
  isAuthenticated: boolean;
  emailVerified: boolean;
  isOwner: boolean;
  docs: RawEntitlementDoc[];
  now?: Date;
}): EvoUserEntitlements {
  const { isAuthenticated, emailVerified, isOwner, docs, now = new Date() } = params;

  if (!isAuthenticated || !emailVerified) {
    return {
      plan: 'FREE',
      isOwner: false,
      hasCompleteAccess: false,
      ownedTomes: [],
      expiresAt: null,
    };
  }

  const ownedTomesSet = new Set<string>();
  let bestPlan: EvoPlanId = isOwner ? 'OWNER' : 'FREE';
  let bestPlanExpiresAt: string | null = null;
  let bestTimedExpiryMs = -1;
  let hasLifetime = false;
  const nowMs = now.getTime();

  for (const doc of docs) {
    // Sólo una revocación explícita invalida; los documentos históricos sin status
    // conservan su comportamiento activo.
    const status = String(doc.status || 'active').toLowerCase();
    if (status !== 'active') continue;

    const expiryIso = normalizeExpiryIso(doc.expiresAt);
    const expiryMs = expiryIso === null ? null : Date.parse(expiryIso);
    if (expiryMs !== null && expiryMs <= nowMs) continue;

    const type = String(doc.type || '').toUpperCase();
    if (type === 'TOMO' && doc.targetId) {
      const normalized = String(doc.targetId).replace(/^tomo-?/i, '').padStart(2, '0');
      if (/^\d{2}$/.test(normalized)) ownedTomesSet.add(normalized);
      continue;
    }

    const docPlan = resolvePlanFromDoc(doc);
    if (!docPlan || isOwner) continue;
    if (docPlan === 'LIFETIME') {
      hasLifetime = true;
      continue;
    }

    // Un plan temporal sin vencimiento válido no se convierte en acceso perpetuo.
    if (expiryMs === null) continue;

    // Cada compra es una fuente independiente. Se conserva la que realmente otorga
    // acceso hasta más tarde; la prioridad del producto sólo desempata fechas.
    if (
      expiryMs > bestTimedExpiryMs ||
      (expiryMs === bestTimedExpiryMs && PLAN_PRIORITY[docPlan] > PLAN_PRIORITY[bestPlan])
    ) {
      bestTimedExpiryMs = expiryMs;
      bestPlan = docPlan;
      bestPlanExpiresAt = expiryIso;
    }
  }

  if (!isOwner && hasLifetime) {
    bestPlan = 'LIFETIME';
    bestPlanExpiresAt = null;
  }

  const hasCompleteAccess = isOwner || bestPlan !== 'FREE';

  return {
    plan: bestPlan,
    isOwner: Boolean(isOwner),
    hasCompleteAccess,
    ownedTomes: Array.from(ownedTomesSet).sort(),
    expiresAt: isOwner ? null : bestPlanExpiresAt,
  };
}
