import crypto from 'crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import {
  PaymentProcessingError,
  amountToMinorUnits,
  type OrderStoreAdapter,
  type PaymentTransition,
  type PaymentTransitionResult,
  type PurchaseEntitlementSpec,
} from './mercadoPagoHandlers.ts';

function grantSuffix(grant: PurchaseEntitlementSpec): string {
  return grant.type === 'TOMO' ? `TOMO_${grant.targetId}` : grant.type;
}

/**
 * Una compra nunca sobrescribe el grant de otra. El identificador es estable para
 * que repetir el mismo webhook escriba exactamente los mismos documentos.
 */
export function purchaseEntitlementDocId(
  uid: string,
  orderId: string,
  grant: PurchaseEntitlementSpec
): string {
  const purchaseHash = crypto.createHash('sha256').update(`${uid}:${orderId}`).digest('hex').slice(0, 40);
  return `evo_purchase_${purchaseHash}_${grantSuffix(grant)}`;
}

function hasActiveStatus(data: Record<string, any> | undefined): boolean {
  // El vencimiento lo resuelve evoEntitlements al leer. Para idempotencia importa
  // que el grant siga activo y conserve su expiresAt original, aunque ya venció.
  return Boolean(data && String(data.status || '').toLowerCase() === 'active');
}

/**
 * Adaptador Firestore del puerto OrderStoreAdapter.
 *
 * Atomicidad: la orden, el ledger mercadoPagoPayments/{paymentId} y todos los
 * entitlements se leen/escriben dentro del mismo runTransaction. Si cualquier
 * escritura falla, Firestore revierte la operación completa y el webhook devuelve
 * 5xx para que Mercado Pago pueda reintentar sin dejar APPROVED huérfano.
 */
