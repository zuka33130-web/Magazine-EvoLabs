/**
 * DDR PHY peak bandwidth from transfer rate and active 64-bit channels.
 * DDR transfers 8 bytes per channel per MT; this is a theoretical ceiling, not
 * measured effective bandwidth. Missing/invalid topology remains null.
 */
export function knownRamTheoreticalBandwidthGBps(
  configuredSpeedMts?: number | null,
  channels?: number | null,
): number | null {
  if (
    typeof configuredSpeedMts !== 'number' || !Number.isFinite(configuredSpeedMts) || configuredSpeedMts <= 0
    || typeof channels !== 'number' || !Number.isInteger(channels) || channels <= 0
  ) return null;
  return (configuredSpeedMts * 8 * channels) / 1000;
}

/** Same DDR PHY ceiling expressed in decimal gigabits/s (Gb/s = GB/s × 8). */
export function knownRamTheoreticalBandwidthGbps(
  configuredSpeedMts?: number | null,
  channels?: number | null,
): number | null {
  const gigabytesPerSecond = knownRamTheoreticalBandwidthGBps(configuredSpeedMts, channels);
  return gigabytesPerSecond === null ? null : gigabytesPerSecond * 8;
}
