import type { TelemetryProvenance } from '../evoLab/contracts';

export const EVO_EDUCATION_SCHEMA_VERSION = 'EVO_EDUCATION_V2' as const;
export const EVO_EDUCATION_LEGACY_SCHEMA_VERSION = 'EVO_EDUCATION_V1' as const;
export const EVO_LEARNING_STORAGE_KEY = 'evo_integrated_learning_v2';
export const EVO_LEARNING_LEGACY_STORAGE_KEY = 'evo_integrated_learning_v1';

export const EVO_METHOD_STAGES = [
  'COMPRENDER', 'EXPLORAR', 'PRACTICAR', 'APLICAR', 'EXPERIMENTAR',
  'OBSERVAR', 'DIAGNOSTICAR', 'RESOLVER', 'EVALUAR', 'DISEÑAR', 'DOMINAR', 'PROGRESAR',
] as const;
export type EvoMethodStage = typeof EVO_METHOD_STAGES[number];

export type CurriculumAvailability = 'AVAILABLE' | 'PARTIAL' | 'PLANNED';
export type CompetencyDomain =
  | 'METHOD' | 'HARDWARE' | 'REPAIR' | 'WINDOWS' | 'NETWORKS'
  | 'SECURITY' | 'PERFORMANCE' | 'PROGRAMMING' | 'AI'
  | 'ELECTRONICS' | 'VIRTUALIZATION' | 'RESEARCH' | 'GAME_ENGINE';

export interface CurriculumSourceRef {
  kind: 'TOME' | 'CHAPTER' | 'LAB' | 'TOOL' | 'EXAM' | 'SURFACE';
  id: string;
  tomoId?: string;
  chapterId?: string;
  label: string;
}

export interface CurriculumSpecialization {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  audience: string;
  accentColor: string;
  stageIds: string[];
  capstoneProjectId: string;
}

export interface CurriculumStage {
  id: string;
  specializationId: string;
  order: number;
  title: 'FUNDAMENTOS' | 'NÚCLEO TÉCNICO' | 'APLICACIÓN Y DIAGNÓSTICO' | 'INGENIERÍA Y PROYECTO';
  objective: string;
  moduleIds: string[];
  prerequisiteStageIds: string[];
}

export interface CurriculumModule {
  id: string;
  code?: string;
  order?: number;
  title: string;
  summary: string;
  tomeId: string | null;
  availability: CurriculumAvailability;
  unitIds: string[];
  assessmentIds: string[];
  projectId: string | null;
  competencyIds: string[];
  prerequisiteModuleIds: string[];
  sourceRefs: CurriculumSourceRef[];
}

export interface CurriculumUnit {
  id: string;
  code?: string;
  moduleId: string;
  sourceChapterId: string | null;
  order: number;
  title: string;
  subtitle: string;
  estimatedMinutes: number | null;
  availability: CurriculumAvailability;
  lessonIds: string[];
  practiceIds: string[];
  assessmentIds: string[];
  projectIds: string[];
  competencyIds: string[];
  sourceRefs: CurriculumSourceRef[];
}

export interface EditorialReference {
  id: string;
  organization: string;
  title: string;
  url: string;
  version: string;
  publishedOrUpdatedUtc: string | null;
  accessedAtUtc: string;
  epistemicClass: 'NORMATIVE_FACT' | 'OFFICIAL_GUIDE' | 'MANUFACTURER_SPEC';
  scopeNote: string;
}

export interface LessonSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: { tone: 'FACT' | 'DERIVED' | 'APPROXIMATION' | 'SIMULATED' | 'SAFETY' | 'RECOMMENDATION'; title: string; text: string };
}

export interface LessonDiagram {
  id: string;
  title: string;
  alt: string;
  direction?: 'horizontal' | 'vertical';
  nodes: Array<{ id: string; label: string; detail: string; tone?: 'yellow' | 'blue' | 'neutral' | 'green' }>;
  edges: Array<{ from: string; to: string; label?: string }>;
  footer?: string;
}

export interface LessonKnowledgeCheck {
  id: string;
  prompt: string;
  options: Array<{ id: string; label: string; explanation: string }>;
  correctOptionId: string;
  rationale: string;
  remediation: string;
}

