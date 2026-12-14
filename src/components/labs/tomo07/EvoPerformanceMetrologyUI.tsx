import React, { useId, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Crosshair,
  Database,
  FileCheck,
  FlaskConical,
  Gauge,
  Info,
  Layers3,
  RotateCcw,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-react';
import type {
  ExperimentEvidence,
  LabStepIndex,
  SubLabModule,
} from '../framework/types';
import type { FrametimeSummary } from './frametimeStatistics';
import metrologyAsset from '../../../assets/images/cap_07_lab_1789531904106.jpg';

export interface MetrologyHeroProps {
  activeSubLab: SubLabModule;
  evidenceCount: number;
  latestEvidence: ExperimentEvidence | null;
  currentStep: LabStepIndex;
  onReset: () => void;
  resetNotice: string | null;
  onStepChange: (step: LabStepIndex) => void;
}

const cleanStationTitle = (title: string) => {
  const [primary, secondary] = title.split('//').map(part => part.trim());
  return { primary: primary || title, secondary: secondary || '' };
};

export const MetrologyHero: React.FC<MetrologyHeroProps> = ({
  activeSubLab,
  evidenceCount,
  latestEvidence,
  currentStep,
  onReset,
  resetNotice,
  onStepChange,
}) => {
  const title = cleanStationTitle(activeSubLab.title);
  const origin = activeSubLab.metrics[0]?.dataOrigin || 'SIMULATED';
  const [isBriefExpanded, setIsBriefExpanded] = useState(false);
  const phase = currentStep <= 4 ? 'PREPARAR' : currentStep <= 7 ? 'EJECUTAR' : 'INTERPRETAR';
  return (
    <section className={`metrology-hero ${isBriefExpanded ? 'is-expanded' : ''}`} aria-labelledby="metrology-mission-title">
      <div className="metrology-hero-copy">
        <div className="metrology-eyebrow">
          <span className="metrology-eyebrow-index">{activeSubLab.code}</span>
          <span>ESTACIÓN EXPERIMENTAL</span>
          <span className="metrology-hero-divider" aria-hidden="true" />
          <span className={`metrology-origin metrology-origin-${origin.toLowerCase()}`}>
            <span aria-hidden="true" /> {origin === 'DERIVED' ? 'CÁLCULO DERIVED' : 'MODELO SIMULATED'}
          </span>
        </div>
        <h1 id="metrology-mission-title">{title.primary}</h1>
        {title.secondary && <p className="metrology-hero-subtitle">{title.secondary}</p>}
        <button
          type="button"
          className="metrology-mobile-brief-toggle"
          aria-expanded={isBriefExpanded}
          aria-controls="metrology-mission-description metrology-hero-metadata"
          onClick={() => setIsBriefExpanded(value => !value)}
        >
          <span>{isBriefExpanded ? 'OCULTAR MISIÓN Y PARÁMETROS' : 'VER MISIÓN Y PARÁMETROS'}</span><ChevronRight aria-hidden="true" />
        </button>
        <div className="metrology-hero-mission-row">
          <p id="metrology-mission-description" className="metrology-hero-mission">{activeSubLab.description}</p>
          {currentStep === 1 ? (
            <button type="button" onClick={() => onStepChange(2)} className="metrology-hero-start">
              <span>COMENZAR ANÁLISIS DE SISTEMA</span><ArrowRight aria-hidden="true" />
            </button>
          ) : <span className="metrology-hero-progress">PROTOCOLO {String(currentStep).padStart(2, '0')}/11 · {phase}</span>}
        </div>
        <div id="metrology-hero-metadata" className="metrology-hero-meta">
          <div>
            <span>VARIABLES BAJO CONTROL</span>
            <strong>{String(activeSubLab.systemVariables.length).padStart(2, '0')} declaradas</strong>
          </div>
          <div>
            <span>EVIDENCIAS LOCALES</span>
            <strong>{String(evidenceCount).padStart(2, '0')} / 50</strong>
          </div>
          <div>
            <span>ÚLTIMO REGISTRO</span>
            <strong>{latestEvidence?.workspaceExperimentId || latestEvidence?.experimentId || 'AÚN NO REGISTRADO'}</strong>
          </div>
          <button type="button" onClick={onReset} className="metrology-reset" title="Restaura los parámetros iniciales de las seis estaciones; conserva el expediente y las evidencias">
            <RotateCcw aria-hidden="true" />
            <span>RESTAURAR PRESET</span>
          </button>
        </div>
        <span className="sr-only" role="status" aria-live="polite">{resetNotice || ''}</span>
      </div>
      <figure className="metrology-hero-visual">
        <img src={metrologyAsset} alt="Escultura editorial de un chip inspeccionado por un haz de metrología" />
        <div className="metrology-visual-reticle" aria-hidden="true"><span /><span /></div>
        <figcaption>
          <span>ENTORNO / BANCO VIRTUAL</span>
          <strong>Recurso editorial · no es un instrumento conectado</strong>
        </figcaption>
        <div className="metrology-visual-coordinate" aria-hidden="true">X.07 / Y.{activeSubLab.code.slice(-1)}</div>
      </figure>
    </section>
  );
};

interface MetrologyStepDetailProps {
  step: LabStepIndex;
  activeSubLab: SubLabModule;
  evidence: ExperimentEvidence | null;
  persistenceState: 'LINKED' | 'LOCAL_ONLY' | 'NOT_PERSISTED' | null;
  onOpenEvidence: () => void;
  onStepChange: (step: LabStepIndex) => void;
}

const stepCopy: Record<number, { phase: string; title: string; instruction: string }> = {
  3: { phase: 'PREPARAR / 03', title: 'Baseline y condiciones constantes', instruction: 'El banco fija las condiciones declaradas y compara contra el preset A. Revisá qué permanece constante antes de atribuir un delta.' },
  5: { phase: 'EJECUTAR / 05', title: 'Manipulá una sola variable', instruction: 'Seleccioná A para el control o B para el experimento. La visualización se actualiza con el mismo motor y sin cambiar de escena.' },
  6: { phase: 'MEDIR / 06', title: 'Leé la métrica junto con su procedencia', instruction: 'Un valor sin unidad, ventana ni origen no constituye evidencia. Estas son las definiciones activas de la estación.' },
  7: { phase: 'COMPARAR / 07', title: 'Contrastá B contra A', instruction: 'El delta describe este escenario bajo las mismas condiciones declaradas; no extrapola una ganancia universal a otro hardware.' },
  8: { phase: 'INTERPRETAR / 08', title: 'Separá observación de causalidad', instruction: 'Explicá qué cambió en el modelo y qué mecanismo físico todavía requeriría una captura instrumental.' },
  9: { phase: 'DOCUMENTAR / 09', title: 'Revisá la evidencia y su persistencia', instruction: 'El expediente conserva origen, muestras, hipótesis, resultado y límites. Consistencia del modelo no equivale a confianza física.' },
  10: { phase: 'RESOLVER / 10', title: 'Emití un veredicto acotado', instruction: 'MEJORA, EMPEORA o SIN CAMBIO se refieren al escenario registrado; INCONCLUSO declara que la evidencia no alcanza.' },
  11: { phase: 'ARCHIVAR / 11', title: 'Cerrá el expediente reproducible', instruction: 'El reporte reúne el protocolo completo para revisión, impresión y continuidad en EVO Workspace / Education.' },
};

export const MetrologyStepDetail: React.FC<MetrologyStepDetailProps> = ({
  step,
  activeSubLab,
  evidence,
  persistenceState,
  onOpenEvidence,
  onStepChange,
}) => {
  const copy = stepCopy[step];
  if (!copy) return null;
  const nextStep = step < 11 ? (step + 1) as LabStepIndex : null;
  return (
    <section className={`metrology-step-detail ${step === 5 ? 'is-execution' : ''}`} aria-labelledby={`metrology-step-${step}`}>
      <div className="metrology-step-marker" aria-hidden="true">{String(step).padStart(2, '0')}</div>
      <div className="metrology-step-body">
        <span className="metrology-step-phase">{copy.phase}</span>
        <h2 id={`metrology-step-${step}`}>{copy.title}</h2>
        <p>{copy.instruction}</p>

        {step === 3 && (
          <div className="metrology-baseline-grid">
            {activeSubLab.systemVariables.map(variable => (
              <div key={variable.name}>
                <span>{variable.name}{variable.unit ? ` · ${variable.unit}` : ''}</span>
                <strong>{variable.isControlled ? 'VARIABLE CONTROLADA' : 'CONDICIÓN DEL SISTEMA'}</strong>
                <p>{variable.description}</p>
              </div>
            ))}
          </div>
        )}

        {step === 6 && (
          <div className="metrology-definition-list">
            {activeSubLab.metrics.map(metric => (
              <div key={metric.key}>
                <span>{metric.dataOrigin}</span>
                <strong>{metric.name} <small>[{metric.unit}]</small></strong>
                <code>{metric.formulaOrDetail || metric.whereItComesFrom}</code>
              </div>
            ))}
          </div>
        )}

        {step === 7 && (evidence ? (
          <div className="metrology-ab-verdict">
            <div><span>BASELINE A</span><strong>{evidence.baselineValue} <small>{evidence.metricUnit}</small></strong></div>
            <ArrowRight aria-hidden="true" />
            <div><span>EXPERIMENTO B</span><strong>{evidence.experimentValue} <small>{evidence.metricUnit}</small></strong></div>
            <div className="is-delta"><span>DELTA B − A</span><strong>{evidence.deltaValue} <small>{evidence.metricUnit}</small></strong></div>
          </div>
        ) : <MetrologyEmptyEvidence compact />)}

        {step === 8 && (
          <div className="metrology-interpretation-grid">
            <div><span>OBSERVACIÓN REGISTRADA</span><p>{evidence?.interpretation || activeSubLab.tutorAdvice.whatYouAreMeasuring}</p></div>
            <div className="is-limit"><span>LÍMITE DE LA CONCLUSIÓN</span><p>{activeSubLab.tutorAdvice.whatCannotBeConcluded}</p></div>
          </div>
        )}

        {step === 9 && (evidence ? (
          <div className="metrology-evidence-ledger">
            <div><span>EXPEDIENTE</span><strong>{evidence.workspaceExperimentId || evidence.experimentId}</strong></div>
            <div><span>PERSISTENCIA</span><strong>{persistenceState === 'LINKED' ? 'WORKSPACE + LOCAL' : persistenceState === 'NOT_PERSISTED' ? 'NO PERSISTIDA' : 'LOCAL / HISTÓRICA'}</strong></div>
            <div><span>ORIGEN</span><strong>{evidence.dataOrigin}</strong></div>
            <div><span>MUESTRAS</span><strong>{evidence.samples.length}</strong></div>
            <p>{evidence.confidenceRationale}</p>
          </div>
        ) : <MetrologyEmptyEvidence compact />)}

        {step === 10 && (evidence ? (
          <div className="metrology-final-verdict">
            <span className={`verdict-${evidence.verdict.replace(' ', '-').toLowerCase()}`}>{evidence.verdict}</span>
            <div><strong>{evidence.assessmentKind === 'MODEL_CONSISTENCY' ? 'CONSISTENCIA DEL MODELO · NO FÍSICA' : 'CALIDAD DECLARADA DE LA ENTRADA'}</strong><p>{evidence.conclusion}</p></div>
          </div>
        ) : <MetrologyEmptyEvidence compact />)}

        {step === 11 && (evidence ? (
          <div className="metrology-dossier-ready">
            <BookOpenCheck aria-hidden="true" />
            <div><strong>{evidence.experimentId}</strong><p>{evidence.labTitle} · {new Date(evidence.timestamp).toLocaleString('es-AR')} · {evidence.dataOrigin}</p></div>
            <button type="button" onClick={onOpenEvidence}>ABRIR / IMPRIMIR EXPEDIENTE <ArrowRight aria-hidden="true" /></button>
          </div>
        ) : <MetrologyEmptyEvidence compact />)}
      </div>
      {step !== 5 && nextStep && (
        <button type="button" className="metrology-step-next" onClick={() => onStepChange(nextStep)}>
          <span>SIGUIENTE</span><ChevronRight aria-hidden="true" />
        </button>
      )}
      {step === 5 && <span className="metrology-live-tag"><span aria-hidden="true" /> BANCO LISTO</span>}
    </section>
  );
};

export const MetrologyEmptyEvidence: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className={`metrology-empty-evidence ${compact ? 'is-compact' : ''}`}>
    <Crosshair aria-hidden="true" />
    <div>
      <strong>Sin medición registrada</strong>
      <p>Configurá el banco y registrá el escenario para habilitar la comparación documental.</p>
    </div>
  </div>
);

