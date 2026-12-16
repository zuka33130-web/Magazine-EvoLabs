import type { CommandSpec, DiagramId, EvidenceKind, FieldSpec, Tomo01AssetId } from '../types';
export type { FieldSpec } from '../types';

export type LearningStage = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type CompetencyLevel = 'EXPLORADOR' | 'ANALISTA' | 'TÉCNICO' | 'ESPECIALISTA';
export type LearningStatus = 'not-started' | 'read' | 'practiced' | 'evaluated' | 'needs-review';
export type CompetencyStatus = 'not-started' | 'in-progress' | 'demonstrated-local' | 'review-recommended';
export type SupportLevel = 'independent' | 'with-hints' | 'review';
export type LabModality = 'Guiado' | 'Investigación' | 'Desafío técnico';

export interface ConceptIntroduction {
  id: string;
  term: string;
  definition: string;
  aliases?: string[];
}

export interface ChoiceQuestion {
  kind: 'choice';
  id: string;
  prompt: string;
  options: Array<{ id: string; text: string; rationale?: string }>;
  answer: string;
  explanation: string;
}

export interface MultiQuestion {
  kind: 'multi';
  id: string;
  prompt: string;
  options: Array<{ id: string; text: string; rationale?: string }>;
  answers: string[];
  explanation: string;
}

export interface NumericVariant {
  prompt: string;
  answer: number;
  tolerance?: number;
  unit: string;
  solution: string;
}

export interface NumericQuestion {
  kind: 'numeric';
  id: string;
  variants: [NumericVariant, ...NumericVariant[]];
  explanation: string;
}

export type LearningQuestion = ChoiceQuestion | MultiQuestion | NumericQuestion;

export interface UnitCheck {
  concept: LearningQuestion;
  application: LearningQuestion;
  transfer: LearningQuestion;
  passRatio: number;
}

export type UnitVisual =
  | { kind: 'diagram'; diagram: DiagramId; caption: string }
  | { kind: 'photo'; asset: Tomo01AssetId; caption: string; fit?: 'cover' | 'contain'; position?: string }
  | { kind: 'table'; title: string; headers: string[]; rows: string[][]; caption?: string }
  | { kind: 'steps'; title: string; items: Array<{ title: string; text: string }> }
  | { kind: 'cards'; title: string; items: Array<{ title: string; text: string; meta?: string }> };

export interface LearningUnitDefinition {
  id: string;
  pageId: string;
  moduleId: number;
  stage: LearningStage;
  pageCount: 1 | 2;
  navTitle: string;
  title: string;
  subtitle: string;
  goal: string;
  prerequisites: string[];
  competencyIds: string[];
  introduces: ConceptIntroduction[];
  usesConceptIds: string[];
  readMinutes: number;
  practiceMinutes: number;
  plain: string;
  example: string;
  visual: UnitVisual;
  technical: string[];
  glossaryNote: string;
  demo: {
    title: string;
    text: string;
    expression?: string;
    command?: CommandSpec;
    evidence: EvidenceKind;
  };
  practice: {
    title: string;
    instructions: string[];
    fields: FieldSpec[];
    expected: string;
  };
  check: UnitCheck;
  hints: [string, string, string];
  solution: string;
  reinforcement: string;
  challenge: string;
  skill: string;
  nextUnitId?: string;
  sourceIds: string[];
  sourceTrace: string[];
  layout: 'atlas' | 'flow' | 'workbench' | 'comparison' | 'case' | 'formula';
  legacyPage?: number;
}

export interface LabStepGuide {
  action: string;
  why: string;
  expect: string;
}

export interface LabPedagogy {
  labId: string;
  modality: LabModality;
  competencyIds: string[];
  requiredUnits: string[];
  requiredLabs: string[];
  difficulty: 1 | 2 | 3 | 4;
  platformNotes: string;
  estimatedMinutes: number;
  risk: 'Bajo · sólo lectura/documental' | 'Controlado · escribe evidencia o cambio reversible' | 'Delicado · recuperación y prueba funcional obligatorias' | 'Aislado · VM/snapshot obligatorio';
  freeAlternative: string;
  stepGuides: LabStepGuide[];
  illustrativeExample: { label: 'ESCENARIO ILUSTRATIVO'; text: string };
  approvalCriteria: string[];
  /** Índices 0-based que deben alcanzar 2; el total exige además ≥8/10. */
  criticalCriteria: number[];
  hints: [string, string, string];
  recoveryDrill: string;
  runDesign: 'none' | 'abba';
  sourceScope: 'own-pc' | 'provided-case-or-own-pc' | 'disposable-vm';
}

