import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AlertTriangle, ArrowLeft, CheckCircle2, Database, Download, FlaskConical, HelpCircle, Pause, Play, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { useEvoData } from '../../evoDataCore';
import type { UniversalDataField } from '../../evoDataCore/types/provenance.types';
import type { ServicesCategorySnapshot } from '../../evoDataCore/types/process.types';
import { useEvoAccess } from '../../auth/EvoAccessContext';
import { useTutorEvo } from '../tutor/TutorEvoContext';
import {
  ALLOWED_AB_SERVICES, EVIDENCE_LIMITS, captureGaps, compareWindows, diagnoseObservations,
  metricStats, observationFromSnapshot, runServiceABExperiment,
  type DiagnosticFinding, type EvidenceValue, type ExperimentPhase, type LiveMetricId,
  type LiveObservation, type ServiceExperimentReport,
} from '../../observability/evidenceLab';
import { getSharedServiceTransactionJournal, type ServiceTransactionAdapter } from '../../observability/serviceTransactionJournal';
import ServiceTransactionRecoveryPanel from '../../observability/ServiceTransactionRecoveryPanel';
import './observability.css';
import './evidenceLab.css';

type LabTab = 'A' | 'B' | 'C' | 'D';
const METRIC_LABELS: Record<LiveMetricId, string> = {
  'cpu.total': 'CPU total', 'memory.pressure': 'Ocupación RAM', 'memory.commitRatio': 'Commit / límite',
  'disk.activity': 'Actividad de disco', 'disk.readLatency': 'Latencia lectura', 'disk.writeLatency': 'Latencia escritura',
  'network.receive': 'Red recibida', 'network.send': 'Red enviada', 'collector.duration': 'Duración consulta CIM', 'agent.cpu': 'CPU del agente',
};
const REPORT_STORAGE_KEY = 'evo.evidence.serviceAb.v1';

function formatValue(value: number | null | undefined, unit = ''): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'UNKNOWN';
  if (unit === 'bytes' || unit === 'bytes/s') {
    const exponent = Math.min(3, Math.max(0, Math.floor(Math.log2(Math.max(value, 1)) / 10)));
    return `${(value / 1024 ** exponent).toLocaleString('es-AR', { maximumFractionDigits: 2 })} ${['B', 'KiB', 'MiB', 'GiB'][exponent]}${unit === 'bytes/s' ? '/s' : ''}`;
  }
  return `${value.toLocaleString('es-AR', { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`;
}
function fieldText(field: UniversalDataField | undefined): string {
  if (!field || field.value === null) return 'UNKNOWN';
  if (typeof field.value === 'boolean') return field.value ? 'Sí' : 'No';
  return `${String(field.value)}${field.unit && !['text', 'boolean'].includes(field.unit) ? ` ${field.unit}` : ''}`;
}
function FieldRow({ label, field }: { label: string; field?: UniversalDataField }) {
  return <div className="ev-field-row">
    <div><span>{label}</span><strong>{fieldText(field)}</strong></div>
    <div className="ev-field-meta"><span className={`ev-prov ev-${field?.provenance || 'UNKNOWN'}`}>{field?.provenance || 'UNKNOWN'}</span><span>{field?.validity || 'UNKNOWN'}</span></div>
    <small title={field?.source}>{field?.errorMessage || field?.source || 'Sin fuente'} · {field?.capturedAtUtc || 'sin UTC'}</small>
  </div>;
}
function MetricValue({ metric }: { metric: EvidenceValue }) {
  return <><strong>{formatValue(metric.value, metric.unit)}</strong><small>{metric.provenance} · {metric.validity}{metric.error ? ` · ${metric.error}` : ''}</small></>;
}

