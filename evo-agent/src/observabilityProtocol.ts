/** Shared browser/agent contract. No Node imports, credentials or simulated data. */
export const EOE_SCHEMA_VERSION = '1.0' as const;
export const EOE_AGENT_VERSION = '1.3.0';
export const EOE_LIMITS = { minIntervalMs: 1000, maxIntervalMs: 10000, defaultIntervalMs: 2000, gamingIntervalMs: 5000, maxFrames: 300, maxBytes: 8 * 1024 * 1024, retentionMs: 15 * 60 * 1000, maxReadings: 512 } as const;
export type MetricUnit = '%' | 'bytes' | 'bytes/s' | 'ms';
export type SampleValidity = 'VALID' | 'UNKNOWN' | 'ERROR' | 'WARMUP';
export type TelemetryProvenance = 'MEASURED' | 'AGENT_REPORTED' | 'DERIVED' | 'UNKNOWN';
export interface TelemetrySample {
  sessionId: string;
  metricId: string;
  timestampUtc: string;
  value: number | null;
  unit: MetricUnit;
  source: string;
  sampleIntervalMs: number;
  validity: SampleValidity;
  /** Declared origin; consumers still verify source and derivation evidence. */
  provenance?: TelemetryProvenance;
  captureError: string | null;
  lost: boolean;
  late: boolean;
  agentVersion: string;
  schemaVersion: typeof EOE_SCHEMA_VERSION;
  counterEvidence?: { startTicks: string; endTicks: string; startBase: string; endBase: string; frequencyHz: string };
  derivationEvidence?: DerivationEvidence;
}
export interface ResourceProcess { pid: number; name: string; cpuPercent: number | null; workingSetBytes: number | null }
export interface ObservabilityFrame {
  schemaVersion: typeof EOE_SCHEMA_VERSION;
  agentVersion: string;
  sessionId: string;
  sequence: number;
  timestampUtc: string;
  platform: string;
  samples: TelemetrySample[];
  processes: ResourceProcess[];
  /** Total CIM process instances; `processes` is only the bounded top-CPU/top-RAM union. */
  processTotalCount?: number | null;
  processSelection?: 'TOP_CPU_RAM_UNION';
  processError: string | null;
}
export const METRICS: Record<string, { label: string; unit: MetricUnit; source: string }> = {
  'cpu.total': { label: 'CPU total', unit: '%', source: 'node:os.cpus/windows-times-delta' },
  'memory.physical': { label: 'Memoria física', unit: 'bytes', source: 'node:os.totalmem' },
  'memory.available': { label: 'Memoria disponible', unit: 'bytes', source: 'node:os.freemem' },
  'memory.used': { label: 'Memoria utilizada', unit: 'bytes', source: 'node:os.totalmem-freemem' },
  'memory.pressure': { label: 'Ocupación física (no PSI)', unit: '%', source: 'derived:physical-used/total' },
  'memory.committed': { label: 'Memoria comprometida', unit: 'bytes', source: 'cim:Win32_PerfFormattedData_PerfOS_Memory.CommittedBytes' },
  'memory.commitLimit': { label: 'Límite de compromiso', unit: 'bytes', source: 'cim:Win32_PerfFormattedData_PerfOS_Memory.CommitLimit' },
  'disk.activity': { label: 'Actividad de disco agregada', unit: '%', source: 'cim:Win32_PerfFormattedData_PerfDisk_PhysicalDisk.PercentIdleTime' },
  'disk.read': { label: 'Lectura de disco', unit: 'bytes/s', source: 'cim:Win32_PerfFormattedData_PerfDisk_PhysicalDisk.DiskReadBytesPersec' },
  'disk.write': { label: 'Escritura de disco', unit: 'bytes/s', source: 'cim:Win32_PerfFormattedData_PerfDisk_PhysicalDisk.DiskWriteBytesPersec' },
  'disk.readLatency': { label: 'Latencia de lectura', unit: 'ms', source: 'cim:Win32_PerfRawData_PerfDisk_PhysicalDisk.AvgDisksecPerRead/delta-base/frequency' },
  'disk.writeLatency': { label: 'Latencia de escritura', unit: 'ms', source: 'cim:Win32_PerfRawData_PerfDisk_PhysicalDisk.AvgDisksecPerWrite/delta-base/frequency' },
  'network.receive': { label: 'Red recibida (suma de interfaces)', unit: 'bytes/s', source: 'cim:Win32_PerfFormattedData_Tcpip_NetworkInterface.BytesReceivedPersec' },
  'network.send': { label: 'Red enviada (suma de interfaces)', unit: 'bytes/s', source: 'cim:Win32_PerfFormattedData_Tcpip_NetworkInterface.BytesSentPersec' },
  'agent.cpu': { label: 'CPU del agente (100% = un hilo)', unit: '%', source: 'node:process.cpuUsage/monotonic-elapsed' },
  'agent.rss': { label: 'RAM residente del agente', unit: 'bytes', source: 'node:process.memoryUsage.rss' },
  'collector.duration': { label: 'Duración de consulta CIM', unit: 'ms', source: 'node:performance.now' },
  'collector.cpuTime': { label: 'CPU de consulta PowerShell', unit: 'ms', source: 'powershell:Get-Process.CurrentProcess.TotalProcessorTime' },
  'collector.rss': { label: 'RAM de consulta PowerShell (no pico)', unit: 'bytes', source: 'powershell:Get-Process.CurrentProcess.WorkingSet64' },
};
export function safeInterval(value: number): number {
  return Number.isFinite(value) ? Math.max(EOE_LIMITS.minIntervalMs, Math.min(EOE_LIMITS.maxIntervalMs, Math.round(value))) : EOE_LIMITS.defaultIntervalMs;
}

