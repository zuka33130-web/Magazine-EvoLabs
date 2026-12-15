import type { SystemSnapshot } from '../evoDataCore/types/system.types';
import type { ServicesCategorySnapshot } from '../evoDataCore/types/process.types';
import type { DataProvenance, DataValidity, UniversalDataField } from '../evoDataCore/types/provenance.types';
import type { AgentServiceExperimentOptions, AgentServiceExperimentResponse } from '../components/evoLabCore/services/evoAgentClient';
import {
  createClientTransactionId, findNormalizedService,
  type ServiceTransactionJournal, type ServiceTransactionOwner, type ServiceTransactionRecord,
} from './serviceTransactionJournal';

export const EVIDENCE_LIMITS = {
  maxObservations: 180,
  minDiagnosticSamples: 5,
  minDiagnosticSpanMs: 10_000,
  minExperimentValidSamples: 5,
  maxExperimentWindowMs: 60_000,
} as const;

export type LiveMetricId =
  | 'cpu.total' | 'memory.pressure' | 'memory.commitRatio'
  | 'disk.activity' | 'disk.readLatency' | 'disk.writeLatency'
  | 'network.receive' | 'network.send' | 'collector.duration' | 'agent.cpu';

export interface EvidenceValue {
  value: number | null;
  unit: string;
  provenance: DataProvenance;
  validity: DataValidity;
  source: string;
  error: string | null;
}

export interface EvidenceProcess {
  pid: number;
  name: string;
  cpuPercent: number | null;
  workingSetBytes: number | null;
}

export interface LiveObservation {
  capturedAtUtc: string;
  receivedAtMs: number;
  sequence: number;
  sessionId: string;
  intervalMs: number;
  metrics: Record<LiveMetricId, EvidenceValue>;
  processes: EvidenceProcess[];
  selectedProcessCount: number | null;
  totalProcessCount: number | null;
  captureError: string | null;
}

export interface EvidenceStats {
  count: number;
  missing: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  p50: number | null;
  p95: number | null;
}

function evidence(field: UniversalDataField<number> | undefined, fallbackUnit: string): EvidenceValue {
  return {
    value: field?.value ?? null,
    unit: field?.unit || fallbackUnit,
    provenance: field?.provenance || 'UNKNOWN',
    validity: field?.validity || 'UNKNOWN',
    source: field?.source || 'UNKNOWN',
    error: field?.errorMessage || null,
  };
}

function calculatedRatio(committed: UniversalDataField<number>, limit: UniversalDataField<number>): EvidenceValue {
  if (committed.value === null || limit.value === null || limit.value <= 0 || committed.validity !== 'VALID' || limit.validity !== 'VALID') {
    return { value: null, unit: '%', provenance: 'UNKNOWN', validity: 'UNKNOWN', source: 'derived:committed/limit', error: 'COMMIT_RATIO_INPUT_UNKNOWN' };
  }
  return { value: committed.value / limit.value * 100, unit: '%', provenance: 'CALCULATED', validity: 'VALID', source: 'derived:memory.committed/memory.commitLimit', error: null };
}

export function observationFromSnapshot(snapshot: SystemSnapshot, intervalMs: number, receivedAtMs = Date.now()): LiveObservation | null {
  const telemetry = snapshot.telemetry;
  if (!telemetry) return null;
  const network = snapshot.network;
  const processes = snapshot.processes;
  return {
    capturedAtUtc: telemetry.capturedAtUtc,
    receivedAtMs,
    sequence: telemetry.sequence,
    sessionId: telemetry.sessionId,
    intervalMs,
    metrics: {
      'cpu.total': evidence(telemetry.cpu.totalPercent, '%'),
      'memory.pressure': evidence(telemetry.memory.pressurePercent, '%'),
      'memory.commitRatio': calculatedRatio(telemetry.memory.committedBytes, telemetry.memory.commitLimitBytes),
      'disk.activity': evidence(telemetry.disk.activityPercent, '%'),
      'disk.readLatency': evidence(telemetry.disk.readLatencyMs, 'ms'),
      'disk.writeLatency': evidence(telemetry.disk.writeLatencyMs, 'ms'),
      'network.receive': evidence(network?.receiveBytesPerSec, 'bytes/s'),
      'network.send': evidence(network?.sendBytesPerSec, 'bytes/s'),
      'collector.duration': evidence(telemetry.agent.collectorDurationMs, 'ms'),
      'agent.cpu': evidence(telemetry.agent.cpuPercent, '%'),
    },
    processes: (processes?.items ?? []).map(item => ({
      pid: item.pid,
      name: item.name,
      cpuPercent: item.cpuPercent.validity === 'VALID' ? item.cpuPercent.value : null,
      workingSetBytes: item.workingSetBytes.validity === 'VALID' ? item.workingSetBytes.value : null,
    })),
    selectedProcessCount: processes?.selectedCount.validity === 'VALID' ? processes.selectedCount.value : null,
    totalProcessCount: processes?.totalCount.validity === 'VALID' ? processes.totalCount.value : null,
    captureError: telemetry.error,
  };
}

