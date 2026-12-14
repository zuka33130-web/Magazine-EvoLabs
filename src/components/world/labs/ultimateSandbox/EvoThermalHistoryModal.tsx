import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts';
import {
  Flame,
  AlertTriangle,
  ShieldCheck,
  Zap,
  X,
  Clock,
  Cpu,
  Activity,
  CheckCircle2,
  TrendingDown,
  Info,
} from 'lucide-react';
import { EvoLanguage } from './EvoUltimateSandbox';

export interface ThermalDataPoint {
  timeSec: number;
  timeLabel: string;
  stockTemp: number;
  stockClock: number;
  stockPower: number;
  stockThrottling: boolean;
  optTemp: number;
  optClock: number;
  optPower: number;
  optThrottling: boolean;
}

// Serie didáctica fija [SIMULATED], no telemetría ni sensores del host.
// Escenario ilustrativo asociado a la referencia i3-1220P; no acredita PL1/PL2, undervolt ni throttling real.
export const THERMAL_SERIES_PROVENANCE = 'SIMULATED' as const;
export const THERMAL_TELEMETRY_SERIES: ThermalDataPoint[] = [
  { timeSec: 0, timeLabel: '0s', stockTemp: 42, stockClock: 1.5, stockPower: 6, stockThrottling: false, optTemp: 38, optClock: 1.5, optPower: 5, optThrottling: false },
  { timeSec: 10, timeLabel: '10s', stockTemp: 64, stockClock: 4.4, stockPower: 28, stockThrottling: false, optTemp: 52, optClock: 4.2, optPower: 22, optThrottling: false },
  { timeSec: 20, timeLabel: '20s', stockTemp: 78, stockClock: 4.4, stockPower: 28, stockThrottling: false, optTemp: 59, optClock: 4.2, optPower: 22, optThrottling: false },
  { timeSec: 30, timeLabel: '30s', stockTemp: 86, stockClock: 4.1, stockPower: 26, stockThrottling: true, optTemp: 63, optClock: 4.1, optPower: 21, optThrottling: false },
  { timeSec: 45, timeLabel: '45s', stockTemp: 94, stockClock: 3.2, stockPower: 20, stockThrottling: true, optTemp: 66, optClock: 4.0, optPower: 20, optThrottling: false },
  { timeSec: 60, timeLabel: '60s', stockTemp: 92, stockClock: 2.3, stockPower: 15, stockThrottling: true, optTemp: 67, optClock: 3.9, optPower: 19, optThrottling: false },
  { timeSec: 75, timeLabel: '75s', stockTemp: 89, stockClock: 2.1, stockPower: 14, stockThrottling: true, optTemp: 68, optClock: 3.9, optPower: 19, optThrottling: false },
  { timeSec: 90, timeLabel: '90s', stockTemp: 91, stockClock: 2.2, stockPower: 15, stockThrottling: true, optTemp: 67, optClock: 3.9, optPower: 19, optThrottling: false },
  { timeSec: 105, timeLabel: '105s', stockTemp: 93, stockClock: 2.0, stockPower: 14, stockThrottling: true, optTemp: 68, optClock: 3.9, optPower: 19, optThrottling: false },
  { timeSec: 120, timeLabel: '120s', stockTemp: 92, stockClock: 2.1, stockPower: 15, stockThrottling: true, optTemp: 67, optClock: 3.9, optPower: 19, optThrottling: false },
];

export interface EvoThermalHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOptimized: boolean;
  onToggleOptimization?: () => void;
  cpuName?: string;
  lang?: EvoLanguage;
}

