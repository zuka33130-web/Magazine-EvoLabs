import type { Tomo01AssetId } from './assets';
export type { Tomo01AssetId } from './assets';

export type PageTheme = 'dark' | 'light';
export type PageKind = 'cover' | 'index' | 'manifesto' | 'chapter' | 'article' | 'worksheet' | 'unit' | 'checkpoint' | 'passport' | 'concept-index' | 'glossary' | 'orientation' | 'lab' | 'lab-index' | 'command-index' | 'sources' | 'credits' | 'photo-credits' | 'diagram-credits' | 'back';
export type Tomo01BlockId = '00' | '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10' | '11' | '12' | '13' | '14' | '15' | '90';
export type DiagramId =
  | 'method'
  | 'ram-channels'
  | 'topology'
  | 'data-journey'
  | 'latency-hierarchy'
  | 'frametime'
  | 'render-queue'
  | 'power-limits'
  | 'thermal-chain'
  | 'isr-dpc'
  | 'boot-map'
  | 'diagnostic-tree'
  | 'ab-evidence'
  | 'cpu-pipeline'
  | 'smt-hybrid'
  | 'ram-organization'
  | 'gpu-architecture'
  | 'graphics-pipeline'
  | 'pcie-link-budget'
  | 'frame-generation'
  | 'motherboard-vrm'
  | 'pcie-lane-map'
  | 'ssd-architecture'
  | 'storage-qd-latency'
  | 'psu-power-chain'
  | 'case-airflow'
  | 'windows-architecture'
  | 'virtual-memory'
  | 'percentile-distribution'
  | 'system-learning-loop'
  | 'binary-hex-nibbles'
  | 'unit-scale-bridge'
  | 'cache-locality'
  | 'memory-training-flow'
  | 'measurement-chain'
  | 'abba-timeline'
  | 'evidence-strength'
  | 'competency-map'
  | 'temporal-correlation'
  | 'upgrade-budget';

export type EvidenceKind = 'NORMA / FUENTE' | 'CÁLCULO DERIVADO' | 'ESCENARIO ILUSTRATIVO' | 'MEDICIÓN DEL LECTOR' | 'RECOMENDACIÓN EVO';

export interface CommandSpec {
  title: string;
  code: string;
  explanation: string;
  privilege: 'Usuario estándar' | 'Administrador';
  mode: 'Solo lectura' | 'Escribe sólo evidencia local' | 'Cambio reversible';
  shell?: 'PowerShell 5.1 / 7+' | 'CMD / PowerShell';
}

export interface FieldSpec {
  id: string;
  label: string;
  placeholder?: string;
  wide?: boolean;
  kind?: 'text' | 'textarea';
  required?: boolean;
  minLength?: number;
}

export type EditorialBlock =
  | { type: 'prose'; span?: number; title?: string; paragraphs: string[]; dropCap?: boolean }
  | { type: 'cards'; span?: number; title?: string; items: Array<{ title: string; text: string; meta?: string; tone?: 'yellow' | 'blue' | 'green' | 'red' | 'neutral' }> }
  | { type: 'table'; span?: number; title?: string; caption?: string; headers: string[]; rows: string[][]; compact?: boolean }
  | { type: 'callout'; span?: number; tone: 'yellow' | 'blue' | 'green' | 'red'; label: string; title?: string; text: string }
  | { type: 'diagram'; span?: number; diagram: DiagramId; caption?: string }
  | { type: 'photo'; span?: number; asset: Tomo01AssetId; caption: string; fit?: 'cover' | 'contain'; position?: string; ratio?: string }
  | { type: 'photo-grid'; span?: number; title?: string; assets: Array<{ id: Tomo01AssetId; caption: string }> }
  | { type: 'command'; span?: number; command: CommandSpec }
  | { type: 'fields'; span?: number; title?: string; description?: string; columns?: 2 | 3; fields: FieldSpec[] }
  | { type: 'steps'; span?: number; title?: string; items: Array<{ title: string; text: string }> }
  | { type: 'formula'; span?: number; title: string; expression: string; explanation: string }
  | { type: 'notebook'; span?: number; title: string; text: string };

export interface Tomo01LabTool {
  name: string;
  access: string;
  purpose: string;
  limits: string;
  url: string;
}

export interface Tomo01Lab {
  id: string;
  /** Primera página física del pliego; la cara B siempre es page + 1. */
  page: number;
  title: string;
  subtitle: string;
  kind: 'Laboratorio' | 'Expediente Mito';
  level: 1 | 2 | 3 | 4;
  prerequisites: string[];
  claim?: string;
  technicalReality: string;
  concepts: string[];
  tools: Tomo01LabTool[];
  objective: string;
  hypothesis: string;
  requirements: string[];
  baseline: string;
  controls: string[];
  steps: string[];
  command: CommandSpec;
  expected: string;
  interpretation: string;
  commonErrors: string[];
  reversal: string;
  evidence: string[];
  conclusionRule: string;
  metric: string;
  unit: string;
  lowerIsBetter?: boolean;
  equipment: string;
  guardrail: string;
  sourceIds: string[];
}

export type Tomo01BaseLab = Omit<Tomo01Lab, 'level' | 'concepts' | 'prerequisites' | 'tools'> & Partial<Pick<Tomo01Lab, 'level' | 'concepts' | 'prerequisites' | 'tools'>>;

export interface Tomo01PageDefinition {
  /** ID editorial estable para deep links; no cambia al repaginar. */
  id: string;
  number: number;
  blockId: Tomo01BlockId;
  legacyPage?: number;
  legacyPages?: number[];
  navTitle: string;
  section: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  lead?: string;
  kind: PageKind;
  theme: PageTheme;
  accent: string;
  layout?: 'grid' | 'editorial' | 'technical' | 'worksheet';
  evidence?: EvidenceKind;
  sourceIds?: string[];
  labId?: string;
  labPart?: 'A' | 'B';
  unitId?: string;
  unitPage?: 1 | 2;
  checkpointId?: string;
  checkpointPart?: 1 | 2;
  orientationId?: string;
  passportPart?: 1 | 2;
  conceptPart?: 1 | 2;
  glossaryPart?: 1 | 2;
  indexPart?: 1 | 2;
  sourcesPart?: 1 | 2 | 3 | 4;
  chapter?: {
    number: string;
    question: string;
    visual: DiagramId | Tomo01AssetId;
    stats: Array<{ label: string; value: string; note?: string }>;
    paragraphs: string[];
  };
  blocks?: EditorialBlock[];
}

export interface SourceReference {
  id: string;
  organism: string;
  title: string;
  url: string;
  use: string;
  group: 1 | 2 | 3 | 4;
}