export interface LessonContent {
  explanation: string;
  technicalDetail: string | null;
  application: string | null;
  decisionRule: string | null;
  keyTakeaways: string[];
  estimatedMinutes?: number;
  sections?: LessonSection[];
  terminology?: Array<{ term: string; definition: string; notToConfuseWith?: string }>;
  diagram?: LessonDiagram;
  workedExample?: { title: string; scenario: string; steps: string[]; result: string; limit: string };
  caseStudy?: { title: string; symptom: string; observations: string[]; reasoning: string[]; resolution: string; limit: string };
  commonErrors?: Array<{ error: string; correction: string; verification: string }>;
  comparisons?: Array<{ title: string; columns: string[]; rows: Array<{ label: string; values: string[] }> }>;
  synthesis?: string[];
  references?: EditorialReference[];
  nextLessonId?: string | null;
  legacySourceNote?: string;
}

export interface CurriculumLesson {
  id: string;
  unitId: string;
  order: number;
  methodStage: 'COMPRENDER' | 'EXPLORAR' | 'PRACTICAR' | 'APLICAR';
  title: string;
  objective: string;
  availability: CurriculumAvailability;
  delivery: 'EMBEDDED' | 'SOURCE_READER' | 'PLANNED';
  content: LessonContent | null;
  knowledgeCheck?: LessonKnowledgeCheck;
  requiredFor?: Array<'BEGINNER' | 'INTERMEDIATE' | 'PRACTICAL'>;
  competencyIds: string[];
  sourceRefs: CurriculumSourceRef[];
}

export type PracticeAdapterKind = 'RAM_LATENCY' | 'DIGITAL_TWIN_CAUSAL' | 'TOMO01_GUIDED_LAB' | 'EXTERNAL_SURFACE';
export interface CurriculumPractice {
  id: string;
  unitId: string;
  methodStage: 'EXPLORAR' | 'PRACTICAR' | 'APLICAR' | 'EXPERIMENTAR' | 'OBSERVAR' | 'DIAGNOSTICAR' | 'RESOLVER' | 'EVALUAR';
  title: string;
  brief: string;
  availability: CurriculumAvailability;
  adapter: PracticeAdapterKind;
  operation?: 'RAM_AB' | 'CAPTURE_CAUSAL' | 'DIAGNOSE_CAUSAL' | 'VERIFY_RESTORATION' | 'TOMO01_LAB';
  labId: string | null;
  toolIds: string[];
  surfaceId: string;
  competencyIds: string[];
  evidenceCriteria: string[];
  sourceRefs: CurriculumSourceRef[];
}

export interface CurriculumAssessment {
  id: string;
  unitId: string;
  methodStage: 'APLICAR' | 'DIAGNOSTICAR' | 'DOMINAR';
  title: string;
  availability: CurriculumAvailability;
  examBankId: string | null;
  passingScorePercent: number;
  competencyIds: string[];
  scope: 'COMPREHENSION_ONLY';
  sourceRefs: CurriculumSourceRef[];
}

export type ProjectVerification = 'DETERMINISTIC_RUBRIC' | 'EXPERT_REVIEW_REQUIRED' | 'PLANNED';
export interface CurriculumProject {
  id: string;
  unitId: string;
  specializationIds: string[];
  methodStage: 'DISEÑAR' | 'DOMINAR';
  title: string;
  brief: string;
  availability: CurriculumAvailability;
  verification: ProjectVerification;
  competencyIds: string[];
  requiredEvidenceIds: string[];
  deliverables: string[];
  rubric: Array<{ id: string; criterion: string; points: number }>;
}

export interface MasteryCriteria {
  minimumComprehensionScorePct: number;
  requiredPracticeCount: number;
  requiresDiagnosticEvidence: boolean;
  requiresVerifiedProject: boolean;
  physicalValidationRequired: boolean;
}

export interface CurriculumCompetency {
  id: string;
  title: string;
  domain: CompetencyDomain;
  description: string;
  availability: CurriculumAvailability;
  prerequisiteCompetencyIds: string[];
  criteria: MasteryCriteria;
}

export interface EvoCurriculum {
  schemaVersion: typeof EVO_EDUCATION_SCHEMA_VERSION;
  version: string;
  specializations: CurriculumSpecialization[];
  stages: CurriculumStage[];
  modules: CurriculumModule[];
  units: CurriculumUnit[];
  lessons: CurriculumLesson[];
  practices: CurriculumPractice[];
  assessments: CurriculumAssessment[];
  projects: CurriculumProject[];
  competencies: CurriculumCompetency[];
}

export type KnowledgeNodeKind =
  | 'SPECIALIZATION' | 'STAGE' | 'MODULE' | 'UNIT' | 'LESSON'
  | 'PRACTICE' | 'ASSESSMENT' | 'PROJECT' | 'COMPETENCY' | 'SURFACE';
export type KnowledgeRelation =
  | 'CONTAINS' | 'PREREQUISITE' | 'TEACHES' | 'ASSESSES'
  | 'DEMONSTRATES' | 'EXECUTES_ON' | 'RECOGNIZES';

