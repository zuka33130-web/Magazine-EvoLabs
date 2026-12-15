export interface NominalPowerComponent {
  specifications?: Record<string, unknown>;
  specsSummary: string;
}

export interface NominalCatalogPowerBudget {
  cpuReferenceW: number | null;
  gpuReferenceW: number | null;
  systemOverheadW: number;
  nominalSumW: number | null;
  psuRatingW: number | null;
  nominalDifferenceW: number | null;
  status: 'NOMINAL_ABOVE_RATING' | 'NOMINAL_WITHIN_RATING' | 'UNKNOWN';
  noteEs: string;
}

function positive(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function fromSpecs(item: NominalPowerComponent | undefined, keys: string[], pattern: RegExp): number | null {
  if (!item) return null;
  for (const key of keys) {
    const value = positive(item.specifications?.[key]);
    if (value !== null) return value;
  }
  return positive(item.specsSummary.match(pattern)?.[1]);
}

/**
 * Shared catalog arithmetic for Build/Graph. TDP/TGP/MTP and a fixed overhead are
 * NOT measured DC or peak power and cannot certify PSU rails, transients or OCP/OPP.
 */
export function evaluateNominalCatalogPowerBudget(input: {
  cpu?: NominalPowerComponent;
  gpu?: NominalPowerComponent;
  psu?: NominalPowerComponent;
  systemOverheadW?: number;
}): NominalCatalogPowerBudget {
  const systemOverheadW = input.systemOverheadW ?? 75;
  const cpuReferenceW = fromSpecs(input.cpu, ['maximumTurboPowerW', 'maxTurboPowerW', 'tdpW'], /(\d+)\s*W\s*TDP/i);
  const gpuReferenceW = input.gpu ? fromSpecs(input.gpu, ['powerW', 'tgpW'], /(\d+)\s*W(?:\s*TGP)?/i) : 0;
  const psuRatingW = fromSpecs(input.psu, ['wattageW'], /(\d+)\s*W/i);
  const nominalSumW = input.cpu && cpuReferenceW !== null && gpuReferenceW !== null
    ? cpuReferenceW + gpuReferenceW + systemOverheadW
    : null;
  const nominalDifferenceW = nominalSumW !== null && psuRatingW !== null ? psuRatingW - nominalSumW : null;
  return {
    cpuReferenceW,
    gpuReferenceW,
    systemOverheadW,
    nominalSumW,
    psuRatingW,
    nominalDifferenceW,
    status: nominalDifferenceW === null ? 'UNKNOWN' : nominalDifferenceW < 0 ? 'NOMINAL_ABOVE_RATING' : 'NOMINAL_WITHIN_RATING',
    noteEs: `Suma nominal didáctica de catálogo (+${systemOverheadW} W convención${input.gpu ? '' : ', sin dGPU seleccionada'}); TDP/TGP/MTP no determinan consumo DC, pico, transitorios, eficiencia, riel +12 V ni protecciones OCP/OPP.`,
  };
}
