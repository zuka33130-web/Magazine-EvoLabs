// ============================================================================
// EVO DATA CORE V1 — EVO DATA CORE MONITOR
// Technical UI for inspecting centralized acquisition, cache, provenance,
// unknown sensors, capture errors, Event Bus, and raw JSON payloads.
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  Database,
  HardDrive,
  Link2,
  Play,
  Pause,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  Unplug,
} from 'lucide-react';
import {
  useEvoData,
  captureBaselineFromDataCore,
  evaluateCompatibilityFromDataCore,
  type CacheableCategory,
  type DataProvenance,
  type UniversalDataField,
} from '../../evoDataCore';

type JsonTarget =
  | 'monitorState'
  | 'latestSnapshot'
  | 'hardware'
  | 'telemetry'
  | 'processes'
  | 'network'
  | 'services'
  | 'events';

interface EvoDataCoreMonitorProps {
  onBack?: () => void;
}

const PROVENANCE_STYLES: Record<DataProvenance, { label: string; badge: string }> = {
  MEASURED: {
    label: 'MEASURED',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  AGENT_REPORTED: {
    label: 'AGENT_REPORTED',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  },
  DETECTED: {
    label: 'DETECTED (LEGACY)',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  },
  DERIVED: {
    label: 'DERIVED',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
  },
  SYSTEM_REPORTED: {
    label: 'SYSTEM_REPORTED',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  },
  BROWSER_REPORTED: {
    label: 'BROWSER_REPORTED',
    badge: 'bg-sky-500/15 text-sky-200 border-sky-400/40',
  },
  USER_ENTERED: {
    label: 'USER_RECORD',
    badge: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
  },
  CALCULATED: {
    label: 'CALCULATED',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
  },
  ESTIMATED: {
    label: 'ESTIMATED',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  },
  SIMULATED: {
    label: 'SIMULATED',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  },
  UNKNOWN: {
    label: 'UNKNOWN',
    badge: 'bg-zinc-800 text-zinc-300 border-zinc-600',
  },
};

const CATEGORIES: { id: CacheableCategory; label: string }[] = [
  { id: 'hardware', label: 'Hardware (CIM/WMI)' },
  { id: 'telemetry', label: 'Telemetría Live' },
  { id: 'processes', label: 'Procesos Activos' },
  { id: 'network', label: 'Red & Adaptadores' },
  { id: 'services', label: 'Servicios Windows' },
];

export const EvoDataCoreMonitor: React.FC<EvoDataCoreMonitorProps> = ({ onBack }) => {
  const {
    monitorState,
    snapshot,
    isRefreshing,
    autoRefreshEnabled,
    setAutoRefreshEnabled,
    refresh,
    getHardware,
    getTelemetry,
    getProcesses,
    getNetwork,
    getServices,
    checkConnection,
    pairAgent,
    disconnectAgent,
    configure,
    clearCache,
  } = useEvoData();

  const [pairingCode, setPairingCode] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [fieldFilterCategory, setFieldFilterCategory] = useState<string>('ALL');
  const [fieldFilterProvenance, setFieldFilterProvenance] = useState<string>('ALL');
  const [fieldSearch, setFieldSearch] = useState('');
  const [jsonTarget, setJsonTarget] = useState<JsonTarget>('latestSnapshot');
  const [copiedJson, setCopiedJson] = useState(false);

  const handleCheckConnection = async () => {
    setBusyAction('ping');
    setActionFeedback(null);
    try {
      const status = await checkConnection();
      setActionFeedback(`Estado del agente comprobado: ${status}`);
    } catch (err: any) {
      setActionFeedback(err?.message || 'AGENT_CHECK_FAILED');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairingCode.trim()) return;
    setBusyAction('pair');
    setActionFeedback(null);
    try {
      const status = await pairAgent(pairingCode.trim());
      setPairingCode('');
      setActionFeedback(`Emparejamiento completado: ${status}`);
    } catch (err: any) {
      setActionFeedback(err?.message || 'PAIRING_FAILED');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async () => {
    setBusyAction('disconnect');
    try {
      const status = await disconnectAgent();
      setActionFeedback(`Sesión cerrada: ${status}`);
    } catch (err: any) {
      setActionFeedback(err?.message || 'DISCONNECT_ERROR');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefreshAll = async () => {
    setBusyAction('refresh-all');
    setActionFeedback(null);
    try {
      await refresh('all');
      setActionFeedback('Captura unificada completada para todas las categorías.');
    } catch (err: any) {
      setActionFeedback(err?.message || 'REFRESH_FAILED');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefreshCategory = async (category: CacheableCategory) => {
    setBusyAction(`cat-${category}`);
    try {
      if (category === 'hardware') await getHardware({ forceRefresh: true });
      else if (category === 'telemetry') await getTelemetry({ forceRefresh: true });
      else if (category === 'processes') await getProcesses({ forceRefresh: true });
      else if (category === 'network') await getNetwork({ forceRefresh: true });
      else if (category === 'services') await getServices({ forceRefresh: true });
    } catch (err: any) {
      setActionFeedback(err?.message || `Error al refrescar ${category}`);
    } finally {
      setBusyAction(null);
    }
  };

  const filteredFields = useMemo(() => {
    const q = fieldSearch.trim().toLowerCase();
    return monitorState.allFields.filter((f) => {
      if (fieldFilterCategory !== 'ALL' && f.category !== fieldFilterCategory) return false;
      if (fieldFilterProvenance !== 'ALL' && f.provenance !== fieldFilterProvenance) return false;
      if (!q) return true;
      return (
        f.id.toLowerCase().includes(q) ||
        f.source.toLowerCase().includes(q) ||
        String(f.value ?? 'UNKNOWN').toLowerCase().includes(q) ||
        (f.errorMessage || '').toLowerCase().includes(q)
      );
    });
  }, [monitorState.allFields, fieldFilterCategory, fieldFilterProvenance, fieldSearch]);

  const activeErrors = useMemo(
    () =>
      Object.entries(monitorState.errors).filter(
        ([, err]) => typeof err === 'string' && err.trim().length > 0
      ),
    [monitorState.errors]
  );

  const bridgePreview = useMemo(() => {
    const baselineRes = captureBaselineFromDataCore(snapshot);
    const compatRes = evaluateCompatibilityFromDataCore(snapshot);
    return { baselineRes, compatRes };
  }, [snapshot]);

  const jsonPayload = useMemo(() => {
    switch (jsonTarget) {
      case 'monitorState':
        return {
          coreStatus: monitorState.coreStatus,
          sessionId: monitorState.sessionId,
          agentStatus: monitorState.agentStatus,
          agentHealth: monitorState.agentHealth,
          lastCaptureUtc: monitorState.lastCaptureUtc,
          availableCategories: monitorState.availableCategories,
          refreshFrequencyMs: monitorState.refreshFrequencyMs,
          config: monitorState.config,
          sampleCount: monitorState.sampleCount,
          snapshotsCount: monitorState.snapshotsCount,
          provenanceBreakdown: monitorState.provenanceBreakdown,
          errors: monitorState.errors,
          unknownFieldIds: monitorState.unknownFields.map((f) => f.id),
        };
      case 'latestSnapshot':
        return snapshot;
      case 'hardware':
        return monitorState.cacheEntries.hardware;
      case 'telemetry':
        return monitorState.cacheEntries.telemetry;
      case 'processes':
        return monitorState.cacheEntries.processes;
      case 'network':
        return monitorState.cacheEntries.network;
      case 'services':
        return monitorState.cacheEntries.services;
      case 'events':
        return monitorState.recentEvents;
    }
  }, [jsonTarget, monitorState, snapshot]);

  const jsonString = useMemo(() => {
    try {
      return JSON.stringify(jsonPayload, null, 2);
    } catch {
      return '{"error": "SERIALIZATION_ERROR"}';
    }
  }, [jsonPayload]);

  const handleCopyJson = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(jsonString);
        setCopiedJson(true);
        setTimeout(() => setCopiedJson(false), 1800);
      }
    } catch {
      setActionFeedback('No se pudo copiar al portapapeles en este entorno.');
    }
  };

  const agentStatusBadge =
    monitorState.agentStatus === 'CONNECTED_PAIRED'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : monitorState.agentStatus === 'CONNECTED_UNPAIRED'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
      : monitorState.agentStatus === 'PLATFORM_UNSUPPORTED'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
      : 'bg-zinc-800 text-zinc-300 border-zinc-700';

  const coreStatusBadge =
    monitorState.coreStatus === 'INITIALIZED'
      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
      : monitorState.coreStatus === 'REFRESHING'
      ? 'bg-purple-500/15 text-purple-300 border-purple-500/40'
      : 'bg-amber-500/15 text-amber-300 border-amber-500/40';

  return (
    <section
      className="w-full rounded-2xl bg-[#090c12] border border-zinc-800 p-4 sm:p-6 space-y-6 font-mono-tech text-zinc-100 select-text"
      aria-labelledby="evo-data-core-monitor-title"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
              EVO DATA CORE V1 // NÚCLEO DE TELEMETRÍA & INVENTARIO
            </span>
            <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${coreStatusBadge}`}>
              CORE: {monitorState.coreStatus}
            </span>
            <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${agentStatusBadge}`}>
              AGENT: {monitorState.agentStatus}
            </span>
          </div>
          <h2
            id="evo-data-core-monitor-title"
            className="font-display font-black text-xl sm:text-2xl text-white uppercase tracking-tight"
          >
            EVO DATA CORE MONITOR
          </h2>
          <p className="text-xs text-zinc-400 font-sans-editorial">
            Fuente única de adquisición, normalización con contrato universal, caché UTC, Event Bus y trazabilidad de procedencia sin datos simulados.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleCheckConnection}
            disabled={busyAction !== null}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>COMPROBAR AGENTE</span>
          </button>

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isRefreshing || busyAction !== null}
            className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'CAPTURANDO...' : 'ACTUALIZAR TODO'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRefreshEnabled(!autoRefreshEnabled)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              autoRefreshEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {autoRefreshEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autoRefreshEnabled ? 'AUTO ON' : 'AUTO OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearCache();
              setActionFeedback('Caché de categorías y snapshots limpiada.');
            }}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>LIMPIAR CACHÉ</span>
          </button>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>VOLVER</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {actionFeedback && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-cyan-950/30 border border-cyan-500/40 text-xs text-cyan-200 flex items-center justify-between gap-2"
        >
          <span>{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-cyan-400 hover:text-white font-bold cursor-pointer"
          >
            CERRAR
          </button>
        </div>
      )}

      {/* Agent Connection & Pairing Controls */}
      <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 text-xs">
          <div className="font-bold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-purple-400" />
            <span>EVO LOCAL AGENT (127.0.0.1:43921)</span>
          </div>
          <p className="text-zinc-400">
            {monitorState.agentHealth
              ? `Versión ${monitorState.agentHealth.version} · Plataforma ${monitorState.agentHealth.platform} · ${
                  monitorState.agentHealth.isWindows ? 'Windows nativo' : 'No Windows'
                } · PID ${monitorState.agentHealth.pid ?? 'N/A'}`
              : 'Agente local no detectado. Iniciá START-EVO-AGENT.cmd en Windows para lecturas reales.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <form onSubmit={handlePair} className="flex items-center gap-2">
            <input
              type="text"
              value={pairingCode}
              onChange={(e) => setPairingCode(e.target.value)}
              placeholder="Código 6 dígitos"
              aria-label="Código de emparejamiento del agente local"
              className="px-3 py-1.5 rounded-lg bg-[#0d111a] border border-zinc-700 text-xs text-white w-36 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={!pairingCode.trim() || busyAction !== null}
              className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>EMPAREJAR</span>
            </button>
          </form>
          {monitorState.agentStatus === 'CONNECTED_PAIRED' && (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={busyAction !== null}
              className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Unplug className="w-3.5 h-3.5" />
              <span>DESCONECTAR</span>
            </button>
          )}
        </div>
      </div>

      {/* Core KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
          <span className="text-[10px] text-zinc-500 uppercase font-bold block">SESIÓN & ÚLTIMA CAPTURA</span>
          <span className="text-xs font-bold text-white block truncate" title={monitorState.sessionId}>
            {monitorState.sessionId}
          </span>
          <span className="text-[11px] text-cyan-400 block">
            {monitorState.lastCaptureUtc || 'SIN CAPTURA UTC'}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
          <span className="text-[10px] text-zinc-500 uppercase font-bold block">CATEGORÍAS DISPONIBLES</span>
          <span className="text-lg font-black text-emerald-400 block">
            {monitorState.availableCategories.length} / 5
          </span>
          <span className="text-[11px] text-zinc-400 block truncate">
            {monitorState.availableCategories.length > 0
              ? monitorState.availableCategories.join(', ')
              : 'Ninguna activa aún'}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1">
          <span className="text-[10px] text-zinc-500 uppercase font-bold block">MUESTRAS & SNAPSHOTS</span>
          <span className="text-lg font-black text-purple-300 block">
            {monitorState.sampleCount} muestras
          </span>
          <span className="text-[11px] text-zinc-400 block">
            {monitorState.snapshotsCount} snapshots retenidos (máx. {monitorState.config.maxSnapshots})
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
          <span className="text-[10px] text-zinc-500 uppercase font-bold flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-400" />
            FRECUENCIA DE ACTUALIZACIÓN
          </span>
          <div className="flex items-center gap-2">
            <select
              aria-label="Frecuencia de actualización automática"
              value={monitorState.refreshFrequencyMs}
              onChange={(e) => configure({ autoRefreshIntervalMs: Number(e.target.value) })}
              className="px-2.5 py-1 rounded-lg bg-[#0d111a] border border-zinc-700 text-xs text-white w-full"
            >
              <option value={1000}>1.000 ms (1 s)</option>
              <option value={2000}>2.000 ms (2 s)</option>
              <option value={3000}>3.000 ms (3 s)</option>
              <option value={5000}>5.000 ms (5 s)</option>
              <option value={10000}>10.000 ms (10 s)</option>
            </select>
          </div>
          <span className="text-[10px] text-zinc-500 block">
            Campos UNKNOWN: {monitorState.unknownFields.length}
          </span>
        </div>
      </div>

      {/* Category Cache Status & TTL Matrix */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
          <span className="text-xs font-bold uppercase text-purple-300 flex items-center gap-2">
            <Database className="w-4 h-4" />
            CACHÉ INDEPENDIENTE POR CATEGORÍA (UTC & TTL)
          </span>
          <span className="text-[10px] text-zinc-500">Reutiliza capturas vigentes; evita WMI redundante</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {CATEGORIES.map(({ id, label }) => {
            const entry = monitorState.cacheEntries[id];
            const hasData = Boolean(entry.data);
            return (
              <div
                key={id}
                className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-white">{label}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded border font-bold ${
                        hasData && !entry.isStale
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : hasData && entry.isStale
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {hasData ? (entry.isStale ? 'OBSOLETO' : 'VIGENTE') : 'VACÍO'}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-400 space-y-0.5">
                    <div>Seq #{entry.sequence} · TTL {entry.ttlMs} ms</div>
                    <div className="truncate" title={entry.capturedAtUtc || ''}>
                      UTC: {entry.capturedAtUtc || '—'}
                    </div>
                    {entry.lastError && (
                      <div className="text-rose-400 truncate" title={entry.lastError}>
                        Error: {entry.lastError}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRefreshCategory(id)}
                  disabled={busyAction !== null}
                  className="w-full py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-bold text-cyan-300 cursor-pointer disabled:opacity-50"
                >
                  {busyAction === `cat-${id}` ? 'CAPTURANDO...' : 'REFRESCAR'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Provenance Breakdown + Unknown Fields + Capture Errors */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Provenance Breakdown */}
        <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
          <div className="text-xs font-bold uppercase text-cyan-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            PROCEDENCIA DE DATOS
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(PROVENANCE_STYLES) as DataProvenance[]).map((prov) => (
              <div
                key={prov}
                className="p-2.5 rounded-lg bg-[#0d111a] border border-zinc-800 flex items-center justify-between"
              >
                <span className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${PROVENANCE_STYLES[prov].badge}`}>
                  {prov}
                </span>
                <span className="text-sm font-black text-white">
                  {monitorState.provenanceBreakdown[prov] ?? 0}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-zinc-500">
            SIMULATED debe permanecer en 0 durante capturas reales del agente local.
          </p>
        </div>

        {/* Unknown Fields */}
        <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-amber-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              CAMPOS UNKNOWN ({monitorState.unknownFields.length})
            </span>
          </div>
          {monitorState.unknownFields.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No hay campos evaluados aún o todos los sensores reportaron valores válidos.
            </p>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {monitorState.unknownFields.slice(0, 25).map((f) => (
                <div
                  key={f.id}
                  className="p-2 rounded-lg bg-[#0d111a] border border-zinc-800 text-[11px] flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-zinc-200 truncate">{f.id}</span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-zinc-800 text-amber-300 border border-zinc-700">
                      {f.validity}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400 truncate">
                    {f.errorMessage || 'SENSOR_UNAVAILABLE'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Capture Errors & Event Bus */}
        <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
          <div className="text-xs font-bold uppercase text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            ERRORES DE CAPTURA & EVENT BUS
          </div>

          {activeErrors.length > 0 ? (
            <div className="space-y-1.5">
              {activeErrors.map(([cat, err]) => (
                <div
                  key={cat}
                  className="p-2 rounded-lg bg-rose-950/30 border border-rose-500/30 text-[11px] text-rose-200"
                >
                  <strong className="uppercase">{cat}:</strong> {err}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-2 rounded-lg bg-emerald-950/20 border border-emerald-500/20 text-[11px] text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Sin errores activos en la última captura.</span>
            </div>
          )}

          <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
            {monitorState.recentEvents.slice(0, 12).map((evt) => (
              <div
                key={evt.id}
                className="text-[10px] text-zinc-400 flex items-center justify-between gap-2 border-b border-zinc-900 pb-1"
              >
                <span className="text-cyan-300 font-bold truncate">{evt.event}</span>
                <span className="truncate text-zinc-400">{evt.summary}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Engine Compatibility Bridge Preview */}
      {bridgePreview.baselineRes.baseline && (
        <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-emerald-300 flex items-center gap-2">
              <Cpu className="w-4 h-4" />
              PUENTE ACTIVO CON MOTORES EVO (BASELINE / COMPATIBILITY / THERMAL)
            </span>
            <span className="text-[10px] text-zinc-400">
              Machine: {bridgePreview.baselineRes.machine?.alias || 'N/A'} · Compatibilidad:{' '}
              {bridgePreview.compatRes.report?.overallStatus || 'UNKNOWN'}
            </span>
          </div>
          <p className="text-xs text-zinc-300 font-sans-editorial">
            {bridgePreview.baselineRes.baseline.summaryEs} Sensores térmicos directos:{' '}
            {bridgePreview.baselineRes.thermalSensorsAvailable ? 'DISPONIBLES' : 'UNKNOWN (sin driver Ring-0)'}.
          </p>
        </div>
      )}

      {/* Universal Data Fields Table */}
      <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase text-white flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-cyan-400" />
            CONTRATO UNIVERSAL DE DATOS ({filteredFields.length} campos)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={fieldSearch}
              onChange={(e) => setFieldSearch(e.target.value)}
              placeholder="Buscar ID, fuente..."
              aria-label="Buscar campo en contrato universal"
              className="px-2.5 py-1 rounded-lg bg-[#0d111a] border border-zinc-700 text-xs text-white w-44"
            />
            <select
              aria-label="Filtrar por categoría"
              value={fieldFilterCategory}
              onChange={(e) => setFieldFilterCategory(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#0d111a] border border-zinc-700 text-xs text-white"
            >
              <option value="ALL">Todas las categorías</option>
              <option value="hardware">hardware</option>
              <option value="telemetry">telemetry</option>
              <option value="processes">processes</option>
              <option value="network">network</option>
              <option value="services">services</option>
            </select>
            <select
              aria-label="Filtrar por procedencia"
              value={fieldFilterProvenance}
              onChange={(e) => setFieldFilterProvenance(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#0d111a] border border-zinc-700 text-xs text-white"
            >
              <option value="ALL">Todas las procedencias</option>
              {(Object.keys(PROVENANCE_STYLES) as DataProvenance[]).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-72 overflow-y-auto border border-zinc-900 rounded-lg">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead className="bg-[#0d111a] text-zinc-400 sticky top-0">
              <tr>
                <th className="p-2 border-b border-zinc-800">ID</th>
                <th className="p-2 border-b border-zinc-800">Valor</th>
                <th className="p-2 border-b border-zinc-800">Unidad</th>
                <th className="p-2 border-b border-zinc-800">Procedencia</th>
                <th className="p-2 border-b border-zinc-800">Validez</th>
                <th className="p-2 border-b border-zinc-800">Fuente</th>
                <th className="p-2 border-b border-zinc-800">Captura UTC</th>
              </tr>
            </thead>
            <tbody>
              {filteredFields.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-zinc-500">
                    Ejecutá ACTUALIZAR TODO o una categoría para inspeccionar campos capturados.
                  </td>
                </tr>
              ) : (
                filteredFields.slice(0, 120).map((field: UniversalDataField) => (
                  <tr key={field.id} className="border-b border-zinc-900/80 hover:bg-zinc-900/40">
                    <td className="p-2 font-bold text-zinc-200">{field.id}</td>
                    <td className="p-2 text-cyan-300 font-bold">
                      {field.value === null ? 'UNKNOWN' : String(field.value)}
                    </td>
                    <td className="p-2 text-zinc-400">{field.unit}</td>
                    <td className="p-2">
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded border font-bold ${
                          PROVENANCE_STYLES[field.provenance]?.badge || ''
                        }`}
                      >
                        {field.provenance}
                      </span>
                    </td>
                    <td className="p-2 text-zinc-300">{field.validity}</td>
                    <td className="p-2 text-zinc-400 max-w-[220px] truncate" title={field.source}>
                      {field.source}
                    </td>
                    <td className="p-2 text-zinc-500">{field.capturedAtUtc}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Technical JSON Inspector */}
      <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase text-cyan-300 flex items-center gap-2">
            <Terminal className="w-4 h-4" />
            INSPECTOR TÉCNICO JSON
          </span>

          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                ['latestSnapshot', 'Snapshot'],
                ['monitorState', 'MonitorState'],
                ['hardware', 'Hardware'],
                ['telemetry', 'Telemetry'],
                ['processes', 'Processes'],
                ['network', 'Network'],
                ['services', 'Services'],
                ['events', 'EventBus'],
              ] as [JsonTarget, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setJsonTarget(key)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase border cursor-pointer ${
                  jsonTarget === key
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleCopyJson}
              className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-bold text-zinc-200 flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>{copiedJson ? 'COPIADO' : 'COPIAR JSON'}</span>
            </button>
          </div>
        </div>

        <pre className="p-3 rounded-lg bg-[#05070b] border border-zinc-900 text-[11px] text-emerald-300 overflow-x-auto max-h-80 overflow-y-auto leading-relaxed">
          {jsonString}
        </pre>
      </div>
    </section>
  );
};

export default EvoDataCoreMonitor;
