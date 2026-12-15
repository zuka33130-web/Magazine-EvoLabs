// EVO LABS // TECHNICAL IDENTITY — expediente local con alcance y procedencia explícitos.
import { EvoCaseRepository } from '../components/evoLabCore/services/caseRepository';
import { EVO_CURRICULUM } from '../education/curriculumBlueprint';
import type { LearningEvidence } from '../education/contracts';
import type { Tomo01LearningProjection } from '../education/tomo01/learningProjection';
import { isTomo01EvidenceCurrentEligible } from '../education/tomo01/evidenceReplay';
import { TOMO01_PRACTICES, TOMO_01_ASSESSMENT_ID, TOMO_01_MODULES, TOMO_01_PROJECT_ID } from '../education/tomo01/tomo01Pack';
import { EvoSkillGraphService, SkillGraphNode } from './evoSkillGraph';
import { EvoEvidenceEngine, EvoEvidenceItem, ProvenanceType } from './evoEvidenceEngine';
import { EvoForensicEngine, EvoForensicReport } from './evoForensicEngine';
import { createEmptyTechnicalPassportV2 } from './technicalPassportV2';
import { hashReportPayload } from './reportIntegrity';

export type EpistemicProvenance = ProvenanceType;
export interface VerifiedClaim {
  id: string;
  category: 'CAPACIDAD' | 'EVIDENCIA' | 'CASO' | 'LAB' | 'EXAMEN' | 'DIAGNOSTICO' | 'INFORME' | 'ACREDITACION';
  title: string;
  assertion: string;
  provenance: EpistemicProvenance;
  status: 'VERIFICADA' | 'DEMOSTRADA' | 'EN_DESARROLLO' | 'NO_OBSERVADA';
  timestamp: string;
  empiricalProof: string;
  whyEvoSaysThis: string;
  auditTrail: string[];
}
export interface TechnicalLabRecord {
  id: string;
  title: string;
  category: string;
  isCompleted: boolean;
  completedAt?: string;
  demonstratedCompetency: string;
  provenance: EpistemicProvenance;
  scope: LearningEvidence['scope'] | 'UNKNOWN';
  evidenceId: string | null;
}
export interface TechnicalExamRecord {
  id: string;
  title: string;
  isPassed: boolean;
  scorePct: number | null;
  passedAt?: string;
  evaluationTopics: string[];
  provenance: EpistemicProvenance;
  outcomeScope: 'COMPREHENSION_ONLY' | 'NOT_PASSED';
  evidenceId: string | null;
}
export interface TechnicalDiagnosticRecord {
  id: string;
  title: string;
  deviceAudited: string;
  wmiStatus: string;
  observedFieldsCount: number;
  capturedAt: string;
  provenance: EpistemicProvenance;
  provenanceDetail: string[];
}
export interface TechnicalAccreditation {
  id: string;
  code: string;
  title: string;
  description: string;
  issuedAt: string | null;
  status: 'EMITIDA' | 'PENDIENTE';
  requirementsSatisfied: string[];
  provenance: EpistemicProvenance;
  outcomeScope: 'SIMULATION_VALIDATED' | 'PHYSICAL_VALIDATED' | null;
  authority: 'LOCAL_RECOMPUTED_RECORD';
}
export interface EvoTechnicalIdentityProfile {
  identityId: string;
  createdAt: string;
  updatedAt: string;
  userBadgeRank: string;
  privacyMode: 'LOCAL_ONLY' | 'EXPLICIT_SHARED';
  storageClassification: 'LOCAL_USER_CONTROLLED' | 'SERVER_VERIFIED';
  integrityDisclaimer: string;
  metricsSummary: {
    totalCapabilities: number;
    verifiedCapabilities: number;
    demonstratedCapabilities: number;
    evidenceItemsCount: number;
    resolvedCasesCount: number;
    completedLabsCount: number;
    examsPassedCount: number;
    forensicReportsCount: number;
    accreditationsCount: number;
  };
  capacidades: SkillGraphNode[];
  evidencias: EvoEvidenceItem[];
  casos: Array<{ id: string; title: string; summary: string; isResolved: boolean; resolvedAt?: string; diagnosis?: string; provenance: EpistemicProvenance }>;
  labs: TechnicalLabRecord[];
  examenes: TechnicalExamRecord[];
  diagnosticos: TechnicalDiagnosticRecord[];
  informes: EvoForensicReport[];
  acreditaciones: TechnicalAccreditation[];
  claimsMatrix: VerifiedClaim[];
}

