// ============================================================================
// EVO DATA CORE V1 — LIVE TELEMETRY, PROCESSES, NETWORK & SERVICES NORMALIZER
// Reuses observabilityProtocol contracts and normalizes agent payloads into
// UniversalDataField records. Zero invented numbers, zero null-to-zero coercion.
// ============================================================================

import {
  EOE_SCHEMA_VERSION,
  METRICS,
  averageTimerMs,
  derivationMethodForMetric,
  derivationMatchesSample,
  metricProvenance,
  type DerivationEvidence,
  type ObservabilityFrame,
} from '../../../evo-agent/src/observabilityProtocol';
import type {
  AgentLiveTelemetry,
  AgentServicesResponse,
  AgentServiceExperimentLease,
} from '../../components/evoLabCore/services/evoAgentClient';
import type {
  DataCategory,
  DataProvenance,
  DataValidity,
  UniversalDataField,
} from '../types/provenance.types';
import { createDataField, createUnknownField } from '../types/provenance.types';
import type { TelemetryCategorySnapshot } from '../types/telemetry.types';
import type {
  NetworkCategorySnapshot,
  NormalizedProcessEntry,
  NormalizedWindowsService,
  ProcessCategorySnapshot,
  ServicesCategorySnapshot,
} from '../types/process.types';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import { validateFrameEnvelope } from './frameIntegrity';

export interface TelemetryNormalizationContext {
  sessionId: string;
  sequence: number;
  processSequence?: number;
  networkSequence?: number;
  expectedIntervalMs?: number;
  nowMs?: number;
  hardwareSnapshot?: HardwareCategorySnapshot | null;
  agentSequenceGap?: number | null;
  frameWarnings?: string[];
}

const isValidUtcIso = (val: unknown): val is string =>
  typeof val === 'string' && /Z$/.test(val) && Number.isFinite(Date.parse(val));

function inferMetricProvenance(metricId: string): { legacy: DataProvenance; declared: 'MEASURED' | 'AGENT_REPORTED' | 'DERIVED' } {
  const provenance = metricProvenance(metricId);
  return provenance === 'DERIVED'
    ? { legacy: 'CALCULATED', declared: 'DERIVED' }
    : provenance === 'SYSTEM_REPORTED'
      ? { legacy: 'SYSTEM_REPORTED', declared: 'AGENT_REPORTED' }
      : { legacy: 'MEASURED', declared: 'MEASURED' };
}

