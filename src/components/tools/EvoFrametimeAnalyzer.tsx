import React, { useMemo, useState } from 'react';
import { Activity, ArrowLeft, Download, FileBarChart, Info, RotateCcw, ShieldCheck } from 'lucide-react';
import { buildSyntheticMemoryFrametimeSeries, summarizeFrametimeSeries } from '../labs/tomo07/frametimeStatistics';
import { hashReportPayload } from '../../services/reportIntegrity';
import { downloadJsonArtifact } from '../education/tomo01/artifactDownload';

function parseDelimitedRow(line: string, delimiter: string): string[] | null {
  const cells: string[] = []; let cell = ''; let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') { cell += '"'; index += 1; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) { cells.push(cell.trim()); cell = ''; }
    else cell += char;
  }
  return quoted ? null : [...cells, cell.trim()];
}
function csvDelimiter(line: string): string {
  let quoted = false; const counts: Record<string, number> = { '\t': 0, ';': 0, ',': 0 };
  for (let index = 0; index < line.length; index += 1) {
    if (line[index] === '"') { if (quoted && line[index + 1] === '"') index += 1; else quoted = !quoted; }
    else if (!quoted && line[index] in counts) counts[line[index]] += 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}
const NUMERIC_CELL = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;
export function parseFrametimeCsv(text: string): { values: number[] | null; error: string | null } {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) return { values: null, error: 'Pegá una serie o elegí un fixture SIMULATED.' };
  const delimiter = csvDelimiter(lines[0]);
  const firstRow = parseDelimitedRow(lines[0], delimiter);
  if (!firstRow) return { values: null, error: 'Fila 1: comillas CSV sin cerrar.' };
  const cells = firstRow.map(cell => cell.trim().toLowerCase());
  const headerIndex = cells.findIndex(cell => ['frametime', 'frametimes', 'frametimems', 'frametime_ms', 'msbetweendisplaychange', 'msbetweenpresents'].includes(cell.replace(/[\s()]/g, '')));
  const start = headerIndex >= 0 || cells.some(cell => /[a-z]/i.test(cell)) ? 1 : 0;
  if (lines.length - start < 30) return { values: null, error: 'Se requieren al menos 30 cuadros; una serie breve no estabiliza percentiles.' };
  if (lines.length - start > 100_000) return { values: null, error: 'Máximo 100.000 cuadros por análisis local.' };
  // A one-column file (with or without header) may legitimately use comma decimals.
  const singleColumn = headerIndex >= 0 ? firstRow.length === 1 : lines.every(line => NUMERIC_CELL.test(line.trim().replace(/^"|"$/g, '')));
  const values: number[] = [];
  for (let index = start; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();
    const quotedSingle = singleColumn && (trimmed.startsWith('"') || trimmed.endsWith('"')) ? parseDelimitedRow(trimmed, delimiter) : null;
    const row = singleColumn ? trimmed.startsWith('"') || trimmed.endsWith('"') ? quotedSingle?.length === 1 ? quotedSingle : null : [trimmed] : parseDelimitedRow(trimmed, delimiter);
    const selected = row ? headerIndex >= 0 ? row[headerIndex] : row.length === 1 ? row[0] : null : null;
    if (!selected) return { values: null, error: `Fila ${index + 1}: indicá un encabezado frametime_ms cuando el CSV tiene varias columnas y comillas balanceadas.` };
    const normalized = selected.trim().replace(',', '.');
    if (!NUMERIC_CELL.test(normalized)) return { values: null, error: `Fila ${index + 1}: frametime debe ser numérico (sin unidades ni notación hexadecimal).` };
    const value = Number(normalized);
    if (!Number.isFinite(value) || value <= 0 || value > 5000) return { values: null, error: `Fila ${index + 1}: frametime inválido; debe ser >0 y ≤5000 ms.` };
    values.push(value);
  }
  return { values, error: null };
}

