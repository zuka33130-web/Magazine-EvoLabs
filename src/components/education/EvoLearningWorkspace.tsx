import React, { useState } from 'react';
import { AlertTriangle, Box, CheckCircle2, ChevronRight, ClipboardList, Cpu, Database, GitBranch, Laptop, RefreshCw, ShieldCheck } from 'lucide-react';
import { EvoMachineFirstWorkflow } from '../evoLabCore/components/EvoMachineFirstWorkflow';
import { MachineAdapter } from '../evoLabCore/services/machineAdapter';
import type { Machine } from '../evoLabCore/types';
import { useEvoOperating } from '../../evoLab/EvoOperatingContext';
import { useEvoLearning } from '../../education/EvoLearningContext';
import type { ExperimentRecord } from '../../evoLab/contracts';

export const EvoLearningWorkspace: React.FC<{
  onOpenCycle: () => void;
  onOpenLabAction: (action: string) => void;
  onOpenSurface: (surfaceId: string) => void;
}> = ({ onOpenCycle, onOpenLabAction, onOpenSurface }) => {
  const operating = useEvoOperating();
  const { allEvidence } = useEvoLearning();
  const [workflowKey, setWorkflowKey] = useState(0);
  const [workflowMachine, setWorkflowMachine] = useState<Machine>(() => operating.activeMachine.readyState === 'READY' ? operating.activeMachine : MachineAdapter.createBlankMachine());
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [selectedExperiment, setSelectedExperiment] = useState<ExperimentRecord | null>(null);

  const importMachine = (machine: Machine) => {
    try {
      const record = operating.importDetectedMachine(machine);
      setWorkflowMachine(record.draft); setIntakeError(null);
    } catch (error) { setIntakeError(error instanceof Error ? error.message : 'MACHINE_IMPORT_REJECTED'); }
  };
  const loadReference = () => importMachine(MachineAdapter.createReferenceBenchmarkMachine());
  const resetIntake = () => { setWorkflowMachine(MachineAdapter.createBlankMachine()); setWorkflowKey(key => key + 1); };

  return <div className="space-y-6" data-testid="learning-workspace">
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end"><div><span className="font-mono-tech text-[10px] uppercase tracking-widest text-purple-300">Workspace persistente · DataCore + Operating Context</span><h2 className="mt-2 font-display text-2xl font-black text-white">La computadora entra primero</h2><p className="mt-1 max-w-3xl text-sm text-zinc-400">Inventario físico, entrada manual y simulación comparten expediente, pero conservan identidades y procedencias separadas.</p></div><button type="button" onClick={resetIntake} className="inline-flex items-center gap-2 self-start rounded-xl border border-zinc-700 px-4 py-2.5 text-xs text-zinc-300"><RefreshCw size={14} />CAMBIAR ORIGEN DE PC</button></div>
    {(operating.persistenceError || intakeError) && <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-4 text-xs text-amber-200"><AlertTriangle size={17} className="shrink-0" /><span>La persistencia del Workspace informó un problema. No se certifica un guardado hasta que el journal lo acepte: {intakeError || operating.persistenceError}</span></div>}
    <div className="grid gap-3 md:grid-cols-4">
      <ContextFact icon={<Laptop size={16} />} label="Máquina activa" value={operating.activeRecord.draft.alias} detail={`${operating.activeRecord.ref.kind} · ${operating.activeRecord.ref.machineId}`} />
      <ContextFact icon={<Database size={16} />} label="Entorno" value={operating.mode} detail={`Agente: ${operating.agent.status}`} />
      <ContextFact icon={<GitBranch size={16} />} label="Escenario" value={operating.scenario.scenarioId} detail={`Seed ${operating.scenario.seed} · ${operating.scenario.faults.length} fallo(s)`} />
      <ContextFact icon={<ClipboardList size={16} />} label="Journal" value={`${operating.experiments.length} experimento(s)`} detail={`Sesión ${operating.session.workspaceSessionId.slice(-16)}`} />
    </div>
    <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-zinc-300">Seleccionar una identidad existente</span><span className="font-mono text-[9px] text-zinc-500">Un clon nunca sobrescribe su origen físico</span></div>
      <div className="mb-6 flex gap-2 overflow-x-auto pb-2">{operating.machines.map(record => <button key={record.ref.machineId} type="button" onClick={() => { operating.selectMachine(record.ref.machineId); setWorkflowMachine(record.draft); setWorkflowKey(key => key + 1); }} className={`min-w-[210px] rounded-xl border p-3 text-left ${record.ref.machineId === operating.activeRecord.ref.machineId ? 'border-purple-400/50 bg-purple-400/[0.07]' : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'}`}><div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-bold text-zinc-200">{record.draft.alias}</span><span className="font-mono text-[8px] text-purple-300">{record.ref.kind}</span></div><div className="mt-1 truncate font-mono text-[9px] text-zinc-500">{record.ref.machineId}</div>{record.ref.kind === 'CLONE' && <span className="mt-2 block text-[9px] text-cyan-300">origen {record.ref.originMachineId?.slice(-12)}</span>}</button>)}</div>
      <EvoMachineFirstWorkflow
        key={workflowKey}
        machine={workflowMachine}
        onImportThisPc={() => onOpenLabAction('IMPORT_THIS_PC')}
        onMachineImported={importMachine}
        onBuildOrLoadPc={loadReference}
        onCompleteUnknownRequested={() => onOpenLabAction('BUILD')}
        onSelectAction={action => {
          if (action === 'LEARN') onOpenCycle();
          else if (action === 'DOSSIER') document.getElementById('workspace-experiment-journal')?.scrollIntoView({ behavior: 'smooth' });
          else onOpenLabAction(action);
        }}
      />
    </section>
    <section id="workspace-experiment-journal" className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-7">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h3 className="flex items-center gap-2 font-display text-lg font-black text-white"><ShieldCheck className="text-cyan-300" />Journal unificado de experimentos</h3><p className="mt-1 text-xs text-zinc-500">Incluye prácticas del ciclo y puentes de EvoLabFramework con ID externo durable.</p></div><span className="font-mono-tech text-[9px] text-zinc-500">MÁXIMO PERSISTIDO · JOURNAL LOCAL</span></div>
      <div className="mt-5 space-y-2">{operating.experiments.map(experiment => {
        const linked = allEvidence.filter(item => item.experimentId === experiment.experimentId);
        return <div key={experiment.experimentId} className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4"><div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full border px-2 py-0.5 font-mono text-[8px] ${experiment.evidenceClass === 'PHYSICAL_OBSERVATION' ? 'border-emerald-400/30 text-emerald-300' : experiment.evidenceClass === 'MODEL_CONSISTENCY' ? 'border-purple-400/30 text-purple-300' : 'border-amber-400/30 text-amber-300'}`}>{experiment.evidenceClass}</span><span className="font-mono text-[9px] text-zinc-500">{experiment.surfaceId} · {new Date(experiment.recordedAtUtc).toLocaleString()}</span></div><p className="mt-2 text-xs leading-5 text-zinc-300">{experiment.summary}</p><div className="mt-2 break-all font-mono text-[9px] text-zinc-500">{experiment.experimentId} · {experiment.machineId}{experiment.externalSource ? ` · EXT ${experiment.externalSource.externalRecordId} · ${experiment.externalSource.dataOrigin}` : ''}</div></div><div className="flex shrink-0 flex-wrap gap-2">{experiment.externalSource && <button type="button" onClick={() => onOpenSurface(experiment.surfaceId)} className="rounded-lg border border-zinc-700 px-3 py-2 text-[10px] text-zinc-300">ABRIR BANCO</button>}{linked.length > 0 && <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-400/10 px-3 py-2 text-[10px] text-cyan-300"><CheckCircle2 size={13} />{linked.length} evidencia(s)</span>}<button type="button" onClick={() => setSelectedExperiment(experiment)} className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-2 text-[10px] text-zinc-300">DETALLE <ChevronRight size={13} /></button></div></div></div>;
      })}{!operating.experiments.length && <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center"><Box className="mx-auto text-zinc-600" /><p className="mt-3 text-sm text-zinc-400">Todavía no hay experimentos en este journal.</p><button type="button" onClick={onOpenCycle} className="mt-4 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-zinc-950">INICIAR CICLO CAUSAL</button></div>}</div>
    </section>
    {selectedExperiment && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Registro del journal" onClick={() => setSelectedExperiment(null)}><div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-700 bg-[#0c1018] p-6" onClick={event => event.stopPropagation()}><div className="flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold text-white"><Cpu className="text-purple-300" />Registro inmutable del journal</h3><button type="button" onClick={() => setSelectedExperiment(null)} className="text-zinc-400">Cerrar ✕</button></div><pre className="mt-4 overflow-x-auto rounded-xl bg-zinc-950 p-4 font-mono text-[11px] leading-5 text-zinc-300">{JSON.stringify(selectedExperiment, null, 2)}</pre></div></div>}
  </div>;
};
function ContextFact({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <div className="min-w-0 rounded-2xl border border-zinc-800 bg-[#0c1018] p-4"><div className="flex items-center gap-2 font-mono-tech text-[9px] uppercase text-zinc-500">{icon}{label}</div><div className="mt-2 truncate text-sm font-bold text-zinc-100" title={value}>{value}</div><div className="mt-1 truncate font-mono text-[9px] text-zinc-500" title={detail}>{detail}</div></div>;
}
