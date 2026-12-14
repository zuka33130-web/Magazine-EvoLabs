import React, { useState } from 'react';
import {
  Gauge,
  Cpu,
  Flame,
  Zap,
  Activity,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { UserHardwarePassport } from '../../types';
import { calculateRamLatency } from '../../utils/ramLatencyUtils';
import { knownRamTheoreticalBandwidthGBps } from '../../utils/ramBandwidth';

interface EvoLiveBenchSuiteProps {
  passport: UserHardwarePassport | null;
}

export const EvoLiveBenchSuite: React.FC<EvoLiveBenchSuiteProps> = ({ passport }) => {
  const [ramSpeed, setRamSpeed] = useState<number>(6000); // MT/s scenario input
  const [casLatency, setCasLatency] = useState<number>(30); // tCL clock cycles
  const [channels, setChannels] = useState<number | null>(2);
  const [tempInput, setTempInput] = useState<number>(68); // hypothetical input only
  const [resolution, setResolution] = useState<'1080p' | '1440p' | '4k'>('1440p');
  const trueLatencyNs = calculateRamLatency({ frequencyMhz: ramSpeed, cl: casLatency }).absoluteLatencyNs;
  const theoreticalBandwidthGBs = knownRamTheoreticalBandwidthGBps(ramSpeed, channels);

  return (
    <div className="w-full space-y-6 font-mono-tech select-none">
      {/* Header Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#0e111a] border border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-400">
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              SUITE METROLÓGICA & SIMULADORES EN VIVO
            </h3>
            <p className="text-xs text-zinc-400 font-sans-editorial">
              Calculadoras ideales con entradas declaradas. No sustituyen benchmarks, curvas del fabricante ni instrumentos calibrados.
            </p>
          </div>
        </div>
        <span className="text-[11px] bg-zinc-900 text-amber-400 px-3 py-1 rounded-lg border border-zinc-700 font-bold">
          MOTOR DE FÍSICA APLICADA EVO
        </span>
      </div>

      {/* Grid of 3 Interactive Simulators */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* SIMULATOR 1: RAM True Latency Calculator */}
        <div className="p-5 rounded-2xl bg-[#090b12] border border-zinc-800 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                <Zap className="w-4 h-4" />
                LATENCIA tCL TEÓRICA DE RAM
              </span>
              <span className="text-[10px] text-zinc-500">FÓRMULA: (CL × 2000) / MT/s</span>
            </div>

            <p className="text-xs text-zinc-400 font-sans-editorial mb-4">
              Una RAM de 6000 MT/s CL30 es más rápida en latencia absoluta que una de 6400 MT/s CL40. Calculalo acá:
            </p>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs text-zinc-300 mb-1">
                  <span>Velocidad de Transferencia:</span>
                  <span className="text-cyan-400 font-bold">{ramSpeed} MT/s</span>
                </div>
                <input
                  type="range"
                  min="3200"
                  max="8000"
                  step="200"
                  value={ramSpeed}
                  aria-label="Tasa RAM del escenario en MT/s"
                  onChange={(e) => setRamSpeed(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-zinc-300 mb-1">
                  <span>CAS Latency (CL):</span>
                  <span className="text-amber-400 font-bold">CL {casLatency}</span>
                </div>
                <input
                  type="range"
                  min="14"
                  max="46"
                  step="2"
                  value={casLatency}
                  aria-label="CAS latency tCL del escenario"
                  onChange={(e) => setCasLatency(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">LATENCIA tCL IDEAL:</span>
              <span className="text-base font-bold text-cyan-400">{trueLatencyNs === null ? 'UNKNOWN' : `${trueLatencyNs.toFixed(2)} ns`}</span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="ram-channel-count" className="text-zinc-400">CANALES EXPLÍCITOS:</label>
                <select id="ram-channel-count" value={channels ?? ''} onChange={(event) => setChannels(event.target.value ? Number(event.target.value) : null)} className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-white">
                  <option value="">UNKNOWN</option><option value="1">1</option><option value="2">2</option><option value="4">4</option><option value="8">8</option>
                </select>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">PHY TEÓRICO (64 bits/canal):</span>
                <span className="text-xs font-bold text-white">{theoreticalBandwidthGBs === null ? 'UNKNOWN' : `${theoreticalBandwidthGBs.toFixed(1)} GB/s`}</span>
              </div>
              <p className="text-[10px] text-zinc-500">Dos módulos no demuestran dual-channel. tCL no es latencia total de memoria; el PHY ideal no incluye protocolo, refresco ni eficiencia del controlador.</p>
            </div>
          </div>
        </div>

        {/* SIMULATOR 2: Fan Curve & Acoustic Flow */}
        <div className="p-5 rounded-2xl bg-[#090b12] border border-zinc-800 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Flame className="w-4 h-4" />
                ESCENARIO TÉRMICO → CURVA DE VENTILADOR
              </span>
              <span className="text-[10px] text-zinc-500">REQUIERE CURVA + TACÓMETRO + SONÓMETRO</span>
            </div>

            <p className="text-xs text-zinc-400 font-sans-editorial mb-4">
              Entrada didáctica: una temperatura aislada no determina RPM ni dBA. Cada ventilador, hub, curva PWM/DC, caja y distancia de medición son distintos.
            </p>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs text-zinc-300 mb-1">
                  <span>Temperatura hipotética de entrada:</span>
                  <span className={`font-bold ${tempInput > 80 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {tempInput}°C
                  </span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="95"
                  step="1"
                  value={tempInput}
                  aria-label="Temperatura hipotética de entrada"
                  onChange={(e) => setTempInput(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">RPM REALES:</span>
              <span className="text-base font-bold text-zinc-300">UNKNOWN · leer tacómetro</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">PRESIÓN SONORA:</span>
              <span className="text-xs font-bold text-zinc-300">UNKNOWN · medir dBA calibrado</span>
            </div>
          </div>
        </div>

        {/* SIMULATOR 3: Bottleneck & Resolution Shift */}
        <div className="p-5 rounded-2xl bg-[#090b12] border border-zinc-800 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                <Activity className="w-4 h-4" />
                CAMBIO DE RESOLUCIÓN · LIMITANTE UNKNOWN
              </span>
              <span className="text-[10px] text-zinc-500">NO ES UN DIAGNÓSTICO DE BOTTLENECK</span>
            </div>

            <p className="text-xs text-zinc-400 font-sans-editorial mb-3">
              Subir píxeles suele aumentar trabajo de raster, pero no prueba qué limita una escena concreta ni garantiza migración CPU→GPU.
            </p>

            <div className="flex items-center gap-2 mb-3">
              {(['1080p', '1440p', '4k'] as const).map((res) => (
                <button
                  key={res}
                  onClick={() => setResolution(res)}
                  className={`flex-1 py-1.5 rounded text-xs font-bold transition-all cursor-pointer ${
                    resolution === res
                      ? 'bg-emerald-400 text-black shadow'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  {res.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800/80 space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-zinc-400">LIMITANTE A {resolution.toUpperCase()}:</span>
              <span className="text-xs font-bold text-amber-300">UNKNOWN · BENCHMARK REQUERIDO</span>
            </div>
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              Repetir la misma escena y versión a {resolution.toUpperCase()}; registrar FPS promedio, 1%/0.1% low, frametime p95/p99, GPU busy, ocupación por core y VRAM/RAM. No activar ReBAR ni cambiar timings a partir de la resolución sola.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
