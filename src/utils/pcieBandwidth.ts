/**
 * One-way PCIe link bandwidth in decimal Gb/s after PHY line encoding and before
 * TLP/DLLP/FLIT protocol overhead. Requires BOTH generation and negotiated lane
 * width; slot/mechanical width is not a substitute. Gen1/2 use 8b/10b, Gen3–5
 * use 128b/130b, and Gen6 FLIT/PAM4 removes 128b/130b sync-header overhead.
 */
export function knownPcieBandwidthGbps(spec?: string | null): number | null {
  if (!spec || spec === 'UNKNOWN') return null;
  const match = spec.match(/PCI(?:e|\s+Express)\s*([1-6])(?:\.\d+)?\s*\(?\s*x(\d{1,2})\s*\)?/i);
  if (!match) return null;
  const generation = Number(match[1]);
  const lanes = Number(match[2]);
  if (![1, 2, 4, 8, 12, 16, 32].includes(lanes)) return null;
  const transferGtPerLane: Record<number, number> = { 1: 2.5, 2: 5, 3: 8, 4: 16, 5: 32, 6: 64 };
  const encodingEfficiency = generation <= 2 ? 8 / 10 : generation <= 5 ? 128 / 130 : 1;
  // Keep full precision for downstream GB/s conversions; format only at presentation boundaries.
  return transferGtPerLane[generation] * lanes * encodingEfficiency;
}

export function knownPcieBandwidthGBps(spec?: string | null): number | null {
  const gbps = knownPcieBandwidthGbps(spec);
  return gbps === null ? null : gbps / 8;
}