function mapSampleToField(
  sample: any,
  frame: ObservabilityFrame,
  frameStampMs: number,
  receivedAtMs: number,
  expectedIntervalMs: number,
  ctx: TelemetryNormalizationContext,
  category: DataCategory
): UniversalDataField<number> {
  const metricId: string = String(sample?.metricId || 'UNKNOWN');
  const definition =
    (Object.hasOwn(METRICS, metricId) ? METRICS[metricId] : null) ||
    (/^cpu\.logical\.(0|[1-9]\d{0,2})$/.test(metricId)
      ? { label: `CPU lógico ${metricId.split('.').at(-1)}`, unit: '%' as const, source: 'node:os.cpus/windows-logical-times-delta' }
      : null);
  const unit = definition?.unit || sample?.unit || '%';
  const sampleTimestampValid = isValidUtcIso(sample?.timestampUtc);
  const sampleStampMs = sampleTimestampValid ? Date.parse(sample.timestampUtc) : Number.NaN;
  const capturedAtUtc = sampleTimestampValid ? new Date(sampleStampMs).toISOString() : new Date(frameStampMs).toISOString();
  if (!definition) {
    return createUnknownField<number>(metricId, String(unit), 'UNREGISTERED_METRIC', {
      source: 'UNKNOWN', capturedAtUtc, validity: 'ERROR', category, sequence: category === 'network' ? (ctx.networkSequence ?? ctx.sequence) : ctx.sequence, sessionId: ctx.sessionId,
    });
  }

  const staleThreshold = Math.max(10000, expectedIntervalMs * 3);
  const stale = receivedAtMs - (sampleTimestampValid ? sampleStampMs : frameStampMs) > staleThreshold;
  let error: string | null = typeof sample?.captureError === 'string' && sample.captureError.trim()
    ? sample.captureError.slice(0, 240) : null;
  if (!sampleTimestampValid) error = 'INVALID_SAMPLE_TIMESTAMP';
  else if (sampleStampMs - receivedAtMs > 120_000) error = 'INVALID_SAMPLE_TIMESTAMP_CLOCK_SKEW';
  else if (Math.abs(sampleStampMs - frameStampMs) > staleThreshold) error = 'SAMPLE_FRAME_TIMESTAMP_MISMATCH';
  if (sample?.sessionId !== frame.sessionId) error = 'SAMPLE_SESSION_MISMATCH';
  else if (sample?.schemaVersion !== frame.schemaVersion || sample?.agentVersion !== frame.agentVersion) error = 'SAMPLE_ENVELOPE_MISMATCH';
  if (typeof sample?.sampleIntervalMs !== 'number' || !Number.isFinite(sample.sampleIntervalMs) || sample.sampleIntervalMs <= 0) {
    error = 'INVALID_SAMPLE_INTERVAL';
  }
  if (sample?.unit !== definition.unit) error = 'UNIT_MISMATCH';
  else if (sample?.source !== definition.source) error = 'UNVERIFIED_SOURCE';

  const finite = typeof sample?.value === 'number' && Number.isFinite(sample.value) && sample.value >= 0
    && (definition.unit !== '%' || metricId === 'agent.cpu' || sample.value <= 100);
  if (sample?.value !== null && sample?.value !== undefined && !finite) error = 'INVALID_METRIC_VALUE';

  let evidence = undefined;
  let derivationEvidence: DerivationEvidence | undefined;
  const derivationMethod = derivationMethodForMetric(metricId);
  const expectedProvenance = inferMetricProvenance(metricId);
  if (sample?.value !== null && sample?.value !== undefined && finite && sample?.validity === 'VALID'
    && sample?.provenance !== undefined && sample.provenance !== expectedProvenance.declared) {
    error = 'PROVENANCE_MISMATCH';
  }
  if (derivationMethod && sample?.value !== null && finite) {
    if (!sample?.derivationEvidence) error = 'DERIVATION_EVIDENCE_MISSING';
    else {
      const checked = derivationMatchesSample(sample);
      if (!checked.valid) error = 'DERIVATION_EVIDENCE_MISMATCH';
      else derivationEvidence = sample.derivationEvidence;
    }
  }
  if (['disk.readLatency', 'disk.writeLatency'].includes(metricId) && sample?.value !== null && finite) {
    const e = sample?.counterEvidence;
    if (e && ['startTicks', 'endTicks', 'startBase', 'endBase', 'frequencyHz'].every(k => typeof e[k] === 'string' && /^\d{1,24}$/.test(e[k]))) {
      const recomputed = averageTimerMs(e.endTicks, e.endBase, e.startTicks, e.startBase, e.frequencyHz);
      if (recomputed !== null && Math.abs(recomputed - sample.value) <= Math.max(1e-9, Math.abs(recomputed) * 1e-6)) {
        evidence = { startTicks: e.startTicks, endTicks: e.endTicks, startBase: e.startBase, endBase: e.endBase, frequencyHz: e.frequencyHz };
      } else error = 'LATENCY_EVIDENCE_MISMATCH';
    } else error = 'LATENCY_EVIDENCE_MISSING';
  }
  if (sample?.lost === true && !error) error = 'SAMPLE_LOST';
  if (stale) error = 'STALE_CAPTURE';

  const valid = sample?.validity === 'VALID' && finite && !error;
  if (!valid) {
    const validity: DataValidity = stale ? 'STALE' : sample?.validity === 'WARMUP' && !error ? 'WARMUP' : error ? 'ERROR' : 'UNKNOWN';
    return createUnknownField<number>(metricId, definition.unit, error || 'COUNTER_UNAVAILABLE', {
      source: ['UNVERIFIED_SOURCE', 'SAMPLE_SESSION_MISMATCH', 'SAMPLE_ENVELOPE_MISMATCH', 'PROVENANCE_MISMATCH'].includes(String(error)) ? 'UNKNOWN' : definition.source,
      capturedAtUtc, validity, category, sequence: category === 'network' ? (ctx.networkSequence ?? ctx.sequence) : ctx.sequence, sessionId: ctx.sessionId,
    });
  }
  const provenance = expectedProvenance.legacy;
  const derived = expectedProvenance.declared === 'DERIVED';
  const late = sample?.late === true;
  return createDataField<number>({
    id: metricId,
    value: sample.value,
    unit: definition.unit,
    source: definition.source,
    provenance,
    capturedAtUtc,
    validity: 'VALID',
    errorMessage: late ? 'LATE_SAMPLE' : null,
    timingStatus: stale ? 'STALE' : late ? 'LATE' : 'ON_TIME',
    sampleIntervalMs: sample.sampleIntervalMs,
    category,
    sequence: category === 'network' ? (ctx.networkSequence ?? ctx.sequence) : ctx.sequence,
    sessionId: ctx.sessionId,
    counterEvidence: evidence,
    derivationEvidence,
    physicallyEligible: true,
    expiresAtUtc: new Date(sampleStampMs + staleThreshold).toISOString(),
    ...(derived ? {
      derivedFrom: derivationEvidence ? derivationEvidence.inputs.map(input => `${metricId}.${input.id}`) : [`${metricId}.counterEvidence`],
      derivationMethod: derivationMethod || 'PERF_AVERAGE_TIMER',
      lineageProvenances: [derivationMethod === 'DISK_ACTIVITY_FROM_IDLE' || derivationMethod === 'NETWORK_INTERFACE_SUM' || !derivationMethod ? 'MEASURED' as const : 'AGENT_REPORTED' as const],
    } : {}),
  });
}