export const MetrologyReadingGuide: React.FC<{ activeSubLab: SubLabModule }> = ({ activeSubLab }) => (
  <section className="metrology-reading-guide" aria-labelledby="metrology-reading-title">
    <div className="metrology-panel-kicker"><BookOpenCheck aria-hidden="true" /><span id="metrology-reading-title">LECTURA DEL EXPERIMENTO</span></div>
    <h3>{activeSubLab.tutorAdvice.evoGoldenRule}</h3>
    <dl>
      <div><dt>QUÉ OBSERVÁS</dt><dd>{activeSubLab.tutorAdvice.whatYouAreMeasuring}</dd></div>
      <div><dt>POR QUÉ IMPORTA</dt><dd>{activeSubLab.tutorAdvice.whyItMatters}</dd></div>
      <div className="is-boundary"><dt>LÍMITE EPISTÉMICO</dt><dd>{activeSubLab.tutorAdvice.whatCannotBeConcluded}</dd></div>
    </dl>
  </section>
);

export const MetrologyEvidenceHistory: React.FC<{
  items: ExperimentEvidence[];
  activeId?: string;
  onSelect: (evidence: ExperimentEvidence) => void;
}> = ({ items, activeId, onSelect }) => {
  if (items.length === 0) return null;
  return (
    <section className="metrology-history" aria-labelledby="metrology-history-title">
      <div className="metrology-panel-kicker"><Database aria-hidden="true" /><span id="metrology-history-title">HISTORIAL DE SESIÓN</span><small>{items.length}</small></div>
      <div className="metrology-history-list">
        {items.slice(0, 4).map(item => (
          <button key={item.experimentId} type="button" onClick={() => onSelect(item)} className={item.experimentId === activeId ? 'is-active' : ''}>
            <span>{item.labId.toUpperCase()} · {item.dataOrigin}</span>
            <strong>{item.baselineValue} → {item.experimentValue} {item.metricUnit}</strong>
            <small>{item.experimentId}</small>
          </button>
        ))}
      </div>
    </section>
  );
};

