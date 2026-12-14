import React, { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, Check, CheckCircle2, Clipboard, Clock3, Copy, Download, ExternalLink, FlaskConical, Gauge, Laptop, LockKeyhole, Play, RotateCcw, ShieldCheck, TerminalSquare, XCircle } from 'lucide-react';
import { useEvoLearning } from '../../../education/EvoLearningContext';
import { useEvoData } from '../../../evoDataCore';
import { useEvoOperating } from '../../../evoLab/EvoOperatingContext';
import { createExamAttemptSeed } from '../../../education/assessmentEngine';
import type { LearningEvidence } from '../../../education/contracts';
import type { Tomo01LabDefinition, Tomo01LabResponse, Tomo01LabScenario } from '../../../education/tomo01/labDefinitions';
import { createSimulatedLabScenario } from '../../../education/tomo01/labDefinitions';
import {
  createTomo01LabEvidence, orderedLabTasks, orderedTaskOptions, prepareTomo01LabAttempt,
  replayTomo01LabEvidence, type Tomo01LabAttemptArtifact,
} from '../../../education/tomo01/labEngine';
import { resolveRealLabScenario, TOMO01_REAL_INVENTORY_MAX_AGE_MS } from '../../../education/tomo01/realLabAdapter';
import { downloadJsonArtifact } from './artifactDownload';

const PhaseTitle: Record<string, string> = { WORKBENCH: '01 · MESA DE TRABAJO', DIAGNOSIS: '02 · DIAGNÓSTICO', SYNTHESIS: '03 · SÍNTESIS Y TRANSFERENCIA' };

function LabSeriesChart({ label, unit, values }: { label: string; unit: string; values: number[] }) {
  const width = 680; const height = 190; const pad = 32;
  const max = Math.max(...values, 1) * 1.12;
  const points = values.map((value, index) => `${pad + index * ((width - pad * 2) / Math.max(1, values.length - 1))},${height - pad - (value / max) * (height - pad * 2)}`).join(' ');
  const isLine = values.length > 8;
  return <figure className="rounded-2xl border border-zinc-800 bg-[#070a10] p-4">
    <figcaption className="mb-2 flex items-center justify-between gap-2"><span className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-wider text-cyan-300"><Activity size={14} />{label}</span><span className="font-mono text-[9px] text-zinc-500">N={values.length} · max {Math.max(...values)} {unit}</span></figcaption>
    <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full" role="img" aria-label={`${label}: ${values.join(', ')} ${unit}`}>
      {[0.25, 0.5, 0.75, 1].map(fraction => <line key={fraction} x1={pad} x2={width - pad} y1={height - pad - fraction * (height - pad * 2)} y2={height - pad - fraction * (height - pad * 2)} stroke="#27272a" strokeDasharray="4 6" />)}
      {isLine ? <><polyline points={points} fill="none" stroke="#22d3ee" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />{values.map((value, index) => { const [x, y] = points.split(' ')[index].split(','); return <circle key={index} cx={x} cy={y} r={values.length > 40 ? 1.8 : 3.5} fill={value > Math.max(...values) * 0.8 ? '#fbbf24' : '#22d3ee'} />; })}</>
        : values.map((value, index) => { const slot = (width - pad * 2) / values.length; const barHeight = (value / max) * (height - pad * 2); return <g key={index}><rect x={pad + index * slot + slot * 0.15} y={height - pad - barHeight} width={slot * 0.7} height={barHeight} rx="5" fill={index === 0 ? '#f59e0b' : '#22d3ee'} opacity="0.8" /><text x={pad + index * slot + slot / 2} y={height - 10} textAnchor="middle" fill="#a1a1aa" fontSize="11">{value}</text></g>; })}
      <text x={pad} y={16} fill="#71717a" fontSize="10">{Number(max.toFixed(2))} {unit}</text>
    </svg>
    <div className="flex justify-between px-1 font-mono text-[9px] text-zinc-600"><span>muestra 1</span><span>muestra {values.length}</span></div>
  </figure>;
}