/** PERF_AVERAGE_TIMER: ((N1-N0)/frequency)/(B1-B0), seconds → ms.
 * No completed I/O is UNKNOWN; reset/unsafe counters are rejected. */
export function averageTimerMs(ticks: unknown, base: unknown, previousTicks: unknown, previousBase: unknown, frequency: unknown): number | null {
  try {
    if (![ticks, base, previousTicks, previousBase, frequency].every(v => typeof v === 'string' && /^\d{1,24}$/.test(v))) return null;
    const n = BigInt(String(ticks)) - BigInt(String(previousTicks));
    const b = BigInt(String(base)) - BigInt(String(previousBase));
    const f = BigInt(String(frequency));
    if (n < 0n || b <= 0n || f <= 0n || n > BigInt(Number.MAX_SAFE_INTEGER) || b > BigInt(Number.MAX_SAFE_INTEGER) || f > BigInt(Number.MAX_SAFE_INTEGER)) return null;
    const value = Number(n) / Number(f) / Number(b) * 1000;
    return Number.isFinite(value) && value >= 0 ? value : null;
  } catch { return null; }
}

export type DerivationMethod =
  | 'CPU_TIMES_DELTA'
  | 'PROCESS_CPU_DELTA'
  | 'MEMORY_USED'
  | 'MEMORY_PRESSURE'
  | 'DISK_ACTIVITY_FROM_IDLE'
  | 'NETWORK_INTERFACE_SUM';
export type DerivationInputUnit = MetricUnit | 'us';
export interface DerivationInput { id: string; value: number; unit: DerivationInputUnit }
export interface DerivationEvidence { method: DerivationMethod; inputs: DerivationInput[] }

export function derivationMethodForMetric(metricId: string): DerivationMethod | null {
  if (metricId === 'cpu.total' || /^cpu\.logical\.(0|[1-9]\d{0,2})$/.test(metricId)) return 'CPU_TIMES_DELTA';
  switch (metricId) {
    case 'agent.cpu': return 'PROCESS_CPU_DELTA';
    case 'memory.used': return 'MEMORY_USED';
    case 'memory.pressure': return 'MEMORY_PRESSURE';
    case 'disk.activity': return 'DISK_ACTIVITY_FROM_IDLE';
    case 'network.receive':
    case 'network.send': return 'NETWORK_INTERFACE_SUM';
    default: return null;
  }
}

export function isDerivedMetric(metricId: string): boolean {
  return derivationMethodForMetric(metricId) !== null || metricId === 'disk.readLatency' || metricId === 'disk.writeLatency';
}

export function metricProvenance(metricId: string): 'DERIVED' | 'MEASURED' | 'SYSTEM_REPORTED' {
  if (isDerivedMetric(metricId)) return 'DERIVED';
  if (metricId.startsWith('disk.') || metricId === 'collector.duration' || metricId === 'collector.cpuTime') return 'MEASURED';
  if (metricId === 'memory.committed' || metricId === 'memory.commitLimit' || metricId === 'collector.rss') return 'MEASURED';
  return 'SYSTEM_REPORTED';
}

