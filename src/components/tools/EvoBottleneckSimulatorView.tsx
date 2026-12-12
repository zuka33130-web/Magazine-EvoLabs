import React, { useState } from 'react';
import { EvoLabCoreBottleneckView } from '../evoLabCore/views/EvoLabCoreBottleneckView';
import { Machine } from '../evoLabCore/types';
import { MachineAdapter } from '../evoLabCore/services/machineAdapter';
import { Target, ArrowLeft } from 'lucide-react';

interface EvoBottleneckSimulatorViewProps {
  onReturnToTools: () => void;
  initialMachine?: Machine;
}

export const EvoBottleneckSimulatorView: React.FC<EvoBottleneckSimulatorViewProps> = ({
  onReturnToTools,
  initialMachine,
}) => {
  const [machine] = useState<Machine>(
    initialMachine || MachineAdapter.loadExistingMachine()
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-mono-tech select-none">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-4 rounded-xl shadow-lg backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              onClick={onReturnToTools}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 py-2 rounded-lg text-sm font-medium transition border border-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-amber-400" />
              <span>Volver a Herramientas</span>
            </button>
            <div className="h-6 w-px bg-slate-800 hidden md:block" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold bg-amber-950/80 border border-amber-800/60 px-2 py-0.5 rounded">
                  Simulador Pericial • Carga de Trabajo Real
                </span>
                <span className="text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                  Herramienta Independiente
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white mt-1">
                ENCONTRÁ EL CUELLO DE BOTELLA
              </h1>
            </div>
          </div>
        </div>

        {/* CORE SIMULATOR VIEW */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 md:p-6 shadow-xl">
          <EvoLabCoreBottleneckView
            machine={machine}
            onNavigateHome={onReturnToTools}
            onChangeMachineRequested={() => {
              window.dispatchEvent(new CustomEvent('evo_open_autodetect'));
            }}
          />
        </div>
      </div>
    </div>
  );
};
