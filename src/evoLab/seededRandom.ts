/** Deterministic, dependency-free PRNG for SIMULATED scenarios and replayable assessments. */

export function hashSeed(input: string): number {
  // xmur3 finalizer: stable across browsers and Node.
  let hash = 1779033703 ^ input.length;
  for (let index = 0; index < input.length; index++) {
    hash = Math.imul(hash ^ input.charCodeAt(index), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** Mulberry32 stream. A stream must be advanced explicitly; no ambient randomness. */
export function createSeededRandom(seed: string | number): () => number {
  let state = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pure indexed noise: frame order does not change a sample at (seed, metric, second). */
export function deterministicNoise(seed: string, metricId: string, second: number, amplitude: number): number {
  if (!Number.isFinite(amplitude) || amplitude === 0) return 0;
  const random = createSeededRandom(`${seed}|${metricId}|${Math.trunc(second)}`);
  return (random() * 2 - 1) * Math.abs(amplitude);
}
