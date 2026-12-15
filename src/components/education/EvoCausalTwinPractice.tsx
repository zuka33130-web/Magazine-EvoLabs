import React, { useMemo, useState } from 'react';
import { Activity, ArrowRight, CheckCircle2, Copy, FlaskConical, GitBranch, Play, RotateCcw, ShieldCheck, Thermometer, TriangleAlert } from 'lucide-react';
import { MachineAdapter } from '../evoLabCore/services/machineAdapter';
import { useEvoLearning } from '../../education/EvoLearningContext';
import { useEvoOperating } from '../../evoLab/EvoOperatingContext';
import { createDefaultSimulationScenario } from '../../evoLab/simulationEngine';
import { hashCanonicalValue } from '../../evoLab/machineWorkspace';
import type { SimulationScenario } from '../../evoLab/contracts';
import type { UnifiedTelemetryFrame } from '../../evoLab/telemetry';
import {
  CAUSAL_PRACTICE_DURATION_SECONDS, captureSummaryFromEvidence, causalControlledHash,
  createCausalScenarioPair, evaluateCausalCapture, evaluateCausalDiagnosis,
  evaluateCausalRestoration, scenariosFromCaptureEvidence,
} from '../../education/practiceEngine';
import { bestEvidence, formatMetric } from './learningUi';

type Operation = 'CAPTURE_CAUSAL' | 'DIAGNOSE_CAUSAL' | 'VERIFY_RESTORATION';
const DURATION = CAUSAL_PRACTICE_DURATION_SECONDS;