export const Tomo01LabRunner: React.FC<{
  lab: Tomo01LabDefinition;
  onPassed: () => void;
  onOpenPassport: () => void;
  onTool: (action: Tomo01LabDefinition['tools'][number]['action'], id: string) => void;
}> = ({ lab, onPassed, onOpenPassport, onTool }) => {
  const { submitTomo01Lab, getActivityEvidence, storageError } = useEvoLearning();
  const { snapshot } = useEvoData();
  const operating = useEvoOperating();
  const [sourceMode, setSourceMode] = useState<'SIMULATED' | 'REAL'>('SIMULATED');
  const [attemptSeed, setAttemptSeed] = useState(() => createExamAttemptSeed(lab.id));
  const [responses, setResponses] = useState<Record<string, Tomo01LabResponse>>({});
  const [result, setResult] = useState<LearningEvidence | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [clockMs, setClockMs] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setClockMs(Date.now()), 30000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { setSourceMode('SIMULATED'); setAttemptSeed(createExamAttemptSeed(lab.id)); setResponses({}); setResult(null); setLocalError(null); }, [lab.id]);

  const realEligibility = useMemo(() => resolveRealLabScenario(lab, {
    snapshot, activeMachineId: operating.activeRecord.ref.machineId, workspaceSessionId: operating.session.workspaceSessionId,
    nowUtc: new Date(clockMs).toISOString(),
  }), [lab, snapshot, operating.activeRecord.ref.machineId, operating.session.workspaceSessionId, clockMs]);
  const realReasons = [...(operating.mode === 'REAL' && operating.activeRecord.ref.kind === 'PHYSICAL' ? [] : ['Activá el entorno REAL sobre la máquina física emparejada; un clon Twin nunca habilita evidencia física.']), ...realEligibility.reasons];
  const scenario: Tomo01LabScenario = useMemo(() => sourceMode === 'REAL' && realEligibility.scenario ? realEligibility.scenario : createSimulatedLabScenario(lab), [sourceMode, realEligibility.scenario, lab]);
  const prepared = useMemo(() => prepareTomo01LabAttempt(lab, scenario, attemptSeed), [lab, scenario, attemptSeed]);
  const tasks = useMemo(() => orderedLabTasks(lab, prepared), [lab, prepared]);
  const answered = lab.tasks.filter(task => { const value = responses[task.id]; return typeof value === 'number' || (typeof value === 'string' && value.trim().length > 0) || (Array.isArray(value) && value.length > 0); }).length;
  const artifact = result?.artifact as unknown as Tomo01LabAttemptArtifact | undefined;
  const replay = result ? replayTomo01LabEvidence(result) : null;
  const passed = result?.status === 'PASSED' && replay?.valid;
  const previousBest = getActivityEvidence(lab.id).filter(item => replayTomo01LabEvidence(item).valid).sort((a, b) => (b.scorePct || 0) - (a.scorePct || 0))[0];
  const captureAgeSeconds = snapshot?.capturedAtUtc ? Math.max(0, Math.round((clockMs - Date.parse(snapshot.capturedAtUtc)) / 1000)) : null;

  const chooseReal = () => {
    setLocalError(null);
    if (operating.mode !== 'REAL') {
      const accepted = operating.setEnvironmentMode('REAL');
      if (!accepted) { setLocalError('No se pudo activar REAL: verificá emparejamiento Windows y seleccioná el registro físico, no un clon.'); return; }
    }
    setSourceMode('REAL'); setResponses({}); setResult(null); setAttemptSeed(createExamAttemptSeed(`${lab.id}:real`));
  };
  const chooseSimulated = () => { setSourceMode('SIMULATED'); setResponses({}); setResult(null); setLocalError(null); setAttemptSeed(createExamAttemptSeed(lab.id)); };
  const newAttempt = () => { setResponses({}); setResult(null); setLocalError(null); setAttemptSeed(createExamAttemptSeed(`${lab.id}:${sourceMode.toLowerCase()}`)); };
  const submit = () => {
    setLocalError(null);
    if (sourceMode === 'REAL') {
      const fresh = resolveRealLabScenario(lab, { snapshot, activeMachineId: operating.activeRecord.ref.machineId, workspaceSessionId: operating.session.workspaceSessionId });
      if (operating.mode !== 'REAL' || !fresh.eligible || !fresh.scenario || fresh.scenario.capturedAtUtc !== scenario.capturedAtUtc) {
        setLocalError(`REAL_EXPIRED_OR_INELIGIBLE: la captura dejó de ser elegible o cambió. Renová el snapshot antes de calificar. ${fresh.reasons.join(' ')}`); return;
      }
    }
    const evidence = createTomo01LabEvidence({ lab, scenario, prepared, responses, workspaceSessionId: operating.session.workspaceSessionId });
    const saved = submitTomo01Lab({ practiceId: lab.id, scenario, prepared, responses });
    if (!saved) { setLocalError(storageError || 'No se pudo persistir el intento.'); return; }
    // Defensive check: provider persistence must return the exact artifact graded by this workbench.
    if (saved.id !== evidence.id) { setLocalError('LAB_ATTEMPT_ID_PROVIDER_MISMATCH'); return; }
    setResult(saved);
  };
  const copyCommand = async () => {
    if (!scenario.command) return;
    try { await navigator.clipboard.writeText(scenario.command.code); setCopied(true); window.setTimeout(() => setCopied(false), 1500); }
    catch { setLocalError('El navegador no permitió copiar; seleccioná el comando manualmente.'); }
  };

  return <div className="space-y-6" data-testid="tomo01-lab-runner" data-lab-id={lab.id} data-lab-mode={scenario.mode}>
    <header className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-cyan-400/[0.07] via-[#0c1018] to-[#0c1018] p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[9px] uppercase tracking-widest"><span className="rounded-full border border-cyan-400/30 px-2.5 py-1 text-cyan-300">{lab.methodStage}</span><span className="text-zinc-500">Módulo {lab.moduleCode} · v{lab.version}</span><span className="inline-flex items-center gap-1 text-zinc-500"><Clock3 size={12} />{lab.estimatedMinutes} min</span>{previousBest && <span className="ml-auto text-emerald-300">Mejor replay: {previousBest.scorePct}% · {previousBest.scope}</span>}</div>
      <h2 className="mt-4 font-display text-2xl font-black text-white sm:text-3xl">{lab.title}</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-300">{lab.objective}</p>
      <div className="mt-5 flex flex-wrap gap-2">{lab.tools.map(tool => <button key={tool.id} type="button" onClick={() => tool.action === 'PASSPORT' ? onOpenPassport() : onTool(tool.action, tool.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950/60 px-3 py-2 font-mono-tech text-[9px] text-zinc-300 hover:border-cyan-400/50 hover:text-cyan-200"><ExternalLink size={12} />{tool.label}</button>)}</div>
    </header>

    <section className="rounded-2xl border border-zinc-800 bg-[#0c1018] p-4 sm:p-5" aria-label="Fuente y procedencia del laboratorio">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"><div><div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-zinc-400">Fuente experimental</div><p className="mt-1 text-xs text-zinc-500">La procedencia queda sellada en el intento; cambiar de fuente inicia otra mesa.</p></div><div className="flex rounded-xl border border-zinc-800 bg-zinc-950 p-1"><button type="button" onClick={chooseSimulated} aria-pressed={sourceMode === 'SIMULATED'} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${sourceMode === 'SIMULATED' ? 'bg-fuchsia-400/15 text-fuchsia-200' : 'text-zinc-500'}`}><FlaskConical size={14} />SIMULATED</button>{lab.supportsRealSnapshot && <button type="button" onClick={chooseReal} aria-pressed={sourceMode === 'REAL'} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${sourceMode === 'REAL' ? 'bg-emerald-400/15 text-emerald-200' : 'text-zinc-500'}`}><Laptop size={14} />REAL · DATACORE</button>}</div></div>
      {sourceMode === 'REAL' && <div className={`mt-4 rounded-xl border p-4 text-xs leading-5 ${realReasons.length ? 'border-amber-400/30 bg-amber-400/[0.05] text-amber-100' : 'border-emerald-400/30 bg-emerald-400/[0.05] text-emerald-100'}`} role="status">{realReasons.length ? <><strong className="flex items-center gap-2"><LockKeyhole size={14} />REAL todavía no elegible; la mesa permanece SIMULATED.</strong><ul className="mt-2 list-disc pl-5">{realReasons.map(reason => <li key={reason}>{reason}</li>)}</ul></> : <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><strong className="inline-flex items-center gap-2"><ShieldCheck size={14} />SNAPSHOT FÍSICO ELEGIBLE</strong><span>edad {captureAgeSeconds ?? 'UNKNOWN'} s / {TOMO01_REAL_INVENTORY_MAX_AGE_MS / 1000} s</span><span className="break-all font-mono text-[9px]">{scenario.snapshotId}</span></div>}</div>}
    </section>

    <section className="space-y-4 rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-amber-300">Escenario · {scenario.scenarioId}</div><h3 className="mt-2 text-xl font-black text-white">{scenario.title}</h3></div><span className={`rounded-full border px-3 py-1 font-mono text-[9px] ${scenario.mode === 'REAL' ? 'border-emerald-400/40 text-emerald-300' : 'border-fuchsia-400/40 text-fuchsia-300'}`}>{scenario.provenance}</span></div>
      <p className="text-sm leading-6 text-zinc-300">{scenario.context}</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{scenario.facts.map(fact => <div key={fact.label} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3"><div className="font-mono text-[9px] uppercase text-zinc-500">{fact.label}</div><div className="mt-1 text-xs font-bold leading-5 text-zinc-200">{fact.value}</div>{fact.provenance && <div className="mt-1 font-mono text-[8px] text-cyan-400">{fact.provenance}</div>}</div>)}</div>
      {scenario.series && <LabSeriesChart {...scenario.series} />}
      {scenario.tables.map(table => <div key={table.title} className="overflow-hidden rounded-xl border border-zinc-800"><h4 className="border-b border-zinc-800 bg-zinc-950/60 px-4 py-3 text-xs font-bold text-zinc-200">{table.title}</h4><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-xs"><thead className="bg-zinc-950/40 font-mono-tech text-[9px] uppercase text-zinc-500"><tr>{table.columns.map(column => <th key={column} className="px-4 py-2.5">{column}</th>)}</tr></thead><tbody className="divide-y divide-zinc-800/70">{table.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} className="px-4 py-3 leading-5 text-zinc-300">{cell === null ? <span className="font-mono text-amber-300">UNKNOWN</span> : String(cell)}</td>)}</tr>)}</tbody></table></div></div>)}
      {scenario.command && <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#05070b]"><div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5"><span className="flex items-center gap-2 font-mono-tech text-[9px] uppercase text-emerald-300"><TerminalSquare size={14} />{scenario.command.title}</span><button type="button" onClick={copyCommand} className="inline-flex items-center gap-1 text-[10px] text-zinc-400 hover:text-white">{copied ? <Check size={13} /> : <Copy size={13} />}{copied ? 'COPIADO' : 'COPIAR'}</button></div><pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-emerald-200"><code>{scenario.command.code}</code></pre><p className="border-t border-zinc-800/70 px-4 py-3 text-[11px] leading-5 text-zinc-500">{scenario.command.output}</p></div>}
      <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.03] p-4"><strong className="flex items-center gap-2 text-xs text-amber-300"><AlertTriangle size={14} />Límites de interpretación</strong><ul className="mt-2 space-y-1">{scenario.limits.map(limit => <li key={limit} className="text-xs leading-5 text-amber-100/70">· {limit}</li>)}</ul></div>
    </section>

    <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-zinc-400">Protocolo evaluable · 5 × 20 puntos</div><p className="mt-1 text-xs text-zinc-500">Aprobación: completo + ≥80% + todos los criterios críticos.</p></div><div className="text-right"><div className="font-mono text-xs text-zinc-300">{answered}/{lab.tasks.length} respondidas</div><div className="mt-1 max-w-[240px] truncate font-mono text-[8px] text-zinc-600" title={attemptSeed}>seed {attemptSeed}</div></div></div>
      <fieldset disabled={Boolean(result)} className="space-y-5 disabled:opacity-75"><legend className="sr-only">Tareas del laboratorio</legend>{tasks.map((task, index) => {
        const taskResult = artifact?.grading.results.find(item => item.taskId === task.id);
        const showPhase = index === 0 || tasks[index - 1].phase !== task.phase;
        return <React.Fragment key={task.id}>{showPhase && <div className="border-t border-zinc-800 pt-5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300 first:border-0 first:pt-0">{PhaseTitle[task.phase]}</div>}
          <div className={`rounded-2xl border p-4 sm:p-5 ${taskResult ? taskResult.correct ? 'border-emerald-400/30 bg-emerald-400/[0.025]' : 'border-rose-400/30 bg-rose-400/[0.025]' : 'border-zinc-800 bg-zinc-950/45'}`} data-task-id={task.id}>
            <div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2 font-mono text-[9px] text-zinc-500"><span>TAREA {String(index + 1).padStart(2, '0')} · {task.points} PTS</span>{task.critical && <span className="rounded border border-amber-400/30 px-1.5 py-0.5 text-amber-300">CRÍTICA</span>}</div><h4 className="mt-2 text-sm font-bold leading-6 text-white">{task.prompt}</h4></div>{taskResult && (taskResult.correct ? <CheckCircle2 className="shrink-0 text-emerald-400" size={20} /> : <XCircle className="shrink-0 text-rose-400" size={20} />)}</div>
            <p className="mt-1 text-[11px] leading-5 text-zinc-500">{task.instruction}</p>
            <div className="mt-4">{task.kind === 'NUMERIC' ? <label className="flex max-w-sm items-center gap-2"><span className="sr-only">{task.prompt}</span><input type="text" inputMode="decimal" autoComplete="off" value={responses[task.id] == null ? '' : String(responses[task.id])} onChange={event => setResponses(current => ({ ...current, [task.id]: event.target.value }))} placeholder="0,00" className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-[#080b11] px-4 py-3 font-mono text-sm text-white outline-none focus:border-amber-400" /><span className="rounded-xl border border-zinc-800 px-3 py-3 font-mono text-xs text-zinc-400">{task.unit}</span></label>
              : task.kind === 'TEXT' ? <><textarea value={typeof responses[task.id] === 'string' ? responses[task.id] as string : ''} onChange={event => setResponses(current => ({ ...current, [task.id]: event.target.value }))} placeholder={task.placeholder} rows={5} maxLength={3000} className="w-full rounded-xl border border-zinc-700 bg-[#080b11] p-4 text-sm leading-6 text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-amber-400" /><div className="mt-1 flex justify-between font-mono text-[9px] text-zinc-600"><span>Conceptos explícitos, sin evaluación por IA</span><span>{typeof responses[task.id] === 'string' ? (responses[task.id] as string).trim().length : 0}/{task.minLength} mín.</span></div></>
                : <div className="space-y-2">{orderedTaskOptions(task, prepared).map(option => { const selected = task.kind === 'MULTI' ? Array.isArray(responses[task.id]) && (responses[task.id] as string[]).includes(option.id) : responses[task.id] === option.id; return <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm leading-6 ${selected ? 'border-amber-400/50 bg-amber-400/[0.05] text-zinc-100' : 'border-zinc-800 text-zinc-300 hover:border-zinc-700'}`}><input type={task.kind === 'MULTI' ? 'checkbox' : 'radio'} name={`${prepared.attemptSeed}-${task.id}`} value={option.id} checked={selected} onChange={() => setResponses(current => { if (task.kind === 'CHOICE') return { ...current, [task.id]: option.id }; const old = Array.isArray(current[task.id]) ? current[task.id] as string[] : []; return { ...current, [task.id]: old.includes(option.id) ? old.filter(id => id !== option.id) : [...old, option.id] }; })} className="mt-1.5 accent-amber-400" /><span>{option.label}</span></label>; })}</div>}</div>
            {taskResult && <div className={`mt-4 rounded-xl border p-3 text-xs leading-5 ${taskResult.correct ? 'border-emerald-400/20 text-emerald-100' : 'border-rose-400/20 text-rose-100'}`}><strong>{taskResult.earnedPoints}/{taskResult.maxPoints} pts · </strong>{taskResult.explanation}{!taskResult.correct && <div className="mt-2 text-zinc-300"><strong>Referencia esperada: </strong>{taskResult.expectedDisplay}</div>}{taskResult.missingConcepts.length > 0 && <div className="mt-1 text-amber-200">Conceptos ausentes: {taskResult.missingConcepts.join(', ')}</div>}</div>}
          </div></React.Fragment>;
      })}</fieldset>

      {(localError || (result && !replay?.valid)) && <div role="alert" className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/[0.06] p-4 text-xs leading-5 text-rose-200">{localError || replay?.error}</div>}
      {result && replay?.valid && <div className={`mt-5 rounded-2xl border p-5 ${passed ? 'border-emerald-400/35 bg-emerald-400/[0.05]' : 'border-amber-400/35 bg-amber-400/[0.05]'}`} role="status" data-testid="tomo01-lab-result"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className={`font-display text-2xl font-black ${passed ? 'text-emerald-300' : 'text-amber-300'}`}>{result.scorePct}% · {passed ? 'PASSED' : 'REFUERZO REQUERIDO'}</div><p className="mt-1 text-xs text-zinc-300">{passed ? scenario.mode === 'REAL' ? 'EVIDENCIA PHYSICAL de inventario · alcance limitado al snapshot; no valida físicamente el Tomo completo.' : 'SIMULATION_VALIDATED · no acredita medición física.' : !artifact?.grading.criticalPassed ? 'Falló al menos un criterio crítico. Revisá la corrección y hacé un nuevo intento.' : 'No alcanzó 80% o faltó una respuesta completa.'}</p></div><Gauge size={34} className={passed ? 'text-emerald-400' : 'text-amber-400'} /></div><div className="mt-3 break-all font-mono text-[9px] text-zinc-500">REPLAY OK · {result.id}<br />scenario {prepared.scenarioHash}</div>{!passed && <p className="mt-3 rounded-lg bg-zinc-950/50 p-3 text-xs leading-5 text-amber-100"><strong>Recuperación: </strong>{lab.recovery}</p>}</div>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><button type="button" disabled={!result} onClick={() => result && downloadJsonArtifact(`${result.id}.json`, { evidence: result, replay })} className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-3 py-2.5 text-xs text-zinc-300 disabled:opacity-30"><Download size={14} />EXPORTAR ARTEFACTO + REPLAY</button>
        {passed ? <button type="button" onClick={onPassed} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-xs font-black text-zinc-950">CONTINUAR RECORRIDO <ArrowRight size={15} /></button>
          : result ? <button type="button" onClick={newAttempt} className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 px-5 py-3 text-xs font-bold text-amber-300"><RotateCcw size={15} />NUEVO INTENTO · NUEVA SEED</button>
            : <button type="button" disabled={answered < lab.tasks.length || (sourceMode === 'REAL' && realReasons.length > 0)} onClick={submit} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-black text-zinc-950 disabled:cursor-not-allowed disabled:opacity-30"><Play size={15} />CALIFICAR Y SELLAR INTENTO</button>}
      </div>
    </section>
  </div>;
};
