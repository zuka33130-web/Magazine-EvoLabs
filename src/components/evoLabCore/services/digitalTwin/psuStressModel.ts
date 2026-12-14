// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — PSU EPISTEMIC BOUNDARY
// TDP/TGP and utilization are not instantaneous DC power measurements. 80 PLUS
// is not a fixed efficiency curve, and nominal watts do not model transients.
// ============================================================================

import { Machine } from '../../types';

export type PsuAgeRiskFactor = 'NONE' | 'LOW' | 'MODERATE' | 'ELEVATED' | 'UNKNOWN';

export interface PsuStressAnalysis {
  /** Null until explicit, compatible DC power inputs are available; never inferred from TDP + load %. */
  estimatedSystemLoadW: number | null;
  psuRatedPowerW: number | null;
  powerHeadroomW: number | null;
  powerHeadroomPct: number | null;
  efficiencyPct: number | null;
  wallAcPowerDrawW: number | null;
  transientSpikeHeadroomW: number | null;
  ageYears?: number;
  ageRiskFactor: PsuAgeRiskFactor;
  stressState: 'OPTIMAL' | 'MODERATE' | 'HEAVY' | 'CRITICAL_HEADROOM' | 'UNKNOWN';
  summaryRationaleEs: string;
}

export class PSUStressModel {
  /**
   * Reports only the declared PSU rating and optional age. Electrical load,
   * wall power, headroom and transients remain UNKNOWN rather than fabricating
   * watts from thermal ratings, channel counts or generic efficiency tables.
   */
  static evaluate(
    machine: Machine,
    _cpuLoadPct: number,
    _gpuLoadPct: number,
    userEnteredPsuAgeYears?: number
  ): PsuStressAnalysis {
    const rated = machine.psu.wattageW;
    const psuRatedPowerW = machine.psu.provenance !== 'UNKNOWN' && typeof rated === 'number' && Number.isFinite(rated) && rated > 0
      ? rated
      : null;
    const ageYears = typeof userEnteredPsuAgeYears === 'number' && Number.isFinite(userEnteredPsuAgeYears) && userEnteredPsuAgeYears >= 0
      ? userEnteredPsuAgeYears
      : undefined;

    return {
      estimatedSystemLoadW: null,
      psuRatedPowerW,
      powerHeadroomW: null,
      powerHeadroomPct: null,
      efficiencyPct: null,
      wallAcPowerDrawW: null,
      transientSpikeHeadroomW: null,
      ageYears,
      ageRiskFactor: 'UNKNOWN',
      stressState: 'UNKNOWN',
      summaryRationaleEs: psuRatedPowerW === null
        ? 'PSU UNKNOWN. El SO no lee potencia nominal, eficiencia ni raíl +12 V; TDP/TGP y utilización no determinan consumo DC, picos ni margen.'
        : `Potencia PSU declarada: ${psuRatedPowerW} W. Carga DC, eficiencia bajo esta carga, margen y picos quedan UNKNOWN: se requieren instrumentación y especificaciones del modelo; la edad por sí sola no clasifica riesgo.`,
    };
  }
}