function evidenceMap(evidence: unknown, method: DerivationMethod): Map<string, DerivationInput> | null {
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) return null;
  const candidate = evidence as DerivationEvidence;
  if (candidate.method !== method || !Array.isArray(candidate.inputs) || candidate.inputs.length < 1 || candidate.inputs.length > 64) return null;
  const map = new Map<string, DerivationInput>();
  for (const input of candidate.inputs) {
    if (!input || typeof input.id !== 'string' || !/^[A-Za-z0-9_.-]{1,96}$/.test(input.id) || map.has(input.id)) return null;
    if (typeof input.value !== 'number' || !Number.isFinite(input.value) || input.value < 0) return null;
    if (!['%', 'bytes', 'bytes/s', 'ms', 'us'].includes(input.unit)) return null;
    map.set(input.id, input);
  }
  return map;
}

function exactInputs(map: Map<string, DerivationInput>, spec: Record<string, DerivationInputUnit>): Map<string, number> | null {
  const keys = Object.keys(spec);
  if (map.size !== keys.length || keys.some(key => !map.has(key) || map.get(key)!.unit !== spec[key])) return null;
  return new Map(keys.map(key => [key, map.get(key)!.value]));
}

/** Recomputes an agent derivation from bounded, self-contained numeric evidence. */
export function recomputeMetricDerivation(metricId: string, evidence: unknown): number | null {
  const method = derivationMethodForMetric(metricId);
  if (!method) return null;
  const raw = evidenceMap(evidence, method);
  if (!raw) return null;
  if (method === 'NETWORK_INTERFACE_SUM') {
    const entries = [...raw.entries()];
    if (entries.some(([id, input], index) => id !== `interface.${index}` || input.unit !== 'bytes/s')) return null;
    const sum = entries.reduce((total, [, input]) => total + input.value, 0);
    return Number.isFinite(sum) ? sum : null;
  }
  if (method === 'CPU_TIMES_DELTA') {
    const m = exactInputs(raw, { startTotalMs: 'ms', endTotalMs: 'ms', startIdleMs: 'ms', endIdleMs: 'ms' });
    if (!m) return null;
    const total = m.get('endTotalMs')! - m.get('startTotalMs')!;
    const idle = m.get('endIdleMs')! - m.get('startIdleMs')!;
    return total > 0 && idle >= 0 && idle <= total ? (total - idle) / total * 100 : null;
  }
  if (method === 'PROCESS_CPU_DELTA') {
    const m = exactInputs(raw, { startUserUs: 'us', startSystemUs: 'us', endUserUs: 'us', endSystemUs: 'us', elapsedMs: 'ms' });
    if (!m) return null;
    const cpu = (m.get('endUserUs')! - m.get('startUserUs')!) + (m.get('endSystemUs')! - m.get('startSystemUs')!);
    const elapsed = m.get('elapsedMs')!;
    return cpu >= 0 && elapsed > 0 ? cpu / (elapsed * 1000) * 100 : null;
  }
  if (method === 'MEMORY_USED') {
    const m = exactInputs(raw, { totalBytes: 'bytes', availableBytes: 'bytes' });
    if (!m) return null;
    const total = m.get('totalBytes')!, available = m.get('availableBytes')!;
    return total > 0 && available <= total ? total - available : null;
  }
  if (method === 'MEMORY_PRESSURE') {
    const m = exactInputs(raw, { totalBytes: 'bytes', usedBytes: 'bytes' });
    if (!m) return null;
    const total = m.get('totalBytes')!, used = m.get('usedBytes')!;
    return total > 0 && used <= total ? used / total * 100 : null;
  }
  const m = exactInputs(raw, { idlePercent: '%' });
  if (!m) return null;
  const idle = m.get('idlePercent')!;
  return idle <= 100 ? 100 - idle : null;
}

export function derivationMatchesSample(sample: Pick<TelemetrySample, 'metricId' | 'value' | 'sampleIntervalMs' | 'derivationEvidence'>): { valid: boolean; recomputed: number | null } {
  if (!derivationMethodForMetric(sample.metricId)) return { valid: true, recomputed: null };
  if (sample.value === null || !Number.isFinite(sample.value)) return { valid: true, recomputed: null };
  const recomputed = recomputeMetricDerivation(sample.metricId, sample.derivationEvidence);
  if (recomputed === null || Math.abs(recomputed - sample.value) > Math.max(1e-9, Math.abs(recomputed) * 1e-6)) return { valid: false, recomputed };
  if (sample.metricId === 'agent.cpu') {
    const elapsed = (sample.derivationEvidence?.inputs || []).find(input => input.id === 'elapsedMs')?.value;
    if (elapsed === undefined || Math.abs(elapsed - sample.sampleIntervalMs) > 1) return { valid: false, recomputed };
  }
  return { valid: true, recomputed };
}