const bestRank = (item: LearningEvidence) => (item.status === 'VERIFIED' ? 4 : item.status === 'PASSED' ? 3 : item.status === 'SUBMITTED' ? 2 : item.status === 'COMPLETED' ? 1 : 0) * 1000 + (item.scorePct ?? -1);
const gib = (bytes: number | null) => bytes === null ? 'UNKNOWN' : `${(bytes / 1024 ** 3).toFixed(1)} GiB`;

export class EvoTechnicalIdentityEngine {
  static getTechnicalIdentity(projection?: Tomo01LearningProjection): EvoTechnicalIdentityProfile {
    const nowISO = new Date().toISOString();
    const skillGraph = EvoSkillGraphService.getSkillGraph(projection);
    const evidenceGraph = EvoEvidenceEngine.getEvidenceGraph(projection);
    const curriculum = projection?.curriculumEngine.curriculum || EVO_CURRICULUM;
    const allEvidence = projection?.allEvidence || [];
    const validEvidence = allEvidence.filter(item => isTomo01EvidenceCurrentEligible(item, curriculum, allEvidence));
    const passport = projection?.passport || createEmptyTechnicalPassportV2(nowISO);
    const allCases = EvoCaseRepository.getAllCases();
    const forensicReports = EvoForensicEngine.getAllSavedReports();
    const bestFor = (activityId: string) => validEvidence.filter(item => item.activityId === activityId).sort((a, b) => bestRank(b) - bestRank(a))[0] || null;

    const labs: TechnicalLabRecord[] = TOMO01_PRACTICES.map(practice => {
      const evidence = bestFor(practice.id);
      const passed = evidence?.status === 'PASSED';
      const moduleCode = TOMO_01_MODULES.find(module => practice.unitId.endsWith(`:${module.code}`))?.code || 'A–I';
      return {
        id: practice.id, title: practice.title, category: `Tomo 01 V2 · Módulo ${moduleCode}`,
        isCompleted: passed, completedAt: passed ? evidence.observedAtUtc : undefined,
        demonstratedCompetency: practice.competencyIds.join(', '), provenance: evidence?.provenance || 'UNKNOWN',
        scope: evidence?.scope || 'UNKNOWN', evidenceId: evidence?.id || null,
      };
    });

    const examEvidence = validEvidence.filter(item => item.activityId === TOMO_01_ASSESSMENT_ID || item.activityId === 'tomo-01')
      .filter(item => item.kind === 'EXAM_COMPREHENSION').sort((a, b) => bestRank(b) - bestRank(a))[0] || null;
    const examenes: TechnicalExamRecord[] = [{
      id: 'EXAM-TOMO-01-V2', title: 'Evaluación integral Tomo 01 V2 · 18 decisiones A–I',
      isPassed: examEvidence?.status === 'PASSED', scorePct: examEvidence?.scorePct ?? null,
      passedAt: examEvidence?.status === 'PASSED' ? examEvidence.observedAtUtc : undefined,
      evaluationTopics: TOMO_01_MODULES.map(module => `${module.code}: ${module.title}`),
      provenance: examEvidence?.provenance || 'UNKNOWN',
      outcomeScope: examEvidence?.status === 'PASSED' ? 'COMPREHENSION_ONLY' : 'NOT_PASSED', evidenceId: examEvidence?.id || null,
    }];

    const passportEntries = Object.entries(passport.evidenceMap).filter(([, evidence]) => evidence.provenance !== 'UNKNOWN');
    const provenanceDetail = [...new Set(passportEntries.map(([, evidence]) => evidence.provenance))];
    const diagnosticos: TechnicalDiagnosticRecord[] = passportEntries.length ? [{
      id: passport.passportId, title: 'Pasaporte Técnico V2 · inventario por campo',
      deviceAudited: `${passport.inventory.cpu.model || 'CPU UNKNOWN'} | RAM ${gib(passport.inventory.memory.totalBytes)} | ${passport.inventory.os.caption || 'Windows UNKNOWN'}`,
      wmiStatus: projection?.passportReadiness.physicalLiveEligible ? 'AGENTE_FÍSICO_ELEGIBLE' : projection?.passportReadiness.readyForSimulatedHandoff ? 'LISTO_PARA_HANDOFF_SIMULATED' : 'INCOMPLETO_O_CON_UNKNOWN_JUSTIFICADO',
      observedFieldsCount: passportEntries.length, capturedAt: passport.updatedAtUtc,
      provenance: provenanceDetail.length === 1 ? provenanceDetail[0] : 'UNKNOWN', provenanceDetail,
    }] : [];

    const capstone = validEvidence.find(item => item.activityId === TOMO_01_PROJECT_ID && item.status === 'VERIFIED') || null;
    const passed = Boolean(projection?.tomo01Progress.tomo02Unlocked);
    const outcomeScope = projection?.tomo01Progress.outcomeScope || null;
    const acreditaciones: TechnicalAccreditation[] = [{
      id: 'TOMO01-V2-LOCAL-OUTCOME', code: 'EVO-T01-V2-LOCAL',
      title: 'Constancia local recomputada de cierre · Tomo 01 V2',
      description: 'Registro local de progresión curricular. No es certificación oficial, validación de identidad ni acreditación de hardware físico salvo que una cadena REAL independiente así lo declare.',
      issuedAt: passed ? capstone?.observedAtUtc || passport.updatedAtUtc : null, status: passed ? 'EMITIDA' : 'PENDIENTE',
      requirementsSatisfied: [
        `Lecciones completas (estudio+check+aplicación) ${projection?.tomo01Progress.counts.lessonsPassed || 0}/18`,
        `Labs ${projection?.tomo01Progress.counts.labsPassed || 0}/9 con replay`,
        `Examen V2 ≥80%: ${projection?.tomo01Progress.counts.examPassed ? 'PASSED · COMPREHENSION_ONLY' : 'PENDIENTE'}`,
        `Pasaporte V2: ${projection?.tomo01Progress.counts.passportReady ? 'READY' : 'PENDIENTE'}`,
        `Capstone: ${projection?.tomo01Progress.counts.capstoneVerified ? 'VERIFIED' : 'PENDIENTE'}`,
        `Competencias: ${projection?.tomo01Progress.counts.competenciesDemonstrated || 0}/12`,
      ],
      provenance: outcomeScope === 'PHYSICAL_VALIDATED' ? 'AGENT_REPORTED' : passed ? 'SIMULATED' : 'UNKNOWN',
      outcomeScope, authority: 'LOCAL_RECOMPUTED_RECORD',
    }];

    const claimsMatrix: VerifiedClaim[] = skillGraph.nodes.map(node => ({
      id: `claim-cap-${node.id}`, category: 'CAPACIDAD', title: `Competencia: ${node.name}`,
      assertion: `${node.contractStatus} · ${node.statusLabel}`, provenance: node.status === 'VERIFICADA' ? 'AGENT_REPORTED' : node.status === 'DEMOSTRADA' ? 'SIMULATED' : 'UNKNOWN',
      status: node.status, timestamp: nowISO,
      empiricalProof: node.relations.evidences?.join(' | ') || 'Sin evidencia V2 íntegra suficiente',
      whyEvoSaysThis: node.traceability.whyState,
      auditTrail: ['Motor: EvoLearningEngine + isTomo01EvidenceCurrentEligible', `Estado contractual: ${node.contractStatus}`, `Brechas: ${node.whatIsMissing}`],
    }));
    examenes.forEach(exam => claimsMatrix.push({
      id: `claim-exam-${exam.id}`, category: 'EXAMEN', title: exam.title,
      assertion: exam.isPassed ? `PASSED · ${exam.scorePct}% · COMPREHENSION_ONLY` : exam.scorePct === null ? 'Sin intento V2 íntegro' : `${exam.scorePct}% · corte ≥80% no alcanzado`,
      provenance: exam.provenance, status: exam.isPassed ? 'DEMOSTRADA' : 'NO_OBSERVADA', timestamp: exam.passedAt || nowISO,
      empiricalProof: exam.evidenceId || 'Sin evidencia de examen V2 con replay válido',
      whyEvoSaysThis: 'El banco V2 selecciona 18 de 45 ítems, exige ≥80% y recomputa respuestas/seed. Aprobar no acredita labs ni hardware físico.',
      auditTrail: ['Umbral: 80%', 'Alcance: COMPREHENSION_ONLY', `Evidencia: ${exam.evidenceId || 'UNKNOWN'}`],
    }));

    const mappedCasos = allCases.map(item => ({
      id: item.id, title: item.title, summary: item.summary || item.conclusionNotes || 'Caso documentado localmente',
      isResolved: item.isClosed, resolvedAt: item.updatedAt || item.createdAt, diagnosis: item.conclusionNotes, provenance: 'USER_REPORTED' as const,
    }));
    mappedCasos.forEach(item => claimsMatrix.push({
      id: `claim-case-${item.id}`, category: 'CASO', title: `Expediente local: ${item.title}`,
      assertion: item.isResolved ? 'Caso cerrado y documentado por el usuario' : 'En investigación', provenance: item.provenance,
      status: item.isResolved ? 'DEMOSTRADA' : 'EN_DESARROLLO', timestamp: item.resolvedAt || nowISO,
      empiricalProof: item.diagnosis || item.summary,
      whyEvoSaysThis: 'Existe un artefacto local USER_REPORTED. Su cierre documenta el trabajo, pero no constituye verificación física independiente.',
      auditTrail: [`ID local: ${item.id}`, `Estado: ${item.isResolved ? 'CERRADO' : 'ABIERTO'}`, 'Autoridad: LOCAL_USER_CONTROLLED'],
    }));

    const demonstratedCaps = skillGraph.demonstratedCount;
    const verifiedCaps = skillGraph.verifiedCount;
    const completedLabsCount = labs.filter(lab => lab.isCompleted).length;
    const activeAccreditations = acreditaciones.filter(item => item.status === 'EMITIDA').length;
    const rank = passed ? `TOMO 01 V2 · ${outcomeScope} · REGISTRO LOCAL`
      : examEvidence?.status === 'PASSED' ? 'TOMO 01 V2 · COMPREHENSION_ONLY'
        : (projection?.tomo01Progress.counts.lessonsPassed || 0) > 0 ? 'TOMO 01 V2 · RECORRIDO EN CURSO' : 'TOMO 01 V2 · SIN EVIDENCIA ACREDITATIVA';
    const identitySeed = `${projection?.profile.learnerId || 'anonymous'}:${passport.passportId}`;
    return {
      identityId: `EVO-LOCAL-${hashReportPayload(identitySeed).slice(0, 12).toUpperCase()}`,
      createdAt: projection?.profile.updatedAtUtc || passport.createdAtUtc, updatedAt: nowISO, userBadgeRank: rank,
      privacyMode: 'LOCAL_ONLY', storageClassification: 'LOCAL_USER_CONTROLLED',
      integrityDisclaimer: 'Proyección local recomputada con replay V2. Un JSON exportado es transportable, no una credencial firmada por un servidor ni prueba de identidad.',
      metricsSummary: {
        totalCapabilities: skillGraph.totalSkillsCount, verifiedCapabilities: verifiedCaps, demonstratedCapabilities: demonstratedCaps,
        evidenceItemsCount: evidenceGraph.evidences.length, resolvedCasesCount: mappedCasos.filter(item => item.isResolved).length,
        completedLabsCount, examsPassedCount: examenes.filter(item => item.isPassed).length,
        forensicReportsCount: forensicReports.length, accreditationsCount: activeAccreditations,
      },
      capacidades: skillGraph.nodes, evidencias: evidenceGraph.evidences, casos: mappedCasos,
      labs, examenes, diagnosticos, informes: forensicReports, acreditaciones, claimsMatrix,
    };
  }