export const EvoCausalTwinPractice: React.FC<{
  operation: Operation;
  onContinue: () => void;
  onNavigatePractice: (practiceId: string) => void;
}> = ({ operation, onContinue, onNavigatePractice }) => {
  const operating = useEvoOperating();
  const { recordEvidence, getActivityEvidence, storageError } = useEvoLearning();
  const [pair, setPair] = useState<{ baseline: SimulationScenario; intervention: SimulationScenario } | null>(null);
  const [cloneId, setCloneId] = useState<string | null>(null);
  const [baselineFrame, setBaselineFrame] = useState<UnifiedTelemetryFrame | null>(null);
  const [phase, setPhase] = useState<'idle' | 'baseline-ready' | 'baseline-captured' | 'intervention-ready'>('idle');
  const [diagnosis, setDiagnosis] = useState<'COOLING_CAPACITY' | 'RAM_SPEED' | 'PSU_FAILURE' | 'UNKNOWN' | ''>('');
  const [rationale, setRationale] = useState('');
  const [limitAccepted, setLimitAccepted] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const captures = useMemo(() => getActivityEvidence('practice:twin-capture-causal').filter(item => item.status === 'PASSED').sort((a, b) => b.observedAtUtc.localeCompare(a.observedAtUtc)), [getActivityEvidence]);
  const activeCapture = captures.find(item => item.machineId === operating.activeRecord.ref.machineId) || null;
  const capture = captureSummaryFromEvidence(activeCapture);
  const diagnosisEvidence = bestEvidence(getActivityEvidence('practice:twin-diagnose-causal').filter(item => item.experimentId === activeCapture?.experimentId));
  const restorationEvidence = bestEvidence(getActivityEvidence('practice:twin-verify-restoration').filter(item => item.experimentId === activeCapture?.experimentId));
  const originRecord = operating.machines.find(item => item.ref.machineId === operating.activeRecord.ref.originMachineId) || null;
  const scenarioHash = hashCanonicalValue(operating.scenario);
  const baselineReady = phase === 'baseline-ready' && pair && cloneId === operating.activeRecord.ref.machineId && scenarioHash === hashCanonicalValue(pair.baseline);
  const interventionReady = phase === 'intervention-ready' && pair && cloneId === operating.activeRecord.ref.machineId && scenarioHash === hashCanonicalValue(pair.intervention);

  const prepareClone = () => {
    setLocalError(null);
    try {
      const profile = MachineAdapter.createReferenceBenchmarkMachine();
      const virtual = operating.importDetectedMachine(profile);
      const clone = operating.cloneMachine(virtual.ref.machineId, 'EVO Education · Clon causal AM5');
      if (!clone) { setLocalError('No se pudo crear el clon aislado.'); return; }
      operating.selectMachine(clone.ref.machineId);
      const scenarios = createCausalScenarioPair(createDefaultSimulationScenario(`EVO-EDU:${clone.ref.machineId}`));
      operating.updateScenario(scenarios.baseline);
      setPair(scenarios); setCloneId(clone.ref.machineId); setBaselineFrame(null); setPhase('baseline-ready');
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'CLONE_PREPARATION_FAILED');
    }
  };
  const resume = (machineId: string, evidenceId: string) => {
    const evidence = captures.find(item => item.id === evidenceId);
    const scenarios = scenariosFromCaptureEvidence(evidence);
    if (!scenarios || !operating.machines.some(item => item.ref.machineId === machineId)) { setLocalError('El escenario histórico ya no está disponible; prepará un nuevo clon.'); return; }
    operating.selectMachine(machineId);
    operating.updateScenario(scenarios.intervention);
    setPair(scenarios); setCloneId(machineId); setPhase('idle'); setLocalError(null);
  };
  const captureBaseline = () => {
    operating.restartSimulation();
    const frame = operating.stepSimulation(DURATION);
    if (!frame) { setLocalError('El motor no está en modo SIMULATED.'); return; }
    setBaselineFrame(frame); setPhase('baseline-captured');
  };
  const captureIntervention = () => {
    if (!pair || !baselineFrame) return;
    operating.restartSimulation();
    const interventionFrame = operating.stepSimulation(DURATION);
    if (!interventionFrame) { setLocalError('No se generó la intervención SIMULATED.'); return; }
    const controlledScenarioHash = causalControlledHash(pair.baseline);
    let experiment: ReturnType<typeof operating.recordExperiment>;
    try {
      experiment = operating.recordExperiment({
        surfaceId: 'digital-twin',
        summary: `Educación · control ↔ COOLING_DEGRADED · ${DURATION}s por rama · seed ${pair.baseline.seed}`,
        causalContext: {
          controlledVariable: 'COOLING_DEGRADED', controlledScenarioHash,
          baselineScenarioHash: baselineFrame.scenarioHash, interventionScenarioHash: interventionFrame.scenarioHash,
          baselineSequence: baselineFrame.sequence, interventionSequence: interventionFrame.sequence, durationSeconds: DURATION,
        },
      });
    } catch (error) {
      setLocalError(`No se emitió evidencia: ${error instanceof Error ? error.message : 'WORKSPACE_JOURNAL_FAILED'}`);
      return;
    }
    const evidence = evaluateCausalCapture({
      record: operating.activeRecord, originRecord, baselineScenario: pair.baseline, interventionScenario: pair.intervention,
      baselineFrame, interventionFrame, experimentId: experiment.experimentId, durationSeconds: DURATION,
    }, { nowUtc: new Date().toISOString(), workspaceSessionId: operating.session.workspaceSessionId });
    if (!recordEvidence(evidence)) return;
    if (evidence.status !== 'PASSED') setLocalError(evidence.error || 'Experimento inconcluso.');
  };
  const submitDiagnosis = () => {
    const evidence = evaluateCausalDiagnosis({ captureEvidence: activeCapture, diagnosis, rationale, acceptsSimulationLimit: limitAccepted }, { nowUtc: new Date().toISOString(), workspaceSessionId: operating.session.workspaceSessionId });
    recordEvidence(evidence);
  };
  const restoreScenario = () => {
    const scenarios = pair || scenariosFromCaptureEvidence(activeCapture);
    if (!scenarios) { setLocalError('Escenario original no disponible.'); return; }
    setPair(scenarios); setCloneId(operating.activeRecord.ref.machineId);
    operating.updateScenario(scenarios.baseline); setPhase('baseline-ready');
  };
  const verifyRestoration = () => {
    const scenarios = pair || scenariosFromCaptureEvidence(activeCapture);
    if (!scenarios || !activeCapture) return;
    operating.restartSimulation();
    const restoredFrame = operating.stepSimulation(DURATION);
    if (!restoredFrame) return;
    const evidence = evaluateCausalRestoration({
      captureEvidence: activeCapture, diagnosisEvidence: diagnosisEvidence || null, record: operating.activeRecord,
      originRecord, restoredScenario: scenarios.baseline, restoredFrame,
    }, { nowUtc: new Date().toISOString(), workspaceSessionId: operating.session.workspaceSessionId });
    if (!recordEvidence(evidence) || evidence.status !== 'PASSED') setLocalError(evidence.error || 'Restauración inconclusa.');
  };

  const resumeSelector = captures.length > 0 && !activeCapture && (
    <div className="mb-5 rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="mb-2 text-xs font-bold text-zinc-300">Reanudar un experimento persistido</div>
      <div className="flex flex-wrap gap-2">{captures.slice(0, 4).map(item => <button key={item.id} type="button" onClick={() => resume(item.machineId!, item.id)} className="rounded-lg border border-cyan-400/30 px-3 py-2 font-mono text-[10px] text-cyan-300 hover:bg-cyan-400/10">{item.machineId?.slice(-14)} · {new Date(item.observedAtUtc).toLocaleDateString()}</button>)}</div>
    </div>
  );

  if (operation === 'CAPTURE_CAUSAL' && !activeCapture) {
    return <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-6 sm:p-8" data-testid="causal-capture-practice">
      <StepHeader icon={<FlaskConical />} stage="EXPERIMENTAR" title="Control ↔ perturbación en un clon aislado" description={`Dos ejecuciones de ${DURATION} segundos con idéntica PC, carga y seed. La perturbación reduce únicamente la capacidad efectiva de disipación dentro del modelo.`} />
      {resumeSelector}
      <div className="grid gap-3 sm:grid-cols-4">
        {['Clon + snapshot', `Control ${DURATION}s`, `Perturbación ${DURATION}s`, 'Journal causal'].map((label, index) => {
          const done = index === 0 ? Boolean(pair && cloneId === operating.activeRecord.ref.machineId) : index === 1 ? Boolean(baselineFrame) : false;
          return <div key={label} className={`rounded-xl border p-3 text-xs ${done ? 'border-emerald-400/30 bg-emerald-400/[0.06] text-emerald-300' : 'border-zinc-800 bg-zinc-950 text-zinc-500'}`}><span className="mr-2 font-mono">0{index + 1}</span>{label}</div>;
        })}
      </div>
      {operating.activeRecord.ref.kind === 'CLONE' && pair && <div className="mt-5 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.04] p-4 font-mono text-[11px] leading-6 text-cyan-200"><div>CLONE: {operating.activeRecord.ref.machineId}</div><div>ORIGIN: {operating.activeRecord.ref.originMachineId} · SHA {operating.activeRecord.ref.originSnapshotHash?.slice(0, 12)}…</div><div>SEED: {pair.baseline.seed} · AMBIENTE: {pair.baseline.ambientTemperatureC} °C SIMULATED</div></div>}
      {baselineFrame && <MetricStrip label="Control capturado" temp={baselineFrame.samples['cpu.temperature'].value} clock={baselineFrame.samples['cpu.clock'].value} cooler={baselineFrame.digitalTwinFrame?.cooling.coolerCapacityW} />}
      <ErrorMessages local={localError} storage={storageError} />
      <div className="mt-6 flex flex-wrap gap-3">
        {phase === 'idle' && <ActionButton onClick={prepareClone} icon={<GitBranch size={16} />}>PREPARAR CLON Y ESCENARIO</ActionButton>}
        {phase === 'baseline-ready' && <ActionButton disabled={!baselineReady} onClick={captureBaseline} icon={<Play size={16} />}>EJECUTAR CONTROL · {DURATION}s</ActionButton>}
        {phase === 'baseline-captured' && <ActionButton onClick={() => { if (pair) { operating.updateScenario(pair.intervention); setPhase('intervention-ready'); } }} icon={<Thermometer size={16} />}>APLICAR COOLING_DEGRADED</ActionButton>}
        {phase === 'intervention-ready' && <ActionButton disabled={!interventionReady} onClick={captureIntervention} icon={<Activity size={16} />}>EJECUTAR PERTURBACIÓN · {DURATION}s</ActionButton>}
        {phase !== 'idle' && <button type="button" onClick={prepareClone} className="rounded-xl border border-zinc-700 px-4 py-2.5 text-xs text-zinc-400">REINICIAR CON CLON NUEVO</button>}
      </div>
      <p className="mt-5 text-xs leading-5 text-zinc-500">El reloj puede permanecer estable si el límite térmico todavía no se alcanza; eso se mostrará como dato, no se convertirá en throttling inventado.</p>
    </section>;
  }

  if (operation === 'CAPTURE_CAUSAL' && activeCapture && capture) {
    return <section className="rounded-3xl border border-emerald-400/25 bg-[#0c1018] p-6 sm:p-8" data-testid="causal-capture-complete"><StepHeader icon={<CheckCircle2 />} stage="EXPERIMENTAR · EVIDENCIA VÁLIDA" title="Experimento controlado registrado" description="El journal del Workspace conserva máquina, origen, seed, hashes, secuencia y variable controlada." /><Comparison capture={capture} /><div className="mt-5 font-mono text-[11px] text-zinc-500">EXPERIMENTO {activeCapture.experimentId} · SIMULATED · MODEL_CONSISTENCY</div><ActionButton className="mt-6" onClick={onContinue} icon={<ArrowRight size={16} />}>CONTINUAR A DIAGNÓSTICO</ActionButton></section>;
  }

  if (operation === 'DIAGNOSE_CAUSAL') {
    if (!activeCapture || !capture) return <MissingPrerequisite message="Primero capturá un experimento válido en este clon o reanudá uno persistido." onClick={() => onNavigatePractice('practice:twin-capture-causal')} selector={resumeSelector} />;
    if (diagnosisEvidence?.status === 'PASSED') return <section className="rounded-3xl border border-emerald-400/25 bg-[#0c1018] p-6 sm:p-8"><StepHeader icon={<CheckCircle2 />} stage="DIAGNOSTICAR · APROBADO" title="Diagnóstico causal acotado al modelo" description={String(diagnosisEvidence.artifact.rationale)} /><Comparison capture={capture} /><ActionButton className="mt-6" onClick={onContinue} icon={<ArrowRight size={16} />}>CONTINUAR A RESOLVER</ActionButton></section>;
    return <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-6 sm:p-8" data-testid="causal-diagnosis-practice"><StepHeader icon={<Thermometer />} stage="DIAGNOSTICAR" title="¿Qué explica la diferencia observada?" description="Usá los deltas y la variable controlada. No atribuyas al host físico lo que ocurrió dentro del gemelo." /><Comparison capture={capture} />
      <div className="mt-6 grid gap-2">{([{ id: 'COOLING_CAPACITY', text: 'La capacidad de disipación reducida explica la respuesta dentro del modelo' }, { id: 'RAM_SPEED', text: 'Una velocidad RAM insuficiente es la causa demostrada' }, { id: 'PSU_FAILURE', text: 'Hay una falla física de PSU confirmada' }, { id: 'UNKNOWN', text: 'No hay ninguna evidencia utilizable' }] as const).map(item => <label key={item.id} className={`cursor-pointer rounded-xl border p-3 text-xs ${diagnosis === item.id ? 'border-amber-400 bg-amber-400/10 text-amber-200' : 'border-zinc-800 bg-zinc-950 text-zinc-300'}`}><input type="radio" name="causal-diagnosis" className="mr-2 accent-amber-400" checked={diagnosis === item.id} onChange={() => setDiagnosis(item.id)} />{item.text}</label>)}</div>
      <label className="mt-5 block"><span className="mb-2 block text-xs font-bold text-zinc-300">Justificación desde las muestras (mínimo 50 caracteres)</span><textarea value={rationale} onChange={event => setRationale(event.target.value)} rows={3} className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-sm text-white outline-none focus:border-amber-400/60" placeholder="Compará temperatura, disipación, reloj y condiciones constantes…" /></label>
      <label className="mt-3 flex items-start gap-2 text-xs text-zinc-400"><input type="checkbox" checked={limitAccepted} onChange={event => setLimitAccepted(event.target.checked)} className="mt-0.5 accent-amber-400" />Esta conclusión pertenece al escenario SIMULATED; en una PC física sería una hipótesis a instrumentar.</label>
      {diagnosisEvidence && <ErrorMessages local={diagnosisEvidence.error} storage={storageError} />}
      <div className="mt-5 flex gap-2"><ActionButton disabled={!diagnosis} onClick={submitDiagnosis}>EVALUAR DIAGNÓSTICO</ActionButton></div>
    </section>;
  }

  if (!activeCapture || !capture || diagnosisEvidence?.status !== 'PASSED') return <MissingPrerequisite message="La restauración requiere un diagnóstico aprobado y vinculado al mismo experimento." onClick={() => onNavigatePractice('practice:twin-diagnose-causal')} selector={resumeSelector} />;
  const restorationPassed = Boolean(restorationEvidence && (restorationEvidence.status as string) === 'PASSED');
  const restoredReady = scenarioHash === hashCanonicalValue((pair || scenariosFromCaptureEvidence(activeCapture))?.baseline) && operating.activeRecord.ref.machineId === capture.machineId;
  return <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-6 sm:p-8" data-testid="causal-restoration-practice"><StepHeader icon={<RotateCcw />} stage="RESOLVER" title="Retirar la perturbación y reproducir el control" description="Resolver no es afirmar: hay que restaurar, ejecutar la misma duración y comprobar que la máquina origen permanece intacta." />
    {restorationPassed ? <div className="mt-6 rounded-2xl border border-emerald-400/30 bg-emerald-400/[0.06] p-5"><div className="flex items-center gap-2 font-bold text-emerald-300"><ShieldCheck size={20} />CONTROL REPRODUCIDO Y ORIGEN INTACTO</div><p className="mt-2 text-xs text-zinc-400">Temperatura y reloj coinciden con el baseline dentro de la tolerancia determinista. Snapshot de origen verificado.</p></div> : <>
      <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-[11px] text-zinc-400"><div>Fallos activos: {operating.scenario.faults.length ? operating.scenario.faults.map(f => f.id).join(', ') : 'NINGUNO'}</div><div>Control esperado: {formatMetric(capture.baseline.cpuTemperatureC, ' °C')} · {formatMetric(capture.baseline.cpuClockMhz, ' MHz', 0)}</div><div>Hash controlado: {capture.controlledScenarioHash.slice(0, 20)}…</div></div>
      <ErrorMessages local={localError || restorationEvidence?.error || null} storage={storageError} />
      <div className="mt-5 flex flex-wrap gap-3">{!restoredReady ? <ActionButton onClick={restoreScenario} icon={<RotateCcw size={16} />}>RETIRAR FALLO Y PREPARAR CONTROL</ActionButton> : <ActionButton onClick={verifyRestoration} icon={<Play size={16} />}>REPETIR CONTROL Y VERIFICAR · {DURATION}s</ActionButton>}</div>
    </>}
    {restorationPassed && <ActionButton className="mt-6" onClick={onContinue} icon={<ArrowRight size={16} />}>CONTINUAR AL PROYECTO</ActionButton>}
  </section>;
};