export function validNumbers(observations: LiveObservation[], metricId: LiveMetricId): number[] {
  const values: number[] = [];
  for (const observation of observations) {
    const metric = observation.metrics[metricId];
    if (metric.value !== null && Number.isFinite(metric.value) && metric.value >= 0 && metric.validity === 'VALID' && metric.provenance !== 'UNKNOWN' && metric.provenance !== 'SIMULATED') {
      values.push(metric.value);
    }
  }
  return values;
}

function percentile(sorted: number[], ratio: number): number | null {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * ratio) - 1))];
}

export function metricStats(observations: LiveObservation[], metricId: LiveMetricId): EvidenceStats {
  const values = validNumbers(observations, metricId);
  const sorted = [...values].sort((a, b) => a - b);
  return {
    count: values.length,
    missing: Math.max(0, observations.length - values.length),
    min: sorted[0] ?? null,
    max: sorted.at(-1) ?? null,
    mean: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
    p50: percentile(sorted, 0.5),
    p95: percentile(sorted, 0.95),
  };
}

export interface GapEvidence {
  fromUtc: string;
  toUtc: string;
  elapsedMs: number;
  missingSequences: number | null;
}

export function captureGaps(observations: LiveObservation[]): GapEvidence[] {
  const gaps: GapEvidence[] = [];
  for (let index = 1; index < observations.length; index++) {
    const previous = observations[index - 1];
    const current = observations[index];
    const elapsedMs = Date.parse(current.capturedAtUtc) - Date.parse(previous.capturedAtUtc);
    const expectedMs = Math.max(previous.intervalMs, current.intervalMs);
    const sequenceDelta = current.sessionId === previous.sessionId ? current.sequence - previous.sequence : null;
    if (elapsedMs > expectedMs * 1.8 || (sequenceDelta !== null && sequenceDelta > 1)) {
      gaps.push({
        fromUtc: previous.capturedAtUtc,
        toUtc: current.capturedAtUtc,
        elapsedMs: Number.isFinite(elapsedMs) ? elapsedMs : 0,
        missingSequences: sequenceDelta !== null && sequenceDelta > 1 ? sequenceDelta - 1 : null,
      });
    }
  }
  return gaps;
}

export interface DiagnosticFinding {
  id: string;
  level: 'INFO' | 'ATTENTION' | 'INSUFFICIENT_EVIDENCE';
  title: string;
  observation: string;
  rule: string;
  interpretation: string;
  doesNotProve: string;
  nextCheck: string;
  evidenceUtc: { from: string | null; to: string | null };
}

function round(value: number): number { return Math.round(value * 100) / 100; }
function sustainedRatio(observations: LiveObservation[], metricId: LiveMetricId, threshold: number): { ratio: number; count: number } {
  const values = validNumbers(observations, metricId);
  return { ratio: values.length ? values.filter(value => value >= threshold).length / values.length : 0, count: values.length };
}