export const StationControl: React.FC<{
  index: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ index, title, description, children, className = '' }) => (
  <section className={`metrology-control ${className}`}>
    <div className="metrology-control-heading"><span>{index}</span><h3>{title}</h3></div>
    {description && <p>{description}</p>}
    {children}
  </section>
);

export const ChoiceButton: React.FC<{
  selected: boolean;
  onClick: () => void;
  eyebrow: string;
  title: string;
  detail?: string;
  tone?: 'blue' | 'yellow' | 'neutral' | 'danger';
  name?: string;
}> = ({ selected, onClick, eyebrow, title, detail, tone = 'neutral', name }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    aria-label={name}
    className={`metrology-choice tone-${tone} ${selected ? 'is-selected' : ''}`}
  >
    <span className="metrology-choice-radio" aria-hidden="true">{selected && <span />}</span>
    <span className="metrology-choice-copy"><small>{eyebrow}</small><strong>{title}</strong>{detail && <span>{detail}</span>}</span>
  </button>
);

export const MetricStrip: React.FC<{
  metrics: { label: string; value: React.ReactNode; unit?: string; delta?: string; tone?: 'default' | 'blue' | 'yellow' | 'danger' }[];
}> = ({ metrics }) => (
  <div className="metrology-metric-strip" role="list" aria-label="Telemetría calculada del escenario">
    {metrics.map(metric => (
      <div key={metric.label} role="listitem" className={`metrology-metric tone-${metric.tone || 'default'}`}>
        <span>{metric.label}</span>
        <strong>{metric.value}{metric.unit && <small>{metric.unit}</small>}</strong>
        {metric.delta && <em>{metric.delta}</em>}
      </div>
    ))}
  </div>
);

