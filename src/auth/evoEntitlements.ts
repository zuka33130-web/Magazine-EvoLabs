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
  const nowMs = now.getTime();

  for (const doc of docs) {
    const status = String(doc.status || 'active').toLowerCase();
    if (status !== 'active') continue;

    const expiryIso = normalizeExpiryIso(doc.expiresAt);
    if (expiryIso !== null && Date.parse(expiryIso) <= nowMs) {
      continue;
    }

    const type = String(doc.type || '').toUpperCase();
    if (type === 'TOMO' && doc.targetId) {
      const normalized = String(doc.targetId).replace(/^tomo-?/i, '').padStart(2, '0');
      if (/^\d{2}$/.test(normalized)) {
        ownedTomesSet.add(normalized);
      }
      continue;
    }

    const docPlan = resolvePlanFromDoc(doc);
    if (docPlan && !isOwner) {
      if (PLAN_PRIORITY[docPlan] > PLAN_PRIORITY[bestPlan]) {
        bestPlan = docPlan;
        bestPlanExpiresAt = docPlan === 'LIFETIME' ? null : expiryIso;
      } else if (
        PLAN_PRIORITY[docPlan] === PLAN_PRIORITY[bestPlan] &&
        docPlan !== 'LIFETIME'
      ) {
        if (!expiryIso) {
          bestPlanExpiresAt = null;
        } else if (
          bestPlanExpiresAt !== null &&
          Date.parse(expiryIso) > Date.parse(bestPlanExpiresAt)
        ) {
          bestPlanExpiresAt = expiryIso;
        }
      }
    }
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