export interface CompetencyDefinition {
  id: string;
  level: CompetencyLevel;
  title: string;
  description: string;
  prerequisiteCompetencies: string[];
  requiredUnits: string[];
  requiredLabs: string[];
  requiredEvaluations: string[];
  practicalActivity: string;
  approvalCriteria: string[];
  evidence: string[];
  reviewTriggers: string[];
}

export interface StageAssessmentDefinition {
  id: string;
  stage: 'EXPLORACIÓN' | 'COMPRENSIÓN' | 'ANÁLISIS' | 'DOMINIO';
  pageId: string;
  kind: 'integrative' | 'capstone';
  title: string;
  subtitle: string;
  scenario: string;
  dataset: { title: string; headers: string[]; rows: string[][]; evidence: EvidenceKind };
  questions: [LearningQuestion, LearningQuestion, LearningQuestion, LearningQuestion, LearningQuestion];
  practical: string[];
  practicalFields: FieldSpec[];
  rubric: string[];
  rubricScale: 2 | 3;
  minimumScore: number;
  requiresReplica?: boolean;
  requiresCrossAudit?: boolean;
  workedSolution: string[];
  competencyIds: string[];
  passRatio: number;
}

export interface AssessmentAttempt {
  id: string;
  activityId: string;
  form: 'A' | 'B' | 'stage';
  startedAt: string;
  submittedAt: string;
  score: number;
  passed: boolean;
  supportLevel: SupportLevel;
  hintsUsed: number;
  responses: Record<string, string | string[]>;
  feedback: Record<string, boolean>;
  automaticScore?: number;
  rubric?: number[];
}

export interface UnitProgress {
  status: LearningStatus;
  firstReadAt?: string;
  lastOpenedAt?: string;
  practicedAt?: string;
  evaluatedAt?: string;
  reviewDueAt?: string;
  reviewStage?: 0 | 1 | 2 | 3;
  lastReviewedAt?: string;
  bestScore?: number;
}

export interface PracticeRecord {
  activityId: string;
  updatedAt: string;
  summary: string;
  responses?: Record<string, string>;
  rubric?: number[];
  evidenceIds: string[];
  guardrailsPassed: boolean;
  supportLevel?: SupportLevel;
  replica?: { reference: string; recordedAt: string };
  origin: 'own-pc' | 'provided-case' | 'disposable-vm' | 'calculation';
}

export interface EvidenceReference {
  id: string;
  ownerId: string;
  kind: 'lab-output' | 'configuration' | 'assessment' | 'observation' | 'conclusion' | 'note';
  sourceScope: 'own-pc' | 'provided-case' | 'disposable-vm' | 'derived';
  fileName?: string;
  sha256?: string;
  capturedAt: string;
  notes: string;
  redactions: string[];
  hasLocalBlob?: boolean;
}

export interface CompetencyRecord {
  status: CompetencyStatus;
  demonstratedAt?: string;
  lastReplicaAt?: string;
  evidenceIds: string[];
  supportLevel: SupportLevel;
}

export interface NotebookEvent {
  revision: number;
  timestamp: string;
  actor: 'reader' | 'system';
  entityId: string;
  type: string;
  summary: string;
}

export interface NotebookNote {
  id: string;
  ownerId: string;
  kind: 'learned' | 'difficulty' | 'discovery' | 'observation' | 'conclusion' | 'free';
  text: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
}

export interface LearningProfileV2 {
  schema: 2;
  publication: 'EVO LABS · Tomo 01 · Conocé tu PC';
  profileId: 'local';
  createdAt: string;
  updatedAt: string;
  revision: number;
  physicalWindowsHardwareValidated: false;
  units: Record<string, UnitProgress>;
  attempts: AssessmentAttempt[];
  practices: Record<string, PracticeRecord>;
  competencies: Record<string, CompetencyRecord>;
  evidence: EvidenceReference[];
  notes: NotebookNote[];
  events: NotebookEvent[];
  legacyImport?: { importedAt: string; entries: number; sourcePrefix: string };
  settings: { reviewDays: [number, number, number]; includeBlobsInExport: boolean };
}
