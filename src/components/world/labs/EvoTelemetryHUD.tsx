import React from 'react';
import { Activity, Cpu, Gauge, MemoryStick, RefreshCw, Thermometer, Zap } from 'lucide-react';
import type { UserHardwarePassport } from '../../../types';
import { useEvoOperating } from '../../../evoLab/EvoOperatingContext';
import type { UnifiedMetricId } from '../../../evoLab/telemetry';

interface EvoTelemetryHUDProps { passport?: UserHardwarePassport | null; onSelectZone?: (zoneId: string) => void; }
function formatSample(value: number | null, unit: string, digits = 0): string {
  return value === null || !Number.isFinite(value) ? 'UNKNOWN' : `${value.toFixed(digits)}${unit === '%' || unit === '°C' ? '' : ' '}${unit}`;
}

export const EvoTelemetryHUD: React.FC<EvoTelemetryHUDProps> = ({ passport, onSelectZone }) => {
  const operating = useEvoOperating();
  const { telemetryFrame: frame, activeMachine, mode, scenario, updateScenario } = operating;
  const samples = frame.samples;
  const value = (id: UnifiedMetricId) => samples[id].validity === 'VALID' ? samples[id].value : null;
  const cpuUsage = value('cpu.usage'), gpuUsage = value('gpu.usage'), dpcLatency = value('kernel.dpcLatency');
  const frametimeJitter = value('display.frametimeJitter'), coreTemp = value('cpu.temperature');
  const pcieThroughput = value('pcie.throughput'), ramUsed = value('ram.used');
  const isSimulatingLoad = mode === 'SIMULATED' && scenario.stressMultiplier > 0;
  const tooltip = (id: UnifiedMetricId) => {
    const sample = samples[id];
    return `${sample.provenance} · ${sample.validity} · ${sample.source} · ${sample.method}${sample.error ? ` · ${sample.error}` : ''} · ${sample.observedAtUtc}`;
  };
  const cells: Array<{ id: UnifiedMetricId; label: string; icon: React.ReactNode; display: string; tone: string; zone?: string }> = [
    { id: 'cpu.usage', label: 'CPU', icon: <Cpu className="text-amber-400" />, display: formatSample(cpuUsage, '%'), tone: cpuUsage === null ? 'text-zinc-500' : cpuUsage > 80 ? 'text-rose-400' : 'text-amber-300', zone: 'hardware' },
    { id: 'cpu.temperature', label: 'TEMP', icon: <Thermometer className="text-orange-400" />, display: formatSample(coreTemp, '°C'), tone: coreTemp === null ? 'text-zinc-500' : coreTemp >= 90 ? 'text-rose-400' : 'text-zinc-200' },
    { id: 'gpu.usage', label: 'GPU', icon: <Gauge className="text-violet-400" />, display: formatSample(gpuUsage, '%'), tone: gpuUsage === null ? 'text-zinc-500' : gpuUsage > 90 ? 'text-amber-300' : 'text-violet-300' },
    { id: 'ram.used', label: 'RAM', icon: <MemoryStick className="text-emerald-400" />, display: formatSample(ramUsed, 'GiB', 1), tone: ramUsed === null ? 'text-zinc-500' : 'text-emerald-300' },
    { id: 'kernel.dpcLatency', label: 'DPC', icon: <Activity className="text-cyan-400" />, display: formatSample(dpcLatency, 'µs'), tone: dpcLatency === null ? 'text-zinc-500' : dpcLatency > 500 ? 'text-rose-400' : dpcLatency > 250 ? 'text-yellow-400' : 'text-cyan-300' },
    { id: 'display.frametimeJitter', label: 'JITTER', icon: <Activity className="text-purple-400" />, display: frametimeJitter === null ? 'UNKNOWN' : `±${frametimeJitter.toFixed(2)} ms`, tone: frametimeJitter === null ? 'text-zinc-500' : frametimeJitter > 2 ? 'text-rose-400' : 'text-zinc-200' },
    { id: 'pcie.throughput', label: 'PCIe', icon: <Zap className="text-sky-400" />, display: formatSample(pcieThroughput, 'GB/s', 2), tone: pcieThroughput === null ? 'text-zinc-500' : 'text-sky-300' },
  ];

  return (
    <div data-testid="evo-unified-telemetry-hud" data-mode={mode} className="evo-telemetry-hud">
      <div className="evo-telemetry-hud__inner">
        <div className="evo-telemetry-hud__label" title={`${activeMachine.alias || passport?.cpuModel || activeMachine.id} · SEQ ${frame.sequence}`}><i aria-hidden="true" /><span>TELEMETRÍA</span><span className="text-zinc-600 hidden md:inline">SEQ {frame.sequence}</span></div>
        <div className="evo-telemetry-hud__metrics" aria-label="Métricas del contexto activo">
          {cells.map(cell => <button type="button" key={cell.id} title={tooltip(cell.id)} onClick={() => cell.zone && onSelectZone?.(cell.zone)} className="evo-telemetry-cell" data-metric={cell.id} data-provenance={samples[cell.id].provenance}>{cell.icon}<span>{cell.label}</span><strong className={cell.tone}>{cell.display}</strong></button>)}
        </div>
        {mode === 'SIMULATED' ? <button type="button" onClick={() => updateScenario({ stressMultiplier: isSimulatingLoad ? 0 : 1 })} className={`evo-telemetry-hud__load ${isSimulatingLoad ? 'is-active' : ''}`}><RefreshCw className={`inline w-3 h-3 mr-1.5 ${isSimulatingLoad && operating.simulationRunning ? 'animate-spin' : ''}`} />{isSimulatingLoad ? 'CARGA DECLARADA: ACTIVA' : 'ACTIVAR CARGA DEL ESCENARIO'}</button> : <span className="text-[9px] text-emerald-300/80">SÓLO LECTURA DATACORE</span>}
      </div>
    </div>
  );
};
