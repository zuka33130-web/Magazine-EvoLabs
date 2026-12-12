/**
 * EVO LABS — Capa Centralizada de Control de Acceso (RBAC / Entitlements)
 * SECURITY 2A.6F: AUTHENTICATED != PREMIUM
 *
 * Principio rector:
 *   DEFAULT DENY — Sin compra comprobada o suscripción activa en servidor (`entitlements`),
 *   un usuario con sesión válida (incluso Google o email verificado) tiene estado FREE.
 */

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useEvoAuth } from './EvoAuthProvider';
import { db, handleFirestoreError, OperationType } from '../services/firebase';
import { EvoPaywallModal } from '../components/common/EvoPaywallModal';
import {
  computeUserEntitlements,
  type EvoPlanId,
  type EvoUserEntitlements,
  type RawEntitlementDoc,
} from './evoEntitlements';

export type { EvoPlanId, EvoUserEntitlements };

export type EvoAccessResource =
  | { type: 'tomo_reader'; tomoNumber: string }
  | { type: 'tomo_chapter'; tomoNumber: string; chapterNumber: string }
  | { type: 'tomo_exam'; tomoNumber: string }
  | { type: 'lab'; labId: string }
  | { type: 'tool'; toolId: string }
  | { type: 'telemetry_download' };

export interface EvoAccessDecision {
  allowed: boolean;
  reason?: string;
  requiredPlan?: string;
  isDemoAllowed?: boolean;
}

export interface EvoAccessContextValue {
  entitlements: EvoUserEntitlements;
  isFreeUser: boolean;
  canAccess: (resource: EvoAccessResource) => EvoAccessDecision;
  requestPlanUpgrade: (featureName?: string) => void;
  isUpgradeModalOpen: boolean;
  upgradeTargetName: string | null;
  openUpgradeModal: (targetFeature?: string) => void;
  closeUpgradeModal: () => void;
}

const EvoAccessContext = createContext<EvoAccessContextValue | undefined>(undefined);

