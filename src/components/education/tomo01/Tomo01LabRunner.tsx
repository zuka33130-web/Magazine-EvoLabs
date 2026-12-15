import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, Download, ExternalLink, FlaskConical, Gauge, History, Laptop, LockKeyhole, Play, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { useEvoLearning } from '../../../education/EvoLearningContext';
import { useEvoData } from '../../../evoDataCore';
import { useEvoOperating } from '../../../evoLab/EvoOperatingContext';
import { createExamAttemptSeed } from '../../../education/assessmentEngine';
import type { LearningEvidence } from '../../../education/contracts';
import type { Tomo01LabDefinition } from '../../../education/tomo01/labDefinitions';
import { replayTomo01LabEvidence } from '../../../education/tomo01/labEngine';
import { projectRealInventoryExperiment, resolveRealLabScenario } from '../../../education/tomo01/realLabAdapter';
import { createSeededRandom } from '../../../evoLab/seededRandom';
import { canonicalReportJson } from '../../../services/reportIntegrity';
import {
  defaultLabParameters, getTomo01LabExperiment, requiredLabRunConditions, TOMO01_LAB_SCOPE_OPTIONS,
  type LabExperimentDefinition, type LabParameterValue, type LabRunCondition, type LabRubricChoice,
} from '../../../education/tomo01/labExperimentDefinitions';
import {
  createTomo01LabExperimentEvidence, executeTomo01LabRun, replayTomo01LabExperimentEvidence,
  type LabExperimentArtifact, type LabExperimentResponses, type LabExperimentRun, type Tomo01RealInventoryBinding,
} from '../../../education/tomo01/labExperimentEngine';
import { downloadJsonArtifact } from './artifactDownload';

type Parameters = Record<string, LabParameterValue>;
const emptyResponses = (): LabExperimentResponses => ({ evidenceMetricIds: [], effectValue: '', observationId: '', hypothesisId: '', decisionId: '', recoveryId: '', nextEvidenceId: '', scopeOptionId: '' });
function shuffled<T>(items: readonly T[], seed: string): T[] {
  const random = createSeededRandom(seed); const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) { const target = Math.floor(random() * (index + 1)); [copy[index], copy[target]] = [copy[target], copy[index]]; }
  return copy;
}
function cleanParameters(definition: LabExperimentDefinition, candidate: unknown, fallback: Parameters): Parameters {
  const raw = candidate && typeof candidate === 'object' && !Array.isArray(candidate) ? candidate as Record<string, unknown> : {};
  return Object.fromEntries(definition.parameters.map(parameter => {
    const value = raw[parameter.key];
    if (parameter.kind === 'number') return [parameter.key, typeof value === 'number' && Number.isFinite(value) && value >= (parameter.min ?? -Infinity) && value <= (parameter.max ?? Infinity) ? value : fallback[parameter.key]];
    return [parameter.key, typeof value === 'string' && parameter.options?.some(option => option.value === value) ? value : fallback[parameter.key]];
  }));
}
function cleanResponses(definition: LabExperimentDefinition, candidate: unknown): LabExperimentResponses {
  const raw = candidate && typeof candidate === 'object' && !Array.isArray(candidate) ? candidate as Record<string, unknown> : {};
  const choice = (key: keyof LabExperimentResponses, options: LabRubricChoice[]) => typeof raw[key] === 'string' && options.some(option => option.id === raw[key]) ? raw[key] as string : '';
  const availableMetrics = new Set([...definition.metrics.map(item => item.key), ...definition.evidenceDistractors.map(item => item.id)]);
  return {
    evidenceMetricIds: Array.isArray(raw.evidenceMetricIds) ? [...new Set(raw.evidenceMetricIds.filter((id): id is string => typeof id === 'string' && availableMetrics.has(id)))] : [],
    effectValue: typeof raw.effectValue === 'number' && Number.isFinite(raw.effectValue) ? raw.effectValue : typeof raw.effectValue === 'string' ? raw.effectValue.slice(0, 80) : '',
    observationId: choice('observationId', definition.observations), hypothesisId: choice('hypothesisId', definition.hypotheses.options),
    decisionId: choice('decisionId', definition.decision.options), recoveryId: choice('recoveryId', definition.recovery.options),
    nextEvidenceId: choice('nextEvidenceId', definition.nextEvidence.options), scopeOptionId: choice('scopeOptionId', TOMO01_LAB_SCOPE_OPTIONS),
  };
}
function restoreRuns(definition: LabExperimentDefinition, seed: string, candidate: unknown): { runs: LabExperimentRun[]; discarded: boolean } {
  if (!Array.isArray(candidate)) return { runs: [], discarded: false };
  const order = requiredLabRunConditions(definition); const runs: LabExperimentRun[] = []; let discarded = false;
  for (let index = 0; index < Math.min(candidate.length, order.length); index += 1) {
    const stored = candidate[index] as Partial<LabExperimentRun> | null;
    if (!stored || stored.condition !== order[index]) { discarded = true; break; }
    const recomputed = executeTomo01LabRun(definition, order[index], cleanParameters(definition, stored.parameters, defaultLabParameters(definition)), seed, index);
    if (canonicalReportJson(stored) !== canonicalReportJson(recomputed)) { discarded = true; break; }
    runs.push(recomputed);
  }
  if (candidate.length > runs.length) discarded = true;
  return { runs, discarded };
}

