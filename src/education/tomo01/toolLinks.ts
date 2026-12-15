import type { CurriculumSourceRef } from '../contracts';
import type { Tomo01ModuleCode } from './packTypes';

/** Canonical EVO_MASTER_TOOLS_CATALOG IDs only. Classic hw-* aliases are migration inputs, never active links. */
export const TOMO01_MODULE_TOOL_IDS: Record<Tomo01ModuleCode, string[]> = {
  A: ['diag-autodetect-pc', 'doc-evidence-passport'],
  B: ['inv-cache-imc-flow', 'inv-digital-twin', 'med-thermal-history'],
  C: ['med-latency-calc', 'rep-hotswap-bench'],
  D: ['med-frametime-analyzer', 'diag-bottleneck-calc'],
  E: ['opt-build-architect', 'inv-digital-twin'],
  F: ['inv-pcb-schematic', 'opt-build-architect'],
  G: ['diag-autodetect-pc', 'doc-evidence-passport'],
  H: ['inv-digital-twin', 'opt-ab-comparison', 'diag-case-resolver'],
  I: ['doc-evidence-passport', 'doc-technical-dossier', 'inv-digital-twin'],
};

export const TOMO01_TOOL_LINK_LABELS: Record<string, string> = {
  'diag-autodetect-pc': 'Analizar mi PC · procedencia y captura',
  'doc-evidence-passport': 'Pasaporte Técnico V2',
  'doc-technical-dossier': 'Expediente técnico V2',
  'inv-cache-imc-flow': 'Flujo caché L1/L2/L3 e IMC',
  'inv-digital-twin': 'Digital Twin · experimento SIMULATED',
  'med-thermal-history': 'Historial térmico SIMULATED',
  'med-latency-calc': 'Calculadora RAM · MT/s y tCAS',
  'rep-hotswap-bench': 'Banco Hot-Swap de componentes',
  'med-frametime-analyzer': 'Analizador de frametimes',
  'diag-bottleneck-calc': 'Explorador de límites CPU/GPU',
  'opt-build-architect': 'Arquitecto PC · compatibilidad',
  'inv-pcb-schematic': 'Placa madre, VRM y pistas',
  'opt-ab-comparison': 'Comparación metrológica A/B',
  'diag-case-resolver': 'Resolución de casos con evidencia',
};

export function tomo01ToolSourceRefs(moduleCode: Tomo01ModuleCode): CurriculumSourceRef[] {
  return TOMO01_MODULE_TOOL_IDS[moduleCode].map(id => ({
    kind: 'TOOL', id, tomoId: '01', label: TOMO01_TOOL_LINK_LABELS[id] || `Herramienta · ${id}`,
  }));
}
