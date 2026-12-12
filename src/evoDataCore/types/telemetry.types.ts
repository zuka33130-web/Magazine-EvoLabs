// ============================================================================
// EVO DATA CORE V1 — LIVE TELEMETRY TYPES
// ============================================================================

import type { ObservabilityFrame } from '../../../evo-agent/src/observabilityProtocol';
import type { UniversalDataField } from './provenance.types';

export interface TelemetryCategorySnapshot {
  category: 'telemetry';
  capturedAtUtc: string;
  receivedAtUtc: string;
  sessionId: string;
  agentSessionId: string;
  sequence: number;
  isSamplingActive: boolean;
  error: string | null;
  cpu: {
    totalPercent: UniversalDataField<number>;
    clockSpeedMhz: UniversalDataField<number>;
    logicalCoresPercent: UniversalDataField<number>[];
  };
  memory: {
    physicalBytes: UniversalDataField<number>;
    usedBytes: UniversalDataField<number>;
    availableBytes: UniversalDataField<number>;
    pressurePercent: UniversalDataField<number>;
    committedBytes: UniversalDataField<number>;
    commitLimitBytes: UniversalDataField<number>;
  };
  disk: {
    activityPercent: UniversalDataField<number>;
    readBytesPerSec: UniversalDataField<number>;
    writeBytesPerSec: UniversalDataField<number>;
    readLatencyMs: UniversalDataField<number>;
    writeLatencyMs: UniversalDataField<number>;
  };
  temperatures: {
    cpuPackageCelsius: UniversalDataField<number>;
    gpuCoreCelsius: UniversalDataField<number>;
  };
  agent: {
    cpuPercent: UniversalDataField<number>;
    rssBytes: UniversalDataField<number>;
    heapUsedBytes: UniversalDataField<number>;
    uptimeSeconds: UniversalDataField<number>;
    collectorDurationMs: UniversalDataField<number>;
    collectorCpuTimeMs: UniversalDataField<number>;
    collectorRssBytes: UniversalDataField<number>;
  };
  observabilityFrame: ObservabilityFrame | null;
  fields: Record<string, UniversalDataField>;
}

export interface TelemetryHistoryEntry {
  sequence: number;
  sessionId: string;
  capturedAtUtc: string;
  snapshot: TelemetryCategorySnapshot;
}