function LiveChart({ observations, metricId }: { observations: LiveObservation[]; metricId: LiveMetricId }) {
  const [cursor, setCursor] = useState<number | null>(null);
  const [windowSeconds, setWindowSeconds] = useState(60);
  const endMs = observations.length ? Date.parse(observations.at(-1)!.capturedAtUtc) : Date.now();
  const startMs = endMs - windowSeconds * 1000;
  const visible = observations.filter(item => Date.parse(item.capturedAtUtc) >= startMs);
  const unit = observations.at(-1)?.metrics[metricId].unit || '%';
  const values = visible.map(item => item.metrics[metricId]).filter(item => item.value !== null && item.validity === 'VALID').map(item => item.value!);
  const max = unit === '%' ? Math.max(100, ...values) : Math.max(1, ...values) * 1.1;
  const x = (utc: string) => 52 + (Date.parse(utc) - startMs) / (windowSeconds * 1000) * 860;
  const y = (value: number) => 190 - value / max * 160;
  const gaps = captureGaps(visible);
  let path = '', previous: LiveObservation | null = null;
  for (const item of visible) {
    const metric = item.metrics[metricId];
    const hasGap = previous && Date.parse(item.capturedAtUtc) - Date.parse(previous.capturedAtUtc) > Math.max(previous.intervalMs, item.intervalMs) * 1.8;
    if (metric.value === null || metric.validity !== 'VALID') { previous = null; continue; }
    path += `${previous && !hasGap ? 'L' : 'M'}${x(item.capturedAtUtc).toFixed(1)},${y(metric.value).toFixed(1)} `;
    previous = item;
  }
  const selected = cursor === null ? visible.at(-1) : visible[Math.min(cursor, visible.length - 1)];
  const selectedMetric = selected?.metrics[metricId];
  return <div className="ev-chart">
    <div className="eoe-row"><span className="eoe-eyebrow">EJE UTC · LOS HUECOS NO SE INTERPOLAN</span><label>Ventana<select aria-label="Ventana LIVE" value={windowSeconds} onChange={event => { setWindowSeconds(Number(event.target.value)); setCursor(null); }}><option value={30}>30 s</option><option value={60}>60 s</option><option value={180}>3 min</option></select></label></div>
    <svg viewBox="0 0 940 230" role="img" aria-label={`Serie ${METRIC_LABELS[metricId]} en UTC con huecos explícitos`} onPointerMove={event => {
      if (!visible.length) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const at = startMs + Math.max(0, Math.min(1, ((event.clientX - rect.left) / rect.width * 940 - 52) / 860)) * windowSeconds * 1000;
      let nearest = 0; visible.forEach((item, index) => { if (Math.abs(Date.parse(item.capturedAtUtc) - at) < Math.abs(Date.parse(visible[nearest].capturedAtUtc) - at)) nearest = index; });
      setCursor(nearest);
    }}>
      {[0, .5, 1].map(ratio => <g key={ratio}><line x1="52" x2="912" y1={30 + 160 * ratio} y2={30 + 160 * ratio} stroke="#33404c" strokeDasharray="3 5" /><text x="4" y={34 + 160 * ratio} fill="#aab7c6" fontSize="11">{formatValue(max * (1 - ratio), unit === '%' ? '%' : '')}</text></g>)}
      {gaps.map((gap, index) => {
        const left = Math.max(52, x(gap.fromUtc)), right = Math.min(912, x(gap.toUtc));
        return <rect key={index} x={left} width={Math.max(2, right - left)} y="30" height="160" fill="#8c6a3826" stroke="#b8945666" strokeDasharray="3 3"><title>Hueco: {gap.fromUtc} → {gap.toUtc}</title></rect>;
      })}
      <path d={path} fill="none" stroke="#76c7d8" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {visible.map(item => { const value = item.metrics[metricId].value; return value !== null && item.metrics[metricId].validity === 'VALID' ? <circle key={`${item.sessionId}-${item.sequence}`} cx={x(item.capturedAtUtc)} cy={y(value)} r="2.3" fill="#9de1ed" /> : null; })}
      {selected && selectedMetric?.value !== null && selectedMetric?.value !== undefined && <circle cx={x(selected.capturedAtUtc)} cy={y(selectedMetric.value)} r="4.5" fill="#e6c783" />}
      <text x="52" y="220" fill="#aab7c6" fontSize="11">{new Date(startMs).toISOString()}</text><text x="730" y="220" fill="#aab7c6" fontSize="11">{new Date(endMs).toISOString()}</text>
    </svg>
    {!values.length && <p className="eoe-muted">Sin valores válidos de esta métrica en la ventana; no se dibuja una serie sustituta.</p>}
    {visible.length > 0 && <input aria-label="Inspeccionar observación LIVE" type="range" min={0} max={visible.length - 1} value={cursor === null ? visible.length - 1 : Math.min(cursor, visible.length - 1)} onChange={event => setCursor(Number(event.target.value))} />}
    <output className="eoe-inspection">{selected && selectedMetric ? `${selected.capturedAtUtc} · seq ${selected.sequence} · ${formatValue(selectedMetric.value, selectedMetric.unit)} · ${selectedMetric.provenance}/${selectedMetric.validity}` : 'Iniciá LIVE para capturar desde EvoDataCore.'}</output>
  </div>;
}

