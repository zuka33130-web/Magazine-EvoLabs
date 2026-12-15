/** Synthetic contract-test evidence only; never physical Windows validation. */
import {
  derivationMethodForMetric,
  metricProvenance,
  type DerivationEvidence,
  type DerivationInputUnit,
  type TelemetryProvenance,
} from '../evo-agent/src/observabilityProtocol';

const TOTAL_BYTES = 32 * 1024 ** 3;
const USED_BYTES = 16 * 1024 ** 3;

export function syntheticMetricValue(metricId: string, fallback = 20): number {
  if (metricId === 'memory.physical') return TOTAL_BYTES;
  if (metricId === 'memory.used' || metricId === 'memory.available') return USED_BYTES;
  if (metricId === 'memory.pressure') return 50;
  return fallback;
}

export function syntheticSampleProvenance(metricId: string): TelemetryProvenance {
  const provenance = metricProvenance(metricId);
  return provenance === 'SYSTEM_REPORTED' ? 'AGENT_REPORTED' : provenance;
}

export function syntheticDerivationEvidence(metricId: string, value: number): DerivationEvidence | undefined {
  const method = derivationMethodForMetric(metricId);
  if (!method) return undefined;
  const make = (inputs: Array<[string, number, DerivationInputUnit]>): DerivationEvidence => ({
    method, inputs: inputs.map(([id, inputValue, unit]) => ({ id, value: inputValue, unit })),
  });
  switch (method) {
    case 'CPU_TIMES_DELTA':
      return make([
        ['startTotalMs', 1000, 'ms'], ['endTotalMs', 2000, 'ms'],
        ['startIdleMs', 0, 'ms'], ['endIdleMs', 1000 * (1 - value / 100), 'ms'],
      ]);
    case 'PROCESS_CPU_DELTA':
      return make([
        ['startUserUs', 0, 'us'], ['startSystemUs', 0, 'us'],
        ['endUserUs', value * 20_000, 'us'], ['endSystemUs', 0, 'us'], ['elapsedMs', 2000, 'ms'],
      ]);
    case 'MEMORY_USED':
      return make([['totalBytes', TOTAL_BYTES, 'bytes'], ['availableBytes', USED_BYTES, 'bytes']]);
    case 'MEMORY_PRESSURE':
      return make([['totalBytes', TOTAL_BYTES, 'bytes'], ['usedBytes', USED_BYTES, 'bytes']]);
    case 'DISK_ACTIVITY_FROM_IDLE':
      return make([['idlePercent', 100 - value, '%']]);
    case 'NETWORK_INTERFACE_SUM':
      return make([['interface.0', value, 'bytes/s']]);
  }
}