export const EvoFrametimeAnalyzer: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [preset, setPreset] = useState<'single_module_cl30' | 'dual_module_cl30'>('single_module_cl30');
  const [mode, setMode] = useState<'SIMULATED' | 'USER_SERIES'>('SIMULATED');
  const [csv, setCsv] = useState('frametime_ms\n8.3\n8.4\n8.2');
  const parsed = useMemo(() => mode === 'USER_SERIES' ? parseFrametimeCsv(csv) : null, [mode, csv]);
  const values = useMemo(() => mode === 'SIMULATED' ? buildSyntheticMemoryFrametimeSeries(preset) : parsed?.values || [], [mode, preset, parsed]);
  const summary = useMemo(() => summarizeFrametimeSeries(values), [values]);
  const maxMs = Math.max(...values, 33.33); const path = values.map((value, index) => `${index ? 'L' : 'M'}${(index / Math.max(1, values.length - 1) * 1000).toFixed(2)},${(220 - Math.min(maxMs, value) / maxMs * 200).toFixed(2)}`).join(' ');
  const cards = summary ? [
    ['N', String(summary.frameCount), 'cuadros'], ['P50 frametime', summary.medianFrametimeMs.toFixed(3), 'ms'], ['Media frametime', summary.meanFrametimeMs.toFixed(3), 'ms'],
    ['FPS medio', summary.meanFps.toFixed(2), 'FPS'], ['1% Low', summary.onePercentLowFps.toFixed(2), 'FPS'], ['P99 frametime', summary.p99FrametimeMs.toFixed(3), 'ms'],
  ] : [];
  const exportArtifact = () => {
    if (!summary) return;
    downloadJsonArtifact(`EVO-T01-frametime-${hashReportPayload(values).slice(0, 12)}.json`, {
      schemaVersion: 'EVO_TOMO01_FRAMETIME_ANALYSIS_V1', tomoId: '01', toolId: 'med-frametime-analyzer',
      sourceMode: mode === 'SIMULATED' ? 'SIMULATED' : 'USER_REPORTED', preset: mode === 'SIMULATED' ? preset : null,
      seriesSha256: hashReportPayload(values), units: 'ms', summary, series: values,
      definitions: { onePercentLow: 'k × 1000 / Σ(k frametimes más lentos), k=ceil(0.01×N)', p99: 'nearest-rank P99 de frametime; 1000/P99 no es 1% Low' },
      presentMonExecuted: false, physicalWindowsHardwareValidated: false,
    });
  };
  return <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6" data-testid="tomo01-frametime-analyzer">
    <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-xs font-bold text-zinc-400 hover:text-amber-300"><ArrowLeft size={15} />VOLVER</button>
    <header className="rounded-3xl border border-amber-400/25 bg-gradient-to-br from-amber-400/[0.07] to-[#0c1018] p-6 sm:p-8"><div className="font-mono-tech text-[10px] uppercase tracking-widest text-amber-300"><Activity size={14} className="mr-2 inline" />Tomo 01 · Módulo D · med-frametime-analyzer</div><h1 className="mt-3 font-display text-3xl font-black text-white">Analizador estadístico de frametimes</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-300">Analizá una serie determinista o pegá una columna CSV en milisegundos. Calcula distribución y percentiles; <strong>no captura PresentMon ni identifica por sí solo la causa física</strong>.</p></header>
    <section className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-4 rounded-3xl border border-zinc-800 bg-[#0c1018] p-5">
        <div className="flex rounded-xl border border-zinc-800 bg-zinc-950 p-1">{(["SIMULATED", "USER_SERIES"] as const).map(item => <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)} className={`flex-1 rounded-lg px-2 py-2 font-mono text-[10px] ${mode === item ? 'bg-amber-400 font-black text-zinc-950' : 'text-zinc-400'}`}>{item === 'SIMULATED' ? 'SERIE SINTÉTICA' : 'CSV PEGADO'}</button>)}</div>
        {mode === 'SIMULATED' ? <label className="block text-xs font-bold text-zinc-300">Fixture didáctico<select aria-label="Preset de frametime" value={preset} onChange={event => setPreset(event.target.value as typeof preset)} className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-xs text-white"><option value="single_module_cl30">A · 1 módulo DDR5-6000 CL30 (SIMULATED)</option><option value="dual_module_cl30">B · 2 módulos DDR5-6000 CL30 (SIMULATED)</option></select></label> : <label className="block text-xs font-bold text-zinc-300">CSV · una columna o encabezado <code>frametime_ms</code><textarea aria-label="Serie CSV de frametimes" rows={14} value={csv} onChange={event => setCsv(event.target.value)} className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white" /></label>}
        <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/[0.03] p-3 text-[11px] leading-5 text-zinc-400"><Info size={13} className="mr-1 inline text-cyan-300" />Un CSV pegado es <strong>USER_REPORTED</strong> hasta contar con origen, máquina, timestamp y captura admisible. No se etiqueta MEASURED automáticamente.</div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => { setPreset('single_module_cl30'); setMode('SIMULATED'); }} className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-3 py-2 text-xs text-zinc-300"><RotateCcw size={13} />RESTABLECER</button><button type="button" disabled={!summary} onClick={exportArtifact} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-zinc-950 disabled:opacity-30"><Download size={13} />EXPORTAR JSON + SERIE</button></div>
      </div>
      <div className="space-y-4 rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-6">
        {parsed?.error && <div role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/[0.04] p-3 text-xs text-amber-100">{parsed.error}</div>}
        {summary ? <><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{cards.map(([label, value, unit]) => <div key={label} data-frametime-stat={label} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3"><div className="font-mono text-[9px] uppercase text-zinc-500">{label}</div><div className="mt-1 font-display text-xl font-black text-white">{value} <span className="font-mono text-[10px] text-cyan-300">{unit}</span></div></div>)}</div>
          <figure className="rounded-2xl border border-zinc-800 bg-[#070a10] p-4"><figcaption className="flex items-center justify-between font-mono text-[10px] uppercase text-cyan-300"><span>Serie temporal · escala 0–{maxMs.toFixed(1)} ms</span><span className="text-zinc-500">{mode === 'SIMULATED' ? 'SIMULATED' : 'USER_REPORTED'}</span></figcaption><svg viewBox="0 0 1000 240" preserveAspectRatio="none" className="mt-4 h-64 w-full" role="img" aria-label={`Serie de ${summary.frameCount} cuadros; P50 ${summary.medianFrametimeMs} ms; P99 ${summary.p99FrametimeMs} ms; 1% Low ${summary.onePercentLowFps} FPS.`}><line x1="0" y1="220" x2="1000" y2="220" stroke="#27272a" /><path d={path} fill="none" stroke={mode === 'SIMULATED' ? '#22d3ee' : '#fbbf24'} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg></figure>
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-xs leading-6 text-zinc-300"><strong className="text-amber-300">Lectura correcta:</strong> 1% Low resume el tramo más lento como <code>k×1000/Σ(ms)</code>. P99 FPS (<code>1000/P99 ms</code>) es otra métrica. Ninguno atribuye el pico a shader, almacenamiento, RAM o driver sin contraste controlado.</div>
        </> : <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-zinc-800 text-center text-sm text-zinc-500"><div><FileBarChart className="mx-auto mb-3" size={32} />Esperando una serie válida de ≥30 cuadros.<br />Los valores inválidos permanecen UNKNOWN.</div></div>}
      </div>
    </section>
    <p className="flex items-center gap-2 text-[10px] text-zinc-600"><ShieldCheck size={12} />Motor compartido frametimeStatistics · physicalWindowsHardwareValidated=false · PresentMon no ejecutado por el navegador</p>
  </div>;
};