function StepHeader({ icon, stage, title, description }: { icon: React.ReactNode; stage: string; title: string; description: string }) {
  return <header><div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-widest text-amber-400">{icon}{stage}</div><h2 className="mt-3 font-display text-2xl font-black text-white">{title}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-400">{description}</p></header>;
}
function ActionButton({ children, onClick, disabled, icon, className = '' }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; icon?: React.ReactNode; className?: string }) {
  return <button type="button" disabled={disabled} onClick={onClick} className={`inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-zinc-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-30 ${className}`}>{icon}{children}</button>;
}
function MetricStrip({ label, temp, clock, cooler }: { label: string; temp: number | null; clock: number | null; cooler: number | null | undefined }) {
  return <div className="mt-4 grid gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:grid-cols-4"><div className="text-xs font-bold text-zinc-300">{label}<span className="mt-1 block font-mono text-[9px] text-purple-300">SIMULATED</span></div><div className="font-mono text-xs text-zinc-400">CPU <strong className="block text-lg text-white">{formatMetric(temp, ' °C')}</strong></div><div className="font-mono text-xs text-zinc-400">Reloj <strong className="block text-lg text-white">{formatMetric(clock, ' MHz', 0)}</strong></div><div className="font-mono text-xs text-zinc-400">Disipación <strong className="block text-lg text-white">{formatMetric(cooler, ' W', 0)}</strong></div></div>;
}
function Comparison({ capture }: { capture: NonNullable<ReturnType<typeof captureSummaryFromEvidence>> }) {
  return <div className="mt-6"><div className="grid gap-3 lg:grid-cols-2"><MetricStrip label="A · Control" temp={capture.baseline.cpuTemperatureC} clock={capture.baseline.cpuClockMhz} cooler={capture.baseline.coolerCapacityW} /><MetricStrip label="B · Perturbación" temp={capture.intervention.cpuTemperatureC} clock={capture.intervention.cpuClockMhz} cooler={capture.intervention.coolerCapacityW} /></div><div className="mt-3 flex flex-wrap gap-4 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.04] p-4 font-mono text-xs text-cyan-200"><span>Δ temperatura: {capture.deltaCpuTemperatureC === null ? 'UNKNOWN' : `${capture.deltaCpuTemperatureC > 0 ? '+' : ''}${capture.deltaCpuTemperatureC} °C`}</span><span>Δ reloj: {capture.deltaCpuClockMhz === null ? 'UNKNOWN' : `${capture.deltaCpuClockMhz} MHz`}</span><span>Duración: {capture.durationSeconds}s / rama</span></div></div>;
}
function ErrorMessages({ local, storage }: { local: string | null; storage: string | null }) {
  if (!local && !storage) return null;
  return <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-3 text-xs text-amber-200"><TriangleAlert size={16} className="shrink-0" /><span>{local || storage}</span></div>;
}
function MissingPrerequisite({ message, onClick, selector }: { message: string; onClick: () => void; selector: React.ReactNode }) {
  return <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-8"><Copy className="text-amber-400" /><h2 className="mt-4 text-xl font-bold text-white">Evidencia previa requerida</h2><p className="mt-2 text-sm text-zinc-400">{message}</p><div className="mt-5">{selector}</div><ActionButton className="mt-4" onClick={onClick}>IR AL PASO REQUERIDO</ActionButton></section>;
}