export const EvoThermalHistoryModal: React.FC<EvoThermalHistoryModalProps> = ({
  isOpen,
  onClose,
  isOptimized,
  onToggleOptimization,
  cpuName = 'Intel Core i3-1220P',
  lang = 'es',
}) => {
  const [activeCurveView, setActiveCurveView] = useState<'both' | 'stock' | 'opt'>('both');

  const dict = useMemo(() => {
    const common = {
      throttleLimitLabel: lang === 'en' ? 'Didactic model threshold (85°C)' : lang === 'pt' ? 'Limite didático do modelo (85°C)' : 'Umbral didáctico del modelo (85°C)',
      viewMode: lang === 'en' ? 'Curve view:' : lang === 'pt' ? 'Modo de curva:' : 'Modo de curva:',
      viewBoth: lang === 'en' ? 'Compare scenarios' : lang === 'pt' ? 'Comparar cenários' : 'Comparar escenarios',
      viewStock: lang === 'en' ? 'Base scenario' : lang === 'pt' ? 'Cenário base' : 'Escenario base',
      viewOpt: lang === 'en' ? 'Alternative scenario' : lang === 'pt' ? 'Cenário alternativo' : 'Escenario alternativo',
      currentStatus: lang === 'en' ? 'Selected simulated scenario:' : lang === 'pt' ? 'Cenário simulado selecionado:' : 'Escenario simulado seleccionado:',
      metricPeakTemp: lang === 'en' ? 'Modeled peak' : lang === 'pt' ? 'Pico modelado' : 'Pico modelado',
      metricThrottlingStart: lang === 'en' ? 'Threshold crossing in series' : lang === 'pt' ? 'Cruzamento do limite na série' : 'Cruce del umbral en la serie',
      metricClockDrop: lang === 'en' ? 'Modeled clock floor' : lang === 'pt' ? 'Piso de clock modelado' : 'Piso de reloj modelado',
      metricBusStability: lang === 'en' ? 'Host sensor evidence' : lang === 'pt' ? 'Evidência de sensores do host' : 'Evidencia de sensores del host',
      closeBtn: lang === 'en' ? 'Close scenario' : lang === 'pt' ? 'Fechar cenário' : 'Cerrar escenario',
      applyOptimization: lang === 'en' ? 'View alternative scenario (does not modify PC)' : lang === 'pt' ? 'Ver cenário alternativo (não modifica o PC)' : 'Ver escenario alternativo (no modifica el PC)',
      restoreFactory: lang === 'en' ? 'Return to base scenario (UI only)' : lang === 'pt' ? 'Voltar ao cenário base (só UI)' : 'Volver al escenario base (sólo UI)',
      referenceHardware: 'i3-1220P · 120 s · SIMULATED',
      activeRecord: lang === 'en' ? 'Active record (not the series source)' : lang === 'pt' ? 'Registro ativo (não é a fonte da série)' : 'Registro activo (no es la fuente de la serie)',
    };
    if (lang === 'en') return {
      ...common,
      title: 'Simulated Reference Thermal Scenario',
      subtitle: 'ILLUSTRATIVE MODEL // NOT HOST TELEMETRY OR SENSORS',
      stockLine: 'Base scenario [SIMULATED]',
      optLine: 'Modeled-policy scenario [SIMULATED]',
      optimalZoneLabel: 'Illustrative zone below 70°C (not a host target)',
      throttlingDetected: 'BASE MODEL CROSSES DIDACTIC THRESHOLD',
      throttlingAvoided: 'ALTERNATIVE MODEL · NOT MEASURED',
      throttlingDescStock: 'In this fixed series, the modeled curve crosses 85°C at t=30 s and its clock falls to 2.0 GHz. It illustrates a hypothesis; it does not detect throttling or measure performance loss on your PC.',
      throttlingDescOpt: 'This alternative curve is a visual assumption. The toggle changes React state only: it does not apply undervolt, PL1/PL2, affinity or firmware changes and cannot guarantee zero throttling.',
    };
    if (lang === 'pt') return {
      ...common,
      title: 'Cenário Térmico SIMULADO de Referência',
      subtitle: 'MODELO ILUSTRATIVO // NÃO É TELEMETRIA NEM SENSOR DO HOST',
      stockLine: 'Cenário base [SIMULATED]',
      optLine: 'Cenário de políticas modeladas [SIMULATED]',
      optimalZoneLabel: 'Zona ilustrativa abaixo de 70°C (não é meta do host)',
      throttlingDetected: 'MODELO BASE CRUZA O LIMITE DIDÁTICO',
      throttlingAvoided: 'MODELO ALTERNATIVO · NÃO MEDIDO',
      throttlingDescStock: 'Nesta série fixa, a curva modelada cruza 85°C em t=30 s e o clock cai a 2,0 GHz. Ilustra uma hipótese; não detecta throttling nem mede perda de desempenho no seu PC.',
      throttlingDescOpt: 'Esta curva alternativa é uma suposição visual. O botão só altera o estado React: não aplica undervolt, PL1/PL2, afinidade ou firmware e não garante ausência de throttling.',
    };
    return {
      ...common,
      title: 'Escenario Térmico SIMULADO de Referencia',
      subtitle: 'MODELO ILUSTRATIVO // NO ES TELEMETRÍA NI SENSOR DEL HOST',
      stockLine: 'Escenario base [SIMULATED]',
      optLine: 'Escenario de políticas modeladas [SIMULATED]',
      optimalZoneLabel: 'Zona ilustrativa < 70°C (no es objetivo verificado del host)',
      throttlingDetected: 'EL MODELO BASE SUPERA EL UMBRAL DIDÁCTICO',
      throttlingAvoided: 'MODELO ALTERNATIVO · NO MEDIDO',
      throttlingDescStock: 'En esta serie fija, la curva modelada supera 85°C en t=30 s y su reloj baja a 2,0 GHz. Ilustra una hipótesis; no detecta throttling ni mide pérdida de rendimiento en tu PC.',
      throttlingDescOpt: 'Esta curva alternativa es una suposición visual. El botón sólo cambia estado React: no aplica undervolt, PL1/PL2, afinidad ni firmware y no puede garantizar cero throttling.',
    };
  }, [lang]);

  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={dict.title} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-[#07090d] border border-slate-800/90 rounded-3xl p-5 sm:p-8 shadow-2xl shadow-cyan-950/30 my-auto text-slate-100 max-h-[92vh] overflow-y-auto scrollbar-thin">
        {/* Cabecera del Modal */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <Flame className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 font-semibold">
                  {dict.subtitle}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/40 text-purple-200 text-[10px] font-mono">
                  {dict.referenceHardware}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 text-[10px] font-mono" title={dict.activeRecord}>
                  {dict.activeRecord}: {cpuName}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-light tracking-tight text-white mt-0.5">
                {dict.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-colors cursor-pointer self-end sm:self-auto"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filtro de Modos de Curva */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-5 mb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-slate-400">{dict.viewMode}</span>
            <div className="inline-flex rounded-xl bg-slate-950 p-1 border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveCurveView('both')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                  activeCurveView === 'both'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {dict.viewBoth}
              </button>
              <button
                type="button"
                onClick={() => setActiveCurveView('stock')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                  activeCurveView === 'stock'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {dict.viewStock}
              </button>
              <button
                type="button"
                onClick={() => setActiveCurveView('opt')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                  activeCurveView === 'opt'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {dict.viewOpt}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            {(activeCurveView === 'both' || activeCurveView === 'stock') && (
              <div className="flex items-center gap-1.5 text-rose-400">
                <span className="w-3 h-0.5 bg-rose-500 inline-block rounded-full" />
                <span>{dict.stockLine}</span>
              </div>
            )}
            {(activeCurveView === 'both' || activeCurveView === 'opt') && (
              <div className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-3 h-0.5 bg-emerald-400 inline-block rounded-full" />
                <span>{dict.optLine}</span>
              </div>
            )}
          </div>
        </div>

        {/* Gráfica Recharts de Temperatura en el Tiempo */}
        <div className="p-4 sm:p-6 rounded-2xl bg-slate-950/80 border border-slate-800/80">
          <div className="h-72 sm:h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={THERMAL_TELEMETRY_SERIES}
                margin={{ top: 10, right: 20, left: -10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.6} />
                <XAxis
                  dataKey="timeLabel"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <YAxis
                  domain={[30, 105]}
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                  tickFormatter={(val) => `${val}°C`}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as ThermalDataPoint;
                      return (
                        <div className="bg-slate-900/95 border border-slate-700 p-3 rounded-xl shadow-2xl backdrop-blur-md text-xs font-mono space-y-2 min-w-[200px]">
                          <div className="text-cyan-400 font-bold border-b border-slate-800 pb-1 flex justify-between">
                            <span>Tiempo de Carga: {label}</span>
                            <span className="text-slate-400">t={data.timeSec}s</span>
                          </div>

                          {(activeCurveView === 'both' || activeCurveView === 'stock') && (
                            <div className="space-y-0.5 text-rose-300">
                              <div className="font-semibold flex justify-between">
                                <span>Stock OEM:</span>
                                <span>{data.stockTemp}°C</span>
                              </div>
                              <div className="text-[11px] text-slate-400 flex justify-between">
                                <span>Reloj / Consumo:</span>
                                <span>{data.stockClock} GHz | {data.stockPower}W</span>
                              </div>
                              <div className="text-[10px]">
                                {data.stockThrottling ? (
                                  <span className="text-rose-400 font-bold">⚠️ SUPERA EL UMBRAL DEL MODELO</span>
                                ) : (
                                  <span className="text-slate-400">Bajo el umbral del modelo</span>
                                )}
                              </div>
                            </div>
                          )}

                          {(activeCurveView === 'both' || activeCurveView === 'opt') && (
                            <div className="space-y-0.5 text-emerald-300 pt-1 border-t border-slate-800">
                              <div className="font-semibold flex justify-between">
                                <span>Escenario modelado:</span>
                                <span>{data.optTemp}°C</span>
                              </div>
                              <div className="text-[11px] text-slate-400 flex justify-between">
                                <span>Reloj / Consumo:</span>
                                <span>{data.optClock} GHz | {data.optPower}W</span>
                              </div>
                              <div className="text-[10px] text-emerald-400 font-medium">
                                Curva bajo el umbral en esta serie; no garantiza el host
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    }
                    return null;
                  }}
                />

                {/* Línea de Umbral de Throttling (85°C) */}
                <ReferenceLine
                  y={85}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{
                    value: dict.throttleLimitLabel,
                    fill: '#f43f5e',
                    fontSize: 10,
                    position: 'insideTopRight',
                  }}
                />

                {/* Curva Stock (Rojo / Naranja) */}
                {(activeCurveView === 'both' || activeCurveView === 'stock') && (
                  <Line
                    type="monotone"
                    dataKey="stockTemp"
                    name={dict.stockLine}
                    stroke="#f43f5e"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#f43f5e' }}
                    activeDot={{ r: 6, fill: '#f43f5e', stroke: '#fff' }}
                  />
                )}

                {/* Curva Optimizada (Cian / Esmeralda) */}
                {(activeCurveView === 'both' || activeCurveView === 'opt') && (
                  <Line
                    type="monotone"
                    dataKey="optTemp"
                    name={dict.optLine}
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#10b981' }}
                    activeDot={{ r: 6, fill: '#10b981', stroke: '#fff' }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-3 border-t border-slate-900 text-[11px] font-mono text-slate-400">
            <span className="text-slate-500">
              * Serie fija [SIMULATED] para explicar curvas; no recopilada de este equipo ni acompañada de dataset crudo/ambiente verificado.
            </span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                {dict.optimalZoneLabel}
              </span>
              <span className="flex items-center gap-1 text-rose-400">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                {dict.throttleLimitLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Comparativa de la serie fija [SIMULATED] */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <div className="text-[10px] uppercase font-mono text-slate-500">{dict.metricPeakTemp}</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-mono text-rose-400 font-light">94°C</span>
              <span className="text-xs text-slate-500">vs</span>
              <span className="text-xl font-mono text-emerald-400 font-semibold">68°C</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">-26°C en el modelo · no medido</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <div className="text-[10px] uppercase font-mono text-slate-500">{dict.metricThrottlingStart}</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-mono text-rose-400 font-light">30s</span>
              <span className="text-xs text-slate-500">vs</span>
              <span className="text-base font-mono text-emerald-400 font-semibold">NO EN ESTA SERIE</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">0 eventos en la serie fija · no garantía</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <div className="text-[10px] uppercase font-mono text-slate-500">{dict.metricClockDrop}</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-mono text-rose-400 font-light">2.0 GHz</span>
              <span className="text-xs text-slate-500">vs</span>
              <span className="text-xl font-mono text-emerald-400 font-semibold">3.9 GHz</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">+95% relativo en el modelo · no generalizable</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <div className="text-[10px] uppercase font-mono text-slate-500">{dict.metricBusStability}</div>
            <div className="text-xl font-mono text-slate-300 font-light mt-1">UNKNOWN</div>
            <span className="text-[10px] text-slate-400 font-mono">Requiere sensores + PresentMon/ETW del host</span>
          </div>
        </div>

        {/* Lectura contextual del escenario; no diagnóstico del host */}
        <div className="p-5 rounded-2xl bg-slate-950/90 border border-slate-800/90 mt-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                {dict.currentStatus}
              </span>
              {isOptimized ? (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {dict.throttlingAvoided}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {dict.throttlingDetected}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-300 font-light leading-relaxed">
              {isOptimized ? dict.throttlingDescOpt : dict.throttlingDescStock}
            </p>
          </div>

          {onToggleOptimization && (
            <button
              type="button"
              onClick={onToggleOptimization}
              className={`px-5 py-3 rounded-xl font-mono text-xs transition-all whitespace-nowrap cursor-pointer ${
                isOptimized
                  ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
                  : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold hover:shadow-lg hover:shadow-cyan-500/20'
              }`}
            >
              {isOptimized ? dict.restoreFactory : dict.applyOptimization}
            </button>
          )}
        </div>

        {/* Footer del Modal */}
        <div className="mt-6 pt-4 border-t border-slate-900 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-mono transition-colors cursor-pointer"
          >
            {dict.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
