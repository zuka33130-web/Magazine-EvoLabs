import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, Copy, Cpu, FlaskConical, Info, Plus, RotateCcw, Settings2, ShieldCheck, Wifi } from 'lucide-react';
import { useEvoOperating } from '../../evoLab/EvoOperatingContext';
import { useEvoData } from '../../evoDataCore';
import { EvoTelemetryHUD } from '../world/labs/EvoTelemetryHUD';

interface EvoOperatingContextBarProps { surfaceId: string; showTelemetry?: boolean; }

export const EvoOperatingContextBar: React.FC<EvoOperatingContextBarProps> = ({ surfaceId, showTelemetry = true }) => {
  const operating = useEvoOperating();
  const { checkConnection, refresh, isRefreshing } = useEvoData();
  const [expanded, setExpanded] = useState(false);
  const [machineOpen, setMachineOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { activeRecord, activeMachine, machines, mode, surface, agent, scenario, setActiveSurface, setEnvironmentMode, selectMachine, createVirtualMachine, cloneActiveMachine, resetActiveMachine, updateScenario } = operating;

  useEffect(() => { setActiveSurface(surfaceId); }, [surfaceId, setActiveSurface]);
  useEffect(() => {
    operating.setSimulationRunning(true);
    return () => operating.setSimulationRunning(false);
    // The public website has no operational bar and therefore no background clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (mode === 'REAL' && !surface.supportedModes.includes('REAL')) setEnvironmentMode('SIMULATED'); }, [mode, surface.surfaceId, surface.supportedModes, setEnvironmentMode]);

  const canUseReal = surface.supportedModes.includes('REAL') && activeRecord.ref.kind === 'PHYSICAL' && agent.status === 'CONNECTED_PAIRED' && agent.physicalMachineId === activeMachine.id;
  const isStress = scenario.stressMultiplier > 0;
  const syncAgent = async () => {
    setNotice(null);
    const status = await checkConnection();
    if (status !== 'CONNECTED_PAIRED') {
      setNotice(status === 'PLATFORM_UNSUPPORTED' ? 'REAL requiere Windows nativo y EVO Local Agent. La estación permanece en SIMULATED.' : 'Agente no emparejado o no disponible. Vinculalo desde Autodetección; no se sustituyó por simulación.');
      return;
    }
    await refresh('all');
    setNotice('Inventario y snapshot solicitados a DataCore. REAL se habilita si el machineId físico coincide.');
  };

  return (
    <section aria-label="Contexto operativo EVO" data-testid="evo-operating-context" className="evo-operating-bar print:hidden">
      <div className="evo-operating-bar__inner">
        <div className="evo-operating-bar__row">
          <span className={`evo-status-pill ${mode === 'REAL' ? 'evo-status-pill--success' : 'evo-status-pill--warning'}`} dot>{mode}</span>
          <label className="evo-operating-bar__machine">
            <Cpu aria-hidden="true" /><span className="sr-only">Máquina activa</span>
            <select aria-label="Máquina activa" value={activeMachine.id} onChange={event => selectMachine(event.target.value)}>
              {machines.map(record => <option key={record.ref.machineId} value={record.ref.machineId}>[{record.ref.kind}] {record.ref.displayName}</option>)}
            </select>
          </label>
          <div className="evo-mode-switch" aria-label="Modo de datos">
            <button type="button" onClick={() => setEnvironmentMode('SIMULATED')} aria-pressed={mode === 'SIMULATED'} className={mode === 'SIMULATED' ? 'is-active' : ''}>SIMULATED</button>
            <button type="button" disabled={!canUseReal} onClick={() => { if (!setEnvironmentMode('REAL')) setNotice('REAL bloqueado: seleccioná la PHYSICAL detectada y emparejada.'); }} aria-pressed={mode === 'REAL'} title={canUseReal ? 'Leer la máquina física mediante DataCore' : 'Requiere superficie compatible + PC PHYSICAL + agente Windows emparejado'} className={mode === 'REAL' ? 'is-active is-real' : ''}>REAL</button>
          </div>
          <button type="button" onClick={() => void syncAgent()} className="evo-context-chip evo-operating-bar__agent" title="Comprobar conexión con EVO Local Agent"><Wifi aria-hidden="true" /><span className="hidden sm:inline">{isRefreshing ? 'SINCRONIZANDO…' : 'AGENTE'}</span></button>
          <button type="button" onClick={() => setMachineOpen(value => !value)} aria-expanded={machineOpen} className="evo-context-chip evo-operating-bar__manage"><Settings2 aria-hidden="true" /><span>MÁQUINA</span><ChevronDown aria-hidden="true" className={machineOpen ? 'rotate-180' : ''} /></button>
          <span className="evo-operating-bar__spacer" />
          <button type="button" onClick={() => setExpanded(value => !value)} aria-expanded={expanded} className="evo-context-chip evo-operating-bar__surface-label" title={`${surface.title} · alcance y límites de la superficie`}><Info aria-hidden="true" /><span>{surface.kind.replaceAll('_', ' ')}</span><ChevronDown aria-hidden="true" className={expanded ? 'rotate-180' : ''} /></button>
        </div>

        {(expanded || machineOpen || notice) && (
          <div className="evo-operating-bar__details">
            {machineOpen && (
              <div className="evo-operating-bar__machine-actions" aria-label="Acciones de máquina">
                <button type="button" onClick={() => { createVirtualMachine(); setNotice('Nueva PC virtual creada con campos UNKNOWN hasta declararlos.'); }} className="evo-button evo-button--secondary evo-button--small"><Plus aria-hidden="true" />NUEVA VIRTUAL</button>
                <button type="button" onClick={() => { const clone = cloneActiveMachine(); setNotice(`Clon aislado ${clone.ref.machineId}; origen ${clone.ref.originSnapshotHash} congelado.`); }} className="evo-button evo-button--secondary evo-button--small"><Copy aria-hidden="true" />CLONAR</button>
                <button type="button" disabled={activeRecord.ref.kind === 'PHYSICAL'} onClick={() => { resetActiveMachine(); setNotice('Borrador restaurado a su baseline; el origen no fue modificado.'); }} className="evo-button evo-button--secondary evo-button--small"><RotateCcw aria-hidden="true" />RESET</button>
                <span className="ml-auto self-center text-[10px] text-zinc-500 break-all" title={activeRecord.ref.originSnapshotHash || activeMachine.id}>{activeRecord.ref.kind === 'CLONE' ? `ORIGEN: ${activeRecord.ref.originMachineId}` : `ID: ${activeMachine.id}`}</span>
              </div>
            )}
            {expanded && <div className="space-y-2">
              <p className="text-zinc-200"><ShieldCheck className="inline w-4 h-4 mr-1 text-cyan-400" /><strong>{surface.title}</strong> · {surface.mountBoundary}</p>
              <p>{surface.explanation}</p>
              {surface.realOperations.length > 0 && <p className="text-emerald-300"><Check className="inline w-3.5 h-3.5 mr-1" />REAL soportado: {surface.realOperations.join(' · ')}</p>}
              {surface.unsupportedRealOperations.length > 0 && <p className="text-zinc-400">No soportado / permanece UNKNOWN: {surface.unsupportedRealOperations.join(' · ')}</p>}
              <p className="text-[10px] font-mono-tech text-zinc-500 break-all">SEED {scenario.seed} · ESCENARIO {scenario.scenarioId} · FRAME #{operating.telemetryFrame.sequence} · HASH {operating.telemetryFrame.scenarioHash}</p>
            </div>}
            {notice && <p role="status" className="text-amber-200 border-t border-zinc-800 pt-2 mt-2">{notice}</p>}
          </div>
        )}
        {mode === 'SIMULATED' && <div className="evo-operating-bar__footnote"><FlaskConical aria-hidden="true" /><span>Modelo determinista · reloj {operating.simulationSecond}s · no equivale a sensores físicos.</span>{!showTelemetry && <button type="button" onClick={() => updateScenario({ stressMultiplier: isStress ? 0 : 1 })}>{isStress ? 'Volver a reposo' : 'Aplicar carga declarada'}</button>}</div>}
      </div>
      {showTelemetry && <EvoTelemetryHUD />}
    </section>
  );
};