export const EvoAccessProvider: React.FC<{
  children: React.ReactNode;
  onNavigateToPlans?: () => void;
}> = ({ children, onNavigateToPlans }) => {
  const { user, emailVerified, isOwner } = useEvoAuth();
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [upgradeTargetName, setUpgradeTargetName] = useState<string | null>(null);
  const [firestoreRecords, setFirestoreRecords] = useState<RawEntitlementDoc[]>([]);

  useEffect(() => {
    if (!user || !emailVerified) {
      setFirestoreRecords([]);
      return;
    }

    // No limitar a 50: cada compra tiene grants independientes y todos deben
    // participar en la resolución para preservar accesos de otras órdenes.
    const q = query(
      collection(db, 'entitlements'),
      where('uid', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs: RawEntitlementDoc[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, any>),
        }));
        setFirestoreRecords(docs);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'entitlements');
      }
    );

    return () => unsubscribe();
  }, [user?.uid, emailVerified]);

  const entitlements: EvoUserEntitlements = useMemo(() => {
    return computeUserEntitlements({
      isAuthenticated: Boolean(user),
      emailVerified: Boolean(emailVerified),
      isOwner: Boolean(isOwner),
      docs: firestoreRecords as RawEntitlementDoc[],
    });
  }, [user, emailVerified, isOwner, firestoreRecords]);

  const isFreeUser = entitlements.plan === 'FREE' && !entitlements.hasCompleteAccess;

  const canAccess = useMemo(() => {
    return (resource: EvoAccessResource): EvoAccessDecision => {
      if (entitlements.hasCompleteAccess || entitlements.isOwner) {
        return { allowed: true };
      }

      switch (resource.type) {
        case 'tomo_chapter': {
          const tomoNum = resource.tomoNumber.replace(/^tomo-?/i, '').padStart(2, '0');
          if (entitlements.ownedTomes.includes(tomoNum)) {
            return { allowed: true };
          }
          if (tomoNum === '01') {
            const chNum = parseInt(resource.chapterNumber, 10);
            if (chNum === 1 || chNum === 2) {
              return { allowed: true, isDemoAllowed: true };
            }
            return {
              allowed: false,
              reason: 'Los capítulos 03 a 07 del Tomo 01 requieren la adquisición del Tomo o Plan Complete.',
              requiredPlan: 'Tomo 01 o Plan Complete',
            };
          }
          return {
            allowed: false,
            reason: `El Tomo ${tomoNum} requiere adquisición individual o Plan Complete.`,
            requiredPlan: `Tomo ${tomoNum} o Plan Complete`,
          };
        }

        case 'tomo_reader': {
          const tomoNum = resource.tomoNumber.replace(/^tomo-?/i, '').padStart(2, '0');
          if (entitlements.ownedTomes.includes(tomoNum)) {
            return { allowed: true };
          }
          if (tomoNum === '01') {
            return { allowed: true, isDemoAllowed: true };
          }
          return {
            allowed: false,
            reason: `La lectura completa del Tomo ${tomoNum} requiere adquisición o suscripción activa.`,
            requiredPlan: `Tomo ${tomoNum} o Plan Complete`,
          };
        }

        case 'tomo_exam': {
          const tomoNum = resource.tomoNumber.replace(/^tomo-?/i, '').padStart(2, '0');
          if (entitlements.ownedTomes.includes(tomoNum)) {
            return { allowed: true };
          }
          return {
            allowed: false,
            reason: `La certificación y examen oficial del Tomo ${tomoNum} requiere matrícula técnica activa.`,
            requiredPlan: `Tomo ${tomoNum} o Plan Complete`,
          };
        }

        case 'lab': {
          return {
            allowed: false,
            reason: 'El acceso a bancos de simulación e inyección de fallas en tiempo real requiere Plan Complete.',
            requiredPlan: 'Plan Complete',
          };
        }

        case 'tool': {
          const freeToolIds = ['med-latency-calc', 'diag-autodetect-pc', 'diag-bottleneck-calc', 'diag-bsod-decoder'];
          if (freeToolIds.includes(resource.toolId)) {
            return { allowed: true, isDemoAllowed: true };
          }
          return {
            allowed: false,
            reason: 'Esta herramienta pericial de precisión requiere Plan Complete.',
            requiredPlan: 'Plan Complete',
          };
        }

        case 'telemetry_download': {
          return {
            allowed: false,
            reason: 'La exportación y sincronización de scripts de telemetría requiere membresía activa.',
            requiredPlan: 'Plan Complete',
          };
        }

        default:
          return {
            allowed: false,
            reason: 'Contenido premium restringido a suscriptores.',
            requiredPlan: 'Plan Complete',
          };
      }
    };
  }, [entitlements]);

  const openUpgradeModal = (targetFeature?: string) => {
    setUpgradeTargetName(targetFeature || 'Acceso Premium EVO LABS');
    setIsUpgradeModalOpen(true);
  };

  const closeUpgradeModal = () => {
    setIsUpgradeModalOpen(false);
    setUpgradeTargetName(null);
  };

  const requestPlanUpgrade = (featureName?: string) => {
    if (onNavigateToPlans) {
      onNavigateToPlans();
    } else {
      openUpgradeModal(featureName);
    }
  };

  const contextValue: EvoAccessContextValue = {
    entitlements,
    isFreeUser,
    canAccess,
    requestPlanUpgrade,
    isUpgradeModalOpen,
    upgradeTargetName,
    openUpgradeModal,
    closeUpgradeModal,
  };

  return (
    <EvoAccessContext.Provider value={contextValue}>
      {children}
      <EvoPaywallModal
        isOpen={isUpgradeModalOpen}
        onClose={closeUpgradeModal}
        targetTitle={upgradeTargetName}
        onSelectPlan={(_planId) => {
          closeUpgradeModal();
          if (onNavigateToPlans) {
            onNavigateToPlans();
          }
        }}
      />
    </EvoAccessContext.Provider>
  );
};

export function useEvoAccess(): EvoAccessContextValue {
  const context = useContext(EvoAccessContext);
  if (!context) {
    throw new Error('useEvoAccess must be used within an EvoAccessProvider');
  }
  return context;
}