export const StationActionBar: React.FC<{
  status: string;
  origin?: 'SIMULATED' | 'DERIVED';
  actionLabel: string;
  onRecord: () => void;
}> = ({ status, origin = 'SIMULATED', actionLabel, onRecord }) => (
  <footer className="metrology-action-bar">
    <div className="metrology-action-status">
      <span className={`metrology-origin metrology-origin-${origin.toLowerCase()}`}><span aria-hidden="true" />{origin}</span>
      <p>{status}</p>
    </div>
    <button type="button" onClick={onRecord} className="metrology-record-button">
      <FileCheck aria-hidden="true" /><span>{actionLabel}</span><ArrowRight aria-hidden="true" />
    </button>
  </footer>
);

export const ComparisonBars: React.FC<{
  title: string;
  scaleLabel: string;
  items: { label: string; value: number; max: number; unit: string; detail?: string; tone?: 'blue' | 'yellow' | 'danger' }[];
}> = ({ title, scaleLabel, items }) => (
  <section className="metrology-bars" role="img" aria-label={`${title}. ${items.map(item => `${item.label}: ${item.value} ${item.unit}`).join('; ')}. ${scaleLabel}`}>
    <div className="metrology-visual-heading"><span><Activity aria-hidden="true" />{title}</span><small>{scaleLabel}</small></div>
    <div className="metrology-bars-body">
      {items.map(item => (
        <div key={item.label} className={`metrology-bar-row tone-${item.tone || 'blue'}`}>
          <div><span>{item.label}</span><strong>{item.value} <small>{item.unit}</small></strong></div>
          <div className="metrology-bar-track"><span style={{ width: `${Math.max(0, Math.min(100, (item.value / item.max) * 100))}%` }} /></div>
          {item.detail && <p>{item.detail}</p>}
        </div>
      ))}
    </div>
  </section>
);