export function createUnavailableTelemetryBundle(
  error: string,
  ctx: TelemetryNormalizationContext,
  validity: DataValidity = 'UNAVAILABLE'
): {
  telemetry: TelemetryCategorySnapshot;
  processes: ProcessCategorySnapshot;
  network: NetworkCategorySnapshot;
} {
  const capturedAtUtc = new Date(ctx.nowMs ?? Date.now()).toISOString();
  const opts = {
    source: 'evo-agent:/v1/telemetry',
    capturedAtUtc,
    validity,
    sequence: ctx.sequence,
    sessionId: ctx.sessionId,
  };

  const processOpts = { ...opts, sequence: ctx.processSequence ?? ctx.sequence };
  const networkOpts = { ...opts, sequence: ctx.networkSequence ?? ctx.sequence };

  const cpu = {
    totalPercent: createUnknownField<number>('cpu.total', '%', error, { ...opts, category: 'telemetry' }),
    clockSpeedMhz: createUnknownField<number>('cpu.clockSpeedMhz', 'MHz', error, { ...opts, category: 'telemetry' }),
    logicalCoresPercent: [] as UniversalDataField<number>[],
  };

  const memory = {
    physicalBytes: createUnknownField<number>('memory.physical', 'bytes', error, { ...opts, category: 'telemetry' }),
    usedBytes: createUnknownField<number>('memory.used', 'bytes', error, { ...opts, category: 'telemetry' }),
    availableBytes: createUnknownField<number>('memory.available', 'bytes', error, { ...opts, category: 'telemetry' }),
    pressurePercent: createUnknownField<number>('memory.pressure', '%', error, { ...opts, category: 'telemetry' }),
    committedBytes: createUnknownField<number>('memory.committed', 'bytes', error, { ...opts, category: 'telemetry' }),
    commitLimitBytes: createUnknownField<number>('memory.commitLimit', 'bytes', error, { ...opts, category: 'telemetry' }),
  };

  const disk = {
    activityPercent: createUnknownField<number>('disk.activity', '%', error, { ...opts, category: 'telemetry' }),
    readBytesPerSec: createUnknownField<number>('disk.read', 'bytes/s', error, { ...opts, category: 'telemetry' }),
    writeBytesPerSec: createUnknownField<number>('disk.write', 'bytes/s', error, { ...opts, category: 'telemetry' }),
    readLatencyMs: createUnknownField<number>('disk.readLatency', 'ms', error, { ...opts, category: 'telemetry' }),
    writeLatencyMs: createUnknownField<number>('disk.writeLatency', 'ms', error, { ...opts, category: 'telemetry' }),
  };

  const temperatures = {
    cpuPackageCelsius: createUnknownField<number>('telemetry.temperatures.cpuPackageCelsius', '°C', error, { ...opts, category: 'telemetry' }),
    gpuCoreCelsius: createUnknownField<number>('telemetry.temperatures.gpuCoreCelsius', '°C', error, { ...opts, category: 'telemetry' }),
  };

  const agent = {
    cpuPercent: createUnknownField<number>('agent.cpu', '%', error, { ...opts, category: 'telemetry' }),
    rssBytes: createUnknownField<number>('agent.rss', 'bytes', error, { ...opts, category: 'telemetry' }),
    heapUsedBytes: createUnknownField<number>('agent.heapUsed', 'bytes', error, { ...opts, category: 'telemetry' }),
    uptimeSeconds: createUnknownField<number>('agent.uptimeSeconds', 's', error, { ...opts, category: 'telemetry' }),
    collectorDurationMs: createUnknownField<number>('collector.duration', 'ms', error, { ...opts, category: 'telemetry' }),
    collectorCpuTimeMs: createUnknownField<number>('collector.cpuTime', 'ms', error, { ...opts, category: 'telemetry' }),
    collectorRssBytes: createUnknownField<number>('collector.rss', 'bytes', error, { ...opts, category: 'telemetry' }),
  };

  const telemetryFields = buildTelemetryFieldsRecord(cpu, memory, disk, temperatures, agent);

  const telemetry: TelemetryCategorySnapshot = {
    category: 'telemetry',
    capturedAtUtc,
    receivedAtUtc: capturedAtUtc,
    sessionId: ctx.sessionId,
    agentSessionId: 'UNKNOWN',
    agentSequence: null,
    agentSequenceGap: null,
    warnings: [],
    sequence: ctx.sequence,
    isSamplingActive: false,
    error,
    cpu,
    memory,
    disk,
    temperatures,
    agent,
    observabilityFrame: null,
    fields: telemetryFields,
  };

  const processesCount = createUnknownField<number>('processes.selectedCount', 'count', error, {
    ...processOpts,
    category: 'processes',
  });
  const totalCountField = createUnknownField<number>('processes.totalCount', 'count', error, {
    ...processOpts,
    category: 'processes',
  });
  const processes: ProcessCategorySnapshot = {
    category: 'processes',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.processSequence ?? ctx.sequence,
    error,
    count: processesCount,
    selectedCount: processesCount,
    totalCount: totalCountField,
    selection: 'TOP_CPU_RAM_UNION',
    items: [],
    fields: { [processesCount.id]: processesCount, [totalCountField.id]: totalCountField },
  };

  const recv = createUnknownField<number>('network.receive', 'bytes/s', error, {
    ...networkOpts,
    category: 'network',
  });
  const send = createUnknownField<number>('network.send', 'bytes/s', error, {
    ...networkOpts,
    category: 'network',
  });
  const adaptersCount = createUnknownField<number>('network.adaptersCount', 'count', error, {
    ...networkOpts,
    category: 'network',
  });

  const network: NetworkCategorySnapshot = {
    category: 'network',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.networkSequence ?? ctx.sequence,
    error,
    receiveBytesPerSec: recv,
    sendBytesPerSec: send,
    adaptersCount,
    adapters: [],
    fields: {
      [recv.id]: recv,
      [send.id]: send,
      [adaptersCount.id]: adaptersCount,
    },
  };

  return { telemetry, processes, network };
}

function collectNestedFields(...groups: unknown[]): Record<string, UniversalDataField> {
  const fields: Record<string, UniversalDataField> = {};
  const visit = (value: any) => {
    if (!value || typeof value !== 'object') return;
    if (typeof value.id === 'string' && 'provenance' in value && 'value' in value) {
      fields[value.id] = value as UniversalDataField;
      return;
    }
    for (const nested of Object.values(value)) visit(nested);
  };
  groups.forEach(visit);
  return fields;
}

