// ============================================================================
// EVO LABS // CÁLCULO TEÓRICO DE tCL Y ANCHO PHY DE MEMORIA
// tCL no es latencia total del subsistema ni demuestra un cuello de botella.
// ============================================================================

export interface RamLatencyInput {
  frequencyMhz: number; // Nombre histórico: la fórmula recibe tasa de transferencia en MT/s.
  cl: number;           // CAS Latency explícita en ciclos.
  tRcd?: number;
  tRp?: number;
  tRas?: number;
  channelTopology?: 'single' | 'dual' | 'quad';
}

export type TclReferenceBand = 'LOW_TCL_REFERENCE' | 'MID_TCL_REFERENCE' | 'HIGH_TCL_REFERENCE' | 'UNKNOWN';

export interface RamLatencyResult {
  absoluteLatencyNs: number | null; // Nombre histórico: valor teórico de tCL, no latencia total medida.
  tCkNs: number | null;
  evaluation: TclReferenceBand;
  evaluationText: string;
  bandwidthGBs: number | null; // PHY teórico decimal, no ancho efectivo.
  /** @deprecated No implica cuello de botella; conservado temporalmente para compatibilidad de tipos. */
  isBottleneck?: never;
}

/** tCL teórico (ns) = CL × 2000 / MT/s; tCK (ns) = 2000 / MT/s. */
export function calculateRamLatency(input: RamLatencyInput): RamLatencyResult {
  const { frequencyMhz, cl, channelTopology } = input;
  const channels = channelTopology === 'single' ? 1 : channelTopology === 'dual' ? 2 : channelTopology === 'quad' ? 4 : null;
  if (!Number.isFinite(frequencyMhz) || frequencyMhz <= 0 || !Number.isFinite(cl) || cl <= 0) {
    return {
      absoluteLatencyNs: null,
      tCkNs: null,
      evaluation: 'UNKNOWN',
      evaluationText: 'UNKNOWN — ingresá MT/s y CL válidos',
      bandwidthGBs: null,
    };
  }

  const absoluteLatencyNs = +((cl * 2000) / frequencyMhz).toFixed(2);
  const tCkNs = +(2000 / frequencyMhz).toFixed(3);
  const bandwidthGBs = channels === null ? null : +((frequencyMhz * 8 * channels) / 1000).toFixed(1);
  if (absoluteLatencyNs < 10) {
    return {
      absoluteLatencyNs, tCkNs, bandwidthGBs, evaluation: 'LOW_TCL_REFERENCE',
      evaluationText: 'REFERENCIA tCL < 10 ns · sólo CAS teórico, no latencia total ni garantía de fluidez',
    };
  }
  if (absoluteLatencyNs <= 13.5) {
    return {
      absoluteLatencyNs, tCkNs, bandwidthGBs, evaluation: 'MID_TCL_REFERENCE',
      evaluationText: 'REFERENCIA tCL 10–13,5 ns · comparar timings completos y carga A/B',
    };
  }
  return {
    absoluteLatencyNs, tCkNs, bandwidthGBs, evaluation: 'HIGH_TCL_REFERENCE',
    evaluationText: 'REFERENCIA tCL > 13,5 ns · no declara cuello de botella sin medir el sistema',
  };
}

export const COMMON_RAM_PRESETS = [
  { label: 'DDR4-3200 CL16 (JEDEC/XMP)', freq: 3200, cl: 16, trcd: 18, trp: 18, tras: 38, type: 'DDR4' },
  { label: 'DDR4-3600 CL18 (Sweet Spot DDR4)', freq: 3600, cl: 18, trcd: 22, trp: 22, tras: 42, type: 'DDR4' },
  { label: 'DDR4-4000 CL19 (High Clock Gear 2)', freq: 4000, cl: 19, trcd: 23, trp: 23, tras: 45, type: 'DDR4' },
  { label: 'DDR5-4800 CL40 (DDR5 Base JEDEC)', freq: 4800, cl: 40, trcd: 40, trp: 40, tras: 77, type: 'DDR5' },
  { label: 'DDR5-5600 CL36 (DDR5 Mainstream)', freq: 5600, cl: 36, trcd: 38, trp: 38, tras: 76, type: 'DDR5' },
  { label: 'DDR5-6000 CL30 (AM5 Sweet Spot EXPO)', freq: 6000, cl: 30, trcd: 38, trp: 38, tras: 96, type: 'DDR5' },
  { label: 'DDR5-7200 CL34 (High-End Intel XMP)', freq: 7200, cl: 34, trcd: 42, trp: 42, tras: 84, type: 'DDR5' },
  { label: 'DDR5-8000 CL38 (Extreme Overclock)', freq: 8000, cl: 38, trcd: 48, trp: 48, tras: 90, type: 'DDR5' },
];