const CHART_MAX_MS = 36;
const toPath = (values: readonly number[]) => values.map((value, index) => {
  const x = values.length <= 1 ? 0 : (index / (values.length - 1)) * 1000;
  const y = 220 - (Math.min(CHART_MAX_MS, Math.max(0, value)) / CHART_MAX_MS) * 200;
  return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`;
}).join(' ');

export const FrametimeOscilloscope: React.FC<{
  baselineSeries: number[];
  experimentSeries: number[];
  baseline: FrametimeSummary;
  summary: FrametimeSummary;
  dualSelected: boolean;
}> = ({ baselineSeries, experimentSeries, baseline, summary, dualSelected }) => {
  const labelId = useId();
  const peakFrame = useMemo(() => baselineSeries.reduce((peak, value, index, values) => value > values[peak] ? index : peak, 0), [baselineSeries]);
  const [selectedFrame, setSelectedFrame] = useState(peakFrame);
  const activeIndex = Math.max(0, Math.min(experimentSeries.length - 1, selectedFrame));
  const pathA = useMemo(() => toPath(baselineSeries), [baselineSeries]);
  const pathB = useMemo(() => toPath(experimentSeries), [experimentSeries]);
  const selectedA = baselineSeries[activeIndex];
  const selectedB = experimentSeries[activeIndex];
  const inspectAtPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    setSelectedFrame(Math.round(ratio * (experimentSeries.length - 1)));
  };
  const referenceLines = [
    { value: 8.33, label: '120 Hz' },
    { value: 16.67, label: '60 Hz' },
    { value: 33.33, label: '30 Hz' },
  ];
  return (
    <section className="metrology-oscilloscope" aria-labelledby={labelId}>
      <div className="metrology-visual-heading">
        <span id={labelId}><TerminalSquare aria-hidden="true" />OSCILOSCOPIO DE FRAMETIME</span>
        <div className="metrology-chart-legend" aria-label="Leyenda">
          <span className="legend-a"><i aria-hidden="true" />A · 1 módulo</span>
          {dualSelected && <span className="legend-b"><i aria-hidden="true" />B · 2 módulos</span>}
          <span className="legend-spike"><i aria-hidden="true" />Pico &gt; 1,5 × P50</span>
        </div>
      </div>
      <div className="metrology-frame-inspector" aria-live="polite">
        <span>FRAME <strong>#{String(activeIndex + 1).padStart(3, '0')}</strong></span>
        <span>A <strong>{selectedA.toFixed(3)} ms</strong></span>
        <span>B <strong>{selectedB.toFixed(3)} ms</strong></span>
        <span>Δ <strong>{(selectedB - selectedA >= 0 ? '+' : '')}{(selectedB - selectedA).toFixed(3)} ms</strong></span>
      </div>
      <div className="metrology-chart-layout">
        <div className="metrology-y-axis" aria-hidden="true"><span>36</span><span>27</span><span>18</span><span>9</span><span>0 ms</span></div>
        <div className="metrology-plot" onPointerMove={inspectAtPointer} onPointerDown={inspectAtPointer}>
          <div className="metrology-chart-grid" aria-hidden="true" />
          {[33.33, 66.66].map(left => <span key={left} className="metrology-window-split" style={{ left: `${left}%` }} aria-hidden="true" />)}
          {referenceLines.map(line => (
            <span key={line.label} className="metrology-refresh-line" style={{ bottom: `${(line.value / CHART_MAX_MS) * 100}%` }} aria-hidden="true"><em>{line.label}</em></span>
          ))}
          <svg viewBox="0 0 1000 240" preserveAspectRatio="none" role="img" aria-label={`Serie SIMULATED de 240 cuadros. A: 1% Low ${baseline.onePercentLowFps} FPS, P99 ${baseline.p99FrametimeMs} ms. B: 1% Low ${summary.onePercentLowFps} FPS, P99 ${summary.p99FrametimeMs} ms. Escala común 0 a 36 ms.`}>
            <path className="metrology-series-a" d={pathA} vectorEffect="non-scaling-stroke" />
            {dualSelected && <path className="metrology-series-b" d={pathB} vectorEffect="non-scaling-stroke" />}
            {baselineSeries.map((value, index) => value > baseline.medianFrametimeMs * 1.5 ? (
              <circle key={`a-${index}`} className="metrology-spike" cx={(index / (baselineSeries.length - 1)) * 1000} cy={220 - (Math.min(CHART_MAX_MS, value) / CHART_MAX_MS) * 200} r="3.2" vectorEffect="non-scaling-stroke" />
            ) : null)}
          </svg>
          <span className="metrology-cursor" style={{ left: `${(activeIndex / (experimentSeries.length - 1)) * 100}%` }} aria-hidden="true"><i /></span>
          <div className="metrology-window-labels" aria-hidden="true"><span>W1 · 80 cuadros</span><span>W2 · 80 cuadros</span><span>W3 · 80 cuadros</span></div>
        </div>
      </div>
      <div className="metrology-x-axis" aria-hidden="true"><span>001</span><span>060</span><span>120</span><span>180</span><span>240</span></div>
      <label className="metrology-scrubber">
        <span>Inspeccionar cuadro con teclado</span>
        <input type="range" min="0" max={experimentSeries.length - 1} value={activeIndex} onChange={event => setSelectedFrame(Number(event.target.value))} aria-label="Inspeccionar cuadro de la serie A/B" aria-valuetext={`Cuadro ${activeIndex + 1}: A ${selectedA.toFixed(3)} ms, B ${selectedB.toFixed(3)} ms`} />
      </label>
      <div className="metrology-chart-caption"><span><Info aria-hidden="true" />Escala común 0–36 ms; ningún pico queda recortado.</span><span>240 cuadros sintéticos deterministas · no es captura PresentMon</span></div>
    </section>
  );
};

export const RunComparison: React.FC<{
  runsA: number[];
  runsB: number[];
  medianA: number;
  medianB: number;
  rebarEnabled: boolean;
}> = ({ runsA, runsB, medianA, medianB, rebarEnabled }) => (
  <section className="metrology-run-comparison" aria-label="Tres corridas simuladas A y B de 1% Low en FPS">
    <div className="metrology-visual-heading"><span><Layers3 aria-hidden="true" />REPETIBILIDAD DEL PRESET · 3 CORRIDAS</span><small>Escala 0–100 FPS · SIMULATED</small></div>
    <div className="metrology-run-groups">
      {[{ code: 'A', title: 'ReBAR OFF', runs: runsA, median: medianA, tone: 'a' }, { code: 'B', title: `ReBAR ${rebarEnabled ? 'ON' : 'OFF'}`, runs: runsB, median: medianB, tone: 'b' }].map(group => (
        <div key={group.code} className={`metrology-run-group tone-${group.tone}`}>
          <div className="metrology-run-title"><span>{group.code}</span><div><small>CONFIGURACIÓN</small><strong>{group.title}</strong></div><em>P50 {group.median} FPS</em></div>
          <div className="metrology-run-bars">
            {group.runs.map((run, index) => (
              <div key={`${group.code}-${index}`}><div className="metrology-run-track"><span style={{ height: `${run}%` }} /><i style={{ bottom: `${group.median}%` }} /></div><strong>{run}</strong><small>RUN 0{index + 1}</small></div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </section>
);

export const LatencyPipeline: React.FC<{
  usbDelay: number;
  engineDelay: number;
  totalDelay: string;
  reflexEnabled: boolean;
}> = ({ usbDelay, engineDelay, totalDelay, reflexEnabled }) => {
  const stages = [
    { index: '01', name: 'USB / INPUT', value: `${usbDelay} ms`, detail: 'Intervalo nominal de polling', tone: 'blue' },
    { index: '02', name: 'MOTOR + COLA GPU', value: `${engineDelay} ms`, detail: reflexEnabled ? 'Término de cola limitada del preset' : 'Término de cola tradicional del preset', tone: reflexEnabled ? 'yellow' : 'danger' },
    { index: '03', name: 'DISPLAY / SCANOUT', value: '6,94 ms', detail: 'Periodo nominal a 144 Hz', tone: 'blue' },
  ];
  return (
    <section className="metrology-pipeline" aria-label={`Pipeline SIMULATED con total ${totalDelay} ms`}>
      <div className="metrology-visual-heading"><span><Gauge aria-hidden="true" />PIPELINE CLICK-TO-PHOTON SIMPLIFICADO</span><small>Suma de términos · no medición LDAT</small></div>
      <div className="metrology-pipeline-stages">
        {stages.map((stage, index) => (
          <React.Fragment key={stage.index}>
            <div className={`metrology-pipeline-stage tone-${stage.tone}`}><span>{stage.index}</span><small>{stage.name}</small><strong>{stage.value}</strong><p>{stage.detail}</p></div>
            {index < stages.length - 1 && <ArrowRight className="metrology-pipeline-arrow" aria-hidden="true" />}
          </React.Fragment>
        ))}
      </div>
      <div className="metrology-pipeline-total"><span>SUMA DECLARADA DEL PRESET</span><strong>{totalDelay}<small>ms</small></strong></div>
    </section>
  );
};

export const StationLearningNote: React.FC<{ children: React.ReactNode; tone?: 'info' | 'success' | 'warning' }> = ({ children, tone = 'info' }) => (
  <aside className={`metrology-learning-note tone-${tone}`}><FlaskConical aria-hidden="true" /><p>{children}</p></aside>
);

export const MetrologyIntegrityStrip: React.FC<{ activeSubLab: SubLabModule }> = ({ activeSubLab }) => (
  <div className="metrology-integrity-strip">
    <ShieldCheck aria-hidden="true" />
    <span>REFERENCIA</span>
    <strong>{activeSubLab.standardReference}</strong>
    <span className="metrology-integrity-rule"><CircleDot aria-hidden="true" />NO LO CREAS. COMPROBALO.</span>
  </div>
);

export const MetrologyStationIcon: React.FC<{ code: string }> = ({ code }) => {
  if (code.endsWith('A')) return <Activity aria-hidden="true" />;
  if (code.endsWith('D')) return <Layers3 aria-hidden="true" />;
  if (code.endsWith('F')) return <Gauge aria-hidden="true" />;
  return <CheckCircle2 aria-hidden="true" />;
};
