import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Cpu,
  Zap,
  Activity,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  X,
  Gauge,
  Sparkles,
  Info,
  Copy,
  Check,
  Save,
  Download,
  RotateCcw,
} from 'lucide-react';
import {
  calculateRamLatency,
  COMMON_RAM_PRESETS,
} from '../../utils/ramLatencyUtils';
import { useEvoDialogA11y } from '../system/useEvoDialogA11y';
import { useOptionalEvoLearning } from '../../education/EvoLearningContext';
import { validateRamToolInput } from '../../education/tomo01/toolResultEngine';
import { downloadJsonArtifact } from '../education/tomo01/artifactDownload';
import type { LearningEvidence } from '../../education/contracts';

type NumericField = number | '';
const DRAFT_KEY = 'evo_tool_ram_latency_draft_v1';
const RAM_LAB_ACTIVITY_ID = 'practice:tomo-01:memory-bandwidth-pressure';
function parseDraft(value: any) {
  if (value?.schemaVersion !== 'EVO_RAM_TOOL_DRAFT_V1') return null;
  const field = (input: unknown): NumericField => input === '' ? '' : typeof input === 'number' && Number.isFinite(input) ? input : '';
  return { freq: field(value.freq), cl: field(value.cl), trcd: field(value.trcd), trp: field(value.trp), tras: field(value.tras), topology: ['single', 'dual', 'quad'].includes(value.topology) ? value.topology as 'single' | 'dual' | 'quad' : 'dual' as const };
}
function loadLegacyDraft() {
  try { return parseDraft(JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null')); } catch { return null; }
}

interface EvoLatencyCalculatorProps {
  onClose?: () => void;
  isModal?: boolean;
}

export const EvoLatencyCalculator: React.FC<EvoLatencyCalculatorProps> = ({
  onClose,
  isModal = false,
}) => {
  const learning = useOptionalEvoLearning();
  const [initialDraft] = useState(() => {
    const profileDraft = parseDraft(learning?.profile.journey.tomo01.drafts?.[RAM_LAB_ACTIVITY_ID]?.payload?.ramToolDraft);
    if (profileDraft) return { draft: profileDraft, migrated: false };
    const legacy = loadLegacyDraft();
    return { draft: legacy, migrated: Boolean(legacy) };
  });
  const [freq, setFreq] = useState<NumericField>(initialDraft.draft?.freq ?? 6000);
  const [cl, setCl] = useState<NumericField>(initialDraft.draft?.cl ?? 30);
  const [trcd, setTrcd] = useState<NumericField>(initialDraft.draft?.trcd ?? 38);
  const [trp, setTrp] = useState<NumericField>(initialDraft.draft?.trp ?? 38);
  const [tras, setTras] = useState<NumericField>(initialDraft.draft?.tras ?? 96);
  const [topology, setTopology] = useState<'single' | 'dual' | 'quad'>(initialDraft.draft?.topology ?? 'dual');
  const [copied, setCopied] = useState<boolean>(false);
  const [savedEvidence, setSavedEvidence] = useState<LearningEvidence | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(initialDraft.draft ? initialDraft.migrated ? 'Borrador previo recuperado; se migrará al perfil V2.' : 'Borrador RAM restaurado desde perfil V2.' : null);
  const [actionError, setActionError] = useState<string | null>(null);
  useEffect(() => {
    setSavedEvidence(null);
    const timer = window.setTimeout(() => {
      if (!learning) { setActionError('El perfil V2 no está disponible para conservar el borrador RAM.'); return; }
      const ok = learning.saveTomo01Draft(RAM_LAB_ACTIVITY_ID, { ramToolDraft: { schemaVersion: 'EVO_RAM_TOOL_DRAFT_V1', freq, cl, trcd, trp, tras, topology, updatedAtUtc: new Date().toISOString() } });
      if (!ok) { setActionError('No se pudo conservar el borrador RAM en el perfil V2.'); return; }
      if (initialDraft.migrated) { try { localStorage.removeItem(DRAFT_KEY); } catch { /* V2 ya es la copia canónica. */ } }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [freq, cl, trcd, trp, tras, topology, learning?.saveTomo01Draft, Boolean(learning), initialDraft.migrated]);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  useEvoDialogA11y(isModal, () => onClose?.(), dialogRef, closeButtonRef);

  const validatedValues = useMemo(() => {
    if ([freq, cl, trcd, trp, tras].some(value => value === '')) return { values: null, error: 'Completá MT/s, CL, tRCD, tRP y tRAS; un vacío no se convierte en cero.' };
    try {
      const values = { frequencyMTs: Number(freq), cl: Number(cl), tRcd: Number(trcd), tRp: Number(trp), tRas: Number(tras), channelTopology: topology };
      validateRamToolInput(values);
      return { values, error: null };
    } catch (error) { return { values: null, error: error instanceof Error ? error.message : 'Entrada inválida.' }; }
  }, [freq, cl, trcd, trp, tras, topology]);

  // Single source of truth calculation
  const metrics = useMemo(() => {
    if (!validatedValues.values) return { absoluteLatencyNs: null, tCkNs: null, bandwidthGBs: null, evaluation: 'UNKNOWN' as const, evaluationText: 'UNKNOWN — corregí los parámetros; un vacío nunca se calcula como cero' };
    return calculateRamLatency({
      frequencyMhz: validatedValues.values.frequencyMTs, cl: validatedValues.values.cl,
      tRcd: validatedValues.values.tRcd, tRp: validatedValues.values.tRp, tRas: validatedValues.values.tRas,
      channelTopology: validatedValues.values.channelTopology,
    });
  }, [validatedValues.values]);

  const applyPreset = (preset: (typeof COMMON_RAM_PRESETS)[0]) => {
    setFreq(preset.freq);
    setCl(preset.cl);
    setTrcd(preset.trcd);
    setTrp(preset.trp);
    setTras(preset.tras);
  };

  const reset = () => { setFreq(6000); setCl(30); setTrcd(38); setTrp(38); setTras(96); setTopology('dual'); setSavedEvidence(null); setActionMessage('Parámetros restablecidos; el historial del Expediente no se borró.'); setActionError(null); };
  const saveToDossier = () => {
    setActionError(null); setActionMessage(null);
    if (!validatedValues.values || !learning) { setActionError(validatedValues.error || 'El Expediente V2 no está disponible.'); return; }
    const evidence = learning.recordTomo01RamToolResult(validatedValues.values);
    if (!evidence) { setActionError(learning.storageError || 'No se pudo guardar el cálculo.'); return; }
    setSavedEvidence(evidence); setActionMessage(`Guardado en Expediente V2 · ${evidence.id} · DERIVED, no acredita Lab C por sí solo.`);
  };

  const handleCopyReport = async () => {
    const reportText = `[EVO LABS // CÁLCULO TEÓRICO tCL · NO PERICIAL]
--------------------------------------------------
Tasa de transferencia RAM: ${freq} MT/s
Timings: CL${cl}-${trcd}-${trp}-${tras}
Topología: ${topology.toUpperCase()} CHANNEL
tCL teórico (no latencia total): ${metrics.absoluteLatencyNs ?? 'UNKNOWN'} ns
Tiempo de Ciclo tCK: ${metrics.tCkNs ?? 'UNKNOWN'} ns
Ancho PHY Teórico: ${metrics.bandwidthGBs ?? 'UNKNOWN'} GB/s
Banda didáctica tCL: ${metrics.evaluationText}
Fórmula: tCL teórico (ns) = (CL × 2000) / tasa (MT/s)`;

    if (!validatedValues.values) { setActionError(validatedValues.error); return; }
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true); setActionError(null);
      setTimeout(() => setCopied(false), 2000);
    } catch { setActionError('El portapapeles no está disponible; usá Exportar JSON.'); }
  };

  const content = (
    <div className="space-y-6 font-mono-tech">
      {/* HEADER DE HERRAMIENTA */}
      <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-400" />
            <span className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
              HERRAMIENTA TEÓRICA // tCL Y ANCHO PHY
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-black text-white uppercase tracking-tight">
            CALCULADOR DE LATENCIA RAM
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 font-sans-editorial max-w-2xl">
            Calcula tCL teórico (CL × 2000 / MT/s) y ancho PHY decimal. No mide latencia total, cachés, IMC, timings secundarios ni rendimiento del equipo.
          </p>
        </div>

        {onClose && (
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* METRIC RESULT BANNER */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* LATENCIA PRINCIPAL */}
        <div
          className={`p-5 rounded-2xl border flex flex-col justify-between ${
            metrics.evaluation === 'LOW_TCL_REFERENCE'
              ? 'bg-cyan-950/40 border-cyan-500/40'
              : metrics.evaluation === 'MID_TCL_REFERENCE' || metrics.evaluation === 'UNKNOWN'
              ? 'bg-sky-950/40 border-sky-500/40'
              : 'bg-rose-950/40 border-rose-500/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold text-zinc-400">
              tCL TEÓRICO (SÓLO CAS)
            </span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="my-2">
            <span className="text-4xl sm:text-5xl font-display font-black text-white tracking-tight">
              {metrics.absoluteLatencyNs ?? 'UNKNOWN'}
            </span>
            {metrics.absoluteLatencyNs !== null && <span className="text-lg font-bold text-zinc-400 ml-1.5">ns</span>}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
            {metrics.evaluation === 'LOW_TCL_REFERENCE' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            ) : metrics.evaluation === 'MID_TCL_REFERENCE' || metrics.evaluation === 'UNKNOWN' ? (
              <Info className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            )}
            <span
              className={
                metrics.evaluation === 'LOW_TCL_REFERENCE'
                  ? 'text-cyan-300'
                  : metrics.evaluation === 'MID_TCL_REFERENCE' || metrics.evaluation === 'UNKNOWN'
                  ? 'text-sky-400'
                  : 'text-rose-400'
              }
            >
              {metrics.evaluationText}
            </span>
          </div>
        </div>

        {/* TIEMPO DE CICLO tCK */}
        <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold text-zinc-400">
              TIEMPO DE CICLO (tCK)
            </span>
            <Zap className="w-4 h-4 text-amber-400" />
          </div>
          <div className="my-2">
            <span className="text-3xl sm:text-4xl font-display font-black text-white tracking-tight">
              {metrics.tCkNs ?? 'UNKNOWN'}
            </span>
            {metrics.tCkNs !== null && <span className="text-base font-bold text-zinc-400 ml-1.5">ns / ciclo</span>}
          </div>
          <p className="text-[10px] text-zinc-500 font-sans-editorial">
            Duración exacta de un pulso de reloj en el bus de memoria.
          </p>
        </div>

        {/* ANCHO DE BANDA TEÓRICO */}
        <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold text-zinc-400">
              ANCHO DE BANDA TEÓRICO
            </span>
            <Gauge className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="my-2">
            <span className="text-3xl sm:text-4xl font-display font-black text-white tracking-tight">
              {metrics.bandwidthGBs ?? 'UNKNOWN'}
            </span>
            {metrics.bandwidthGBs !== null && <span className="text-base font-bold text-zinc-400 ml-1.5">GB/s</span>}
          </div>
          <div className="text-[10px] text-zinc-400 uppercase font-bold">
            TOPOLOGÍA: <span className="text-emerald-400">{topology.toUpperCase()} CHANNEL</span>
          </div>
        </div>
      </div>

      {/* CONTROLES E INPUTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PARÁMETROS CONFIGURABLES */}
        <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
            <h3 className="text-sm font-bold text-white uppercase flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              PARÁMETROS DE MEMORIA
            </h3>
            <span className="text-[10px] text-zinc-500">EDITAR VALORES</span>
          </div>

          <div className="space-y-4">
            {/* Tasa de transferencia DDR; no equivale al reloj de E/S en MHz */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-300 font-bold">TASA DDR (MT/s)</span>
                <span className="flex items-center gap-1 text-emerald-400"><input aria-label="Tasa RAM numérica (MT/s)" type="number" min="2133" max="8400" step="1" value={freq} onChange={event => setFreq(event.target.value === '' ? '' : Number(event.target.value))} className="w-20 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-right text-xs" /> MT/s</span>
              </div>
              <input
                type="range"
                aria-label="Frecuencia RAM de cálculo (MT/s)"
                min="2133"
                max="8400"
                step="1"
                value={freq === '' ? 2133 : freq}
                onChange={(e) => setFreq(Number(e.target.value))}
                className="w-full h-8 accent-emerald-400 cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-zinc-500">
                <span>2133 (DDR4)</span>
                <span>6000 (DDR5 Sweet Spot)</span>
                <span>8400 (OC)</span>
              </div>
            </div>

            {/* CAS Latency CL */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-300 font-bold">CAS LATENCY (CL / tCL)</span>
                <span className="flex items-center gap-1 text-emerald-400">CL <input aria-label="CAS latency numérica" type="number" min="1" max="128" step="1" value={cl} onChange={event => setCl(event.target.value === '' ? '' : Number(event.target.value))} className="w-16 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-right text-xs" /></span>
              </div>
              <input
                type="range"
                aria-label="CAS latency tCL de cálculo"
                min="10"
                max="48"
                step="1"
                value={cl === '' ? 10 : cl}
                onChange={(e) => setCl(Number(e.target.value))}
                className="w-full h-8 accent-emerald-400 cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-zinc-500">
                <span>CL 10</span>
                <span>CL 30 (EXPO)</span>
                <span>CL 48</span>
              </div>
            </div>

            {/* TIMINGS SECUNDARIOS (tRCD, tRP, tRAS) */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-[10px] text-zinc-400 font-bold mb-1">tRCD</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={trcd}
                  onChange={(e) => setTrcd(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 font-bold mb-1">tRP</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={trp}
                  onChange={(e) => setTrp(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 font-bold mb-1">tRAS</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={tras}
                  onChange={(e) => setTras(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white font-mono"
                />
              </div>
            </div>

            {/* TOPOLOGÍA DE CANALES */}
            <div className="space-y-1.5 pt-2">
              <span className="block text-[10px] text-zinc-400 font-bold uppercase">
                CANALES DE MEMORIA (TOPOLOGÍA)
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['single', 'dual', 'quad'] as const).map((top) => (
                  <button
                    key={top}
                    type="button"
                    onClick={() => setTopology(top)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold uppercase border transition-colors cursor-pointer ${
                      topology === top
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    {top} CHANNEL
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* PRESETS Y ALCANCE DEL CÁLCULO */}
        <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-white uppercase flex items-center gap-2 border-b border-zinc-900 pb-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              PRESETS RÁPIDOS DE MERCADO
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {COMMON_RAM_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="p-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-900 border border-zinc-800 hover:border-emerald-500/40 text-left transition-colors cursor-pointer group"
                >
                  <div className="text-[11px] font-bold text-white group-hover:text-emerald-300 transition-colors">
                    {preset.label}
                  </div>
                  <div className="text-[9px] text-zinc-500">
                    {preset.freq} MT/s // CL{preset.cl}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-2">
            <div className="text-[11px] font-bold text-emerald-400 uppercase flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5" />
              FÓRMULA FÍSICA APLICADA
            </div>
            <p className="text-[11px] text-zinc-300 leading-relaxed font-sans-editorial">
              <strong className="font-mono text-emerald-300">tCL teórico (ns) = (CL × 2000) / MT/s</strong>
              <br />
              DDR5-6000 CL30 y DDR4-3200 CL16 tienen el mismo tCL teórico de 10 ns. Eso no implica igual latencia total, ancho efectivo ni FPS; tRCD/tRP/tRAS se documentan pero no entran en esta fórmula tCL.
            </p>
          </div>

          {validatedValues.error && <div role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/[0.04] p-3 text-[11px] leading-5 text-amber-100">{validatedValues.error} tCL/PHY permanecen UNKNOWN si sus propias entradas no son válidas.</div>}
          <div className="grid gap-2 sm:grid-cols-2">
            {learning && <button type="button" disabled={!validatedValues.values} onClick={saveToDossier} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black uppercase text-zinc-950 disabled:cursor-not-allowed disabled:opacity-30"><Save className="h-4 w-4" />GUARDAR EN EXPEDIENTE V2</button>}
            <button type="button" disabled={!validatedValues.values} onClick={() => validatedValues.values && downloadJsonArtifact(`EVO-RAM-${freq}-CL${cl}.json`, { schemaVersion: 'EVO_RAM_CALCULATION_V1', provenance: 'DERIVED', scope: 'NOT_APPLICABLE', input: validatedValues.values, output: metrics, limit: 'tCL teórico y PHY; no medición física ni latencia total.' })} className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/35 px-4 py-2.5 text-xs font-bold uppercase text-cyan-300 disabled:opacity-30"><Download className="h-4 w-4" />EXPORTAR JSON</button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase text-zinc-400 hover:text-white"><RotateCcw className="h-3.5 w-3.5" />Restablecer y repetir</button>
            {savedEvidence && <button type="button" onClick={() => downloadJsonArtifact(`${savedEvidence.id}.json`, savedEvidence)} className="text-[10px] font-bold uppercase text-emerald-300">Descargar evidencia sellada</button>}
          </div>
          {actionMessage && <p role="status" className="rounded-xl border border-emerald-400/25 bg-emerald-400/[0.04] p-3 text-[10px] leading-5 text-emerald-200">{actionMessage}</p>}
          {actionError && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-400/[0.04] p-3 text-[10px] leading-5 text-rose-200">{actionError}</p>}
          <button
            type="button"
            onClick={handleCopyReport}
            disabled={!validatedValues.values}
            className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white text-xs font-bold uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-400">CÁLCULO COPIADO AL PORTAPAPELES</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-zinc-400" />
                <span>COPIAR CÁLCULO TEÓRICO</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto" ref={dialogRef} role="dialog" aria-modal="true" aria-label="Calculador teórico de latencia RAM" tabIndex={-1}>
        <div className="max-w-4xl w-full bg-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl my-auto">
          {content}
        </div>
      </div>
    );
  }

  return content;
};
