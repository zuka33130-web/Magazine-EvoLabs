// ============================================================================
// EVO DATA CORE V1 — LIVE TELEMETRY, PROCESSES, NETWORK & SERVICES NORMALIZER
// Reuses observabilityProtocol contracts and normalizes agent payloads into
// UniversalDataField records. Zero invented numbers, zero null-to-zero coercion.
// ============================================================================

import {
  EOE_SCHEMA_VERSION,
  METRICS,
  averageTimerMs,
  type ObservabilityFrame,
} from '../../../evo-agent/src/observabilityProtocol';
import type {
  AgentLiveTelemetry,
  AgentServicesResponse,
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

export interface TelemetryNormalizationContext {
  sessionId: string;
  sequence: number;
  expectedIntervalMs?: number;
  nowMs?: number;
  hardwareSnapshot?: HardwareCategorySnapshot | null;
}

const isValidUtcIso = (val: unknown): val is string =>
  typeof val === 'string' && /Z$/.test(val) && Number.isFinite(Date.parse(val));

function inferMetricProvenance(metricId: string, rawSource: string): DataProvenance {
  if (rawSource.startsWith('derived:') || metricId === 'memory.used' || metricId.includes('Latency')) {
    return 'CALCULATED';
  }
  if (
    metricId.startsWith('disk.') ||
    metricId.startsWith('network.') ||
    metricId === 'cpu.total' ||
    metricId.startsWith('cpu.logical.') ||
    metricId === 'agent.cpu' ||
    metricId === 'collector.duration' ||
    metricId === 'memory.committed' ||
    metricId === 'memory.commitLimit'
  ) {
    return 'MEASURED';
  }
  return 'SYSTEM_REPORTED';
}

function mapSampleToField(
  sample: any,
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
      ? {
          label: `CPU lógico ${metricId.split('.').at(-1)}`,
          unit: '%' as const,
          source: 'node:os.cpus/windows-logical-times-delta',
        }
      : null);

  const unit = definition?.unit || sample?.unit || '%';
  const capturedAtUtc = isValidUtcIso(sample?.timestampUtc)
    ? new Date(sample.timestampUtc).toISOString()
    : new Date(frameStampMs).toISOString();

  if (!definition) {
    return createUnknownField<number>(metricId, String(unit), 'UNREGISTERED_METRIC', {
      source: 'UNKNOWN',
      capturedAtUtc,
      validity: 'ERROR',
      category,
      sequence: ctx.sequence,
      sessionId: ctx.sessionId,
    });
  }

  const stale = receivedAtMs - frameStampMs > Math.max(10000, expectedIntervalMs * 3);
  let error: string | null =
    typeof sample?.captureError === 'string' && sample.captureError.trim()
      ? sample.captureError.slice(0, 240)
      : null;

  if (sample?.unit !== definition.unit) {
    error = 'UNIT_MISMATCH';
  } else if (sample?.source !== definition.source) {
    error = 'UNVERIFIED_SOURCE';
  }

  const finite =
    typeof sample?.value === 'number' &&
    Number.isFinite(sample.value) &&
    sample.value >= 0 &&
    (definition.unit !== '%' || metricId === 'agent.cpu' || sample.value <= 100);

  if (sample?.value !== null && sample?.value !== undefined && !finite) {
    error = 'INVALID_METRIC_VALUE';
  }

  let evidence = undefined;
  if (['disk.readLatency', 'disk.writeLatency'].includes(metricId) && sample?.value !== null && finite) {
    const e = sample?.counterEvidence;
    if (
      e &&
      ['startTicks', 'endTicks', 'startBase', 'endBase', 'frequencyHz'].every(
        (k) => typeof e[k] === 'string' && /^\d{1,24}$/.test(e[k])
      )
    ) {
      const recomputed = averageTimerMs(
        e.endTicks,
        e.endBase,
        e.startTicks,
        e.startBase,
        e.frequencyHz
      );
      if (
        recomputed !== null &&
        Math.abs(recomputed - sample.value) <= Math.max(1e-9, Math.abs(recomputed) * 1e-6)
      ) {
        evidence = {
          startTicks: e.startTicks,
          endTicks: e.endTicks,
          startBase: e.startBase,
          endBase: e.endBase,
          frequencyHz: e.frequencyHz,
        };
      } else {
        error = 'LATENCY_EVIDENCE_MISMATCH';
      }
    } else {
      error = 'LATENCY_EVIDENCE_MISSING';
    }
  }

  if (stale) {
    error = 'STALE_CAPTURE';
  }

  const valid = sample?.validity === 'VALID' && finite && !error && sample?.lost !== true;
  if (!valid) {
    const validity: DataValidity = stale
      ? 'STALE'
      : sample?.validity === 'WARMUP'
      ? 'WARMUP'
      : error
      ? 'ERROR'
      : 'UNKNOWN';

    return createUnknownField<number>(
      metricId,
      definition.unit,
      error || 'COUNTER_UNAVAILABLE',
      {
        source: error === 'UNVERIFIED_SOURCE' ? 'UNKNOWN' : definition.source,
        capturedAtUtc,
        validity,
        category,
        sequence: ctx.sequence,
        sessionId: ctx.sessionId,
      }
    );
  }

  return createDataField<number>({
    id: metricId,
    value: sample.value,
    unit: definition.unit,
    source: definition.source,
    provenance: inferMetricProvenance(metricId, definition.source),
    capturedAtUtc,
    validity: 'VALID',
    errorMessage: null,
    category,
    sequence: ctx.sequence,
    sessionId: ctx.sessionId,
    counterEvidence: evidence,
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
    ...opts,
    category: 'processes',
  });
  const totalCountField = createUnknownField<number>('processes.totalCount', 'count', error, {
    ...opts,
    category: 'processes',
  });
  const processes: ProcessCategorySnapshot = {
    category: 'processes',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.sequence,
    error,
    count: processesCount,
    selectedCount: processesCount,
    totalCount: totalCountField,
    selection: 'TOP_CPU_RAM_UNION',
    items: [],
    fields: { [processesCount.id]: processesCount, [totalCountField.id]: totalCountField },
  };

  const recv = createUnknownField<number>('network.receive', 'bytes/s', error, {
    ...opts,
    category: 'network',
  });
  const send = createUnknownField<number>('network.send', 'bytes/s', error, {
    ...opts,
    category: 'network',
  });
  const adaptersCount = createUnknownField<number>('network.adaptersCount', 'count', error, {
    ...opts,
    category: 'network',
  });

  const network: NetworkCategorySnapshot = {
    category: 'network',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.sequence,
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

  if (!frame || frame.schemaVersion !== EOE_SCHEMA_VERSION) {
    return createUnavailableTelemetryBundle(
      'AGENT_UPDATE_REQUIRED: esquema EOE 1.0 ausente o incompatible.',
      ctx,
      'ERROR'
    );
  }

  if (frame.platform !== 'win32') {
    return createUnavailableTelemetryBundle(
      'PLATFORM_UNSUPPORTED (PLATFORM_NOT_SUPPORTED): la captura del PC requiere Windows nativo.',
      ctx,
      'UNAVAILABLE'
    );
  }

  if (!isValidUtcIso(frame.timestampUtc)) {
    return createUnavailableTelemetryBundle(
      'INVALID_FRAME_TIMESTAMP',
      ctx,
      'ERROR'
    );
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
  const stale = nowMs - stampMs > Math.max(10000, expectedIntervalMs * 3);

  const sampleFields = new Map<string, UniversalDataField<number>>();
  const logicalCoresPercent: UniversalDataField<number>[] = [];

  if (Array.isArray(frame.samples)) {
    for (const s of frame.samples) {
      if (!s || typeof s.metricId !== 'string') continue;
      if (sampleFields.has(s.metricId)) continue;
      const category: DataCategory = s.metricId.startsWith('network.') ? 'network' : 'telemetry';
      const field = mapSampleToField(s, stampMs, nowMs, expectedIntervalMs, ctx, category);
      sampleFields.set(s.metricId, field);
      if (/^cpu\.logical\.(0|[1-9]\d{0,2})$/.test(s.metricId)) {
        logicalCoresPercent.push(field);
      }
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
        sequence: ctx.sequence,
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
          category: 'telemetry',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<number>('cpu.clockSpeedMhz', 'MHz', stale ? 'STALE_CAPTURE' : 'CPU_CLOCK_UNAVAILABLE', {
          source: 'node:os.cpus',
          capturedAtUtc,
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
            category: 'telemetry',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          })
        : createUnknownField<number>('agent.heapUsed', 'bytes', stale ? 'STALE_CAPTURE' : 'AGENT_HEAP_UNAVAILABLE', {
            source: 'node:process.memoryUsage',
            capturedAtUtc,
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
            category: 'telemetry',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          })
        : createUnknownField<number>('agent.uptimeSeconds', 's', stale ? 'STALE_CAPTURE' : 'AGENT_UPTIME_UNAVAILABLE', {
            source: 'node:process.uptime',
            capturedAtUtc,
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

  const telemetry: TelemetryCategorySnapshot = {
    category: 'telemetry',
    capturedAtUtc,
    receivedAtUtc,
    sessionId: ctx.sessionId,
    agentSessionId: frame.sessionId || 'UNKNOWN',
    sequence: ctx.sequence,
    isSamplingActive: Boolean(rawInput?.isSamplingActive),
    error: stale ? 'STALE_CAPTURE' : null,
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
  const processItems: NormalizedProcessEntry[] = rawProcesses
    .filter((p) => Number.isInteger(p?.pid) && p.pid > 0 && typeof p?.name === 'string')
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
              category: 'processes',
              sequence: ctx.sequence,
              sessionId: ctx.sessionId,
            })
          : createUnknownField<number>(`processes.${p.pid}.cpuPercent`, '%', 'PROCESS_CPU_UNAVAILABLE', {
              source: 'cim:Win32_PerfFormattedData_PerfProc_Process',
              capturedAtUtc,
              category: 'processes',
              sequence: ctx.sequence,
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
              category: 'processes',
              sequence: ctx.sequence,
              sessionId: ctx.sessionId,
            })
          : createUnknownField<number>(`processes.${p.pid}.workingSetBytes`, 'bytes', 'PROCESS_RAM_UNAVAILABLE', {
              source: 'cim:Win32_PerfFormattedData_PerfProc_Process',
              capturedAtUtc,
              category: 'processes',
              sequence: ctx.sequence,
              sessionId: ctx.sessionId,
            }),
    }));

  const processError = stale
    ? 'STALE_CAPTURE'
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
          category: 'processes',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<number>('processes.selectedCount', 'count', processError, {
          source: 'cim:Win32_PerfFormattedData_PerfProc_Process',
          capturedAtUtc,
          validity: stale ? 'STALE' : 'UNKNOWN',
          category: 'processes',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        });

  const rawTotal = frame.processTotalCount;
  const totalCountField = !processError && typeof rawTotal === 'number' && Number.isInteger(rawTotal) && rawTotal >= 0
    ? createDataField<number>({
        id: 'processes.totalCount', value: rawTotal, unit: 'count',
        source: 'cim:Win32_PerfFormattedData_PerfOS_System.Processes',
        provenance: 'SYSTEM_REPORTED', capturedAtUtc, category: 'processes', sequence: ctx.sequence, sessionId: ctx.sessionId,
      })
    : createUnknownField<number>('processes.totalCount', 'count', processError || 'PROCESS_TOTAL_COUNT_NOT_REPORTED', {
        source: 'cim:Win32_PerfFormattedData_PerfOS_System.Processes', capturedAtUtc, category: 'processes', sequence: ctx.sequence, sessionId: ctx.sessionId,
      });

  const processes: ProcessCategorySnapshot = {
    category: 'processes',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.sequence,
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
      sequence: ctx.sequence,
      sessionId: ctx.sessionId,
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
        sequence: ctx.sequence,
        sessionId: ctx.sessionId,
      }
    : createUnknownField<number>('network.adaptersCount', 'count', 'NETWORK_ADAPTER_INVENTORY_NOT_LOADED', {
        source: 'cim:Win32_NetworkAdapter', capturedAtUtc, category: 'network', sequence: ctx.sequence, sessionId: ctx.sessionId,
      });

  const networkError = recvField.errorMessage || sendField.errorMessage || null;
  const network: NetworkCategorySnapshot = {
    category: 'network', capturedAtUtc, sessionId: ctx.sessionId, sequence: ctx.sequence,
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
    items: [],
    fields: { [count.id]: count },
  };
}

export function normalizeServicesPayload(
  raw: AgentServicesResponse | null,
  ctx: TelemetryNormalizationContext
): ServicesCategorySnapshot {
  if (!raw || !Array.isArray(raw.services)) {
    return createUnavailableServicesSnapshot('SERVICES_UNAVAILABLE', ctx, 'UNAVAILABLE');
  }

  const capturedAtUtc = isValidUtcIso(raw.timestamp)
    ? new Date(raw.timestamp).toISOString()
    : new Date(ctx.nowMs ?? Date.now()).toISOString();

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
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<string>(`services.${svc.name}.state`, 'text', 'SERVICE_STATE_UNKNOWN', {
          source: 'cim:Win32_Service',
          capturedAtUtc,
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
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<string>(`services.${svc.name}.startMode`, 'text', 'SERVICE_START_MODE_UNKNOWN', {
          source: 'cim:Win32_Service',
          capturedAtUtc,
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        }),
    processId:
      typeof svc.processId === 'number' && Number.isFinite(svc.processId) && svc.processId >= 0
        ? createDataField<number>({
            id: `services.${svc.name}.processId`,
            value: svc.processId,
            unit: 'pid',
            source: 'cim:Win32_Service.ProcessId',
            provenance: 'SYSTEM_REPORTED',
            capturedAtUtc,
            category: 'services',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          })
        : createUnknownField<number>(`services.${svc.name}.processId`, 'pid', 'SERVICE_PID_UNKNOWN', {
            source: 'cim:Win32_Service',
            capturedAtUtc,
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
          category: 'services',
          sequence: ctx.sequence,
          sessionId: ctx.sessionId,
        })
      : createUnknownField<string>(`services.${svc.name}.startName`, 'text', 'SERVICE_ACCOUNT_UNKNOWN', {
          source: 'cim:Win32_Service',
          capturedAtUtc,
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
            source: 'cim:Win32_Process.WorkingSetSize',
            provenance: 'SYSTEM_REPORTED',
            capturedAtUtc,
            category: 'services',
            sequence: ctx.sequence,
            sessionId: ctx.sessionId,
          })
        : createUnknownField<number>(`services.${svc.name}.workingSetMb`, 'MB', 'SERVICE_WORKING_SET_UNKNOWN', {
            source: 'cim:Win32_Process',
            capturedAtUtc,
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
    category: 'services',
    sequence: ctx.sequence,
    sessionId: ctx.sessionId,
  });

  return {
    category: 'services',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.sequence,
    error: null,
    count,
    experimentAllowlist: Array.isArray(raw.experimentAllowlist) ? [...raw.experimentAllowlist] : [],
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