export interface KnowledgeNode {
  id: string;
  kind: KnowledgeNodeKind;
  label: string;
  availability: CurriculumAvailability | 'RUNTIME';
  domain?: CompetencyDomain;
}
export interface KnowledgeEdge {
  from: string;
  to: string;
  relation: KnowledgeRelation;
}
export interface KnowledgeGraph {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
  adjacency: Record<string, KnowledgeEdge[]>;
  reverseAdjacency: Record<string, KnowledgeEdge[]>;
}

export type LearningEvidenceKind =
  | 'LESSON_COMPLETION'
  | 'LESSON_CHECK'
  | 'EXAM_COMPREHENSION'
  | 'PRACTICE_RESULT'
  | 'DIAGNOSTIC_RESULT'
  | 'PROJECT_RESULT';
export type LearningEvidenceStatus = 'COMPLETED' | 'PASSED' | 'FAILED' | 'INCONCLUSIVE' | 'SUBMITTED' | 'VERIFIED';
export type DemonstrationScope = 'NOT_APPLICABLE' | 'SIMULATED' | 'PHYSICAL';

export interface LearningEvidence {
  id: string;
  activityId: string;
  kind: LearningEvidenceKind;
  status: LearningEvidenceStatus;
  scorePct: number | null;
  competencyIds: string[];
  provenance: TelemetryProvenance;
  scope: DemonstrationScope;
  observedAtUtc: string;
  source: string;
  verificationMethod: string;
  machineId: string | null;
  workspaceSessionId: string | null;
  experimentId: string | null;
  artifact: Record<string, unknown>;
  error: string | null;
}

export type LearnerMode = 'BEGINNER' | 'INTERMEDIATE' | 'PRACTICAL';
export type LearningActivityStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'PENDING_VALIDATION'
  | 'COMPETENCY_DEMONSTRATED'
  | 'PASSED'
  | 'REINFORCEMENT_REQUIRED';

export interface Tomo01ActivityDraft {
  schemaVersion: 'EVO_TOMO01_DRAFT_V1';
  activityId: string;
  payload: Record<string, unknown>;
  updatedAtUtc: string;
}

export interface Tomo01JourneyState {
  version: 1;
  mode: LearnerMode;
  currentModuleId: string;
  currentActivityId: string | null;
  openedActivityIds: string[];
  recoveryActivityIds: string[];
  /** Autosaved lesson/lab/capstone work; never accrediting evidence. */
  drafts?: Record<string, Tomo01ActivityDraft>;
  updatedAtUtc: string;
}

export interface LearnerProfile {
  schemaVersion: typeof EVO_EDUCATION_SCHEMA_VERSION;
  learnerId: string;
  activeSpecializationIds: string[];
  evidence: LearningEvidence[];
  journey: { tomo01: Tomo01JourneyState };
  updatedAtUtc: string;
}

export type CompetencyStatus =
  | 'NOT_STARTED'
  | 'COMPREHENDING'
  | 'COMPREHENSION_VERIFIED'
  | 'PRACTICING'
  | 'REVIEW_REQUIRED'
  | 'DEMONSTRATED_SIMULATED'
  | 'VALIDATED_REAL'
  | 'UNKNOWN';

export interface CompetencyGap {
  code: 'PREREQUISITE' | 'COMPREHENSION' | 'PRACTICE' | 'DIAGNOSTIC' | 'PROJECT_REVIEW' | 'PROJECT' | 'PHYSICAL_VALIDATION' | 'CONTENT_PLANNED' | 'EVIDENCE_ERROR';
  label: string;
  activityId: string | null;
}

export interface CompetencyEvaluation {
  competencyId: string;
  status: CompetencyStatus;
  recognizedAcrossSpecializationIds: string[];
  counts: {
    comprehensionPassed: number;
    practicesPassed: number;
    diagnosticsPassed: number;
    projectsVerified: number;
    projectsSubmitted: number;
  };
  bestComprehensionScorePct: number | null;
  scope: DemonstrationScope;
  evidenceIds: string[];
  gaps: CompetencyGap[];
  prerequisites: Array<{ competencyId: string; title: string; status: CompetencyStatus }>;
}

export interface IntegratedCycleStep {
  id: string;
  methodStage: EvoMethodStage;
  nodeKind: 'LESSON' | 'PRACTICE' | 'ASSESSMENT' | 'PROJECT';
  nodeId: string;
  title: string;
  completionEvidenceActivityId: string;
}

export interface IntegratedLearningCycle {
  id: string;
  title: string;
  description: string;
  specializationIds: string[];
  competencyIds: string[];
  steps: IntegratedCycleStep[];
}