const ChoiceBlock: React.FC<{
  id: 'observationId' | 'hypothesisId' | 'decisionId' | 'recoveryId' | 'nextEvidenceId' | 'scopeOptionId';
  title: string; prompt: string; options: LabRubricChoice[]; value: string; disabled: boolean;
  criterion?: { correct: boolean; feedback: string; expectedDisplay: string; earnedPoints: number; maxPoints: number };
  onChange: (value: string) => void;
}> = ({ id, title, prompt, options, value, disabled, criterion, onChange }) => <fieldset disabled={disabled} className={`rounded-2xl border p-4 sm:p-5 ${criterion ? criterion.correct ? 'border-emerald-400/30 bg-emerald-400/[0.025]' : 'border-rose-400/30 bg-rose-400/[0.025]' : 'border-zinc-800 bg-zinc-950/45'}`} data-criterion={id}>
  <legend className="px-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-cyan-300">{title}</legend>
  <p className="mb-3 text-sm font-bold leading-6 text-zinc-100">{prompt}</p>
  <div className="space-y-2">{options.map(option => <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm leading-6 ${value === option.id ? 'border-amber-400/50 bg-amber-400/[0.05] text-white' : 'border-zinc-800 text-zinc-300 hover:border-zinc-700'}`}><input type="radio" name={id} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} className="mt-1.5 shrink-0 accent-amber-400" /><span>{option.label}</span></label>)}</div>
  {criterion && <div className={`mt-4 rounded-xl border p-3 text-xs leading-5 ${criterion.correct ? 'border-emerald-400/20 text-emerald-100' : 'border-rose-400/20 text-rose-100'}`} role="status"><strong>{criterion.earnedPoints}/{criterion.maxPoints} pts · </strong>{criterion.feedback}{!criterion.correct && <div className="mt-1 text-zinc-300"><strong>Referencia: </strong>{criterion.expectedDisplay}</div>}</div>}
</fieldset>;

export const Tomo01LabRunner: React.FC<{
  lab: Tomo01LabDefinition;
  onPassed: () => void;
  onOpenPassport: () => void;
  onTool: (action: Tomo01LabDefinition['tools'][number]['action'], id: string) => void;
}> = ({ lab, onPassed, onOpenPassport, onTool }) => {
  const definition = useMemo(() => getTomo01LabExperiment(lab.id), [lab.id]);
  const requiredOrder = useMemo(() => requiredLabRunConditions(definition), [definition]);
  const { submitTomo01Lab, getActivityEvidence, saveTomo01Draft, profile, storageError } = useEvoLearning();
  const { snapshot } = useEvoData(); const operating = useEvoOperating();
  const [protocolSeed, setProtocolSeed] = useState(() => createExamAttemptSeed(`${lab.id}:experiment`));
  const [parametersA, setParametersA] = useState<Parameters>(() => defaultLabParameters(definition, 'A'));
  const [parametersB, setParametersB] = useState<Parameters>(() => defaultLabParameters(definition, 'B'));
  const [parametersC, setParametersC] = useState<Parameters>(() => defaultLabParameters(definition, 'C'));
  const [runs, setRuns] = useState<LabExperimentRun[]>([]);
  const [realBinding, setRealBinding] = useState<Tomo01RealInventoryBinding | null>(null);
  const [responses, setResponses] = useState<LabExperimentResponses>(emptyResponses);
  const [result, setResult] = useState<LearningEvidence | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [hydratedLabId, setHydratedLabId] = useState<string | null>(null);
  const draftWriteTimer = useRef<number | null>(null);

  useEffect(() => {
    const draft = profile.journey?.tomo01?.drafts?.[lab.id]?.payload;
    const seed = typeof draft?.protocolSeed === 'string' && draft.protocolSeed.length >= 8 && draft.protocolSeed.length <= 180 ? draft.protocolSeed : createExamAttemptSeed(`${lab.id}:experiment`);
    const ephemeralReal = draft?.sourceMode === 'REAL_INVENTORY_EPHEMERAL';
    const restored = restoreRuns(definition, seed, ephemeralReal ? [] : draft?.runs);
    const runA = restored.runs.find(run => run.condition === 'A'); const runB = restored.runs.find(run => run.condition === 'B');
    setProtocolSeed(seed);
    setParametersA(runA?.parameters || cleanParameters(definition, draft?.parametersA, defaultLabParameters(definition, 'A')));
    setParametersB(runB?.parameters || cleanParameters(definition, draft?.parametersB, defaultLabParameters(definition, 'B')));
    setParametersC(restored.runs.find(run => run.condition === 'C')?.parameters || cleanParameters(definition, draft?.parametersC, defaultLabParameters(definition, 'C')));
    setRuns(restored.runs); setRealBinding(null); setResponses(cleanResponses(definition, draft?.responses));
    const storedResult = typeof draft?.resultId === 'string' ? getActivityEvidence(lab.id).find(item => item.id === draft.resultId && replayTomo01LabExperimentEvidence(item).valid) || null : null;
    setResult(storedResult); setLocalError(ephemeralReal ? 'La mesa REAL no persiste datos físicos en borradores. Cargá un snapshot fresco para repetirla.' : restored.discarded ? 'Se descartó la cola alterada del borrador y se conservó sólo el prefijo cuyas corridas reproducen su hash.' : null);
    setHydratedLabId(lab.id);
    return () => { if (draftWriteTimer.current) window.clearTimeout(draftWriteTimer.current); };
    // LabRunner is keyed by lab.id in Academy; hydrate once per mounted workbench.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lab.id]);

  useEffect(() => {
    if (hydratedLabId !== lab.id) return;
    if (draftWriteTimer.current) window.clearTimeout(draftWriteTimer.current);
    draftWriteTimer.current = window.setTimeout(() => {
      saveTomo01Draft(lab.id, realBinding
        ? { kind: 'LAB_EXPERIMENT_V1', sourceMode: 'REAL_INVENTORY_EPHEMERAL' }
        : { kind: 'LAB_EXPERIMENT_V1', sourceMode: 'SIMULATED', protocolSeed, parametersA, parametersB, parametersC, runs, responses, resultId: result?.id || null });
    }, 250);
    return () => { if (draftWriteTimer.current) window.clearTimeout(draftWriteTimer.current); };
  }, [hydratedLabId, lab.id, protocolSeed, parametersA, parametersB, parametersC, runs, responses, result?.id, Boolean(realBinding), saveTomo01Draft]);

  const nextCondition: LabRunCondition | null = requiredOrder[runs.length] || null;
  const sequenceComplete = runs.length === requiredOrder.length;
  const currentParameters = useMemo<Parameters>(() => {
    const runA = runs.find(run => run.condition === 'A'); const runB = runs.find(run => run.condition === 'B');
    if (nextCondition === 'A') return parametersA;
    if (nextCondition === 'B' || nextCondition === 'C') {
      const candidate = nextCondition === 'B' ? parametersB : parametersC;
      if (!runA) return candidate;
      const editable = Object.fromEntries(definition.causalParameterKeys.map(key => [key, candidate[key]]));
      return { ...runA.parameters, ...editable };
    }
    if (nextCondition === 'B2') return runB?.parameters || parametersB;
    return runA?.parameters || parametersA;
  }, [nextCondition, parametersA, parametersB, parametersC, runs, definition]);
  const editableKeys = realBinding ? [] : nextCondition === 'A' ? definition.parameters.map(item => item.key) : nextCondition === 'B' || nextCondition === 'C' ? definition.causalParameterKeys : [];
  const optionOrders = useMemo(() => ({
    observationId: shuffled(definition.observations, `${protocolSeed}|observation`), hypothesisId: shuffled(definition.hypotheses.options, `${protocolSeed}|hypothesis`),
    decisionId: shuffled(definition.decision.options, `${protocolSeed}|decision`), recoveryId: shuffled(definition.recovery.options, `${protocolSeed}|recovery`),
    nextEvidenceId: shuffled(definition.nextEvidence.options, `${protocolSeed}|next`), scopeOptionId: shuffled(TOMO01_LAB_SCOPE_OPTIONS, `${protocolSeed}|scope`),
  }), [definition, protocolSeed]);
  const metricOptions = useMemo(() => shuffled([
    ...definition.metrics.map(metric => ({ id: metric.key, label: `${metric.label} · ${metric.unit}` })),
    ...definition.evidenceDistractors,
  ], `${protocolSeed}|metrics`), [definition, protocolSeed]);
  const artifact = result?.artifact as unknown as LabExperimentArtifact | undefined;
  const replay = result ? replayTomo01LabExperimentEvidence(result) : null;
  const passed = result?.status === 'PASSED' && replay?.valid;
  const inconclusive = result?.status === 'INCONCLUSIVE' && replay?.valid;
  const activityEvidence = getActivityEvidence(lab.id);
  const previousBest = activityEvidence.filter(item => item.status === 'PASSED' && replayTomo01LabExperimentEvidence(item).valid).sort((a, b) => (b.scorePct || 0) - (a.scorePct || 0))[0];
  const historicalV1 = activityEvidence.filter(item => replayTomo01LabEvidence(item).valid);
  const realEligibility = useMemo(() => resolveRealLabScenario(lab, { snapshot, activeMachineId: operating.activeRecord.ref.machineId, workspaceSessionId: operating.session.workspaceSessionId }), [lab, snapshot, operating.activeRecord.ref.machineId, operating.session.workspaceSessionId]);
  const criterion = (id: string) => artifact?.grading.criteria.find(item => item.id === id);
  const choiceCriterion = (id: 'observationId' | 'hypothesisId' | 'decisionId' | 'recoveryId' | 'nextEvidenceId' | 'scopeOptionId') => {
    const map = { observationId: 'observation', hypothesisId: 'hypothesis', decisionId: 'decision', recoveryId: 'recovery', nextEvidenceId: 'nextEvidence', scopeOptionId: 'scope' } as const;
    const found = criterion(map[id]); return found ? { correct: found.correct, feedback: found.feedback, expectedDisplay: found.expectedDisplay, earnedPoints: found.earnedPoints, maxPoints: found.maxPoints } : undefined;
  };
  const setChoice = (key: keyof LabExperimentResponses, value: string) => setResponses(current => ({ ...current, [key]: value }));
  const updateParameter = (key: string, raw: string) => {
    const parameter = definition.parameters.find(item => item.key === key)!;
    const value: LabParameterValue = parameter.kind === 'select' ? raw : raw.trim() ? Number(raw) : NaN;
    if (nextCondition === 'A') setParametersA(current => ({ ...current, [key]: value }));
    else if (nextCondition === 'B') setParametersB(current => ({ ...current, [key]: value }));
    else if (nextCondition === 'C') setParametersC(current => ({ ...current, [key]: value }));
  };
  const executeNext = () => {
    if (!nextCondition || result) return;
    setLocalError(null);
    const run = executeTomo01LabRun(definition, nextCondition, currentParameters, protocolSeed, runs.length);
    setRuns(current => [...current, run]);
    if (!run.valid) setLocalError(`Corrida ${run.condition} inválida: ${run.errors.join(' · ')}. Iniciá un protocolo nuevo con parámetros válidos; esta corrida queda visible para diagnóstico.`);
  };
  const resetProtocol = (keepParameters = false) => {
    if (runs.length && !window.confirm('Iniciar un protocolo nuevo bloquea esta secuencia para edición. Los intentos ya sellados permanecen en el historial. ¿Continuar?')) return;
    if (!keepParameters) { setParametersA(defaultLabParameters(definition, 'A')); setParametersB(defaultLabParameters(definition, 'B')); setParametersC(defaultLabParameters(definition, 'C')); }
    setProtocolSeed(createExamAttemptSeed(`${lab.id}:experiment`)); setRuns([]); setRealBinding(null); setResponses(emptyResponses()); setResult(null); setLocalError(null);
  };
  const loadRealInventory = () => {
    if (runs.length && !window.confirm('Cargar un snapshot REAL inicia un protocolo nuevo con parámetros físicos congelados. ¿Continuar?')) return;
    const projection = projectRealInventoryExperiment(lab, { snapshot, activeMachineId: operating.activeRecord.ref.machineId, workspaceSessionId: operating.session.workspaceSessionId });
    if (!projection.eligible || !projection.binding || !projection.parameters) { setLocalError(`REAL_INVENTORY_NO_ELEGIBLE: ${projection.reasons.join(' · ')}`); return; }
    setProtocolSeed(createExamAttemptSeed(`${lab.id}:real-inventory`)); setParametersA(projection.parameters); setParametersB(projection.parameters); setParametersC(projection.parameters);
    setRuns([]); setResponses(emptyResponses()); setResult(null); setRealBinding(projection.binding); setLocalError(null);
  };
  const regradeSameRuns = () => { setResponses(emptyResponses()); setResult(null); setLocalError(null); };
  const answered = Boolean(responses.evidenceMetricIds.length && String(responses.effectValue).trim() && responses.observationId && responses.hypothesisId && responses.decisionId && responses.recoveryId && responses.nextEvidenceId && responses.scopeOptionId);
  const submit = () => {
    setLocalError(null);
    try {
      const expected = createTomo01LabExperimentEvidence({ labId: lab.id, protocolSeed, runs, responses, workspaceSessionId: operating.session.workspaceSessionId, realBinding });
      const saved = submitTomo01Lab({ practiceId: lab.id, protocolSeed, runs, responses, realBinding });
      if (!saved) { setLocalError(storageError || 'No se pudo persistir el experimento.'); return; }
      if (saved.id !== expected.id) { setLocalError('EXPERIMENT_PROVIDER_ARTIFACT_MISMATCH'); return; }
      setResult(saved);
    } catch (error) { setLocalError(error instanceof Error ? error.message : 'EXPERIMENT_SUBMIT_REJECTED'); }
  };
  const primaryMetric = definition.metrics[0];
  const numericSeries = runs.map(run => ({ condition: run.condition, value: Number(run.metrics[primaryMetric.key]) })).filter(item => Number.isFinite(item.value));
  const maxSeries = Math.max(...numericSeries.map(item => Math.abs(item.value)), 1);

  return <div className="space-y-6" data-testid="tomo01-lab-runner" data-lab-id={lab.id} data-lab-mode={realBinding ? 'REAL_INVENTORY' : 'SIMULATED'} data-protocol-seed={protocolSeed}>
    <header className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-cyan-400/[0.07] via-[#0c1018] to-[#0c1018] p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[9px] uppercase tracking-widest"><span className="rounded-full border border-cyan-400/30 px-2.5 py-1 text-cyan-300">BANCO PARAMÉTRICO · {definition.protocol}</span><span className="text-zinc-500">Módulo {lab.moduleCode} · experiment v1</span>{previousBest && <span className="ml-auto text-emerald-300">Mejor replay actual: {previousBest.scorePct}%</span>}</div>
      <h2 className="mt-4 font-display text-2xl font-black text-white sm:text-3xl">{definition.title}</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-300">{definition.question}</p>
      <div className="mt-4 flex flex-wrap gap-2">{lab.tools.map(tool => <button key={tool.id} type="button" onClick={() => tool.action === 'PASSPORT' ? onOpenPassport() : onTool(tool.action, tool.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950/60 px-3 py-2 font-mono-tech text-[9px] text-zinc-300 hover:border-cyan-400/50 hover:text-cyan-200"><ExternalLink size={12} />{tool.label}</button>)}</div>
      {historicalV1.length > 0 && <div className="mt-4 flex items-start gap-2 rounded-xl border border-zinc-700 bg-zinc-950/60 p-3 text-xs leading-5 text-zinc-400"><History size={15} className="mt-0.5 shrink-0 text-zinc-500" /><span>{historicalV1.length} intento(s) V1 conservados como <strong>histórico íntegro</strong>. No acreditan este banco A/B actual ni se reescriben.</span></div>}
    </header>

    <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-7" aria-labelledby="experiment-bench-title">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-fuchsia-300">01 · Mesa y protocolo · {requiredOrder.join(' → ')}</div><h3 id="experiment-bench-title" className="mt-2 text-xl font-black text-white">Parámetros declarados y ejecución reproducible</h3></div><span className={`rounded-full border px-3 py-1 font-mono text-[9px] ${realBinding ? 'border-emerald-400/30 text-emerald-300' : 'border-fuchsia-400/30 text-fuchsia-300'}`}>{realBinding ? 'REAL_INVENTORY_ONLY · parámetros congelados' : 'SIMULATED · seed sellada'}</span></div>
      <p className="mt-2 text-xs leading-5 text-zinc-500">Ejecutá en orden. Tras A sólo se habilitan las variables declaradas; B2 repite B y A2/A final restaura el control. Cambiar parámetros después de ejecutar exige un protocolo nuevo.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{definition.parameters.map(parameter => {
        const editable = editableKeys.includes(parameter.key) && !result; const value = currentParameters[parameter.key];
        return <label key={parameter.key} className={`rounded-xl border p-3 ${editable ? 'border-zinc-700 bg-zinc-950/70' : 'border-zinc-800/70 bg-zinc-950/30'}`}><span className="flex items-center justify-between gap-2 text-xs font-bold text-zinc-200"><span>{parameter.label}</span><span className="font-mono text-[9px] text-zinc-500">{parameter.unit}</span></span>{parameter.kind === 'number'
          ? <input data-parameter-key={parameter.key} aria-label={parameter.label} type="number" value={Number.isFinite(Number(value)) ? String(value) : ''} min={parameter.min} max={parameter.max} step={parameter.step} disabled={!editable} onChange={event => updateParameter(parameter.key, event.target.value)} className="mt-2 w-full rounded-lg border border-zinc-700 bg-[#070a10] px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-cyan-400 disabled:opacity-60" />
          : <select data-parameter-key={parameter.key} aria-label={parameter.label} value={String(value)} disabled={!editable} onChange={event => updateParameter(parameter.key, event.target.value)} className="mt-2 w-full rounded-lg border border-zinc-700 bg-[#070a10] px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400 disabled:opacity-60">{parameter.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>}
          <span className="mt-2 block text-[10px] leading-4 text-zinc-500">{parameter.help}</span>{!editable && <span className="mt-1 inline-flex items-center gap-1 font-mono text-[8px] uppercase text-zinc-600"><LockKeyhole size={9} />control congelado</span>}</label>;
      })}</div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><div className="font-mono text-[10px] text-zinc-500">{runs.length}/{requiredOrder.length} corridas · próxima: <strong className="text-cyan-300">{nextCondition || 'SECUENCIA COMPLETA'}</strong></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => resetProtocol(false)} className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-3 py-2.5 text-xs text-zinc-300"><RotateCcw size={14} />NUEVO PROTOCOLO</button><button type="button" data-testid="tomo01-experiment-run" disabled={!nextCondition || Boolean(result)} onClick={executeNext} className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-black text-zinc-950 disabled:opacity-30"><Play size={14} />{nextCondition ? `EJECUTAR ${nextCondition} · ${definition.runLabels[nextCondition]}` : 'SECUENCIA EJECUTADA'}</button></div></div>
      {localError && <div role="alert" className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/[0.05] p-3 text-xs leading-5 text-rose-200">{localError}</div>}
      {runs.length > 0 && <div className="mt-6 space-y-4">
        {numericSeries.length > 1 && <figure className="rounded-2xl border border-zinc-800 bg-[#070a10] p-4"><figcaption className="flex items-center justify-between gap-2 font-mono-tech text-[10px] uppercase text-cyan-300"><span className="inline-flex items-center gap-2"><Activity size={14} />{primaryMetric.label}</span><span className="text-zinc-500">{primaryMetric.unit}</span></figcaption><div className="mt-4 flex h-36 items-end gap-3" role="img" aria-label={numericSeries.map(item => `${item.condition}: ${item.value} ${primaryMetric.unit}`).join('; ')}>{numericSeries.map((item, index) => <div key={`${item.condition}-${index}`} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center"><span className="mb-1 truncate font-mono text-[9px] text-zinc-300">{item.value}</span><div className={`mx-auto w-full max-w-20 rounded-t-md ${item.condition.startsWith('A') ? 'bg-amber-400/70' : item.condition === 'C' ? 'bg-fuchsia-400/70' : 'bg-cyan-400/70'}`} style={{ height: `${Math.max(5, Math.abs(item.value) / maxSeries * 78)}%`}} /><span className="mt-2 font-mono text-[10px] text-zinc-400">{item.condition}</span></div>)}</div></figure>}
        <div className="overflow-x-auto rounded-2xl border border-zinc-800"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-zinc-950 font-mono-tech text-[9px] uppercase text-zinc-500"><tr><th className="px-3 py-3">Paso</th><th className="px-3 py-3">Métrica</th><th className="px-3 py-3">Valor</th><th className="px-3 py-3">Unidad</th><th className="px-3 py-3">N / dispersión</th><th className="px-3 py-3">Rollback</th></tr></thead><tbody className="divide-y divide-zinc-800">{runs.flatMap(run => definition.metrics.map(metric => <tr key={`${run.condition}-${metric.key}`} data-run-condition={run.condition} data-metric-key={metric.key}><td className="px-3 py-2.5 font-mono font-bold text-cyan-300">{run.condition}</td><td className="px-3 py-2.5 text-zinc-300">{metric.label}</td><td className="px-3 py-2.5 font-mono text-zinc-100">{run.metrics[metric.key] === null ? 'UNKNOWN' : String(run.metrics[metric.key])}</td><td className="px-3 py-2.5 font-mono text-[10px] text-zinc-500">{metric.unit}</td><td className="px-3 py-2.5 font-mono text-[10px] text-zinc-500">N={run.sampleCount}{run.dispersion.metric === metric.key ? ` · IQR ${run.dispersion.iqr}` : ''}</td><td className="px-3 py-2.5 font-mono text-[9px] text-zinc-500">{run.rollbackTarget}</td></tr>))}</tbody></table></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => downloadJsonArtifact(`${lab.moduleCode}-protocol-runs.json`, { labId: lab.id, protocolSeed, runs, realBinding, scope: realBinding ? 'REAL_INVENTORY_ONLY' : 'SIMULATED', physicalWindowsHardwareValidated: false })} className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-3 py-2 text-xs text-zinc-300"><Download size={13} />EXPORTAR CORRIDAS</button></div>
        <details className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3"><summary className="cursor-pointer font-mono-tech text-[10px] uppercase text-zinc-400">Auditoría canonical JSON + runHash</summary><pre data-testid="tomo01-experiment-runs-json" className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-all font-mono text-[9px] leading-4 text-zinc-500">{JSON.stringify(runs, null, 2)}</pre></details>
      </div>}
    </section>

    {definition.realProtocol && <section className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.025] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="inline-flex items-center gap-2 text-sm font-bold text-emerald-200"><Laptop size={16} />{definition.realProtocol.title}</h3><span className={`font-mono text-[9px] ${realEligibility.eligible && operating.mode === 'REAL' ? 'text-emerald-300' : 'text-amber-300'}`}>{realEligibility.eligible && operating.mode === 'REAL' ? 'SNAPSHOT DATACORE ELEGIBLE PARA INVENTARIO' : 'SIN VÍNCULO FÍSICO ACTIVO · MESA SIMULATED'}</span></div><ol className="mt-3 list-decimal space-y-1 pl-5 text-xs leading-5 text-zinc-300">{definition.realProtocol.steps.map(step => <li key={step}>{step}</li>)}</ol><p className="mt-3 text-xs leading-5 text-amber-200/80"><AlertTriangle size={13} className="mr-1 inline" />{definition.realProtocol.limitation}</p>{lab.moduleCode === 'G' && <div className="mt-3 flex flex-wrap gap-2"><button type="button" data-testid="tomo01-load-real-inventory" disabled={!realEligibility.eligible || operating.mode !== 'REAL'} onClick={loadRealInventory} className="rounded-lg border border-emerald-400/40 px-3 py-2 text-xs font-bold text-emerald-200 disabled:opacity-35">{realBinding ? 'RECAPTURAR SNAPSHOT REAL' : 'CARGAR SNAPSHOT REAL EN MESA G'}</button><button type="button" onClick={onOpenPassport} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300">ABRIR PASAPORTE V2</button></div>}</section>}

    <fieldset disabled={!sequenceComplete || Boolean(result)} className="space-y-5 rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 disabled:opacity-60 sm:p-7">
      <legend className="px-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-amber-300">02 · Contraste y síntesis · 100 puntos · corte ≥80 + todos los críticos</legend>
      {!sequenceComplete && <p className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4 text-xs text-zinc-500">Completá {requiredOrder.join(' → ')} para habilitar la rúbrica. Una sola corrida no acredita el banco.</p>}
      <div className={`rounded-2xl border p-4 ${criterion('evidence') ? criterion('evidence')!.correct ? 'border-emerald-400/30' : 'border-rose-400/30' : 'border-zinc-800 bg-zinc-950/45'}`} data-criterion="evidenceMetricIds"><h4 className="text-sm font-bold text-white">Seleccioná la evidencia mínima necesaria —y ningún distractor—</h4><div className="mt-3 grid gap-2 sm:grid-cols-2">{metricOptions.map(option => <label key={option.id} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-xs leading-5 ${responses.evidenceMetricIds.includes(option.id) ? 'border-amber-400/50 bg-amber-400/[0.04]' : 'border-zinc-800 text-zinc-300'}`}><input type="checkbox" data-metric-id={option.id} checked={responses.evidenceMetricIds.includes(option.id)} onChange={() => setResponses(current => ({ ...current, evidenceMetricIds: current.evidenceMetricIds.includes(option.id) ? current.evidenceMetricIds.filter(id => id !== option.id) : [...current.evidenceMetricIds, option.id] }))} className="mt-1 accent-amber-400" /><span>{option.label}</span></label>)}</div>{criterion('evidence') && <p className="mt-3 text-xs leading-5 text-zinc-300"><strong>{criterion('evidence')!.earnedPoints}/15 · </strong>{criterion('evidence')!.feedback}</p>}</div>
      <div className={`rounded-2xl border p-4 ${criterion('effect') ? criterion('effect')!.correct ? 'border-emerald-400/30' : 'border-rose-400/30' : 'border-zinc-800 bg-zinc-950/45'}`} data-criterion="effectValue"><label htmlFor="experiment-effect" className="text-sm font-bold text-white">{definition.effect.prompt}</label><p className="mt-1 text-xs text-zinc-500">Método: {definition.effect.formula}</p><div className="mt-3 flex max-w-md items-center gap-2"><input id="experiment-effect" type="text" inputMode="decimal" autoComplete="off" value={String(responses.effectValue)} onChange={event => setResponses(current => ({ ...current, effectValue: event.target.value }))} placeholder="0,00" className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-[#070a10] px-4 py-3 font-mono text-white outline-none focus:border-amber-400" /><span className="rounded-xl border border-zinc-800 px-3 py-3 font-mono text-xs text-zinc-400">{definition.effect.unit}</span></div>{criterion('effect') && <p className="mt-3 text-xs leading-5 text-zinc-300"><strong>{criterion('effect')!.earnedPoints}/15 · </strong>{criterion('effect')!.feedback}</p>}</div>
      <ChoiceBlock id="observationId" title="Observación" prompt="¿Qué muestra realmente esta secuencia?" options={optionOrders.observationId} value={responses.observationId} disabled={!sequenceComplete || Boolean(result)} criterion={choiceCriterion('observationId')} onChange={value => setChoice('observationId', value)} />
      <ChoiceBlock id="hypothesisId" title="Hipótesis" prompt="Elegí el mecanismo falsable que organiza la prueba." options={optionOrders.hypothesisId} value={responses.hypothesisId} disabled={!sequenceComplete || Boolean(result)} criterion={choiceCriterion('hypothesisId')} onChange={value => setChoice('hypothesisId', value)} />
      <ChoiceBlock id="decisionId" title="Decisión" prompt={definition.decision.prompt} options={optionOrders.decisionId} value={responses.decisionId} disabled={!sequenceComplete || Boolean(result)} criterion={choiceCriterion('decisionId')} onChange={value => setChoice('decisionId', value)} />
      <ChoiceBlock id="recoveryId" title="Rollback / recuperación" prompt={definition.recovery.prompt} options={optionOrders.recoveryId} value={responses.recoveryId} disabled={!sequenceComplete || Boolean(result)} criterion={choiceCriterion('recoveryId')} onChange={value => setChoice('recoveryId', value)} />
      <ChoiceBlock id="nextEvidenceId" title="Siguiente evidencia" prompt={definition.nextEvidence.prompt} options={optionOrders.nextEvidenceId} value={responses.nextEvidenceId} disabled={!sequenceComplete || Boolean(result)} criterion={choiceCriterion('nextEvidenceId')} onChange={value => setChoice('nextEvidenceId', value)} />
      <ChoiceBlock id="scopeOptionId" title="Alcance" prompt="¿Qué afirmación queda autorizada por este artefacto?" options={optionOrders.scopeOptionId} value={responses.scopeOptionId} disabled={!sequenceComplete || Boolean(result)} criterion={choiceCriterion('scopeOptionId')} onChange={value => setChoice('scopeOptionId', value)} />
    </fieldset>

    {result && replay && <section className={`rounded-2xl border p-5 ${passed ? 'border-emerald-400/35 bg-emerald-400/[0.05]' : 'border-amber-400/35 bg-amber-400/[0.05]'}`} role="status" data-testid="tomo01-lab-result"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className={`flex items-center gap-2 font-display text-2xl font-black ${passed ? 'text-emerald-300' : 'text-amber-300'}`}>{passed ? <CheckCircle2 /> : <XCircle />}{result.scorePct}% · {passed ? 'PASSED' : inconclusive ? 'INCONCLUSIVE · MÉTODO RECONOCIDO, NO ACREDITA' : 'REFUERZO REQUERIDO'}</div><p className="mt-2 text-xs leading-5 text-zinc-300">{passed ? (realBinding ? 'REAL_INVENTORY_ONLY: normalización del snapshot enlazado; no acredita estabilidad ni reparación.' : 'SIMULATION_VALIDATED acotado a parámetros/seed. No mide ni repara hardware físico.') : inconclusive ? 'Reconocer el confusor es correcto, pero la atribución causal sigue INCONCLUSA. Conservá este intento y repetí limpio para acreditar.' : `Revisá cada criterio. ${definition.recoveryGuide}`}</p></div><Gauge size={32} className={passed ? 'text-emerald-400' : 'text-amber-400'} /></div><div className="mt-3 break-all font-mono text-[9px] text-zinc-500">{replay.valid ? 'REPLAY SHA-256 OK' : `REPLAY REVOKED · ${replay.error}`} · {result.id}</div></section>}
    {(storageError || (result && !replay?.valid)) && <div role="alert" className="rounded-xl border border-rose-400/30 p-4 text-xs text-rose-200">{storageError || replay?.error}</div>}
    <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" disabled={!result} onClick={() => result && downloadJsonArtifact(`${result.id}.json`, { evidence: result, replay })} className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-3 py-2.5 text-xs text-zinc-300 disabled:opacity-30"><Download size={14} />EXPORTAR EXPERIMENTO + REPLAY</button><div className="flex flex-wrap gap-2">{result && !passed && <><button type="button" onClick={regradeSameRuns} className="rounded-xl border border-cyan-400/40 px-4 py-3 text-xs font-bold text-cyan-300">CORREGIR RÚBRICA · MISMAS CORRIDAS</button><button type="button" onClick={() => resetProtocol(!inconclusive)} className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 px-4 py-3 text-xs font-bold text-amber-300"><RotateCcw size={14} />{inconclusive ? 'REPETIR PROTOCOLO LIMPIO' : 'REPETIR PROTOCOLO'}</button></>}{passed ? <button type="button" onClick={onPassed} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-xs font-black text-zinc-950">CONTINUAR RECORRIDO <ArrowRight size={15} /></button> : !result && <button type="button" data-testid="tomo01-experiment-submit" disabled={!sequenceComplete || !answered} onClick={submit} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-black text-zinc-950 disabled:opacity-30"><ShieldCheck size={15} />CALIFICAR Y SELLAR EXPERIMENTO</button>}</div></div>
    <div className="flex items-center gap-2 text-[10px] text-zinc-600"><FlaskConical size={12} />Borrador local del protocolo activo · nunca constituye evidencia · physicalWindowsHardwareValidated=false</div>
  </div>;
};