export function diagnoseObservations(observations: LiveObservation[], workload = ''): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = [];
  if (!observations.length) return [{
    id: 'no-capture', level: 'INSUFFICIENT_EVIDENCE', title: 'Sin ventana temporal capturada',
    observation: 'Todavía no hay observaciones DataCore en esta sesión.', rule: 'Se requieren al menos 5 muestras válidas y 10 segundos.',
    interpretation: 'No se emite diagnóstico sobre un valor instantáneo.', doesNotProve: 'La ausencia de datos no significa que el equipo esté sano o fallando.',
    nextCheck: 'Iniciá LIVE y repetí una carga reproducible.', evidenceUtc: { from: null, to: null },
  }];
  const from = observations[0].capturedAtUtc;
  const to = observations.at(-1)!.capturedAtUtc;
  const evidenceUtc = { from, to };
  const spanMs = Math.max(0, Date.parse(to) - Date.parse(from));
  const workloadLabel = workload.trim() ? ` Carga declarada: «${workload.trim().slice(0, 160)}».` : ' No se declaró una carga reproducible.';
  const gaps = captureGaps(observations);

  if (gaps.length) {
    findings.push({
      id: 'capture-gaps', level: 'ATTENTION', title: 'La serie contiene huecos de captura',
      observation: `${gaps.length} hueco(s); el mayor intervalo fue ${round(Math.max(...gaps.map(g => g.elapsedMs)) / 1000)} s.`,
      rule: 'Hueco cuando el tiempo supera 1,8× el intervalo esperado o falta una secuencia del agente.',
      interpretation: 'Los tramos se mantienen separados; no se interpolan datos ausentes.', doesNotProve: 'Un hueco del colector no demuestra un cuelgue del sistema.',
      nextCheck: 'Revisar duración CIM, pestaña oculta, suspensión y estado del agente antes de comparar ventanas.', evidenceUtc,
    });
  }

  const cpuStats = metricStats(observations, 'cpu.total');
  const enoughCpu = cpuStats.count >= EVIDENCE_LIMITS.minDiagnosticSamples && spanMs >= EVIDENCE_LIMITS.minDiagnosticSpanMs;
  if (!enoughCpu) {
    findings.push({
      id: 'insufficient-window', level: 'INSUFFICIENT_EVIDENCE', title: 'Ventana insuficiente para inferencias temporales',
      observation: `${cpuStats.count} muestras CPU válidas en ${round(spanMs / 1000)} s.`,
      rule: 'Mínimo: 5 muestras válidas y 10 s entre la primera y la última.', interpretation: 'Se conservan las observaciones, pero no se activan reglas de saturación.',
      doesNotProve: 'Un pico breve no identifica un limitador sostenido.', nextCheck: 'Extendé LIVE durante la misma carga.', evidenceUtc,
    });
    return findings;
  }

  const cpuHigh = sustainedRatio(observations, 'cpu.total', 90);
  if (cpuHigh.ratio >= 0.8) {
    const processScores = new Map<number, { name: string; hits: number; max: number }>();
    observations.forEach(observation => {
      const cpu = observation.metrics['cpu.total'];
      if (cpu.value === null || cpu.value < 90 || cpu.validity !== 'VALID') return;
      observation.processes.forEach(process => {
        if (process.cpuPercent === null) return;
        const current = processScores.get(process.pid) ?? { name: process.name, hits: 0, max: 0 };
        current.hits += 1; current.max = Math.max(current.max, process.cpuPercent!);
        processScores.set(process.pid, current);
      });
    });
    const candidates = [...processScores.entries()]
      .filter(([, value]) => value.hits >= 2)
      .sort((a, b) => b[1].hits - a[1].hits || b[1].max - a[1].max)
      .slice(0, 3)
      .map(([pid, value]) => `${value.name} (PID ${pid}, presente ${value.hits} veces, máx. ${round(value.max)}%)`);
    findings.push({
      id: 'cpu-sustained', level: 'ATTENTION', title: 'Ocupación alta de CPU sostenida en la ventana',
      observation: `${Math.round(cpuHigh.ratio * 100)}% de ${cpuHigh.count} muestras ≥90%; P50 ${round(cpuStats.p50!)}%, P95 ${round(cpuStats.p95!)}%.${workloadLabel}`,
      rule: 'Criterio de investigación: ≥80% de las muestras válidas por encima de 90%.',
      interpretation: candidates.length ? `Coinciden en la selección top CPU/RAM: ${candidates.join('; ')}.` : 'No hay un proceso repetido suficiente en la selección acotada para proponer un candidato.',
      doesNotProve: 'No demuestra falla, thermal throttling ni causalidad de un proceso; la lista no es el inventario completo y 100% por proceso equivale a un núcleo lógico.',
      nextCheck: 'Repetir la misma escena, observar CPU por núcleo, relojes y el proceso fuera de la unión top-5/top-5; contrastar con una carga control.', evidenceUtc,
    });
  }

  const ramHigh = sustainedRatio(observations, 'memory.pressure', 90);
  if (ramHigh.ratio >= 0.8) {
    const ram = metricStats(observations, 'memory.pressure');
    const commit = metricStats(observations, 'memory.commitRatio');
    findings.push({
      id: 'memory-occupancy', level: 'ATTENTION', title: 'Ocupación de memoria física alta',
      observation: `${Math.round(ramHigh.ratio * 100)}% de muestras ≥90%; P95 ${round(ram.p95!)}%. Commit/límite P95: ${commit.p95 === null ? 'UNKNOWN' : `${round(commit.p95)}%`}.`,
      rule: 'Criterio de investigación: ≥80% de muestras con ocupación física ≥90%.',
      interpretation: 'Conviene investigar working sets, caché standby y commit durante esta carga.',
      doesNotProve: 'Ocupación física no es PSI ni demuestra paginación o falta de capacidad; Windows usa memoria disponible para caché.',
      nextCheck: 'Medir hard faults/s, standby list, commit y estabilidad de frametime; comparar cerrando una carga conocida.', evidenceUtc,
    });
  }

  const diskHigh = sustainedRatio(observations, 'disk.activity', 90);
  const read = metricStats(observations, 'disk.readLatency');
  const write = metricStats(observations, 'disk.writeLatency');
  if (diskHigh.ratio >= 0.8 && ((read.p95 !== null && read.p95 >= 20) || (write.p95 !== null && write.p95 >= 20))) {
    findings.push({
      id: 'storage-coincidence', level: 'ATTENTION', title: 'Actividad y latencia de almacenamiento coinciden',
      observation: `${Math.round(diskHigh.ratio * 100)}% de muestras con actividad ≥90%; latencia P95 lectura ${read.p95 === null ? 'UNKNOWN' : `${round(read.p95)} ms`}, escritura ${write.p95 === null ? 'UNKNOWN' : `${round(write.p95)} ms`}.`,
      rule: 'Actividad ≥90% en ≥80% de muestras y alguna latencia P95 ≥20 ms (umbral heurístico de investigación).',
      interpretation: 'Existe coincidencia temporal entre cola/actividad agregada y esperas de E/S.',
      doesNotProve: 'No identifica el archivo, proceso, medio ni una falla física; _Total mezcla discos y el umbral depende de HDD/SSD/NVMe.',
      nextCheck: 'Desglosar por disco y proceso, identificar el modelo y repetir la misma operación de E/S.', evidenceUtc,
    });
  }

  const collector = metricStats(observations, 'collector.duration');
  const nominalInterval = observations.at(-1)!.intervalMs;
  if (collector.p95 !== null && collector.p95 > nominalInterval * 0.8) {
    findings.push({
      id: 'collector-budget', level: 'ATTENTION', title: 'La consulta CIM consume gran parte del intervalo',
      observation: `Duración CIM P95 ${round(collector.p95)} ms frente a intervalo objetivo ${nominalInterval} ms.`,
      rule: 'P95 de duración del colector >80% del intervalo configurado.',
      interpretation: 'La tasa efectiva puede ser menor a la seleccionada y la observación tiene costo no despreciable.',
      doesNotProve: 'No mide por sí sola el rendimiento de una aplicación ni atribuye la lentitud a un servicio.',
      nextCheck: 'Usar perfil ligero (5 s) y comprobar procesos PowerShell/CIM concurrentes.', evidenceUtc,
    });
  }

  if (!findings.some(finding => finding.id !== 'capture-gaps' && finding.level === 'ATTENTION')) {
    findings.push({
      id: 'no-rule-triggered', level: 'INFO', title: 'Ningún criterio de atención temporal activado',
      observation: `${cpuStats.count} muestras CPU válidas; CPU P95 ${round(cpuStats.p95!)}%.${workloadLabel}`,
      rule: 'Se evaluaron ocupación sostenida CPU/RAM, coincidencia de disco y presupuesto del colector.',
      interpretation: 'Las reglas explícitas no se activaron en esta ventana y con esta cobertura.',
      doesNotProve: 'NO certifica salud, ausencia de cuellos de botella, estabilidad de FPS ni estado térmico.',
      nextCheck: 'Probar la carga problemática concreta y ampliar cobertura térmica/GPU/frametime con sensores reales.', evidenceUtc,
    });
  }
  return findings;
}