export function normalizeTelemetryBundle(
  rawInput: AgentLiveTelemetry | any,
  ctx: TelemetryNormalizationContext
): {
  telemetry: TelemetryCategorySnapshot;
  processes: ProcessCategorySnapshot;
  network: NetworkCategorySnapshot;
} {
  const nowMs = ctx.nowMs ?? Date.now();
  const expectedIntervalMs = ctx.expectedIntervalMs ?? 2000;
  const frame: ObservabilityFrame | undefined = rawInput?.observability;

  const envelopeError = validateFrameEnvelope(frame, nowMs);
  if (envelopeError) {
    const fatal = envelopeError.includes('PLATFORM_UNSUPPORTED') ? 'UNAVAILABLE' : 'ERROR';
    return createUnavailableTelemetryBundle(envelopeError, ctx, fatal);
  }

  const stampMs = Date.parse(frame.timestampUtc);
  if (stampMs - nowMs > 120000) {
    return createUnavailableTelemetryBundle(
      'INVALID_FRAME_TIMESTAMP_CLOCK_SKEW',
      ctx,
      'ERROR'
    );
  }

  const capturedAtUtc = new Date(stampMs).toISOString();
  const receivedAtUtc = new Date(nowMs).toISOString();
  const staleThreshold = Math.max(10000, expectedIntervalMs * 3);
  const stale = nowMs - stampMs > staleThreshold;
  const expiresAtUtc = new Date(stampMs + staleThreshold).toISOString();

  const sampleFields = new Map<string, UniversalDataField<number>>();
  const logicalCoresPercent: UniversalDataField<number>[] = [];

  if (Array.isArray(frame.samples)) {
    for (const s of frame.samples) {
      if (!s || typeof s.metricId !== 'string') continue;
      const category: DataCategory = s.metricId.startsWith('network.') ? 'network' : 'telemetry';
      if (sampleFields.has(s.metricId)) {
        const duplicate = createUnknownField<number>(s.metricId, METRICS[s.metricId]?.unit || s.unit || '%', 'DUPLICATE_METRIC_SAMPLE', {
          source: 'UNKNOWN', capturedAtUtc, validity: 'ERROR', category, sequence: ctx.sequence, sessionId: ctx.sessionId,
        });
        sampleFields.set(s.metricId, duplicate);
        const logicalIndex = logicalCoresPercent.findIndex(field => field.id === s.metricId);
        if (logicalIndex >= 0) logicalCoresPercent[logicalIndex] = duplicate;
        continue;
      }
      const field = mapSampleToField(s, frame, stampMs, nowMs, expectedIntervalMs, ctx, category);
      sampleFields.set(s.metricId, field);
      if (/^cpu\.logical\.(0|[1-9]\d{0,2})$/.test(s.metricId)) logicalCoresPercent.push(field);
    }
  }

  const invalidateDerivedMetric = (metricId: string, reason: string) => {
    const previous = sampleFields.get(metricId);
    if (!previous || previous.validity !== 'VALID') return;
    sampleFields.set(metricId, createUnknownField<number>(metricId, previous.unit, reason, {
      source: previous.source, capturedAtUtc: previous.capturedAtUtc, expiresAtUtc: previous.expiresAtUtc,
      validity: 'ERROR', category: 'telemetry', sequence: ctx.sequence, sessionId: ctx.sessionId,
    }));
  };
  const validSampleValue = (metricId: string): number | null => {
    const field = sampleFields.get(metricId);
    return field?.validity === 'VALID' && typeof field.value === 'number' && Number.isFinite(field.value) ? field.value : null;
  };
  const evidenceInput = (metricId: string, inputId: string): number | undefined =>
    sampleFields.get(metricId)?.derivationEvidence?.inputs.find(input => input.id === inputId)?.value;
  if (sampleFields.get('memory.used')?.validity === 'VALID') {
    const total = validSampleValue('memory.physical'), available = validSampleValue('memory.available');
    if (total === null || available === null) invalidateDerivedMetric('memory.used', 'DERIVATION_FRAME_INPUT_UNAVAILABLE');
    else if (evidenceInput('memory.used', 'totalBytes') !== total || evidenceInput('memory.used', 'availableBytes') !== available) invalidateDerivedMetric('memory.used', 'DERIVATION_FRAME_INPUT_MISMATCH');
    else {
      const field = sampleFields.get('memory.used')!;
      field.derivedFrom = ['memory.physical', 'memory.available'];
      field.derivationMethod = 'totalBytes-availableBytes';
      field.lineageProvenances = ['AGENT_REPORTED'];
    }
  }
  if (sampleFields.get('memory.pressure')?.validity === 'VALID') {
    const total = validSampleValue('memory.physical'), used = validSampleValue('memory.used');
    if (total === null || used === null) invalidateDerivedMetric('memory.pressure', 'DERIVATION_FRAME_INPUT_UNAVAILABLE');
    else if (evidenceInput('memory.pressure', 'totalBytes') !== total || evidenceInput('memory.pressure', 'usedBytes') !== used) invalidateDerivedMetric('memory.pressure', 'DERIVATION_FRAME_INPUT_MISMATCH');
    else {
      const field = sampleFields.get('memory.pressure')!;
      field.derivedFrom = ['memory.physical', 'memory.used'];
      field.derivationMethod = 'usedBytes/totalBytes*100';
      field.lineageProvenances = ['AGENT_REPORTED', 'DERIVED'];
    }
  }

  const getOrUnknown = (
    metricId: string,
    fallbackUnit: string,
    category: DataCategory = 'telemetry'
  ): UniversalDataField<number> => {
    const existing = sampleFields.get(metricId);
    if (existing) return existing;
    return createUnknownField<number>(
      metricId,
      METRICS[metricId]?.unit || fallbackUnit,
      'METRIC_NOT_PROVIDED',
      {
        source: 'UNKNOWN',
        capturedAtUtc,
        validity: 'UNKNOWN',
        category,
        sequence: category === 'network' ? (ctx.networkSequence ?? ctx.sequence) : ctx.sequence,
        sessionId: ctx.sessionId,
      }
    );
  };

  const rawClock = rawInput?.cpu?.clockSpeedMhz;
  const clockField =
    typeof rawClock === 'number' && Number.isFinite(rawClock) && rawClock > 0 && !stale
      ? createDataField<number>({
          id: 'cpu.clockSpeedMhz',
          value: rawClock,
          unit: 'MHz',
          source: 'node:os.cpus',
          provenance: 'SYSTEM_REPORTED',
          capturedAtUtc,
          expiresAtUtc,
          category: 'telemetry',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<number>('cpu.clockSpeedMhz', 'MHz', stale ? 'STALE_CAPTURE' : 'CPU_CLOCK_UNAVAILABLE', {
          source: 'node:os.cpus',
          capturedAtUtc,
          expiresAtUtc,
          validity: stale ? 'STALE' : 'UNKNOWN',
          category: 'telemetry',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        });

  const heapUsed = rawInput?.process?.agentHeapUsedBytes;
  const uptimeSec = rawInput?.process?.agentUptimeSeconds;

  const cpu = {
    totalPercent: getOrUnknown('cpu.total', '%'),
    clockSpeedMhz: clockField,
    logicalCoresPercent,
  };

  const memory = {
    physicalBytes: getOrUnknown('memory.physical', 'bytes'),
    usedBytes: getOrUnknown('memory.used', 'bytes'),
    availableBytes: getOrUnknown('memory.available', 'bytes'),
    pressurePercent: getOrUnknown('memory.pressure', '%'),
    committedBytes: getOrUnknown('memory.committed', 'bytes'),
    commitLimitBytes: getOrUnknown('memory.commitLimit', 'bytes'),
  };

  const disk = {
    activityPercent: getOrUnknown('disk.activity', '%'),
    readBytesPerSec: getOrUnknown('disk.read', 'bytes/s'),
    writeBytesPerSec: getOrUnknown('disk.write', 'bytes/s'),
    readLatencyMs: getOrUnknown('disk.readLatency', 'ms'),
    writeLatencyMs: getOrUnknown('disk.writeLatency', 'ms'),
  };

  const temperatures = {
    cpuPackageCelsius: createUnknownField<number>(
      'telemetry.temperatures.cpuPackageCelsius',
      '°C',
      'THERMAL_SENSOR_UNAVAILABLE_WITHOUT_RING0_DRIVER',
      {
        source: 'evo-agent:/v1/telemetry',
        capturedAtUtc,
        validity: 'UNKNOWN',
        category: 'telemetry',
        sequence: ctx.sequence,
        sessionId: ctx.sessionId,
      }
    ),
    gpuCoreCelsius: createUnknownField<number>(
      'telemetry.temperatures.gpuCoreCelsius',
      '°C',
      'GPU_THERMAL_SENSOR_UNAVAILABLE',
      {
        source: 'evo-agent:/v1/telemetry',
        capturedAtUtc,
        validity: 'UNKNOWN',
        category: 'telemetry',
        sequence: ctx.sequence,
        sessionId: ctx.sessionId,
      }
    ),
  };

  const agent = {
    cpuPercent: getOrUnknown('agent.cpu', '%'),
    rssBytes: getOrUnknown('agent.rss', 'bytes'),
    heapUsedBytes:
      typeof heapUsed === 'number' && Number.isFinite(heapUsed) && heapUsed >= 0 && !stale
        ? createDataField<number>({
            id: 'agent.heapUsed',
            value: heapUsed,
            unit: 'bytes',
            source: 'node:process.memoryUsage.heapUsed',
            provenance: 'SYSTEM_REPORTED',
            capturedAtUtc,
            expiresAtUtc,
            category: 'telemetry',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          })
        : createUnknownField<number>('agent.heapUsed', 'bytes', stale ? 'STALE_CAPTURE' : 'AGENT_HEAP_UNAVAILABLE', {
            source: 'node:process.memoryUsage',
            capturedAtUtc,
            expiresAtUtc,
            validity: stale ? 'STALE' : 'UNKNOWN',
            category: 'telemetry',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          }),
    uptimeSeconds:
      typeof uptimeSec === 'number' && Number.isFinite(uptimeSec) && uptimeSec >= 0 && !stale
        ? createDataField<number>({
            id: 'agent.uptimeSeconds',
            value: uptimeSec,
            unit: 's',
            source: 'node:process.uptime',
            provenance: 'SYSTEM_REPORTED',
            capturedAtUtc,
            expiresAtUtc,
            category: 'telemetry',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          })
        : createUnknownField<number>('agent.uptimeSeconds', 's', stale ? 'STALE_CAPTURE' : 'AGENT_UPTIME_UNAVAILABLE', {
            source: 'node:process.uptime',
            capturedAtUtc,
            expiresAtUtc,
            validity: stale ? 'STALE' : 'UNKNOWN',
            category: 'telemetry',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          }),
    collectorDurationMs: getOrUnknown('collector.duration', 'ms'),
    collectorCpuTimeMs: getOrUnknown('collector.cpuTime', 'ms'),
    collectorRssBytes: getOrUnknown('collector.rss', 'bytes'),
  };

  const telemetryFields = buildTelemetryFieldsRecord(cpu, memory, disk, temperatures, agent);

  const metricErrors = [...sampleFields.values()].filter(field => field.validity === 'ERROR')
    .map(field => `${field.id}:${field.errorMessage}`);
  const lateMetrics = [...sampleFields.values()].filter(field => field.timingStatus === 'LATE').map(field => field.id);
  const warnings = [...(ctx.frameWarnings || [])];
  if (lateMetrics.length) warnings.push(`LATE_SAMPLES: ${lateMetrics.join(', ')}`);
  const telemetryError = [stale ? 'STALE_CAPTURE' : null, metricErrors.length ? `METRIC_CAPTURE_ERRORS (${metricErrors.length}): ${metricErrors.slice(0, 8).join(' · ')}` : null].filter(Boolean).join(' · ') || null;
  const telemetry: TelemetryCategorySnapshot = {
    category: 'telemetry',
    capturedAtUtc,
    receivedAtUtc,
    sessionId: ctx.sessionId,
    agentSessionId: frame.sessionId,
    agentSequence: frame.sequence,
    agentSequenceGap: ctx.agentSequenceGap ?? null,
    warnings,
    sequence: ctx.sequence,
    isSamplingActive: Boolean(rawInput?.isSamplingActive),
    error: telemetryError,
    cpu,
    memory,
    disk,
    temperatures,
    agent,
    observabilityFrame: frame,
    fields: telemetryFields,
  };

  // Processes
  const rawProcesses = !stale && Array.isArray(frame.processes) ? frame.processes : [];
  const seenProcessIds = new Set<number>();
  let duplicateProcessPid = false;
  const processItems: NormalizedProcessEntry[] = rawProcesses
    .filter((p) => {
      if (!Number.isInteger(p?.pid) || p.pid <= 0 || typeof p?.name !== 'string') return false;
      if (seenProcessIds.has(p.pid)) { duplicateProcessPid = true; return false; }
      seenProcessIds.add(p.pid);
      return true;
    })
    .map((p) => ({
      pid: p.pid,
      name: p.name.slice(0, 120),
      cpuPercent:
        typeof p.cpuPercent === 'number' && Number.isFinite(p.cpuPercent) && p.cpuPercent >= 0
          ? createDataField<number>({
              id: `processes.${p.pid}.cpuPercent`,
              value: p.cpuPercent,
              unit: '%',
              source: 'cim:Win32_PerfFormattedData_PerfProc_Process.PercentProcessorTime',
              provenance: 'MEASURED',
              capturedAtUtc,
              expiresAtUtc,
              category: 'processes',
              sequence: ctx.processSequence ?? ctx.sequence,
              sessionId: ctx.sessionId,
            })
          : createUnknownField<number>(`processes.${p.pid}.cpuPercent`, '%', 'PROCESS_CPU_UNAVAILABLE', {
              source: 'cim:Win32_PerfFormattedData_PerfProc_Process',
              capturedAtUtc,
              expiresAtUtc,
              category: 'processes',
              sequence: ctx.processSequence ?? ctx.sequence,
              sessionId: ctx.sessionId,
            }),
      workingSetBytes:
        typeof p.workingSetBytes === 'number' && Number.isFinite(p.workingSetBytes) && p.workingSetBytes >= 0
          ? createDataField<number>({
              id: `processes.${p.pid}.workingSetBytes`,
              value: p.workingSetBytes,
              unit: 'bytes',
              source: 'cim:Win32_PerfFormattedData_PerfProc_Process.WorkingSetPrivate',
              provenance: 'SYSTEM_REPORTED',
              capturedAtUtc,
              expiresAtUtc,
              category: 'processes',
              sequence: ctx.processSequence ?? ctx.sequence,
              sessionId: ctx.sessionId,
            })
          : createUnknownField<number>(`processes.${p.pid}.workingSetBytes`, 'bytes', 'PROCESS_RAM_UNAVAILABLE', {
              source: 'cim:Win32_PerfFormattedData_PerfProc_Process',
              capturedAtUtc,
              expiresAtUtc,
              category: 'processes',
              sequence: ctx.processSequence ?? ctx.sequence,
              sessionId: ctx.sessionId,
            }),
    }));

  const processError = stale
    ? 'STALE_CAPTURE'
    : duplicateProcessPid ? 'DUPLICATE_PROCESS_PID'
    : typeof frame.processError === 'string' && frame.processError
    ? frame.processError.slice(0, 240)
    : processItems.length > 0
    ? null
    : 'PROCESS_COUNTER_UNAVAILABLE';

  const processCountField =
    processItems.length > 0 || !processError
      ? createDataField<number>({
          id: 'processes.selectedCount',
          value: processItems.length,
          unit: 'count',
          source: 'cim:Win32_PerfFormattedData_PerfProc_Process',
          provenance: 'SYSTEM_REPORTED',
          capturedAtUtc,
          expiresAtUtc,
          category: 'processes',
          sequence: ctx.processSequence ?? ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<number>('processes.selectedCount', 'count', processError, {
          source: 'cim:Win32_PerfFormattedData_PerfProc_Process',
          capturedAtUtc,
          expiresAtUtc,
          validity: stale ? 'STALE' : 'UNKNOWN',
          category: 'processes',
          sequence: ctx.processSequence ?? ctx.sequence,
          sessionId: ctx.sessionId,
        });

  const rawTotal = frame.processTotalCount;
  const totalCountField = !processError && typeof rawTotal === 'number' && Number.isInteger(rawTotal) && rawTotal >= 0
    ? createDataField<number>({
        id: 'processes.totalCount', value: rawTotal, unit: 'count',
        source: 'cim:Win32_PerfFormattedData_PerfOS_System.Processes',
        provenance: 'SYSTEM_REPORTED', capturedAtUtc, expiresAtUtc, category: 'processes', sequence: ctx.processSequence ?? ctx.sequence, sessionId: ctx.sessionId,
      })
    : createUnknownField<number>('processes.totalCount', 'count', processError || 'PROCESS_TOTAL_COUNT_NOT_REPORTED', {
        source: 'cim:Win32_PerfFormattedData_PerfOS_System.Processes', capturedAtUtc, expiresAtUtc, category: 'processes', sequence: ctx.processSequence ?? ctx.sequence, sessionId: ctx.sessionId,
      });

  const processes: ProcessCategorySnapshot = {
    category: 'processes',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.processSequence ?? ctx.sequence,
    error: processError,
    count: processCountField,
    selectedCount: processCountField,
    totalCount: totalCountField,
    selection: 'TOP_CPU_RAM_UNION',
    items: processItems,
    fields: collectNestedFields(processCountField, totalCountField, processItems),
  };

  // Network throughput + adapter inventory captured by HardwareCollector.
  const recvField = getOrUnknown('network.receive', 'bytes/s', 'network');
  const sendField = getOrUnknown('network.send', 'bytes/s', 'network');
  const hardwareNetwork = ctx.hardwareSnapshot?.network;
  const adapters: NetworkCategorySnapshot['adapters'] = (hardwareNetwork?.adapters ?? []).map((adapter, idx) => {
    const rehome = <T,>(field: UniversalDataField<T>, suffix: string): UniversalDataField<T> => ({
      ...field,
      id: `network.adapters.${idx}.${suffix}`,
      category: 'network',
      sourceFieldId: field.id,
    });
    return {
      name: rehome(adapter.name, 'name'),
      adapterType: rehome(adapter.adapterType, 'adapterType'),
      connectionId: rehome(adapter.connectionId, 'connectionId'),
      linkSpeedBps: rehome(adapter.linkSpeedBps, 'linkSpeedBps'),
    };
  });
  const adaptersCount: UniversalDataField<number> = hardwareNetwork
    ? {
        ...hardwareNetwork.adaptersCount,
        id: 'network.adaptersCount',
        category: 'network',
        sourceFieldId: hardwareNetwork.adaptersCount.id,
      }
    : createUnknownField<number>('network.adaptersCount', 'count', 'NETWORK_ADAPTER_INVENTORY_NOT_LOADED', {
        source: 'cim:Win32_NetworkAdapter', capturedAtUtc, expiresAtUtc, category: 'network', sequence: ctx.networkSequence ?? ctx.sequence, sessionId: ctx.sessionId,
      });

  const networkError = recvField.errorMessage || sendField.errorMessage || null;
  const network: NetworkCategorySnapshot = {
    category: 'network', capturedAtUtc, sessionId: ctx.sessionId, sequence: ctx.networkSequence ?? ctx.sequence,
    error: networkError, receiveBytesPerSec: recvField, sendBytesPerSec: sendField,
    adaptersCount, adapters,
    fields: collectNestedFields(recvField, sendField, adaptersCount, adapters),
  };

  return { telemetry, processes, network };
}

export function createUnavailableServicesSnapshot(
  error: string,
  ctx: TelemetryNormalizationContext,
  validity: DataValidity = 'UNAVAILABLE'
): ServicesCategorySnapshot {
  const capturedAtUtc = new Date(ctx.nowMs ?? Date.now()).toISOString();
  const count = createUnknownField<number>('services.count', 'count', error, {
    source: 'evo-agent:/v1/services',
    capturedAtUtc,
    validity,
    category: 'services',
    sequence: ctx.sequence,
    sessionId: ctx.sessionId,
  });
  return {
    category: 'services',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.sequence,
    error,
    count,
    experimentAllowlist: [],
    activeExperiment: null,
    experimentJournal: [],
    serviceJournal: null,
    serviceJournalError: null,
    items: [],
    fields: { [count.id]: count },
  };
}

function normalizeServiceLease(value: any): AgentServiceExperimentLease | null {
  if (!value || typeof value.experimentId !== 'string' || typeof value.serviceName !== 'string') return null;
  if (value.restoreAction !== 'STOP' && value.restoreAction !== 'START') return null;
  if (value.action !== 'STOP' && value.action !== 'START') return null;
  if (!['PREPARED', 'ACTIVE', 'ROLLBACK_REQUESTED', 'RESTORED', 'UNVERIFIED'].includes(value.journalPhase)) return null;
  if (typeof value.autoRollbackAtUtc !== 'string' || !isValidUtcIso(value.autoRollbackAtUtc)) return null;
  const action = value.action;
  return {
    experimentId: value.experimentId,
    clientTransactionId: typeof value.clientTransactionId === 'string' ? value.clientTransactionId : null,
    serviceName: value.serviceName,
    action,
    restoreAction: value.restoreAction,
    initialState: typeof value.initialState === 'string' ? value.initialState : 'UNKNOWN',
    initialStartMode: typeof value.initialStartMode === 'string' ? value.initialStartMode : 'UNKNOWN',
    journalPhase: value.journalPhase,
    autoRollbackAtUtc: value.autoRollbackAtUtc,
    changeTimestamp: typeof value.changeTimestamp === 'string' && isValidUtcIso(value.changeTimestamp) ? value.changeTimestamp : null,
    rollbackResult: value.rollbackResult && typeof value.rollbackResult === 'object' ? value.rollbackResult : null,
    ...(value.requestedState === 'Running' || value.requestedState === 'Stopped' ? { requestedState: value.requestedState } : {}),
    ...(typeof value.requestedStartMode === 'string' ? { requestedStartMode: value.requestedStartMode } : {}),
    ...(typeof value.observedState === 'string' || value.observedState === null ? { observedState: value.observedState } : {}),
    ...(typeof value.observedStartMode === 'string' || value.observedStartMode === null ? { observedStartMode: value.observedStartMode } : {}),
    ...(typeof value.restoredState === 'string' || value.restoredState === null ? { restoredState: value.restoredState } : {}),
    ...(typeof value.restoredStartMode === 'string' || value.restoredStartMode === null ? { restoredStartMode: value.restoredStartMode } : {}),
    ...Object.fromEntries(['requestedAtUtc', 'preparedAtUtc', 'appliedAtUtc', 'verifiedAtUtc', 'restoreRequestedAtUtc', 'restoredAtUtc', 'rollbackVerifiedAtUtc', 'completedAtUtc']
      .filter(key => value[key] === null || isValidUtcIso(value[key])).map(key => [key, value[key]])),
    ...(value.originalSnapshot !== undefined ? { originalSnapshot: value.originalSnapshot } : {}),
    ...(value.appliedSnapshot !== undefined ? { appliedSnapshot: value.appliedSnapshot } : {}),
    ...(value.restoredSnapshot !== undefined ? { restoredSnapshot: value.restoredSnapshot } : {}),
    ...(Number.isSafeInteger(value.changeAttempts) ? { changeAttempts: value.changeAttempts } : {}),
    ...(Number.isSafeInteger(value.rollbackAttempts) ? { rollbackAttempts: value.rollbackAttempts } : {}),
    ...(typeof value.lastError === 'string' || value.lastError === null ? { lastError: value.lastError } : {}),
    ...(Array.isArray(value.history) ? { history: value.history } : {}),
  };
}

export function normalizeServicesPayload(
  raw: AgentServicesResponse | null,
  ctx: TelemetryNormalizationContext
): ServicesCategorySnapshot {
  if (!raw || !Array.isArray(raw.services)) {
    return createUnavailableServicesSnapshot('SERVICES_UNAVAILABLE', ctx, 'UNAVAILABLE');
  }

  const nowMs = ctx.nowMs ?? Date.now();
  if (!['AGENT_REPORTED', 'SYSTEM_REPORTED'].includes(String(raw.provenance))) {
    return createUnavailableServicesSnapshot('SERVICES_PROVENANCE_UNKNOWN: inventario CIM no acreditado por el agente.', ctx, 'ERROR');
  }
  if (!isValidUtcIso(raw.timestamp)) {
    return createUnavailableServicesSnapshot('INVALID_SERVICES_TIMESTAMP: no se sustituye por la hora de recepción.', ctx, 'ERROR');
  }
  const capturedMs = Date.parse(raw.timestamp);
  if (capturedMs - nowMs > 120_000) {
    return createUnavailableServicesSnapshot('INVALID_SERVICES_TIMESTAMP_CLOCK_SKEW', ctx, 'ERROR');
  }
  if (nowMs - capturedMs > 60_000) {
    return createUnavailableServicesSnapshot('STALE_CAPTURE', ctx, 'STALE');
  }
  const serviceNames = raw.services.map(service => typeof service?.name === 'string' ? service.name.trim().toLowerCase() : '');
  if (serviceNames.some(name => !name) || new Set(serviceNames).size !== serviceNames.length) {
    return createUnavailableServicesSnapshot('DUPLICATE_OR_INVALID_SERVICE_NAME', ctx, 'ERROR');
  }
  const capturedAtUtc = new Date(capturedMs).toISOString();

  const items: NormalizedWindowsService[] = raw.services.map((svc) => ({
    name: svc.name,
    displayName: svc.displayName,
    state: svc.state
      ? createDataField<string>({
          id: `services.${svc.name}.state`,
          value: svc.state,
          unit: 'text',
          source: 'cim:Win32_Service.State',
          provenance: 'SYSTEM_REPORTED',
          capturedAtUtc,
          expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<string>(`services.${svc.name}.state`, 'text', 'SERVICE_STATE_UNKNOWN', {
          source: 'cim:Win32_Service',
          capturedAtUtc,
          expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        }),
    startMode: svc.startMode
      ? createDataField<string>({
          id: `services.${svc.name}.startMode`,
          value: svc.startMode,
          unit: 'text',
          source: 'cim:Win32_Service.StartMode',
          provenance: 'SYSTEM_REPORTED',
          capturedAtUtc,
          expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<string>(`services.${svc.name}.startMode`, 'text', 'SERVICE_START_MODE_UNKNOWN', {
          source: 'cim:Win32_Service',
          capturedAtUtc,
          expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        }),
    processId:
      typeof svc.processId === 'number' && Number.isSafeInteger(svc.processId) && svc.processId > 0
        ? createDataField<number>({
            id: `services.${svc.name}.processId`,
            value: svc.processId,
            unit: 'pid',
            source: 'cim:Win32_Service.ProcessId',
            provenance: 'SYSTEM_REPORTED',
            capturedAtUtc,
            expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
            category: 'services',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          })
        : createUnknownField<number>(`services.${svc.name}.processId`, 'pid', svc.state === 'Stopped' ? 'SERVICE_HAS_NO_ACTIVE_PROCESS' : 'SERVICE_PID_UNKNOWN', {
            source: 'cim:Win32_Service',
            capturedAtUtc,
            expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
            category: 'services',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          }),
    startName: svc.startName
      ? createDataField<string>({
          id: `services.${svc.name}.startName`,
          value: svc.startName,
          unit: 'text',
          source: 'cim:Win32_Service.StartName',
          provenance: 'SYSTEM_REPORTED',
          capturedAtUtc,
          expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<string>(`services.${svc.name}.startName`, 'text', 'SERVICE_ACCOUNT_UNKNOWN', {
          source: 'cim:Win32_Service',
          capturedAtUtc,
          expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        }),
    workingSetMb:
      typeof svc.workingSetMb === 'number' && Number.isFinite(svc.workingSetMb) && svc.workingSetMb >= 0
        ? createDataField<number>({
            id: `services.${svc.name}.workingSetMb`,
            value: svc.workingSetMb,
            unit: 'MB',
            source: 'derived:Get-Process.WorkingSet64/2^20',
            provenance: 'CALCULATED',
            derivedFrom: [`services.${svc.name}.processId`, 'Get-Process.WorkingSet64'],
            derivationMethod: 'round(WorkingSet64/2^20,1)',
            lineageProvenances: ['AGENT_REPORTED'],
            capturedAtUtc,
            expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
            category: 'services',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          })
        : createUnknownField<number>(`services.${svc.name}.workingSetMb`, 'MB', svc.state === 'Stopped' ? 'SERVICE_WORKING_SET_NOT_APPLICABLE_STOPPED' : 'SERVICE_WORKING_SET_UNKNOWN', {
            source: 'cim:Win32_Process',
            capturedAtUtc,
            expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
            category: 'services',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          }),
    experimentAllowed: Boolean(svc.experimentAllowed),
  }));

  const count = createDataField<number>({
    id: 'services.count',
    value: items.length,
    unit: 'count',
    source: 'cim:Win32_Service',
    provenance: 'SYSTEM_REPORTED',
    capturedAtUtc,
    expiresAtUtc: new Date(capturedMs + 60_000).toISOString(),
    category: 'services',
    sequence: ctx.sequence,
    sessionId: ctx.sessionId,
  });

  const activeExperiment = normalizeServiceLease(raw.activeExperiment);
  const rawJournal = Array.isArray(raw.experimentJournal) ? raw.experimentJournal : [];
  const experimentJournal = rawJournal.map(normalizeServiceLease).filter((item): item is AgentServiceExperimentLease => Boolean(item));
  const droppedLeases = rawJournal.length - experimentJournal.length + (raw.activeExperiment && !activeExperiment ? 1 : 0);
  const validProtocol = raw.serviceJournal === 'EVO_AGENT_SERVICE_JOURNAL_V1' || raw.serviceJournal === 'EVO_AGENT_SERVICE_JOURNAL_V2';
  const serviceJournalError = [typeof raw.serviceJournalError === 'string' ? raw.serviceJournalError : null, droppedLeases ? `SERVICE_JOURNAL_RECORD_DROPPED: ${droppedLeases} registro(s) malformados; reconciliación bloqueada.` : null].filter(Boolean).join(' · ') || null;

  return {
    category: 'services',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.sequence,
    error: serviceJournalError,
    count,
    experimentAllowlist: Array.isArray(raw.experimentAllowlist) ? [...raw.experimentAllowlist] : [],
    activeExperiment,
    experimentJournal,
    serviceJournal: droppedLeases ? 'UNVERIFIED' : validProtocol || raw.serviceJournal === 'UNVERIFIED' ? raw.serviceJournal! : null,
    serviceJournalError,
    items,
    fields: collectNestedFields(count, items),
  };
}

function buildTelemetryFieldsRecord(
  cpu: TelemetryCategorySnapshot['cpu'],
  memory: TelemetryCategorySnapshot['memory'],
  disk: TelemetryCategorySnapshot['disk'],
  temperatures: TelemetryCategorySnapshot['temperatures'],
  agent: TelemetryCategorySnapshot['agent']
): Record<string, UniversalDataField> {
  const fields: Record<string, UniversalDataField> = {};
  const addGroup = (obj: Record<string, any>) => {
    for (const val of Object.values(obj)) {
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item && typeof item === 'object' && 'id' in item) {
            fields[item.id] = item;
          }
        }
      } else if (val && typeof val === 'object' && 'id' in val && 'provenance' in val) {
        fields[val.id] = val;
      }
    }
  };
  addGroup(cpu);
  addGroup(memory);
  addGroup(disk);
  addGroup(temperatures);
  addGroup(agent);
  return fields;
}