function InventoryPanel({ onRefresh, busy }: { onRefresh: () => void; busy: boolean }) {
  const { snapshot, monitorState } = useEvoData();
  const [query, setQuery] = useState('');
  const hardware = snapshot?.hardware;
  const fields = useMemo(() => monitorState.allFields.filter(field => `${field.id} ${field.source} ${field.provenance}`.toLowerCase().includes(query.toLowerCase())), [monitorState.allFields, query]);
  return <div className="ev-stack">
    <div className="eoe-row"><div><h3>A · Inventario con procedencia</h3><p className="eoe-muted">Cada dato conserva fuente, UTC y validez. “UNKNOWN” nunca se reemplaza por cero, un canal o una especificación comercial.</p></div><button disabled={busy} onClick={onRefresh}><RefreshCw size={14} /> Capturar inventario</button></div>
    {!hardware ? <div className="eoe-notice"><strong>SIN INVENTARIO</strong><span>Capturá el equipo con el agente local emparejado. La vista no carga hardware de ejemplo.</span></div> : <>
      {hardware.error && <p className="eoe-error" role="alert">{hardware.error}</p>}
      <div className="ev-inventory-grid">
        <section><h3>Procesador</h3><FieldRow label="Modelo" field={hardware.cpu.model} /><FieldRow label="Núcleos / hilos" field={hardware.cpu.cores} /><FieldRow label="Hilos lógicos" field={hardware.cpu.threads} /><FieldRow label="Socket" field={hardware.cpu.socket} /><FieldRow label="Reloj máximo reportado" field={hardware.cpu.maxClockMhz} /></section>
        <section><h3>Memoria física</h3><FieldRow label="Capacidad total" field={hardware.ram.totalGb} /><FieldRow label="Módulos enumerados" field={hardware.ram.modulesCount} /><FieldRow label="ConfiguredClockSpeed" field={hardware.ram.configuredSpeedMts} /><FieldRow label="Velocidad SPD" field={hardware.ram.spdSpeedMts} /><FieldRow label="Canales activos" field={hardware.ram.channels} /><p className="eoe-muted">La cantidad de módulos no demuestra Dual Channel.</p></section>
        <section><h3>Gráficos</h3>{hardware.gpu.adapters.map((gpu, index) => <React.Fragment key={index}><FieldRow label={`Adaptador ${index + 1}`} field={gpu.name} /><FieldRow label="Dedicada" field={gpu.isDedicated} /><FieldRow label="VRAM dedicada fiable" field={gpu.vramGb} /></React.Fragment>)}{!hardware.gpu.adapters.length && <FieldRow label="Adaptador" field={hardware.gpu.primaryModel} />}</section>
        <section><h3>Almacenamiento</h3>{hardware.storage.drives.map((drive, index) => <React.Fragment key={index}><FieldRow label={`Unidad ${index + 1}`} field={drive.model} /><FieldRow label="Capacidad" field={drive.sizeGb} /><FieldRow label="Clasificación" field={drive.storageType} /></React.Fragment>)}<FieldRow label="Suma completa" field={hardware.storage.totalCapacityGb} /></section>
        <section><h3>Placa, firmware y OS</h3><FieldRow label="Fabricante placa" field={hardware.motherboard.manufacturer} /><FieldRow label="Modelo placa" field={hardware.motherboard.model} /><FieldRow label="BIOS" field={hardware.bios.version} /><FieldRow label="Sistema operativo" field={hardware.os.caption} /><FieldRow label="Build" field={hardware.os.buildNumber} /></section>
        <section><h3>Red y sensores</h3><FieldRow label="Adaptadores enumerados" field={hardware.network.adaptersCount} />{hardware.network.adapters.map((adapter, index) => <React.Fragment key={index}><FieldRow label={`Red ${index + 1}`} field={adapter.name} /><FieldRow label="Conexión" field={adapter.connectionId} /><FieldRow label="Enlace" field={adapter.linkSpeedBps} /></React.Fragment>)}<FieldRow label="Temperatura CPU" field={hardware.temperatures.cpuPackageCelsius} /><FieldRow label="Temperatura GPU" field={hardware.temperatures.gpuCoreCelsius} /></section>
      </div>
    </>}
    <section className="ev-panel"><div className="eoe-row"><h3>Contrato universal anidado</h3><label className="ev-search"><Search size={14} /><input aria-label="Buscar en inventario universal" value={query} onChange={event => setQuery(event.target.value)} placeholder="PID, red, fuente…" /></label></div>
      <p className="eoe-muted">{monitorState.allFields.length} campos (incluye procesos, servicios y adaptadores) · {monitorState.unknownFields.length} UNKNOWN · mostrando {Math.min(120, fields.length)}.</p>
      <div className="eoe-table-wrap ev-scroll"><table><thead><tr><th>ID</th><th>Valor</th><th>Procedencia / validez</th><th>Fuente y captura UTC</th></tr></thead><tbody>{fields.slice(0, 120).map(field => <tr key={`${field.category}-${field.id}`}><th scope="row"><code>{field.id}</code></th><td>{fieldText(field)}</td><td><span className={`ev-prov ev-${field.provenance}`}>{field.provenance}</span><small>{field.validity}</small></td><td><code>{field.source}</code><small>{field.capturedAtUtc}{field.errorMessage ? ` · ${field.errorMessage}` : ''}</small></td></tr>)}</tbody></table></div>
    </section>
  </div>;
}

function loadReports(): ServiceExperimentReport[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(REPORT_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter(item => item?.schemaVersion === 'EVO_SERVICE_AB_V1').slice(0, 8) : [];
  } catch { return []; }
}