export interface WindowSummary {
  fromUtc: string;
  toUtc: string;
  durationMs: number;
  sampleCount: number;
  gaps: number;
  metrics: Record<'cpu.total' | 'memory.pressure' | 'disk.activity' | 'network.receive' | 'network.send', EvidenceStats>;
}

export function summarizeWindow(observations: LiveObservation[]): WindowSummary | null {
  if (!observations.length) return null;
  const fromUtc = observations[0].capturedAtUtc;
  const toUtc = observations.at(-1)!.capturedAtUtc;
  return {
    fromUtc, toUtc,
    durationMs: Math.max(0, Date.parse(toUtc) - Date.parse(fromUtc)),
    sampleCount: observations.length,
    gaps: captureGaps(observations).length,
    metrics: {
      'cpu.total': metricStats(observations, 'cpu.total'),
      'memory.pressure': metricStats(observations, 'memory.pressure'),
      'disk.activity': metricStats(observations, 'disk.activity'),
      'network.receive': metricStats(observations, 'network.receive'),
      'network.send': metricStats(observations, 'network.send'),
    },
  };
}

export interface MetricComparison {
  metricId: keyof WindowSummary['metrics'];
  unit: string;
  beforeMean: number | null;
  afterMean: number | null;
  deltaAfterMinusBefore: number | null;
  relativePercent: number | null;
  validBefore: number;
  validAfter: number;
  noiseFloor: number;
  interpretation: 'INSUFFICIENT' | 'NO_DETECTABLE_DIFFERENCE' | 'OBSERVED_DIFFERENCE';
}

