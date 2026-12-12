// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — PSU STRESS & POWER MODEL
// Rigorous DC Load & Transient Headroom Model with Age Risk Weighting
// Principle: "LA EDAD ES UN FACTOR DE RIESGO COADYUVANTE, NO UNA FALLA CONFIRMADA."
// ============================================================================

import { Machine } from '../../types';

export interface PsuStressAnalysis {
  estimatedSystemLoadW: number | null;
  psuRatedPowerW: number | null;
  powerHeadroomW: number | null;
  powerHeadroomPct: number | null;
  efficiencyPct: number | null;
  wallAcPowerDrawW: number | null;
  transientSpikeHeadroomW: number | null;
  ageYears?: number;
  ageRiskFactor: 'NONE' | 'LOW' | 'MODERATE' | 'ELEVATED';
  stressState: 'OPTIMAL' | 'MODERATE' | 'HEAVY' | 'CRITICAL_HEADROOM' | 'UNKNOWN';
  summaryRationaleEs: string;
}

export class PSUStressModel {
  /**
   * Calculates total system DC draw and evaluates PSU margin against transient spikes and operational age.
   * Never assumes PSU wattage, CPU TDP, or GPU power when backing provenance is UNKNOWN.
   */
  static evaluate(
    machine: Machine,
    cpuLoadPct: number,
    gpuLoadPct: number,
    userEnteredAgeYears?: number
  ): PsuStressAnalysis {
    const hasKnownPsu = machine.psu.provenance !== 'UNKNOWN' && machine.psu.wattageW > 0;
    const hasKnownCpuTdp = machine.cpu.provenance !== 'UNKNOWN' && machine.cpu.tdpW > 0;
    const isDedicated = machine.gpu.isDedicated;
    const hasKnownGpuPower = !isDedicated || (machine.gpu.provenance !== 'UNKNOWN' && machine.gpu.powerW > 0);

    const psuRatedW = hasKnownPsu ? machine.psu.wattageW : null;

    // 6. Age Risk Factor (Without diagnosing premature failure)
    const ageYears = userEnteredAgeYears !== undefined ? userEnteredAgeYears : undefined;
    let ageRiskFactor: 'NONE' | 'LOW' | 'MODERATE' | 'ELEVATED' = 'NONE';
    if (ageYears !== undefined) {
      if (ageYears >= 8) ageRiskFactor = 'ELEVATED';
      else if (ageYears >= 5) ageRiskFactor = 'MODERATE';
      else if (ageYears >= 3) ageRiskFactor = 'LOW';
    }

    if (!hasKnownCpuTdp || !hasKnownGpuPower) {
      return {
        estimatedSystemLoadW: null,
        psuRatedPowerW: psuRatedW,
        powerHeadroomW: null,
        powerHeadroomPct: null,
        efficiencyPct: null,
        wallAcPowerDrawW: null,
        transientSpikeHeadroomW: null,
        ageYears,
        ageRiskFactor,
        stressState: 'UNKNOWN',
        summaryRationaleEs:
          'Consumo eléctrico total no computable: falta TDP nominal de CPU o potencia térmica de GPU verificada.',
      };
    }

    // 1. CPU DC Power
    const cpuTdp = machine.cpu.tdpW;
    const cpuPeak = cpuTdp > 65 ? cpuTdp * 1.8 : Math.max(cpuTdp, 120);
    const cpuWatts = 15 + (cpuPeak - 15) * Math.pow(cpuLoadPct / 100, 1.25);

    // 2. GPU DC Power
    const gpuTgp = isDedicated ? machine.gpu.powerW : 15;
    const gpuWatts = isDedicated
      ? 14 + (gpuTgp - 14) * Math.pow(gpuLoadPct / 100, 1.3)
      : 8 + 15 * (gpuLoadPct / 100);

    // 3. Motherboard, RAM, Storage, Fans DC Power (only sum detected counts without inventing)
    const ramSticksCount = machine.ram.channels > 0 ? machine.ram.channels : 0;
    const ramWatts = ramSticksCount * 4.5;
    const nvmeWatts =
      machine.storage.type === 'UNKNOWN' ? 0 : machine.storage.type === 'NVMe M.2' ? 7.5 : 3.5;
    const chipsetAndBoardWatts = 30.0;
    const fansCount = machine.fans && machine.fans.provenance !== 'UNKNOWN' && machine.fans.count > 0 ? machine.fans.count : 0;
    const fansWatts = fansCount * 3.0;

    const totalDCLoadW = Math.round(
      cpuWatts + gpuWatts + ramWatts + nvmeWatts + chipsetAndBoardWatts + fansWatts
    );

    // 8. Efficiency (80 PLUS Gold/Platinum typical ~90%)
    const efficiencyPct = 90.0;
    const wallAcPowerDrawW = Math.round(totalDCLoadW / (efficiencyPct / 100));

    if (psuRatedW === null) {
      return {
        estimatedSystemLoadW: totalDCLoadW,
        psuRatedPowerW: null,
        powerHeadroomW: null,
        powerHeadroomPct: null,
        efficiencyPct,
        wallAcPowerDrawW,
        transientSpikeHeadroomW: null,
        ageYears,
        ageRiskFactor,
        stressState: 'UNKNOWN',
        summaryRationaleEs: `Carga continua estimada de ~${totalDCLoadW}W DC, pero la fuente (PSU) figura como UNKNOWN (no detectable por el sistema operativo). Declarar potencia nominal para calcular margen.`,
      };
    }

    // 4. Power Headroom
    const headroomW = psuRatedW - totalDCLoadW;
    const headroomPct = Math.round((headroomW / psuRatedW) * 100);

    // 5. Transient Spike Margin
    const expectedGpuTransientW = isDedicated ? gpuTgp * 1.5 : 0;
    const transientSpikeHeadroomW = Math.round(psuRatedW - (totalDCLoadW + expectedGpuTransientW * 0.5));

    // 7. Stress State
    let stressState: 'OPTIMAL' | 'MODERATE' | 'HEAVY' | 'CRITICAL_HEADROOM' | 'UNKNOWN' = 'OPTIMAL';
    if (headroomW < 50 || headroomPct < 10) {
      stressState = 'CRITICAL_HEADROOM';
    } else if (headroomPct < 22) {
      stressState = 'HEAVY';
    } else if (headroomPct < 40) {
      stressState = 'MODERATE';
    }

    let summaryRationaleEs = `Carga continua estimada de ~${totalDCLoadW}W frente a ${psuRatedW}W nominales (margen disponible: ${headroomW}W / ${headroomPct}%).`;
    if (stressState === 'CRITICAL_HEADROOM' || stressState === 'HEAVY') {
      summaryRationaleEs += ` El margen ante picos transitorios es estrecho.`;
    }
    if (ageRiskFactor === 'MODERATE' || ageRiskFactor === 'ELEVATED') {
      summaryRationaleEs += ` Con ${ageYears} años de uso declarados, se recomienda verificar estabilidad de voltajes en raíles de 12V bajo carga pesada.`;
    }

    return {
      estimatedSystemLoadW: totalDCLoadW,
      psuRatedPowerW: psuRatedW,
      powerHeadroomW: headroomW,
      powerHeadroomPct: headroomPct,
      efficiencyPct,
      wallAcPowerDrawW,
      transientSpikeHeadroomW,
      ageYears,
      ageRiskFactor,
      stressState,
      summaryRationaleEs,
    };
  }
}