export default function EvoEvidenceLab({ onBack }: { onBack: () => void }) {
  const data = useEvoData();
  const { canAccess, openUpgradeModal } = useEvoAccess();
  const { updateLocation, openTutorWithTab } = useTutorEvo();
  const [tab, setTab] = useState<LabTab>('A');
  const [liveRunning, setLiveRunning] = useState(false);
  const [intervalMs, setIntervalMs] = useState(2000);
  const [observations, setObservations] = useState<LiveObservation[]>(() => data.getSnapshotHistory().map(item => observationFromSnapshot(item, data.monitorState.refreshFrequencyMs || 2000)).filter((item): item is LiveObservation => Boolean(item)).slice(-EVIDENCE_LIMITS.maxObservations));
  const [liveError, setLiveError] = useState<string | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<LiveMetricId>('cpu.total');
  const [workload, setWorkload] = useState('');
  const [code, setCode] = useState('');
  const [connectionNote, setConnectionNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [services, setServices] = useState<ServicesCategorySnapshot | null>(null);
  const [serviceName, setServiceName] = useState<string>('SysMain');
  const [windowSeconds, setWindowSeconds] = useState(30);
  const [stableWorkload, setStableWorkload] = useState(false);
  const [riskAccepted, setRiskAccepted] = useState(false);
  const [experimentPhase, setExperimentPhase] = useState<ExperimentPhase>('IDLE');
  const [experimentNote, setExperimentNote] = useState('');
  const [report, setReport] = useState<ServiceExperimentReport | null>(null);
  const [history, setHistory] = useState<ServiceExperimentReport[]>(loadReports);
  const transactionJournal = useMemo(() => getSharedServiceTransactionJournal(), []);
  const [journalPending, setJournalPending] = useState(() => {
    try { return transactionJournal.getPending().length > 0; } catch { return true; }
  });
  const serviceAdapter = useMemo<ServiceTransactionAdapter>(() => ({
    getServices: async () => {
      const result = await data.getServices({ forceRefresh: true });
      if (mountedRef.current) setServices(result);
      return result;
    },
    apply: data.applyServiceExperiment,
  }), [data.getServices, data.applyServiceExperiment]);
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const experimentActive = !['IDLE', 'COMPLETE', 'ERROR'].includes(experimentPhase);
  const latest = observations.at(-1) ?? null;
  const findings = useMemo(() => diagnoseObservations(observations, workload), [observations, workload]);
  const stats = useMemo(() => metricStats(observations, selectedMetric), [observations, selectedMetric]);

  const appendObservation = useCallback((observation: LiveObservation) => {
    if (!mountedRef.current) return;
    setObservations(previous => {
      if (previous.some(item => item.sessionId === observation.sessionId && item.sequence === observation.sequence && item.capturedAtUtc === observation.capturedAtUtc)) return previous;
      return [...previous, observation].slice(-EVIDENCE_LIMITS.maxObservations);
    });
  }, []);

  const captureOnce = useCallback(async (generation?: number): Promise<LiveObservation | null> => {
    const snapshot = await data.refresh(['telemetry', 'processes', 'network']);
    if (generation !== undefined && generation !== generationRef.current) return null;
    const observation = observationFromSnapshot(snapshot, intervalMs);
    if (observation) appendObservation(observation);
    if (mountedRef.current) setLiveError(snapshot.telemetry?.error || null);
    return observation;
  }, [data.refresh, intervalMs, appendObservation]);

  useEffect(() => {
    if (!liveRunning || experimentActive) return;
    const generation = ++generationRef.current;
    let cancelled = false, timer = 0;
    const loop = async () => {
      if (cancelled || document.hidden || inFlightRef.current) return;
      inFlightRef.current = true;
      try { await captureOnce(generation); }
      catch (error) { if (!cancelled && mountedRef.current) setLiveError(error instanceof Error ? error.message : String(error)); }
      finally { inFlightRef.current = false; }
      if (!cancelled) timer = window.setTimeout(loop, intervalMs);
    };
    void loop();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [liveRunning, experimentActive, intervalMs, captureOnce]);

  useEffect(() => {
    const visibility = () => { if (document.hidden) setLiveRunning(false); };
    const beforeUnload = (event: BeforeUnloadEvent) => { if (experimentActive || journalPending) { event.preventDefault(); event.returnValue = ''; } };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('beforeunload', beforeUnload);
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('beforeunload', beforeUnload); };
  }, [experimentActive, journalPending]);

  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; generationRef.current += 1; abortRef.current?.abort(); }; }, []);

  const refreshAll = async () => { setBusy(true); try { await data.refresh('all'); } catch (error) { setLiveError(String(error)); } finally { setBusy(false); } };
  const pair = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true);
    try { const status = await data.pairAgent(code); setCode(''); setConnectionNote(`Conexión: ${status}`); }
    catch (error) { setConnectionNote(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  };
  const loadServices = async () => {
    setBusy(true);
    try { const result = await data.getServices({ forceRefresh: true }); setServices(result); if (!result.items.some(item => item.name === serviceName && item.experimentAllowed)) { const first = result.items.find(item => item.experimentAllowed); if (first) setServiceName(first.name); } }
    catch (error) { setConnectionNote(String(error)); }
    finally { setBusy(false); }
  };

  const abortableDelay = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Abortado', 'AbortError')); return; }
    const timer = window.setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
    const abort = () => { window.clearTimeout(timer); reject(new DOMException('Abortado', 'AbortError')); };
    signal.addEventListener('abort', abort, { once: true });
  });

  const startExperiment = async () => {
    if (experimentActive) return;
    setLiveRunning(false); generationRef.current += 1;
    const waitStarted = performance.now();
    while (inFlightRef.current && performance.now() - waitStarted < 3000) await new Promise(resolve => setTimeout(resolve, 25));
    if (inFlightRef.current) { setConnectionNote('LIVE_CAPTURE_STILL_IN_FLIGHT: esperá unos segundos y reintentá.'); return; }
    const controller = new AbortController(); abortRef.current = controller;
    setReport(null); setExperimentNote('');
    try {
      const result = await runServiceABExperiment(
        { serviceName, durationMs: windowSeconds * 1000, intervalMs, workload, stableWorkloadDeclared: stableWorkload },
        {
          getServices: serviceAdapter.getServices,
          apply: serviceAdapter.apply,
          transactionJournal,
          onTransaction: record => { if (mountedRef.current) setJournalPending(record.phase !== 'RESTORED'); },
          captureWindow: async (phase, durationMs, signal) => {
            const started = performance.now(), samples: LiveObservation[] = [];
            while (!signal.aborted) {
              const observation = await captureOnce();
              signal.throwIfAborted();
              if (observation) samples.push(observation);
              const elapsed = performance.now() - started;
              if (mountedRef.current) setExperimentNote(`${phase} · ${Math.min(windowSeconds, Math.floor(elapsed / 1000))}/${windowSeconds} s · ${samples.length} capturas`);
              if (elapsed >= durationMs && samples.length >= 3) break;
              if (elapsed > durationMs + 20_000) throw new Error('EXPERIMENT_WINDOW_CAPTURE_TIMEOUT');
              await abortableDelay(intervalMs, signal);
            }
            signal.throwIfAborted();
            return samples;
          },
        },
        (phase, note) => { if (mountedRef.current) { setExperimentPhase(phase); if (note) setExperimentNote(note); } },
        controller.signal
      );
      if (mountedRef.current) {
        setReport(result);
        setJournalPending(!['RESTORED', 'NOT_PREPARED'].includes(result.journal.phase));
        setHistory(previous => { const next = [result, ...previous].slice(0, 8); try { localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(next)); } catch { /* volatile fallback */ } return next; });
      }
      return result;
    } finally { abortRef.current = null; }
  };

  const explainFinding = (finding: DiagnosticFinding) => {
    updateLocation({ academySection: 'ANALIZAR MI PC', activityTitle: `Laboratorio de evidencia · ${finding.title}`, activityType: 'diagnostico', whatIs: finding.observation, whatFor: finding.rule, currentAction: finding.interpretation, whatToLookFor: finding.doesNotProve, whyItMatters: 'La repetición temporal y los límites de la medición importan más que un porcentaje aislado.', nextStep: finding.nextCheck });
    openTutorWithTab('explain');
  };
  const exportReport = (target: ServiceExperimentReport) => {
    if (!canAccess({ type: 'telemetry_download' }).allowed) { openUpgradeModal('Exportación de evidencia A/B'); return; }
    const blob = new Blob([JSON.stringify(target, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), anchor = document.createElement('a'); anchor.href = url; anchor.download = `evo-ab-${target.serviceName}-${target.startedAtUtc.replace(/[:.]/g, '-')}.json`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const availableServices = services?.items.filter(item => item.experimentAllowed && ALLOWED_AB_SERVICES.some(name => name.toLowerCase() === item.name.toLowerCase())) ?? [];
  const selectedService = availableServices.find(item => item.name.toLowerCase() === serviceName.toLowerCase());

  return <section className="eoe-center ev-lab" aria-labelledby="ev-title">
    <header className="eoe-heading"><div><span className="eoe-eyebrow">ANALIZAR MI PC · DATACORE / EVIDENCIA REAL</span><h2 id="ev-title">Laboratorio de evidencia A–D</h2><p>Inventario, series LIVE, diagnóstico explicado y experimento reversible. Sin simulación mezclada con datos del equipo.</p></div><button onClick={() => { if (experimentActive) abortRef.current?.abort(); setLiveRunning(false); onBack(); }}><ArrowLeft size={14} /> Volver</button></header>
    <div className="eoe-notice"><ShieldCheck size={18} /><span><strong>FUENTE ÚNICA:</strong> todas las capturas pasan por EvoDataCore. LIVE se pausa al ocultar la pestaña; los huecos permanecen visibles. Los experimentos D cambian sólo servicios allowlistados y tienen rollback automático en el agente.</span></div>
    <div className="ev-connection-bar"><span>Agente: <strong>{data.monitorState.agentStatus}</strong>{data.monitorState.agentHealth ? ` · ${data.monitorState.agentHealth.platform} · v${data.monitorState.agentHealth.version}` : ''}</span><button disabled={busy} onClick={async () => { setBusy(true); try { await data.checkConnection(); } finally { setBusy(false); } }}>Comprobar</button><form onSubmit={pair}><label>Código local<input aria-label="Código de emparejamiento A–D" type="password" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label><button disabled={busy} type="submit">Emparejar</button></form>{connectionNote && <output>{connectionNote}</output>}</div>
    <nav className="eoe-tabs" aria-label="Bloques del laboratorio de evidencia">{([['A', 'A · Inventario'], ['B', 'B · LIVE'], ['C', 'C · Diagnóstico'], ['D', 'D · Experimento A/B']] as const).map(([id, label]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</nav>

    {tab === 'A' && <InventoryPanel onRefresh={refreshAll} busy={busy} />}

    {tab === 'B' && <div className="ev-stack">
      <div className="eoe-toolbar"><div className="eoe-actions"><button className="eoe-primary" disabled={experimentActive} onClick={() => setLiveRunning(value => !value)}>{liveRunning ? <><Pause size={14} /> Pausar LIVE</> : <><Play size={14} /> Iniciar LIVE</>}</button><button disabled={!observations.length || experimentActive} onClick={() => { setObservations([]); setLiveError(null); }}>Descartar ventana</button></div><label>Intervalo<select aria-label="Intervalo DataCore LIVE" disabled={liveRunning || experimentActive} value={intervalMs} onChange={event => setIntervalMs(Number(event.target.value))}><option value={2000}>2 s</option><option value={5000}>5 s (ligero)</option><option value={10000}>10 s</option></select></label><button disabled={liveRunning || experimentActive} onClick={async () => { setBusy(true); try { await captureOnce(); } finally { setBusy(false); } }}>Captura única</button></div>
      <div className="eoe-session"><strong>{experimentActive ? `A/B ${experimentPhase}` : liveRunning ? 'LIVE ACTIVO' : 'LIVE PAUSADO'}</strong><span>{observations.length}/{EVIDENCE_LIMITS.maxObservations} observaciones · {captureGaps(observations).length} huecos</span><span>{latest ? `UTC ${latest.capturedAtUtc} · seq ${latest.sequence}` : 'Sin captura UTC'}</span></div>
      {liveError && <p className="eoe-error" role="alert">{liveError}</p>}
      <dl className="eoe-overview">{(['cpu.total', 'memory.pressure', 'disk.activity', 'network.receive'] as LiveMetricId[]).map(id => <div key={id}><dt>{METRIC_LABELS[id]}</dt><dd>{latest ? formatValue(latest.metrics[id].value, latest.metrics[id].unit) : 'UNKNOWN'}</dd><small>{latest?.metrics[id].provenance || 'Sin muestra'}</small></div>)}</dl>
      <div className="eoe-row"><label className="eoe-metric-select">Métrica<select aria-label="Métrica evidencia LIVE" value={selectedMetric} onChange={event => setSelectedMetric(event.target.value as LiveMetricId)}>{Object.entries(METRIC_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><span className="eoe-muted">P50 {formatValue(stats.p50, latest?.metrics[selectedMetric].unit)} · P95 {formatValue(stats.p95, latest?.metrics[selectedMetric].unit)} · {stats.count} válidas / {stats.missing} ausentes</span></div>
      <LiveChart observations={observations} metricId={selectedMetric} />
      <section className="ev-panel"><h3>Procesos: selección acotada, no inventario total</h3><p className="eoe-muted">Total CIM: <strong>{latest?.totalProcessCount ?? 'UNKNOWN'}</strong> · visibles: <strong>{latest?.selectedProcessCount ?? 'UNKNOWN'}</strong> (unión de top 5 CPU + top 5 working set). Un proceso fuera de esa selección no aparece.</p>{latest?.processes.length ? <div className="eoe-table-wrap"><table><thead><tr><th>Proceso</th><th>PID</th><th>CPU</th><th>Working set privado</th></tr></thead><tbody>{latest.processes.map(process => <tr key={process.pid}><th scope="row">{process.name}</th><td>{process.pid}</td><td>{formatValue(process.cpuPercent, '%')}</td><td>{formatValue(process.workingSetBytes, 'bytes')}</td></tr>)}</tbody></table></div> : <p className="eoe-muted">UNKNOWN · sin selección de procesos válida.</p>}</section>
      <section className="ev-panel"><h3>Última captura y procedencia</h3><div className="ev-metric-grid">{Object.entries(METRIC_LABELS).map(([id, label]) => <div key={id}><span>{label}</span>{latest ? <MetricValue metric={latest.metrics[id as LiveMetricId]} /> : <strong>UNKNOWN</strong>}<code>{latest?.metrics[id as LiveMetricId].source || 'sin fuente'}</code></div>)}</div></section>
    </div>}

    {tab === 'C' && <div className="ev-stack">
      <div><h3>C · Diagnóstico temporal explicado</h3><p className="eoe-muted">Cada hallazgo publica su regla, evidencia UTC, interpretación y qué NO demuestra. Las reglas son criterios de investigación, no certificados de salud ni causalidad.</p></div>
      <label className="ev-workload">Carga reproducible observada<input value={workload} maxLength={160} onChange={event => setWorkload(event.target.value)} placeholder="Ej.: misma escena de un juego, exportación concreta, equipo inactivo…" /></label>
      <div className="eoe-session"><span>Ventana: {observations[0]?.capturedAtUtc || '—'} → {observations.at(-1)?.capturedAtUtc || '—'}</span><span>Cobertura térmica/GPU/frametime: <strong>NO INCLUIDA</strong> si no existe sensor/métrica real.</span></div>
      {findings.map(finding => <article key={finding.id} className={`ev-finding ev-level-${finding.level}`}><header>{finding.level === 'ATTENTION' ? <AlertTriangle size={18} /> : finding.level === 'INFO' ? <CheckCircle2 size={18} /> : <HelpCircle size={18} />}<h3>{finding.title}</h3><span>{finding.level}</span></header><dl><div><dt>Observación</dt><dd>{finding.observation}</dd></div><div><dt>Regla explícita</dt><dd>{finding.rule}</dd></div><div><dt>Lectura técnica</dt><dd>{finding.interpretation}</dd></div><div><dt>Qué NO demuestra</dt><dd>{finding.doesNotProve}</dd></div><div><dt>Siguiente comprobación</dt><dd>{finding.nextCheck}</dd></div></dl><footer><small>{finding.evidenceUtc.from || '—'} → {finding.evidenceUtc.to || '—'}</small><button onClick={() => explainFinding(finding)}>Explicar con Tutor EVO</button></footer></article>)}
    </div>}

    {tab === 'D' && <div className="ev-stack">
      <div><h3>D · Experimento real A/B con rollback</h3><p className="eoe-muted">A = estado actual → captura BEFORE → acción fija → captura AFTER de igual duración → restauración del estado exacto → verificación CIM. No modifica StartupType.</p></div>
      <div className="eoe-notice"><FlaskConical size={18} /><span>El agente permite un solo lease activo y programa rollback automático incluso si esta pestaña se cierra. El journal PREPARED→RESTORED se guarda antes de cada mutación y se reconcilia por ID + CIM al recargar. Spooler interrumpe impresión durante B; WSearch pausa indexación; SysMain/DiagTrack pueden requerir permisos administrativos.</span></div>
      <ServiceTransactionRecoveryPanel journal={transactionJournal} adapter={serviceAdapter} onPendingChange={setJournalPending} />
      {!services && <button disabled={busy} onClick={loadServices}><Database size={14} /> Cargar servicios reales desde DataCore</button>}
      {services?.error && <p className="eoe-error" role="alert">{services.error}</p>}
      {services && <div className="ev-experiment-form">
        <label>Servicio allowlistado<select aria-label="Servicio experimento A/B" disabled={experimentActive} value={serviceName} onChange={event => setServiceName(event.target.value)}>{availableServices.map(service => <option key={service.name} value={service.name}>{service.name} · {service.state.value || 'UNKNOWN'}</option>)}</select></label>
        <label>Duración de cada ventana<select aria-label="Duración ventana A/B" disabled={experimentActive} value={windowSeconds} onChange={event => setWindowSeconds(Number(event.target.value))}><option value={10}>10 s A + 10 s B (breve)</option><option value={20}>20 s A + 20 s B</option><option value={30}>30 s A + 30 s B</option><option value={60}>60 s A + 60 s B</option></select></label>
        <div className="ev-service-state"><span>Estado actual</span><strong>{selectedService?.state.value || 'UNKNOWN'}</strong><small>StartMode: {selectedService?.startMode.value || 'UNKNOWN'} · Working set: {formatValue(selectedService?.workingSetMb.value, 'MB')}</small></div>
        <button disabled={busy || experimentActive} onClick={loadServices}><RefreshCw size={14} /> Releer estados</button>
      </div>}
      <label className="ev-workload">Misma carga durante A y B<input aria-label="Carga experimento A/B" disabled={experimentActive} value={workload} maxLength={160} onChange={event => setWorkload(event.target.value)} placeholder="Describí la tarea que repetirás sin cambiar ajustes" /></label>
      <label className="ev-check"><input type="checkbox" disabled={experimentActive} checked={stableWorkload} onChange={event => setStableWorkload(event.target.checked)} /> Mantendré la misma carga y condiciones durante BEFORE y AFTER.</label>
      <label className="ev-check"><input type="checkbox" disabled={experimentActive} checked={riskAccepted} onChange={event => setRiskAccepted(event.target.checked)} /> Entiendo la pérdida temporal de función del servicio y no ejecutaré tareas que dependan de ella.</label>
      <div className="eoe-actions"><button className="eoe-primary" disabled={!selectedService || experimentActive || journalPending || !workload.trim() || !stableWorkload || !riskAccepted} onClick={() => { void startExperiment(); }}><Activity size={14} /> Ejecutar A/B real</button><button disabled={!experimentActive} onClick={() => abortRef.current?.abort()}>Cancelar y restaurar</button></div>
      {experimentPhase !== 'IDLE' && <div className="eoe-session" role="status"><strong>FASE: {experimentPhase}</strong><span>{experimentNote}</span>{experimentActive && <span>Rollback agente: ventana B + 90 s (máx. 180 s)</span>}</div>}
      {report && <ExperimentReport report={report} onExport={() => exportReport(report)} />}
      {history.length > 0 && <details className="ev-panel"><summary>Historial local de resúmenes ({history.length}/8, sin procesos ni credenciales)</summary><div className="ev-history">{history.map(item => <button key={`${item.startedAtUtc}-${item.experimentId}`} onClick={() => setReport(item)}>{item.serviceName} · {new Date(item.startedAtUtc).toLocaleString('es-AR')} · {item.status}</button>)}</div></details>}
    </div>}
    <footer className="eoe-footer"><small>Datos LIVE volátiles en memoria. Se conservan los últimos 8 resúmenes A/B y un journal transaccional acotado para reconciliación; el agente mantiene su propio journal/lease autoritativo. Un delta B−A describe esta ejecución; no es un porcentaje universal de “optimización”.</small></footer>
  </section>;
}

function ExperimentReport({ report, onExport }: { report: ServiceExperimentReport; onExport: () => void }) {
  const comparison = report.comparison ?? compareWindows(report.before, report.after, false);
  return <article className="ev-panel ev-report"><div className="eoe-row"><div><span className="eoe-eyebrow">EVO_SERVICE_AB_V1 · {report.startedAtUtc}</span><h3>{report.serviceName}: {report.initialState} → {report.action === 'STOP' ? 'Stopped' : 'Running'} → {report.rollback.finalState}</h3></div><button onClick={onExport}><Download size={14} /> Exportar evidencia</button></div>
    <div className={`eoe-notice ${report.rollback.verified ? 'ev-ok' : 'ev-danger'}`}><strong>{report.rollback.verified ? 'ROLLBACK VERIFICADO' : 'ROLLBACK NO VERIFICADO'}</strong><span>Estado final CIM: {report.rollback.finalState}; StartMode: {report.rollback.finalStartMode}. Método: {report.rollback.method}. {report.autoRollbackAtUtc ? `Límite automático: ${report.autoRollbackAtUtc}.` : ''}</span></div>
    {report.errors.length > 0 && <p className="eoe-error" role="alert">{report.errors.join(' · ')}</p>}
    {report.journal && <p className="eoe-muted"><strong>Journal:</strong> {report.journal.phase} · TX <code>{report.journal.clientTransactionId}</code> · verificación {report.journal.verification || 'NO VERIFICADA'}.{report.journal.lastError ? ` Incidencia reconciliada/registrada: ${report.journal.lastError}` : ''}</p>}
    <p className="eoe-muted">Carga: «{report.workload}». A: {report.before?.sampleCount ?? 0} capturas ({report.before?.fromUtc || '—'} → {report.before?.toUtc || '—'}). B: {report.after?.sampleCount ?? 0} capturas ({report.after?.fromUtc || '—'} → {report.after?.toUtc || '—'}).</p>
    <p><strong>Comparabilidad de ventanas:</strong> {comparison.comparable ? 'Cumple controles mínimos de duración, huecos y carga declarada; no es aleatorización ni prueba de causalidad.' : 'NO comparable para atribuir el efecto al servicio.'}</p>
    {comparison.reasons.length > 0 && <ul className="eoe-muted">{comparison.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>}
    <div className="eoe-table-wrap"><table><thead><tr><th>Métrica (media)</th><th>A · BEFORE</th><th>B · AFTER</th><th>B − A</th><th>Lectura</th></tr></thead><tbody>{comparison.metrics.map(metric => <tr key={metric.metricId}><th scope="row">{METRIC_LABELS[metric.metricId]}<small>{metric.validBefore}/{metric.validAfter} válidas</small></th><td>{formatValue(metric.beforeMean, metric.unit.startsWith('bytes') ? 'bytes/s' : '%')}</td><td>{formatValue(metric.afterMean, metric.unit.startsWith('bytes') ? 'bytes/s' : '%')}</td><td>{metric.deltaAfterMinusBefore === null ? 'UNKNOWN' : `${metric.deltaAfterMinusBefore > 0 ? '+' : ''}${formatValue(metric.deltaAfterMinusBefore, metric.unit)}`}<small>{metric.relativePercent === null ? 'Relativo UNKNOWN (base 0 o insuficiente)' : `${metric.relativePercent.toLocaleString('es-AR', { maximumFractionDigits: 1 })}% relativo descriptivo`}</small></td><td>{metric.interpretation === 'INSUFFICIENT' ? 'Evidencia insuficiente' : metric.interpretation === 'NO_DETECTABLE_DIFFERENCE' ? `Dentro del piso ±${formatValue(metric.noiseFloor, metric.unit)}` : 'Diferencia observada; no generalizable'}</td></tr>)}</tbody></table></div>
    <p className="eoe-muted">Working set del servicio (no RAM total “liberada”): inicial {formatValue(report.serviceWorkingSetMb.initial, 'MB')} · durante B {formatValue(report.serviceWorkingSetMb.changed, 'MB')} · restaurado {formatValue(report.serviceWorkingSetMb.restored, 'MB')}.</p>
  </article>;
}