export function createFirestoreOrderStore(db: Firestore): OrderStoreAdapter {
  return {
    async getOrder(orderId: string) {
      const snapshot = await db.collection('orders').doc(orderId).get();
      return snapshot.exists ? (snapshot.data() as Record<string, any>) : null;
    },

    async applyPaymentTransition(transition: PaymentTransition): Promise<PaymentTransitionResult> {
      return db.runTransaction(async (tx) => {
        const orderRef = db.collection('orders').doc(transition.orderId);
        const paymentRef = db.collection('mercadoPagoPayments').doc(transition.paymentId);
        const entitlementsQuery = db.collection('entitlements').where('uid', '==', transition.uid);

        // Todos los reads se ejecutan antes del primer write (requisito de Firestore).
        const orderSnap = await tx.get(orderRef);
        const paymentSnap = await tx.get(paymentRef);
        const entitlementsSnap = await tx.get(entitlementsQuery);

        if (!orderSnap.exists) {
          throw new PaymentProcessingError('Order disappeared during transition', 404, 'ORDER_NOT_FOUND');
        }
        const order = orderSnap.data() as Record<string, any>;
        if (
          order.uid !== transition.uid ||
          order.productId !== transition.productId ||
          String(order.currency || '').toUpperCase() !== transition.verifiedCurrency ||
          amountToMinorUnits(order.amount) !== transition.verifiedAmountMinorUnits
        ) {
          throw new PaymentProcessingError('Order changed since validation', 409, 'ORDER_IMMUTABLE_FIELDS_CHANGED');
        }
        if (order.providerPaymentId && String(order.providerPaymentId) !== transition.paymentId) {
          throw new PaymentProcessingError('Order is bound to another payment', 409, 'ORDER_PAYMENT_BINDING_CONFLICT');
        }

        const previousPayment = paymentSnap.exists
          ? (paymentSnap.data() as Record<string, any>)
          : null;
        if (
          previousPayment &&
          (previousPayment.orderId !== transition.orderId || previousPayment.uid !== transition.uid)
        ) {
          throw new PaymentProcessingError(
            'Mercado Pago payment id is already bound to another order',
            409,
            'PAYMENT_ID_REUSE_CONFLICT'
          );
        }
        if (
          previousPayment &&
          ['REFUNDED', 'CHARGED_BACK'].includes(String(previousPayment.orderStatus)) &&
          transition.entitlementAction === 'GRANT'
        ) {
          throw new PaymentProcessingError(
            'A refunded or charged-back payment cannot be reactivated',
            409,
            'TERMINAL_PAYMENT_REGRESSION'
          );
        }

        const docsById = new Map(entitlementsSnap.docs.map((doc) => [doc.id, doc.data()]));
        const purchaseDocs = entitlementsSnap.docs.filter(
          (doc) => doc.data().orderId === transition.orderId
        );
        // Derivar la acción otra vez con el estado transaccional evita la carrera
        // approved/refunded cuando ambos webhooks leyeron PENDING antes de entrar.
        const terminalRevocation = ['REJECTED', 'CANCELLED', 'REFUNDED', 'CHARGED_BACK'].includes(
          transition.orderStatus
        );
        const effectiveAction: PaymentTransition['entitlementAction'] =
          terminalRevocation &&
          (order.status === 'APPROVED' || purchaseDocs.some((doc) => hasActiveStatus(doc.data())))
            ? 'REVOKE'
            : transition.entitlementAction;

        if (
          effectiveAction === 'GRANT' &&
          ['REFUNDED', 'CHARGED_BACK'].includes(String(order.status))
        ) {
          throw new PaymentProcessingError(
            'A refunded or charged-back order cannot be reactivated',
            409,
            'TERMINAL_ORDER_REGRESSION'
          );
        }
        if (order.status === 'APPROVED' && transition.orderStatus === 'PENDING') {
          // Notificación no terminal atrasada: nunca se revierte una aprobación.
          return { status: 'APPROVED', idempotent: true, repaired: false };
        }

        let entitlementsConsistent = true;
        if (effectiveAction === 'GRANT') {
          entitlementsConsistent = transition.grants.every((grant) => {
            const id = purchaseEntitlementDocId(transition.uid, transition.orderId, grant);
            const existing = docsById.get(id);
            return Boolean(
              existing &&
                existing.paymentId === transition.paymentId &&
                existing.orderId === transition.orderId &&
                hasActiveStatus(existing)
            );
          });
        } else if (effectiveAction === 'REVOKE') {
          entitlementsConsistent = purchaseDocs.every(
            (doc) => String(doc.data().status || '').toLowerCase() !== 'active'
          );
        }

        const orderConsistent =
          order.status === transition.orderStatus &&
          String(order.providerPaymentId || '') === transition.paymentId &&
          (effectiveAction === 'GRANT'
            ? order.entitlementStatus === 'ACTIVE'
            : effectiveAction === 'REVOKE'
            ? order.entitlementStatus === 'REVOKED'
            : true);
        const ledgerConsistent =
          previousPayment?.providerStatus === transition.providerStatus &&
          previousPayment?.orderStatus === transition.orderStatus &&
          previousPayment?.transitionCommitted === true;

        if (entitlementsConsistent && orderConsistent && ledgerConsistent) {
          return { status: transition.orderStatus, idempotent: true, repaired: false };
        }

        const repairingApprovedOrder =
          order.status === 'APPROVED' && effectiveAction === 'GRANT' && !entitlementsConsistent;

        if (effectiveAction === 'GRANT') {
          for (const grant of transition.grants) {
            const id = purchaseEntitlementDocId(transition.uid, transition.orderId, grant);
            const entRef = db.collection('entitlements').doc(id);
            const existing = docsById.get(id);
            const existingWasActive = hasActiveStatus(existing);
            const resolvedExpiry =
              grant.type === 'PLAN_FULL' && existingWasActive && existing?.expiresAt
                ? existing.expiresAt
                : grant.expiresAt;

            // Escritura completa: elimina revokedAt/revokeReason de una reparación.
            tx.set(entRef, {
              uid: transition.uid,
              type: grant.type,
              ...(grant.targetId ? { targetId: grant.targetId } : {}),
              ...(grant.planId ? { planId: grant.planId } : {}),
              productId: grant.productId,
              source: 'mercadopago',
              orderId: transition.orderId,
              paymentId: transition.paymentId,
              purchaseSchemaVersion: 2,
              status: 'active',
              expiresAt: resolvedExpiry,
              grantedAt: existing?.grantedAt ?? FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp(),
            });
          }
        } else if (effectiveAction === 'REVOKE') {
          // Sólo los documentos cuya compra origen es esta orden. Otras compras,
          // planes vigentes y grants manuales del usuario permanecen intactos.
          for (const doc of purchaseDocs) {
            if (String(doc.data().status || '').toLowerCase() === 'active') {
              tx.update(doc.ref, {
                status: 'revoked',
                revokedAt: FieldValue.serverTimestamp(),
                revokeReason: transition.orderStatus,
                revokedByPaymentId: transition.paymentId,
                updatedAt: FieldValue.serverTimestamp(),
              });
            }
          }
        }

        tx.set(
          paymentRef,
          {
            provider: transition.provider,
            paymentId: transition.paymentId,
            orderId: transition.orderId,
            uid: transition.uid,
            productId: transition.productId,
            providerStatus: transition.providerStatus,
            orderStatus: transition.orderStatus,
            entitlementAction: effectiveAction,
            verifiedAmountMinorUnits: transition.verifiedAmountMinorUnits,
            verifiedCurrency: transition.verifiedCurrency,
            paymentStatusDetail: transition.paymentStatusDetail,
            approvedAt: transition.approvedAt ?? previousPayment?.approvedAt ?? null,
            firstProcessedAt: previousPayment?.firstProcessedAt ?? FieldValue.serverTimestamp(),
            lastProcessedAt: FieldValue.serverTimestamp(),
            processedAtUtc: transition.processedAt,
            notificationCount: FieldValue.increment(1),
            transitionCommitted: true,
          },
          { merge: true }
        );

        tx.update(orderRef, {
          status: transition.orderStatus,
          provider: transition.provider,
          providerPaymentId: transition.paymentId,
          providerStatus: transition.providerStatus,
          paymentStatusDetail: transition.paymentStatusDetail,
          verifiedAmount: transition.verifiedAmount,
          verifiedAmountMinorUnits: transition.verifiedAmountMinorUnits,
          verifiedCurrency: transition.verifiedCurrency,
          approvedAt:
            transition.approvedAt ??
            (transition.orderStatus === 'APPROVED' ? order.approvedAt ?? transition.processedAt : null),
          entitlementStatus:
            effectiveAction === 'GRANT'
              ? 'ACTIVE'
              : effectiveAction === 'REVOKE'
              ? 'REVOKED'
              : order.entitlementStatus ?? 'NONE',
          ...(effectiveAction === 'GRANT'
            ? { entitlementsGrantedAt: order.entitlementsGrantedAt ?? FieldValue.serverTimestamp() }
            : {}),
          ...(effectiveAction === 'REVOKE'
            ? { entitlementsRevokedAt: FieldValue.serverTimestamp(), entitlementRevokeReason: transition.orderStatus }
            : {}),
          lastWebhookAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });

        return {
          status: transition.orderStatus,
          idempotent: false,
          repaired: repairingApprovedOrder,
        };
      });
    },
  };
}