  static getTraceabilityExplanation(claimId: string, projection?: Tomo01LearningProjection): VerifiedClaim | null {
    return this.getTechnicalIdentity(projection).claimsMatrix.find(claim => claim.id === claimId || claim.id.includes(claimId)) || null;
  }
  static generateDossierJson(projection?: Tomo01LearningProjection): string {
    const profile = this.getTechnicalIdentity(projection);
    const body = { format: 'EVO_TECHNICAL_IDENTITY_V2', specVersion: '2.0.0', exportedAt: new Date().toISOString(), authority: 'LOCAL_USER_CONTROLLED_NOT_SERVER_VERIFIED', profile };
    return JSON.stringify({ ...body, payloadHash: hashReportPayload(body) }, null, 2);
  }
  static generateShareablePayload(projection?: Tomo01LearningProjection): string {
    const profile = this.getTechnicalIdentity(projection);
    const body = {
      format: 'EVO_LOCAL_PROGRESS_SNAPSHOT_V2', id: profile.identityId, label: profile.userBadgeRank,
      authority: profile.storageClassification, summary: profile.metricsSummary,
      competencies: profile.capacidades.map(item => ({ id: item.id, status: item.contractStatus, scope: item.scope })),
      exam: profile.examenes.map(item => ({ id: item.id, passed: item.isPassed, scorePct: item.scorePct, scope: item.outcomeScope })),
      outcome: profile.acreditaciones[0]?.outcomeScope || null, exportedAt: profile.updatedAt,
    };
    try {
      const envelope = { ...body, payloadHash: hashReportPayload(body) };
      const bytes = new TextEncoder().encode(JSON.stringify(envelope));
      let binary = ''; bytes.forEach(byte => { binary += String.fromCharCode(byte); });
      return btoa(binary);
    } catch { return ''; }
  }
}