const COMPARISON_META: Record<MetricComparison['metricId'], { unit: string; noiseFloor: number }> = {
  'cpu.total': { unit: 'puntos porcentuales', noiseFloor: 2 },
  'memory.pressure': { unit: 'puntos porcentuales', noiseFloor: 1 },
  'disk.activity': { unit: 'puntos porcentuales', noiseFloor: 3 },
  'network.receive': { unit: 'bytes/s', noiseFloor: 4096 },
  'network.send': { unit: 'bytes/s', noiseFloor: 4096 },
};

export function compareWindows(before: WindowSummary | null, after: WindowSummary | null, stableWorkloadDeclared: boolean): { comparable: boolean; reasons: string[]; metrics: MetricComparison[] } {
  const reasons: string[] = [];
  if (!before || !after) return { comparable: false, reasons: ['Falta una de las ventanas BEFORE/AFTER.'], metrics: [] };
  if (!stableWorkloadDeclared) reasons.push('No se confirmó una carga de trabajo reproducible y estable.');
  if (before.gaps || after.gaps) reasons.push('Al menos una ventana contiene huecos de captura.');
  if (Math.abs(before.durationMs - after.durationMs) > 5000) reasons.push('Las ventanas difieren en más de 5 segundos.');
  const metrics = (Object.keys(COMPARISON_META) as MetricComparison['metricId'][]).map(metricId => {
    const a = before.metrics[metricId], b = after.metrics[metricId];
    const meta = COMPARISON_META[metricId];
    const enough = a.count >= EVIDENCE_LIMITS.minExperimentValidSamples && b.count >= EVIDENCE_LIMITS.minExperimentValidSamples && a.mean !== null && b.mean !== null;
    const delta = enough ? b.mean! - a.mean! : null;
    return {
      metricId, unit: meta.unit, noiseFloor: meta.noiseFloor, beforeMean: a.mean, afterMean: b.mean,
      deltaAfterMinusBefore: delta,
      relativePercent: delta !== null && a.mean !== 0 ? delta / a.mean! * 100 : null,
      validBefore: a.count, validAfter: b.count,
      interpretation: !enough ? 'INSUFFICIENT' as const : Math.abs(delta!) <= meta.noiseFloor ? 'NO_DETECTABLE_DIFFERENCE' as const : 'OBSERVED_DIFFERENCE' as const,
    };
  });
  const insufficient = metrics.filter(metric => metric.interpretation === 'INSUFFICIENT');
  if (insufficient.length === metrics.length) reasons.push('Ninguna métrica alcanza 5 observaciones válidas en ambas ventanas.');
  return { comparable: reasons.length === 0, reasons, metrics };
}

