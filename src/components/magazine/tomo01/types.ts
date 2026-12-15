import type { Tomo01AssetId } from './assets';

export type PageTheme = 'dark' | 'light';
export type PageKind = 'cover' | 'index' | 'manifesto' | 'chapter' | 'article' | 'lab' | 'sources' | 'back';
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
  | 'ab-evidence';

export type EvidenceKind = 'NORMA / FUENTE' | 'CÁLCULO DERIVADO' | 'ESCENARIO ILUSTRATIVO' | 'MEDICIÓN DEL LECTOR' | 'RECOMENDACIÓN EVO';

export interface CommandSpec {
  title: string;
  code: string;
  explanation: string;
  privilege: 'Usuario estándar' | 'Administrador';
  mode: 'Solo lectura' | 'Escribe sólo evidencia local' | 'Cambio reversible';
}

export interface FieldSpec {
  id: string;
  label: string;
  placeholder?: string;
  wide?: boolean;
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

export interface Tomo01Lab {
  id: string;
  page: number;
  title: string;
  subtitle: string;
  kind: 'Laboratorio' | 'Expediente Mito';
  claim?: string;
  technicalReality: string;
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

export interface Tomo01PageDefinition {
  number: number;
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
  labId?: string;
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
}
