export type MemoryTopologyPreset = 'single_module_cl30' | 'dual_module_cl30';

export interface FrametimeSummary {
  frameCount: number;
  medianFrametimeMs: number;
  meanFrametimeMs: number;
  meanFps: number;
  /** FPS equivalent over the slowest ceil(1% × N) frames: k × 1000 / Σ(frame times). */
  onePercentLowFps: number;
  /** Nearest-rank P99 frame time and its instantaneous FPS equivalent. Not "1% Low". */
  p99FrametimeMs: number;
  p99Fps: number;
  sampleVarianceMs2: number | null;
}

/**
 * Deterministic teaching fixture, never a host capture. Both presets keep DDR5-6000 CL30
 * fixed and change only module topology. Spikes are deliberately injected in the single-
 * module scenario so learners can inspect distribution metrics; they do not model a
 * universal hardware scaling law.
 */
export function buildSyntheticMemoryFrametimeSeries(
  topology: MemoryTopologyPreset,
  frameCount = 240,
): number[] {
  if (!Number.isInteger(frameCount) || frameCount < 30 || frameCount > 10_000) {
    throw new RangeError('FRAME_COUNT_MUST_BE_INTEGER_30_TO_10000');
  }
  const dual = topology === 'dual_module_cl30';
  return Array.from({ length: frameCount }, (_, index) => {
    const base = dual ? 7.05 : 8.55;
    const ripple = Math.sin(index * 0.41) * (dual ? 0.08 : 0.22);
    const periodicSpike = !dual && index % 17 === 6 ? 17.5 : 0;
    const secondarySpike = !dual && index % 29 === 11 ? 8.5 : 0;
    const dualMicroVariation = dual && index % 37 === 9 ? 0.7 : 0;
    return Number((base + ripple + periodicSpike + secondarySpike + dualMicroVariation).toFixed(3));
  });
}

function round(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Returns null for empty/invalid series; never substitutes UNKNOWN with zero. */
export function summarizeFrametimeSeries(values: readonly number[]): FrametimeSummary | null {
  if (values.length === 0 || values.some(value => !Number.isFinite(value) || value <= 0)) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const totalMs = sorted.reduce((sum, value) => sum + value, 0);
  const meanMs = totalMs / count;
  const medianMs = count % 2 === 1
    ? sorted[(count - 1) / 2]
    : (sorted[count / 2 - 1] + sorted[count / 2]) / 2;
  const slowestCount = Math.max(1, Math.ceil(count * 0.01));
  const slowestTotalMs = sorted.slice(count - slowestCount).reduce((sum, value) => sum + value, 0);
  const p99Ms = sorted[Math.max(0, Math.ceil(count * 0.99) - 1)];
  const variance = count >= 2
    ? sorted.reduce((sum, value) => sum + (value - meanMs) ** 2, 0) / (count - 1)
    : null;

  return {
    frameCount: count,
    medianFrametimeMs: round(medianMs),
    meanFrametimeMs: round(meanMs),
    meanFps: round(1000 / meanMs, 2),
    onePercentLowFps: round((slowestCount * 1000) / slowestTotalMs, 2),
    p99FrametimeMs: round(p99Ms),
    p99Fps: round(1000 / p99Ms, 2),
    sampleVarianceMs2: variance === null ? null : round(variance),
  };
}

/** Three contiguous non-overlapping windows for descriptive repeatability of the preset. */
export function summarizeThreeWindows(values: readonly number[]): FrametimeSummary[] {
  if (values.length < 3 || values.length % 3 !== 0) return [];
  const size = values.length / 3;
  return [0, 1, 2]
    .map(index => summarizeFrametimeSeries(values.slice(index * size, (index + 1) * size)))
    .filter((summary): summary is FrametimeSummary => summary !== null);
}