export type ExperimentPhase = 'IDLE' | 'VERIFYING' | 'BEFORE' | 'APPLYING' | 'AFTER' | 'ROLLING_BACK' | 'COMPLETE' | 'ERROR';
export interface ServiceExperimentReport {
  schemaVersion: 'EVO_SERVICE_AB_V1';
  serviceName: string;
  displayName: string;
  initialState: string;
  initialStartMode: string;
  action: 'STOP' | 'START';
  experimentId: string | null;
  autoRollbackAtUtc: string | null;
  startedAtUtc: string;
  endedAtUtc: string;
  workload: string;
  before: WindowSummary | null;
  after: WindowSummary | null;
  comparison: ReturnType<typeof compareWindows>;
  serviceWorkingSetMb: { initial: number | null; changed: number | null; restored: number | null };
  rollback: { attempted: boolean; verified: boolean; finalState: string; finalStartMode: string; method: string };
  status: 'COMPLETE' | 'ROLLED_BACK_AFTER_ERROR' | 'ROLLBACK_UNVERIFIED' | 'ABORTED_BEFORE_MUTATION';
  journal: {
    clientTransactionId: string;
    phase: ServiceTransactionRecord['phase'] | 'NOT_PREPARED';
    verification: ServiceTransactionRecord['terminalVerification'];
    lastError: string | null;
  };
  errors: string[];
}

export interface ExperimentOrchestratorDeps {
  captureWindow: (phase: 'BEFORE' | 'AFTER', durationMs: number, signal: AbortSignal) => Promise<LiveObservation[]>;
  apply: (serviceName: string, action: 'STOP' | 'START', options?: AgentServiceExperimentOptions) => Promise<AgentServiceExperimentResponse | null>;
  getServices: () => Promise<ServicesCategorySnapshot>;
  transactionJournal: ServiceTransactionJournal;
  transactionOwner?: ServiceTransactionOwner;
  onTransaction?: (record: ServiceTransactionRecord) => void;
  now?: () => number;
}

export const ALLOWED_AB_SERVICES = ['SysMain', 'WSearch', 'Spooler', 'DiagTrack'] as const;

function findService(snapshot: ServicesCategorySnapshot, serviceName: string) {
  return snapshot.items.find(item => item.name.toLowerCase() === serviceName.toLowerCase()) ?? null;
}

/** Real reversible A/B. The agent owns an independent rollback lease; this function
 * also restores in finally on abort/error and verifies CIM state + StartMode. */
export async function runServiceABExperiment(
  config: { serviceName: string; durationMs: number; intervalMs: number; workload: string; stableWorkloadDeclared: boolean },
  deps: ExperimentOrchestratorDeps,
  onPhase: (phase: ExperimentPhase, note?: string) => void,
  signal: AbortSignal
): Promise<ServiceExperimentReport> {
  const now = deps.now ?? Date.now;
  const startedAtUtc = new Date(now()).toISOString();
  const clientTransactionId = createClientTransactionId('ab');
  const errors: string[] = [];
  let before: WindowSummary | null = null, after: WindowSummary | null = null;
  let experimentId: string | null = null, autoRollbackAtUtc: string | null = null;
  let rollbackAttempted = false;
  let action: 'STOP' | 'START' = 'STOP';
  let initialState = 'UNKNOWN', initialStartMode = 'UNKNOWN', displayName = config.serviceName;
  let workingSet: ServiceExperimentReport['serviceWorkingSetMb'] = { initial: null, changed: null, restored: null };
  let primaryError: unknown = null;
  let transaction: ServiceTransactionRecord | null = null;
  let restoredSnapshot: ServicesCategorySnapshot | null = null;
  const journal = deps.transactionJournal;
  const syncTransaction = () => {
    transaction = journal.get(clientTransactionId);
    if (transaction) {
      experimentId = transaction.experimentId;
      autoRollbackAtUtc = transaction.autoRollbackAtUtc;
      deps.onTransaction?.(transaction);
    }
    return transaction;
  };

  try {
    if (!ALLOWED_AB_SERVICES.some(name => name.toLowerCase() === config.serviceName.toLowerCase())) throw new Error('SERVICE_NOT_ALLOWLISTED');
    if (!Number.isFinite(config.durationMs) || config.durationMs < 10_000 || config.durationMs > EVIDENCE_LIMITS.maxExperimentWindowMs) throw new Error('INVALID_EXPERIMENT_WINDOW');
    if (config.intervalMs < 1000 || config.intervalMs > 10_000) throw new Error('INVALID_EXPERIMENT_INTERVAL');
    if (!config.stableWorkloadDeclared || !config.workload.trim()) throw new Error('REPRODUCIBLE_WORKLOAD_REQUIRED');
    signal.throwIfAborted();
    onPhase('VERIFYING', 'Reconciliando journal previo antes de capturar A');
    const reconciliation = await journal.reconcile({ getServices: deps.getServices, apply: deps.apply });
    if (reconciliation.deferred.length) throw new Error('EXPERIMENT_ACTIVE_IN_OTHER_TAB');
    if (reconciliation.unverified.length) throw new Error('SERVICE_TRANSACTION_UNVERIFIED');
    const services = reconciliation.snapshot;
    if (services.error) throw new Error(services.error);
    const selected = findNormalizedService(services, config.serviceName);
    if (!selected || !selected.experimentAllowed) throw new Error('SERVICE_NOT_AVAILABLE_OR_ALLOWLISTED');
    initialState = selected.state.validity === 'VALID' ? selected.state.value ?? 'UNKNOWN' : 'UNKNOWN';
    initialStartMode = selected.startMode.validity === 'VALID' ? selected.startMode.value ?? 'UNKNOWN' : 'UNKNOWN';
    displayName = selected.displayName;
    workingSet.initial = selected.workingSetMb.validity === 'VALID' ? selected.workingSetMb.value : null;
    if (!/^(running|stopped)$/i.test(initialState)) throw new Error(`SERVICE_INITIAL_STATE_NOT_TESTABLE:${initialState}`);
    action = initialState.toLowerCase() === 'running' ? 'STOP' : 'START';
    onPhase('BEFORE', `Estado A: ${initialState}`);
    before = summarizeWindow(await deps.captureWindow('BEFORE', config.durationMs, signal));
    signal.throwIfAborted();
    onPhase('APPLYING', `${action} ${selected.name} · PREPARED → lease`);
    const started = await journal.start({
      serviceName: selected.name,
      action,
      owner: deps.transactionOwner ?? 'EVIDENCE_AB',
      leaseMs: Math.min(180_000, config.durationMs + 90_000),
      expectedInitialState: initialState,
      expectedInitialStartMode: initialStartMode,
      clientTransactionId,
    }, { getServices: deps.getServices, apply: deps.apply });
    transaction = started.record;
    deps.onTransaction?.(transaction);
    experimentId = transaction.experimentId;
    autoRollbackAtUtc = transaction.autoRollbackAtUtc;
    const changedService = started.response?.after ?? findNormalizedService(started.snapshot, selected.name);
    const changedState = changedService && 'state' in changedService
      ? (typeof changedService.state === 'string' ? changedService.state : changedService.state.value)
      : null;
    const changedWorkingSet = started.response?.after
      ? started.response.after.workingSetMb
      : findNormalizedService(started.snapshot, selected.name)?.workingSetMb.value ?? null;
    workingSet.changed = changedState?.toLowerCase() === 'stopped' ? 0 : changedWorkingSet;
    transaction = journal.markPhase(clientTransactionId, 'OBSERVING');
    deps.onTransaction?.(transaction);
    onPhase('AFTER', `Estado B: ${changedState || 'UNKNOWN'}${started.adoptedAfterUncertainApply ? ' · lease adoptado tras respuesta incierta' : ''}`);
    after = summarizeWindow(await deps.captureWindow('AFTER', config.durationMs, signal));
  } catch (error) {
    primaryError = error;
    errors.push(error instanceof Error ? error.message : String(error));
  } finally {
    try { syncTransaction(); }
    catch (error) { errors.push(`JOURNAL_READ: ${String(error)}`); }
    if (transaction) {
      rollbackAttempted = true;
      if (transaction.phase !== 'RESTORED') {
        onPhase('ROLLING_BACK');
        try {
          const restored = await journal.restore(transaction, { getServices: deps.getServices, apply: deps.apply });
          transaction = restored.record;
          restoredSnapshot = restored.snapshot;
          deps.onTransaction?.(transaction);
          const restoredService = findNormalizedService(restored.snapshot, config.serviceName);
          workingSet.restored = restoredService?.state.value?.toLowerCase() === 'stopped'
            ? 0
            : restored.response?.after?.workingSetMb ?? (restoredService?.workingSetMb.validity === 'VALID' ? restoredService.workingSetMb.value : null);
        } catch (error) {
          errors.push(`ROLLBACK_REQUEST: ${error instanceof Error ? error.message : String(error)}; el agente conserva/reintenta su temporizador automático.`);
          try { syncTransaction(); } catch { /* preserve original rollback error */ }
        }
      }
    }
  }

  let finalState = 'UNKNOWN', finalStartMode = 'UNKNOWN', rollbackVerified = false;
  if (rollbackAttempted) {
    try {
      const finalServices = restoredSnapshot ?? await deps.getServices();
      const finalService = findNormalizedService(finalServices, config.serviceName);
      finalState = finalService?.state.validity === 'VALID' ? finalService.state.value ?? 'UNKNOWN' : 'UNKNOWN';
      finalStartMode = finalService?.startMode.validity === 'VALID' ? finalService.startMode.value ?? 'UNKNOWN' : 'UNKNOWN';
      if (workingSet.restored === null && finalService) workingSet.restored = finalService.workingSetMb.validity === 'VALID' ? finalService.workingSetMb.value : null;
      rollbackVerified = transaction?.phase === 'RESTORED'
        && Boolean(transaction.terminalVerification)
        && !finalServices.activeExperiment
        && finalState.toLowerCase() === initialState.toLowerCase()
        && (initialStartMode === 'UNKNOWN' || finalStartMode === initialStartMode);
    } catch (error) { errors.push(`FINAL_VERIFICATION: ${String(error)}`); }
  } else if (!transaction) {
    // No PREPARED record exists: no mutation POST was issued, so no rollback is owed.
    // This includes allowlist/config failures where the initial state is still UNKNOWN.
    finalState = initialState;
    finalStartMode = initialStartMode;
    rollbackVerified = true;
  }
  const status: ServiceExperimentReport['status'] = !rollbackVerified
    ? 'ROLLBACK_UNVERIFIED'
    : primaryError
      ? (rollbackAttempted ? 'ROLLED_BACK_AFTER_ERROR' : 'ABORTED_BEFORE_MUTATION')
      : 'COMPLETE';
  onPhase(status === 'COMPLETE' ? 'COMPLETE' : 'ERROR', status);
  const method = transaction?.terminalVerification === 'AGENT_LEASE_AND_CIM'
    ? 'WRITE_AHEAD_JOURNAL + AGENT_LEASE + CIM_STATE + START_MODE_SI_CONOCIDO'
    : transaction?.terminalVerification === 'AGENT_JOURNAL_AND_CIM'
      ? 'AGENT_JOURNAL_RECONCILIATION + CIM_STATE + START_MODE_SI_CONOCIDO'
      : transaction?.terminalVerification === 'CIM_STATE_AND_START_MODE'
        ? 'UNCERTAIN_HTTP_RECONCILED_BY_CIM_STATE + START_MODE_SI_CONOCIDO'
        : rollbackAttempted
          ? 'ROLLBACK_UNVERIFIED_AGENT_TIMER_RETAINED'
          : 'NO_MUTATION_PREPARED';
  return {
    schemaVersion: 'EVO_SERVICE_AB_V1', serviceName: config.serviceName, displayName, initialState, initialStartMode,
    action, experimentId, autoRollbackAtUtc, startedAtUtc, endedAtUtc: new Date(now()).toISOString(), workload: config.workload.trim(),
    before, after, comparison: compareWindows(before, after, config.stableWorkloadDeclared), serviceWorkingSetMb: workingSet,
    rollback: { attempted: rollbackAttempted, verified: rollbackVerified, finalState, finalStartMode, method },
    journal: {
      clientTransactionId,
      phase: transaction?.phase ?? 'NOT_PREPARED',
      verification: transaction?.terminalVerification ?? null,
      lastError: transaction?.lastError ?? null,
    },
    status, errors,
  };
}
