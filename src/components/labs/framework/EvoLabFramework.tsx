// ============================================================================
// EVO LABS // FRAMEWORK UNIFICADO DE LABORATORIOS DE INGENIERÍA
// Arquitectura de 11 pasos: Misión -> Sistema -> Baseline -> Hipótesis ->
// Experimento -> Medición -> Comparación A/B -> Interpretación ->
// Evidencia -> Veredicto -> Expediente
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Compass,
  CornerDownRight,
  Database,
  FileCheck,
  FileText,
  HelpCircle,
  Info,
  Layers,
  Printer,
  RefreshCw,
  RotateCcw,
  Scale,
  Shield,
  Sparkles,
  Terminal,
  TrendingDown,
  TrendingUp,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  DataOrigin,
  ExperimentEvidence,
  GuidedCase,
  LabStepIndex,
  MetricDefinition,
  SubLabModule,
  TutorEvoAdvice,
  VerdictType,
} from './types';
import { safeStorage } from '../../../utils/safeStorage';
import { normalizeEvidenceRecordQuality, type EvidenceAssessmentKind } from './evidenceQuality';
import { useOptionalEvoOperating } from '../../../evoLab/EvoOperatingContext';
import { useOptionalEvoLearning } from '../../../education/EvoLearningContext';
import { projectFrameworkLearningEvidence } from '../../../education/frameworkEvidenceBridge';

interface EvoLabFrameworkProps {
  tomeId: string;
  tomeNumber: string;
  tomeTitle: string;
  accentColor: string;
  subLabs: SubLabModule[];
  guidedCases: GuidedCase[];
  activeSubLabId: string;
  onSelectSubLab: (id: string) => void;
  onClose?: () => void;
  /** Opt-in presentation only. Default preserves every existing laboratory. */
  variant?: 'default' | 'performance-metrology';
  renderLabHero?: (props: {
    activeSubLab: SubLabModule;
    evidenceHistory: ExperimentEvidence[];
    latestEvidence: ExperimentEvidence | null;
    currentStep: LabStepIndex;
    onStepChange: (step: LabStepIndex) => void;
  }) => React.ReactNode;
  renderStepDetail?: (props: {
    step: LabStepIndex;
    activeSubLab: SubLabModule;
    evidence: ExperimentEvidence | null;
    persistenceState: 'LINKED' | 'LOCAL_ONLY' | 'NOT_PERSISTED' | null;
    onOpenEvidence: () => void;
    onStepChange: (step: LabStepIndex) => void;
  }) => React.ReactNode;
  renderContextGuide?: (props: { activeSubLab: SubLabModule }) => React.ReactNode;
  renderEvidenceHistory?: (props: {
    items: ExperimentEvidence[];
    activeId?: string;
    onSelect: (evidence: ExperimentEvidence) => void;
  }) => React.ReactNode;
  // Custom lab renderers for the experiment station
  renderExperimentStation: (props: {
    activeSubLab: SubLabModule;
    isDeepMode: boolean;
    onRecordMeasurement: (data: {
      controlledVariable: string;
      baselineValue: number | string;
      experimentValue: number | string;
      deltaValue: number | string;
      metricKey: string;
      metricUnit: string;
      dataOrigin: DataOrigin;
      originDetail: string;
      samples?: number[];
      interpretation: string;
      verdict: VerdictType;
      conclusion: string;
    }) => void;
  }) => React.ReactNode;
}

const normalizeDisplayEvidence = (evidence: ExperimentEvidence | null): ExperimentEvidence | null => {
  if (!evidence) return null;
  const quality = normalizeEvidenceRecordQuality({
    dataOrigin: evidence.dataOrigin,
    samples: evidence.samples,
    experimentValue: evidence.experimentValue,
    assessmentKind: evidence.assessmentKind,
    confidence: evidence.confidence,
    allowPhysicalEvidence: false,
  });
  return {
    ...evidence,
    medianValue: quality.medianValue,
    varianceValue: quality.varianceValue,
    coefficientOfVariationPct: quality.coefficientOfVariationPct,
    assessmentKind: quality.assessmentKind,
    confidence: quality.confidence,
    confidenceRationale: quality.confidenceRationale,
  };
};

export const EvoLabFramework: React.FC<EvoLabFrameworkProps> = ({
  tomeId,
  tomeNumber,
  tomeTitle,
  accentColor,
  subLabs,
  guidedCases,
  activeSubLabId,
  onSelectSubLab,
  onClose,
  variant = 'default',
  renderLabHero,
  renderStepDetail,
  renderContextGuide,
  renderEvidenceHistory,
  renderExperimentStation,
}) => {
  const isMetrology = variant === 'performance-metrology';
  const operating = useOptionalEvoOperating();
  const learning = useOptionalEvoLearning();
  const [currentStep, setCurrentStep] = useState<LabStepIndex>(1);
  const [isDeepMode, setIsDeepMode] = useState<boolean>(false);
  const [isTutorOpen, setIsTutorOpen] = useState<boolean>(false);
  const [isCasesModalOpen, setIsCasesModalOpen] = useState<boolean>(false);
  const [selectedMetricForInfo, setSelectedMetricForInfo] = useState<MetricDefinition | null>(null);
  const [activeHypothesis, setActiveHypothesis] = useState<string>('');
  const [metrologyHypotheses, setMetrologyHypotheses] = useState<Record<string, string>>({});
  const [latestEvidence, setLatestEvidence] = useState<ExperimentEvidence | null>(() => {
    try { const list = JSON.parse(safeStorage.getItem(`evo_lab_evidence_${tomeId}`) || '[]'); return Array.isArray(list) && list[0]?.experimentId ? list[0] : null; } catch { return null; }
  });
  const [evidenceHistory, setEvidenceHistory] = useState<ExperimentEvidence[]>(() => {
    try { const list = JSON.parse(safeStorage.getItem(`evo_lab_evidence_${tomeId}`) || '[]'); return Array.isArray(list) ? list.filter(item => item?.experimentId).slice(0, 50) : []; } catch { return []; }
  });
  const [learningBridgeError, setLearningBridgeError] = useState<string | null>(null);
  const [persistenceState, setPersistenceState] = useState<'LINKED' | 'LOCAL_ONLY' | 'NOT_PERSISTED' | null>(() => latestEvidence?.workspaceExperimentId ? 'LINKED' : latestEvidence ? 'LOCAL_ONLY' : null);
  const [activeCase, setActiveCase] = useState<GuidedCase | null>(null);
  const [showExpedienteModal, setShowExpedienteModal] = useState<boolean>(false);
  const prototypeDialogRef = useRef<HTMLElement | null>(null);
  const defaultStepsRef = useRef<HTMLElement | null>(null);
  const activePrototypeOverlay = showExpedienteModal ? 'evidence'
    : selectedMetricForInfo ? 'metric'
    : isCasesModalOpen ? 'cases'
    : isTutorOpen ? 'tutor'
    : null;

  useEffect(() => {
    if (!isMetrology || !activePrototypeOverlay) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = window.requestAnimationFrame(() => prototypeDialogRef.current?.focus());
    const closeTopOverlay = () => {
      if (activePrototypeOverlay === 'evidence') setShowExpedienteModal(false);
      else if (activePrototypeOverlay === 'metric') setSelectedMetricForInfo(null);
      else if (activePrototypeOverlay === 'cases') setIsCasesModalOpen(false);
      else setIsTutorOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeTopOverlay(); return; }
      if (event.key !== 'Tab' || !prototypeDialogRef.current) return;
      const dialog = prototypeDialogRef.current;
      const focusable: HTMLElement[] = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), summary, [href], [tabindex]:not([tabindex="-1"])')]
        .filter((element: HTMLElement) => element.getClientRects().length > 0);
      if (focusable.length === 0) { event.preventDefault(); dialog.focus(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      if (activeElement === dialog || !dialog.contains(activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [isMetrology, activePrototypeOverlay]);

  const activeSubLab = subLabs.find((s) => s.id === activeSubLabId) || subLabs[0];
  useEffect(() => {
    if (isMetrology || !defaultStepsRef.current) return;
    const rail = defaultStepsRef.current;
    const active = rail.querySelector<HTMLElement>(`[data-framework-step="${currentStep}"]`);
    if (active) rail.scrollTo({ left: Math.max(0, active.offsetLeft - rail.clientWidth / 2 + active.clientWidth / 2), behavior: 'smooth' });
  }, [currentStep, isMetrology]);
  // Defense in depth for any future hydration/import path: never render legacy HIGH as physical truth.
  const displayEvidence = useMemo(() => normalizeDisplayEvidence(latestEvidence), [latestEvidence]);
  // Tomo 07 documents one station at a time: never attach another station's A/B or hypothesis.
  const contextualEvidence = useMemo(() => {
    if (!isMetrology || displayEvidence?.labId === activeSubLab.id) return displayEvidence;
    return normalizeDisplayEvidence(evidenceHistory.find(item => item.labId === activeSubLab.id) || null);
  }, [isMetrology, displayEvidence, evidenceHistory, activeSubLab.id]);
  const contextualPersistenceState = !isMetrology || contextualEvidence?.experimentId === displayEvidence?.experimentId
    ? persistenceState
    : contextualEvidence ? (contextualEvidence.workspaceExperimentId ? 'LINKED' : 'LOCAL_ONLY') : null;
  const currentHypothesis = isMetrology ? (metrologyHypotheses[activeSubLab.id] || '') : activeHypothesis;

  const handleRecordMeasurement = (data: {
    controlledVariable: string;
    baselineValue: number | string;
    experimentValue: number | string;
    deltaValue: number | string;
    metricKey: string;
    metricUnit: string;
    dataOrigin: DataOrigin;
    originDetail: string;
    samples?: number[];
    interpretation: string;
    verdict: VerdictType;
    conclusion: string;
  }) => {
    // Las cinco familias actuales son SIMULATION_ONLY. Si un futuro banco admite
    // REAL deberá pasar capacidad + procedencia física completa al evaluador puro.
    const quality = normalizeEvidenceRecordQuality({
      dataOrigin: data.dataOrigin,
      samples: data.samples,
      experimentValue: data.experimentValue,
      allowPhysicalEvidence: false,
    });
    const rawSamples = quality.samples;
    const recordedAtUtc = new Date().toISOString();

    const newEvidence: ExperimentEvidence = {
      experimentId: `EXP-${tomeNumber}-${Date.now().toString(36).toUpperCase()}`,
      labId: activeSubLab.id,
      labTitle: activeSubLab.title,
      tomeId,
      tomeNumber,
      timestamp: recordedAtUtc,
      mission: activeSubLab.description,
      systemVariables: activeSubLab.systemVariables.map((v) => `${v.name}: ${v.description}`),
      hypothesis: currentHypothesis || 'Hipótesis de trabajo del escenario: contrastar la variable controlada sin asumir causalidad universal.',
      controlledVariable: data.controlledVariable,
      baselineValue: data.baselineValue,
      experimentValue: data.experimentValue,
      deltaValue: data.deltaValue,
      metricKey: data.metricKey,
      metricUnit: data.metricUnit,
      dataOrigin: data.dataOrigin === 'REAL' ? 'NOT_AVAILABLE' : data.dataOrigin,
      originDetail: data.dataOrigin === 'SIMULATED'
        ? `SIMULATED · referencia metodológica declarativa; ninguna captura física fue ejecutada por este banco. Detalle del autor: ${data.originDetail}`
        : data.originDetail,
      samples: rawSamples.map((v, i) => ({
        runIndex: i + 1,
        timestamp: recordedAtUtc,
        value: v,
      })),
      medianValue: quality.medianValue,
      varianceValue: quality.varianceValue,
      coefficientOfVariationPct: quality.coefficientOfVariationPct,
      assessmentKind: quality.assessmentKind,
      confidence: quality.confidence,
      confidenceRationale: quality.confidenceRationale,
      interpretation: data.interpretation,
      verdict: data.verdict,
      conclusion: data.conclusion,
      technicalStandard: activeSubLab.standardReference,
    };

    const bridgedOrigin = newEvidence.dataOrigin === 'REAL' ? 'NOT_AVAILABLE' : newEvidence.dataOrigin;
    if (operating) {
      try {
        const journal = operating.recordExperiment({
          surfaceId: `framework-${tomeNumber}`,
          summary: `${activeSubLab.code} · ${activeSubLab.title} · ${data.metricKey}: ${String(data.baselineValue)} → ${String(data.experimentValue)} ${data.metricUnit} · ${bridgedOrigin}`,
          evidenceClass: ['SIMULATED', 'DERIVED'].includes(bridgedOrigin) ? 'MODEL_CONSISTENCY' : 'USER_RECORD',
          externalSource: {
            system: 'EVO_LAB_FRAMEWORK', externalRecordId: newEvidence.experimentId, dataOrigin: bridgedOrigin,
            engineId: `EVO_LAB_FRAMEWORK_TOMO_${tomeNumber}`, engineVersion: '1.0.0',
          },
        });
        newEvidence.workspaceExperimentId = journal.experimentId;
      } catch {
        // The local dossier may still be saved; the UI explicitly reports the missing Workspace link.
      }
    }

    if (learning) {
      const projected = projectFrameworkLearningEvidence(newEvidence, {
        machineId: operating?.activeRecord.ref.machineId || null,
        workspaceSessionId: operating?.session.workspaceSessionId || null,
        workspaceExperimentId: newEvidence.workspaceExperimentId || null,
      });
      if (projected && learning.recordEvidence(projected)) {
        newEvidence.learningEvidenceId = projected.id;
        newEvidence.learningActivityId = projected.activityId;
        newEvidence.learningEvidenceStatus = projected.status === 'COMPLETED' ? 'COMPLETED' : 'INCONCLUSIVE';
        setLearningBridgeError(null);
      } else if (projected) {
        setLearningBridgeError('El expediente se conservó, pero EVO Education rechazó la escritura de su evidencia local.');
      }
    }

    let localPersisted = false;
    try {
      const storageKey = `evo_lab_evidence_${tomeId}`;
      const existing = safeStorage.getItem(storageKey);
      const parsed = existing ? JSON.parse(existing) : [];
      const list = [newEvidence, ...(Array.isArray(parsed) ? parsed.filter(item => item?.experimentId !== newEvidence.experimentId) : [])].slice(0, 50);
      const serialized = JSON.stringify(list);
      safeStorage.setItem(storageKey, serialized);
      localPersisted = safeStorage.getItem(storageKey) === serialized;
    } catch { localPersisted = false; }
    setPersistenceState(newEvidence.workspaceExperimentId && localPersisted ? 'LINKED' : localPersisted ? 'LOCAL_ONLY' : 'NOT_PERSISTED');
    setLatestEvidence(newEvidence);
    setEvidenceHistory((prev) => [newEvidence, ...prev.filter(item => item.experimentId !== newEvidence.experimentId)].slice(0, 50));

    setCurrentStep(9); // Advance to evidence review step
  };

  const STEPS: { num: LabStepIndex; label: string; short: string }[] = [
    { num: 1, label: '01 MISIÓN', short: 'Misión' },
    { num: 2, label: '02 SISTEMA', short: 'Sistema' },
    { num: 3, label: '03 BASELINE', short: 'Baseline' },
    { num: 4, label: '04 HIPÓTESIS', short: 'Hipótesis' },
    { num: 5, label: '05 EXPERIMENTO', short: 'Experimento' },
    { num: 6, label: '06 MEDICIÓN', short: 'Medición' },
    { num: 7, label: '07 COMPARACIÓN', short: 'A/B' },
    { num: 8, label: '08 INTERPRETACIÓN', short: 'Razón' },
    { num: 9, label: '09 EVIDENCIA', short: 'Evidencia' },
    { num: 10, label: '10 VEREDICTO', short: 'Veredicto' },
    { num: 11, label: '11 EXPEDIENTE', short: 'Reporte' },
  ];

  const getAssessmentLabel = (kind?: EvidenceAssessmentKind) =>
    kind === 'PHYSICAL_CONFIDENCE' ? 'CONFIANZA FÍSICA (VENTANA)'
      : kind === 'MODEL_CONSISTENCY' ? 'CONSISTENCIA DEL MODELO (NO FÍSICA)'
      : kind === 'INPUT_QUALITY' ? 'CALIDAD DE ENTRADA'
      : kind === 'UNVERIFIED_ORIGIN' ? 'ORIGEN NO ACREDITADO'
      : 'CLASIFICACIÓN LEGACY NO ACREDITADA';

  const getOriginBadge = (origin: DataOrigin, assessmentKind?: EvidenceAssessmentKind) => {
    switch (origin) {
      case 'REAL':
        return assessmentKind === 'PHYSICAL_CONFIDENCE' ? (
          <span className="px-2 py-0.5 rounded font-mono-tech text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            ORIGEN: REAL · VENTANA ACREDITADA
          </span>
        ) : (
          <span className="px-2 py-0.5 rounded font-mono-tech text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/50">
            ORIGEN DECLARADO REAL · NO ACREDITADO
          </span>
        );
      case 'SIMULATED':
        return (
          <span className="px-2 py-0.5 rounded font-mono-tech text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
            ORIGEN: SIMULATED (DETERMINISTA)
          </span>
        );
      case 'USER_INPUT':
        return (
          <span className="px-2 py-0.5 rounded font-mono-tech text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/50 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            ORIGEN: USER_INPUT
          </span>
        );
      case 'DERIVED':
        return (
          <span className="px-2 py-0.5 rounded font-mono-tech text-[10px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/50 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
            ORIGEN: DERIVED
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded font-mono-tech text-[10px] font-black bg-zinc-800 text-zinc-400 border border-zinc-700">
            ORIGEN: NO DISPONIBLE
          </span>
        );
    }
  };

  return (
    <div
      className={isMetrology
        ? 'evo-metrology-lab flex flex-col text-zinc-200'
        : 'evo-framework-default w-full min-h-[750px] bg-[#07090e] border border-zinc-800/90 rounded-2xl flex flex-col overflow-hidden text-zinc-200 shadow-2xl relative'}
      data-ux-root={isMetrology ? 'performance-metrology-lab' : undefined}
    >
      {isMetrology && (
        <>
          <header className="metrology-header">
            <div className="metrology-brand">
              <div className="metrology-tome-mark">L{tomeNumber}</div>
              <div className="metrology-brand-copy">
                <span>EVO LABS / ENGINEERING DIVISION</span>
                <strong>Performance Metrology</strong>
                <small>TOMO {tomeNumber} · GAMING PRO / FRAME PACING & LATENCIA</small>
              </div>
            </div>
            <div className="metrology-toolbar" aria-label="Herramientas del laboratorio">
              <button
                type="button"
                onClick={() => setIsDeepMode(!isDeepMode)}
                aria-pressed={isDeepMode}
                className={`metrology-tool-button ${isDeepMode ? 'is-active' : ''}`}
                title="Alternar nivel de profundidad técnica con fórmulas y detalles de cálculo"
              >
                <Zap /><span>{isDeepMode ? 'DETALLE: ON' : 'PROFUNDIZAR'}</span>
              </button>
              <button type="button" onClick={() => setIsCasesModalOpen(true)} className="metrology-tool-button" title="Ver casos guiados de diagnóstico">
                <ClipboardList /><span>CASOS ({guidedCases.length})</span>
              </button>
              <button type="button" onClick={() => setIsTutorOpen(!isTutorOpen)} aria-expanded={isTutorOpen} className="metrology-tool-button is-tutor">
                <Sparkles /><span>TUTOR EVO</span>
              </button>
              {contextualEvidence && (
                <button type="button" onClick={() => setShowExpedienteModal(true)} className="metrology-tool-button has-evidence">
                  <FileCheck /><span>EXPEDIENTE</span>
                </button>
              )}
              {onClose && (
                <button type="button" onClick={onClose} className="evo-framework-close metrology-tool-button is-close" aria-label="Cerrar laboratorio" title="Cerrar laboratorio">
                  <X />
                </button>
              )}
            </div>
          </header>

          {renderLabHero?.({ activeSubLab, evidenceHistory, latestEvidence: isMetrology ? contextualEvidence : latestEvidence, currentStep, onStepChange: setCurrentStep })}

          <nav className="metrology-stations" aria-label="Estaciones experimentales del Tomo 07">
            {subLabs.map((lab) => {
              const isActive = lab.id === activeSubLab.id;
              const [stationTitle, stationSubtitle] = lab.title.split('//').map(part => part.trim());
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => { onSelectSubLab(lab.id); setCurrentStep(1); }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`metrology-station-tab ${isActive ? 'is-active' : ''}`}
                >
                  <span className="metrology-station-code">{lab.code}</span>
                  <span className="metrology-station-name"><strong>{stationTitle}</strong><small>{stationSubtitle || lab.category}</small></span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {!isMetrology && (<>
      {/* Upper Lab Header */}
      <header className="p-4 sm:p-5 border-b border-zinc-800/90 bg-[#0a0d14] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-black text-black text-sm shadow-md shrink-0"
            style={{ backgroundColor: accentColor }}
          >
            L{tomeNumber}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="font-mono-tech font-bold text-xs uppercase tracking-wider"
                style={{ color: accentColor }}
              >
                EVO LABS // TOMO {tomeNumber}
              </span>
              <span className="text-zinc-600">//</span>
              <span className="text-white font-bold text-xs uppercase">
                {tomeTitle}
              </span>
              <span className="text-zinc-600">//</span>
              <span className="text-[10px] font-mono-tech text-zinc-400">
                REF: {activeSubLab.standardReference}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-display font-bold text-white tracking-wide mt-0.5">
              {activeSubLab.code} — {activeSubLab.title}
            </h2>
          </div>
        </div>

        {/* Global Toolbar */}
        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* Depth Toggle: PROFUNDIZAR */}
          <button
            type="button"
            onClick={() => setIsDeepMode(!isDeepMode)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono-tech font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
              isDeepMode
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-700'
            }`}
            title="Alternar nivel de profundidad técnica con fórmulas y detalles de cálculo"
          >
            <Zap className={`w-3.5 h-3.5 ${isDeepMode ? 'text-amber-400' : 'text-zinc-400'}`} />
            <span>{isDeepMode ? 'PROFUNDIZAR: ON' : 'PROFUNDIZAR'}</span>
          </button>

          {/* Guided Cases Button */}
          <button
            type="button"
            onClick={() => setIsCasesModalOpen(true)}
            className="px-3 py-1.5 rounded-lg text-xs font-mono-tech font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 transition-all cursor-pointer flex items-center gap-1.5"
            title="Ver 5 casos guiados de diagnóstico"
          >
            <ClipboardList className="w-3.5 h-3.5 text-cyan-400" />
            <span>CASOS GUIADOS ({guidedCases.length})</span>
          </button>

          {/* Tutor EVO Advice Drawer */}
          <button
            type="button"
            onClick={() => setIsTutorOpen(!isTutorOpen)}
            className="px-3 py-1.5 rounded-lg text-xs font-mono-tech font-bold bg-zinc-900 hover:bg-zinc-800 text-amber-300 border border-amber-500/40 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>TUTOR EVO</span>
          </button>

          {/* Expediente Modal Button */}
          {latestEvidence && (
            <button
              type="button"
              onClick={() => setShowExpedienteModal(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-mono-tech font-bold bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/50 transition-all cursor-pointer flex items-center gap-1.5 shadow-md"
            >
              <FileCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>VER EXPEDIENTE</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="evo-framework-close p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-700 cursor-pointer ml-1"
              title="Cerrar laboratorio" aria-label="Cerrar laboratorio"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Sub-Labs Switcher Tabs (05A to 05F) */}
      <nav className="px-4 py-2 bg-[#05070a] border-b border-zinc-800/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {subLabs.map((lab) => {
          const isActive = lab.id === activeSubLab.id;
          return (
            <button
              key={lab.id}
              type="button"
              onClick={() => {
                onSelectSubLab(lab.id);
                setCurrentStep(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono-tech font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 shrink-0 border ${
                isActive
                  ? 'text-black shadow-md'
                  : 'bg-zinc-900/60 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border-zinc-800'
              }`}
              style={{
                backgroundColor: isActive ? accentColor : undefined,
                borderColor: isActive ? accentColor : undefined,
              }}
            >
              <span>{lab.code}</span>
              <span className="hidden sm:inline font-sans-editorial text-[11px] font-normal">
                {lab.title.split('//')[0]}
              </span>
            </button>
          );
        })}
      </nav>
      </>)}

      {/* 11-Step Methodology Progression Bar */}
      {isMetrology ? (
        <div className="metrology-protocol" aria-label="Protocolo metodológico de 11 pasos">
          <div className="metrology-protocol-track">
            {STEPS.map((st) => {
              const isCompleted = currentStep > st.num;
              const isCurrent = currentStep === st.num;
              const phase = st.num === 1 ? 'PREPARAR' : st.num === 5 ? 'EJECUTAR' : st.num === 8 ? 'INTERPRETAR' : null;
              return (
                <React.Fragment key={st.num}>
                  {phase && <span className="metrology-phase-label" aria-hidden="true">{phase}</span>}
                  <button
                    type="button"
                    onClick={() => setCurrentStep(st.num)}
                    aria-label={st.label}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`metrology-step-button ${isCurrent ? 'is-current' : isCompleted ? 'is-complete' : ''}`}
                  >
                    <span>{isCompleted ? '✓' : String(st.num).padStart(2, '0')}</span>
                    <span className="metrology-step-long">{st.short}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
          <div className="metrology-protocol-ref">
            <strong className="metrology-mobile-current-step">PASO {String(currentStep).padStart(2, '0')}/11 · {STEPS[currentStep - 1].short.toUpperCase()}</strong>
            <span className={`metrology-origin metrology-origin-${(activeSubLab.metrics[0]?.dataOrigin || 'SIMULATED').toLowerCase()}`}>
              <span aria-hidden="true" />{activeSubLab.metrics[0]?.dataOrigin || 'SIMULATED'}
            </span>
            <span>REF: {activeSubLab.standardReference}</span>
          </div>
        </div>
      ) : (
      <div className="evo-framework-protocol bg-[#080b10] border-b border-zinc-800/80 text-[11px] font-mono-tech">
        <div className="flex items-center justify-between gap-3 px-4 pt-2.5 pb-1">
          <span className="text-[9px] font-bold uppercase tracking-[.14em] text-zinc-500">Método EVO · 11 pasos</span>
          <div className="shrink-0">{getOriginBadge(activeSubLab.metrics[0]?.dataOrigin || 'SIMULATED')}</div>
        </div>
        <nav ref={defaultStepsRef} aria-label="Protocolo de ingeniería de 11 pasos" className="overflow-x-auto px-4 pb-2.5 scrollbar-thin">
          <div className="flex items-center gap-1 min-w-max">
          {STEPS.map((st, idx) => {
            const isCompleted = currentStep > st.num;
            const isCurrent = currentStep === st.num;
            return (
              <React.Fragment key={st.num}>
                <button
                  type="button"
                  data-framework-step={st.num}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`Paso ${st.num}: ${st.label}`}
                  onClick={() => setCurrentStep(st.num)}
                  className={`px-2.5 py-1.5 rounded-md transition-all cursor-pointer inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 border ${
                    isCurrent
                      ? 'bg-amber-400/20 text-amber-300 border-amber-400/70 font-bold'
                      : isCompleted
                      ? 'bg-zinc-900 text-emerald-400 border-zinc-800'
                      : 'bg-transparent text-zinc-500 border-transparent hover:text-zinc-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[9px] font-bold ${
                      isCurrent
                        ? 'bg-amber-400 text-black'
                        : isCompleted
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {isCompleted ? '✓' : st.num}
                  </span>
                  <span className="hidden md:inline">{st.label.replace(/^\d+\s*/, '')}</span>
                  <span className="md:hidden">{st.short}</span>
                </button>
                {idx < STEPS.length - 1 && (
                  <ChevronRight className="w-3 h-3 text-zinc-700 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
          </div>
        </nav>
      </div>
      )}

      {/* Main Lab Content Grid */}
      <div className={isMetrology ? 'metrology-grid flex-1 overflow-y-auto' : 'flex-1 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start overflow-y-auto'}>
        {/* Left Interactive Station Column (8 Cols) */}
        <main className={isMetrology ? 'metrology-main' : 'lg:col-span-8 space-y-6'}>
          {/* Active Step Content Header */}
          {(!isMetrology || currentStep === 2 || currentStep === 4) && (
          <section className={isMetrology ? 'metrology-step-card space-y-3' : 'p-4 rounded-xl bg-[#080b10] border border-zinc-800 space-y-2'}>
            <div className="flex items-center justify-between text-xs font-mono-tech">
              <span className="text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-amber-400" />
                PASO {currentStep} DE 11 // {STEPS[currentStep - 1].label}
              </span>
              <span className="text-zinc-500 text-[10px]">
                METODOLOGÍA DE INGENIERÍA PERICIAL EVO
              </span>
            </div>

            {/* Description according to step */}
            {currentStep === 1 && (
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">
                  Misión de Diagnóstico: {activeSubLab.title}
                </h3>
                <p className="text-xs text-zinc-300 leading-relaxed font-sans-editorial">
                  {activeSubLab.description}
                </p>
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-mono-tech text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                  >
                    <span>COMENZAR ANÁLISIS DE SISTEMA</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-white">Variables Intervinientes en el Sistema</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {activeSubLab.systemVariables.map((v) => (
                    <div
                      key={v.name}
                      className="p-2.5 rounded-lg bg-black/50 border border-zinc-800 flex flex-col justify-between"
                    >
                      <div className="font-mono-tech font-bold text-cyan-300 flex items-center justify-between">
                        <span>{v.name}</span>
                        {v.unit && <span className="text-[10px] text-zinc-400">[{v.unit}]</span>}
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">{v.description}</p>
                    </div>
                  ))}
                </div>
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-mono-tech text-xs font-bold cursor-pointer"
                  >
                    CONFIGURAR BASELINE →
                  </button>
                </div>
              </div>
            )}

            {currentStep === 4 && (
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-white">Formulación de Hipótesis Técnica</h3>
                <p className="text-xs text-zinc-300">
                  Antes de modificar una variable, definí qué cambio esperás observar y por qué motivo técnico:
                </p>
                <input
                  type="text"
                  value={currentHypothesis}
                  onChange={(e) => {
                    if (isMetrology) setMetrologyHypotheses(previous => ({ ...previous, [activeSubLab.id]: e.target.value }));
                    else setActiveHypothesis(e.target.value);
                  }}
                  placeholder="Ej: Si reducimos la latencia DNS en 30ms, el tiempo de primer byte mejorará proporcionalmente..."
                  className="w-full px-3 py-2 rounded-lg bg-black/60 border border-zinc-700 text-xs text-white placeholder-zinc-500 font-sans-editorial focus:outline-none focus:border-amber-400"
                />
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(5)}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-mono-tech text-xs font-bold cursor-pointer"
                  >
                    PASAR AL EXPERIMENTO →
                  </button>
                </div>
              </div>
            )}
          </section>
          )}

          {isMetrology && renderStepDetail?.({
            step: currentStep,
            activeSubLab,
            evidence: contextualEvidence,
            persistenceState: contextualPersistenceState,
            onOpenEvidence: () => setShowExpedienteModal(true),
            onStepChange: setCurrentStep,
          })}

          {/* Render Specific Experiment Station */}
          {isMetrology ? (
            <section className="metrology-station-shell" aria-label={`Banco de pruebas ${activeSubLab.code}`}>
              <div className="metrology-station-shell-header">
                <div className="metrology-station-shell-title"><Terminal /><span>BANCO DE PRUEBAS ACTIVO /</span>{activeSubLab.code} · {activeSubLab.title.split('//')[0]}</div>
                <span className="metrology-station-shell-code">{isDeepMode ? 'DEEP MODE' : 'CONTROLLED A/B'}</span>
              </div>
              {renderExperimentStation({ activeSubLab, isDeepMode, onRecordMeasurement: handleRecordMeasurement })}
            </section>
          ) : (
          <section className="p-4 sm:p-5 rounded-2xl bg-[#080a0f] border border-zinc-800/90 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 font-mono-tech text-xs font-bold text-white">
                <Terminal className="w-4 h-4 text-amber-400" />
                <span>BANCO DE PRUEBAS ACTIVO // {activeSubLab.code}</span>
              </div>
              <span className="text-[10px] font-mono-tech text-zinc-400">
                LEMA: NO LO CREAS. COMPROBALO.
              </span>
            </div>

            {renderExperimentStation({
              activeSubLab,
              isDeepMode,
              onRecordMeasurement: handleRecordMeasurement,
            })}
          </section>
          )}

          {/* Deep Mode Technical Extension Panel (When PROFUNDIZAR is ON) */}
          {isDeepMode && (
            <section className={isMetrology ? 'metrology-deep-panel space-y-3 text-xs' : 'p-4 rounded-xl bg-black/70 border border-amber-500/40 space-y-3 text-xs'}>
              <div className="flex items-center justify-between text-amber-300 font-mono-tech font-bold text-xs">
                <span className="flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-400" />
                  DETALLE DE INGENIERÍA AVANZADA // FÓRMULAS & ESTÁNDAR
                </span>
                <span className="text-[10px] text-zinc-400">AUDITORÍA RIGUROSA</span>
              </div>
              <p className="text-zinc-300 font-sans-editorial leading-relaxed">
                {isMetrology ? (
                  <>Referencia activa: <strong>{activeSubLab.standardReference}</strong>. Cada métrica conserva su fórmula y procedencia explícitas; la serie 07A no aplica suavizado ni descarte IQR.</>
                ) : (
                  <>Este laboratorio implementa la especificación técnica <strong>{activeSubLab.standardReference}</strong>.
                  Toda derivación matemática utiliza promedios móviles, percentiles reales no interpolados y descarte de valores atípicos mediante el método intercuartílico (IQR).</>
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {activeSubLab.metrics.map((m) => (
                  <div key={m.key} className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1">
                    <div className="font-mono-tech font-bold text-white flex items-center justify-between">
                      <span>{m.name}</span>
                      <span className="text-amber-400 text-[10px]">[{m.unit}]</span>
                    </div>
                    {m.formulaOrDetail && (
                      <div className="text-[10px] font-mono-tech text-cyan-300 bg-black/50 p-1 rounded">
                        {m.formulaOrDetail}
                      </div>
                    )}
                    <p className="text-[11px] text-zinc-400">{m.whatItMeans}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>

        {/* Right Telemetry & Metric Inspector Column (4 Cols) */}
        <aside className={isMetrology ? 'metrology-aside' : 'lg:col-span-4 space-y-5'}>
          {isMetrology && renderContextGuide?.({ activeSubLab })}
          {isMetrology && (
            <section className="metrology-panel metrology-metrics-panel" aria-label="Métricas auditadas">
              <div className="metrology-panel-kicker"><Activity /><span>MÉTRICAS AUDITADAS</span><small>DEFINICIÓN →</small></div>
              {activeSubLab.metrics.map(metric => (
                <button key={metric.key} type="button" onClick={() => setSelectedMetricForInfo(metric)} className="metrology-metric-button">
                  <div><strong>{metric.name}</strong><span>[{metric.unit}]</span></div>
                  <p><span>{metric.whatIsIt}</span><span>EXPLICAR →</span></p>
                </button>
              ))}
            </section>
          )}
          {!isMetrology && (
          /* Active Metrics Inspector Box */
          <div className="p-4 rounded-xl bg-[#080b10] border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono-tech font-bold text-white">
              <span className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-cyan-400" />
                MÉTRICAS AUDITADAS
              </span>
              <span className="text-[10px] text-zinc-500">CLICK PARA VER DETALLE</span>
            </div>

            <div className="space-y-2">
              {activeSubLab.metrics.map((metric) => (
                <button
                  key={metric.key}
                  type="button"
                  onClick={() => setSelectedMetricForInfo(metric)}
                  className="w-full text-left p-2.5 rounded-lg bg-black/40 hover:bg-black/80 border border-zinc-800/80 hover:border-cyan-500/50 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs font-mono-tech">
                    <span className="font-bold text-zinc-200 group-hover:text-cyan-300">
                      {metric.name}
                    </span>
                    <span className="text-zinc-500 text-[10px]">[{metric.unit}]</span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[10px]">
                    <span className="text-zinc-400 truncate max-w-[170px]">{metric.whatIsIt}</span>
                    <span className="text-cyan-400 font-bold group-hover:underline">EXPLICAR →</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          )}

          {/* Latest Evidence Summary Card */}
          {contextualEvidence ? (
            <div className={isMetrology ? 'metrology-evidence-card space-y-3' : 'p-4 rounded-xl bg-black/80 border border-emerald-500/40 space-y-3'}>
              <div className="flex items-center justify-between text-xs font-mono-tech">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-emerald-400" />
                  {contextualPersistenceState === 'NOT_PERSISTED' ? 'NO PERSISTIDA · EXPORTAR EXPEDIENTE' : contextualPersistenceState === 'LINKED' ? 'EVIDENCIA REGISTRADA Y VINCULADA' : contextualPersistenceState === 'LOCAL_ONLY' ? 'GUARDADA LOCAL · VÍNCULO WORKSPACE PENDIENTE' : 'EXPEDIENTE LOCAL HISTÓRICO'}
                </span>
                <span className="text-[10px] text-zinc-500">{contextualEvidence.workspaceExperimentId || contextualEvidence.experimentId}</span>
              </div>
              {contextualEvidence.learningEvidenceId && (
                <div className="rounded-lg border border-cyan-500/20 bg-cyan-950/15 px-2.5 py-2 font-mono-tech text-[9px] leading-relaxed text-cyan-200">
                  EVO EDUCATION · {contextualEvidence.learningActivityId} · {contextualEvidence.learningEvidenceStatus}<br />
                  <span className="text-cyan-100/60">Artefacto enlazado; COMPLETED no equivale a PASSED ni a dominio sin rúbrica.</span>
                </div>
              )}
              {learningBridgeError && <div role="alert" className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-2.5 py-2 text-[10px] text-amber-200">{learningBridgeError}</div>}

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-mono-tech">
                  <span className="text-zinc-400">VARIABLE:</span>
                  <span className="font-bold text-white">{contextualEvidence.controlledVariable}</span>
                </div>
                <div className="flex items-center justify-between font-mono-tech">
                  <span className="text-zinc-400">BASELINE:</span>
                  <span className="text-zinc-300">{contextualEvidence.baselineValue} {contextualEvidence.metricUnit}</span>
                </div>
                <div className="flex items-center justify-between font-mono-tech">
                  <span className="text-zinc-400">RESULTADO:</span>
                  <span className="text-amber-400 font-bold">{contextualEvidence.experimentValue} {contextualEvidence.metricUnit}</span>
                </div>
                <div className="flex items-center justify-between font-mono-tech">
                  <span className="text-zinc-400">VEREDICTO:</span>
                  <span
                    className={`font-black uppercase px-2 py-0.5 rounded text-[10px] ${
                      contextualEvidence.verdict === 'MEJORA'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : contextualEvidence.verdict === 'EMPEORA'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {contextualEvidence.verdict}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800 flex items-center justify-between">
                <div className="text-[10px] font-mono-tech text-zinc-400">
                  {getAssessmentLabel(contextualEvidence.assessmentKind)}: <strong className="text-cyan-300">{contextualEvidence.confidence}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExpedienteModal(true)}
                  className="text-xs text-amber-400 hover:text-amber-300 font-mono-tech font-bold cursor-pointer"
                >
                  EXPEDIENTE COMPLETO →
                </button>
              </div>
            </div>
          ) : (
            <div className={isMetrology ? 'metrology-empty-state' : 'p-4 rounded-xl bg-black/40 border border-zinc-800 text-center space-y-2'}>
              <Activity className="w-8 h-8 text-zinc-600 mx-auto" />
              <div className="text-xs font-bold text-zinc-300">Sin Mediciones Grabadas</div>
              <p className="text-[11px] text-zinc-500">
                Ejecutá una prueba en el banco para generar evidencia reproducible y comparar contra el baseline.
              </p>
            </div>
          )}

          {isMetrology && renderEvidenceHistory?.({
            items: evidenceHistory,
            activeId: contextualEvidence?.experimentId,
            onSelect: (evidence) => {
              setLatestEvidence(evidence);
              setPersistenceState(evidence.workspaceExperimentId ? 'LINKED' : 'LOCAL_ONLY');
              if (isMetrology && evidence.labId !== activeSubLab.id) {
                onSelectSubLab(evidence.labId);
                setCurrentStep(9);
              }
            },
          })}

          {/* Quick Active Case Banner if active */}
          {activeCase && (
            <div className="p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/40 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech font-bold text-cyan-300 text-[11px]">
                  CASO EN CURSO: {activeCase.caseNumber}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveCase(null)}
                  aria-label={isMetrology ? 'Cerrar caso en curso' : undefined}
                  className="text-zinc-500 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="font-bold text-white text-xs">{activeCase.title}</div>
              <p className="text-[11px] text-zinc-400">{activeCase.symptom}</p>
            </div>
          )}
        </aside>
      </div>

      {/* Metric Detail Modal (Qué es, Unidad, De dónde sale, Qué significa, Qué NO significa) */}
      {selectedMetricForInfo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            ref={isMetrology ? (node) => { prototypeDialogRef.current = node; } : undefined}
            role={isMetrology ? 'dialog' : undefined}
            aria-modal={isMetrology ? true : undefined}
            aria-label={isMetrology ? selectedMetricForInfo.name : undefined}
            tabIndex={isMetrology ? -1 : undefined}
            className={`w-full max-w-lg rounded-2xl bg-[#080a0f] border border-cyan-500/50 p-6 space-y-4 shadow-2xl ${isMetrology ? 'metrology-dialog' : ''}`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-cyan-400" />
                <h3 className="font-display font-bold text-white text-base">
                  {selectedMetricForInfo.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMetricForInfo(null)}
                aria-label={isMetrology ? 'Cerrar detalle de métrica' : undefined}
                className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-zinc-300">
              <div className="p-2.5 rounded-lg bg-black/50 border border-zinc-800">
                <div className="text-[10px] font-mono-tech text-zinc-500 uppercase">UNIDAD DE MEDIDA</div>
                <div className="font-mono-tech font-bold text-cyan-300">{selectedMetricForInfo.unit}</div>
              </div>

              <div>
                <div className="text-[10px] font-mono-tech text-amber-400 font-bold uppercase">¿QUÉ ES?</div>
                <p className="mt-0.5 leading-relaxed">{selectedMetricForInfo.whatIsIt}</p>
              </div>

              <div>
                <div className="text-[10px] font-mono-tech text-cyan-400 font-bold uppercase">¿DE DÓNDE SALE?</div>
                <p className="mt-0.5 leading-relaxed">{selectedMetricForInfo.whereItComesFrom}</p>
              </div>

              <div>
                <div className="text-[10px] font-mono-tech text-emerald-400 font-bold uppercase">¿QUÉ SIGNIFICA?</div>
                <p className="mt-0.5 leading-relaxed">{selectedMetricForInfo.whatItMeans}</p>
              </div>

              <div className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-500/30 text-rose-200">
                <div className="text-[10px] font-mono-tech text-rose-400 font-bold uppercase">¿QUÉ NO SIGNIFICA?</div>
                <p className="mt-0.5 leading-relaxed">{selectedMetricForInfo.whatItDoesNotMean}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedMetricForInfo(null)}
              className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-mono-tech text-xs font-bold"
            >
              ENTENDIDO
            </button>
          </div>
        </div>
      )}

      {/* Guided Cases Modal */}
      {isCasesModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            ref={isMetrology ? (node) => { prototypeDialogRef.current = node; } : undefined}
            role={isMetrology ? 'dialog' : undefined}
            aria-modal={isMetrology ? true : undefined}
            aria-label={isMetrology ? `Casos guiados de diagnóstico del Tomo ${tomeNumber}` : undefined}
            tabIndex={isMetrology ? -1 : undefined}
            className={`w-full max-w-2xl max-h-[85vh] rounded-2xl bg-[#080b10] border border-zinc-700 p-6 flex flex-col space-y-4 shadow-2xl ${isMetrology ? 'metrology-dialog' : ''}`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-cyan-400" />
                <div>
                  <h3 className="font-display font-bold text-white text-base">
                    CASOS GUIADOS DE DIAGNÓSTICO // TOMO {tomeNumber}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    5 situaciones técnicas reales/simuladas para resolver con evidencia
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCasesModalOpen(false)}
                aria-label={isMetrology ? 'Cerrar casos guiados' : undefined}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {guidedCases.map((c) => (
                <article
                  key={c.id}
                  className="p-4 rounded-xl bg-black/60 border border-zinc-800 hover:border-cyan-500/50 transition-all space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono-tech font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                      {c.caseNumber}
                    </span>
                    <span className="text-[10px] font-mono-tech text-zinc-500">
                      SUB-LAB: {c.targetSubLabId}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">{c.title}</h4>
                  <div className="text-xs space-y-1 text-zinc-300">
                    <p><strong className="text-rose-400">Síntoma:</strong> {c.symptom}</p>
                    <p><strong className="text-cyan-400">Evidencia previa:</strong> {c.evidence}</p>
                    <p><strong className="text-amber-400">Hipótesis técnica:</strong> {c.hypothesis}</p>
                  </div>
                  <div className="pt-2 flex items-center justify-between">
                    <span className="text-[10px] text-zinc-400 font-mono-tech">
                      ACCIÓN: {c.testAction}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSubLab(c.targetSubLabId);
                        setActiveCase(c);
                        if (isMetrology) setMetrologyHypotheses(previous => ({ ...previous, [c.targetSubLabId]: c.hypothesis }));
                        else setActiveHypothesis(c.hypothesis);
                        setIsCasesModalOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-mono-tech text-xs font-bold transition-all cursor-pointer"
                    >
                      CARGAR CASO EN BANCO →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tutor EVO Drawer */}
      {isTutorOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
          <aside
            ref={isMetrology ? (node) => { prototypeDialogRef.current = node; } : undefined}
            role={isMetrology ? 'dialog' : undefined}
            aria-modal={isMetrology ? true : undefined}
            aria-label={isMetrology ? 'Tutor EVO, asesor pericial' : undefined}
            tabIndex={isMetrology ? -1 : undefined}
            className={`w-full max-w-md bg-[#080b11] border-l border-zinc-800 p-6 flex flex-col justify-between overflow-y-auto space-y-6 shadow-2xl ${isMetrology ? 'metrology-dialog' : ''}`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-400" />
                  <h3 className="font-display font-bold text-white text-base">
                    TUTOR EVO // ASESOR PERICIAL
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsTutorOpen(false)}
                  aria-label={isMetrology ? 'Cerrar Tutor EVO' : undefined}
                  className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3.5 text-xs text-zinc-300 font-sans-editorial">
                <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-200">
                  <div className="font-mono-tech font-bold text-[10px] uppercase text-amber-400">
                    REGLA DE ORO DE INGENIERÍA
                  </div>
                  <p className="mt-1 font-semibold">{activeSubLab.tutorAdvice.evoGoldenRule}</p>
                </div>

                <div>
                  <div className="font-mono-tech font-bold text-[10px] uppercase text-cyan-400">
                    ¿QUÉ ESTÁS MIDIENDO?
                  </div>
                  <p className="mt-0.5 leading-relaxed">{activeSubLab.tutorAdvice.whatYouAreMeasuring}</p>
                </div>

                <div>
                  <div className="font-mono-tech font-bold text-[10px] uppercase text-emerald-400">
                    ¿POR QUÉ IMPORTA?
                  </div>
                  <p className="mt-0.5 leading-relaxed">{activeSubLab.tutorAdvice.whyItMatters}</p>
                </div>

                <div>
                  <div className="font-mono-tech font-bold text-[10px] uppercase text-blue-400">
                    ¿QUÉ PUEDE CONCLUIRSE?
                  </div>
                  <p className="mt-0.5 leading-relaxed">{activeSubLab.tutorAdvice.whatCanBeConcluded}</p>
                </div>

                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200">
                  <div className="font-mono-tech font-bold text-[10px] uppercase text-rose-400">
                    ¿QUÉ NO PUEDE CONCLUIRSE? (CORRELACIÓN ≠ CAUSALIDAD)
                  </div>
                  <p className="mt-0.5 leading-relaxed">{activeSubLab.tutorAdvice.whatCannotBeConcluded}</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsTutorOpen(false)}
              className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-mono-tech text-xs font-bold"
            >
              CONTINUAR EXPERIMENTO
            </button>
          </aside>
        </div>
      )}

      {/* Expediente Report Full Modal */}
      {showExpedienteModal && contextualEvidence && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div
            ref={isMetrology ? (node) => { prototypeDialogRef.current = node; } : undefined}
            role={isMetrology ? 'dialog' : undefined}
            aria-modal={isMetrology ? true : undefined}
            aria-label={isMetrology ? `Expediente técnico ${contextualEvidence.experimentId}` : undefined}
            tabIndex={isMetrology ? -1 : undefined}
            className={`w-full max-w-3xl my-8 rounded-2xl bg-[#06080c] border border-emerald-500/50 p-6 sm:p-8 space-y-6 shadow-2xl text-xs text-zinc-200 ${isMetrology ? 'metrology-dialog' : ''}`}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <span className="font-mono-tech text-[10px] text-emerald-400 font-bold uppercase tracking-widest block">
                  INFORME PERICIAL DE LABORATORIO EVO
                </span>
                <h2 className="text-lg font-display font-black text-white uppercase mt-0.5">
                  EXPEDIENTE TÉCNICO // {contextualEvidence.experimentId}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-mono-tech text-xs font-bold border border-zinc-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>IMPRIMIR / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExpedienteModal(false)}
                  aria-label={isMetrology ? 'Cerrar expediente técnico' : undefined}
                  className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800 space-y-1 font-mono-tech text-xs">
                <div className="text-zinc-500 text-[10px]">LABORATORIO</div>
                <div className="font-bold text-white">{contextualEvidence.labTitle}</div>
                <div className="text-zinc-500 text-[10px] pt-1">ESTÁNDAR APLICADO</div>
                <div className="text-cyan-300">{contextualEvidence.technicalStandard}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800 space-y-1 font-mono-tech text-xs">
                <div className="text-zinc-500 text-[10px]">ORIGEN DE DATOS</div>
                <div>{getOriginBadge(contextualEvidence.dataOrigin, contextualEvidence.assessmentKind)}</div>
                <div className="text-zinc-500 text-[10px] pt-1">{getAssessmentLabel(contextualEvidence.assessmentKind)}</div>
                <div className="text-cyan-300 font-bold">{contextualEvidence.confidence}</div>
                <p className="text-[10px] leading-relaxed text-zinc-400">{contextualEvidence.confidenceRationale}</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-mono-tech text-amber-400 uppercase font-bold">
                HIPÓTESIS DE TRABAJO
              </div>
              <p className="p-3 rounded-xl bg-black/40 border border-zinc-800 font-sans-editorial text-zinc-300">
                {contextualEvidence.hypothesis}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-black/80 border border-zinc-800 space-y-3">
              <div className="text-[10px] font-mono-tech text-cyan-400 uppercase font-bold">
                COMPARATIVA A/B // METROLOGÍA
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono-tech text-center">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="text-zinc-500 text-[10px]">BASELINE (A)</div>
                  <div className="font-bold text-white text-sm mt-0.5">
                    {contextualEvidence.baselineValue} {contextualEvidence.metricUnit}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="text-zinc-500 text-[10px]">EXPERIMENTO (B)</div>
                  <div className="font-bold text-amber-400 text-sm mt-0.5">
                    {contextualEvidence.experimentValue} {contextualEvidence.metricUnit}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="text-zinc-500 text-[10px]">DELTA (B - A)</div>
                  <div className="font-bold text-cyan-300 text-sm mt-0.5">
                    {contextualEvidence.deltaValue} {contextualEvidence.metricUnit}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-mono-tech text-emerald-400 uppercase font-bold">
                INTERPRETACIÓN Y CONCLUSIÓN FORENSE
              </div>
              <p className="p-3 rounded-xl bg-black/40 border border-zinc-800 font-sans-editorial text-zinc-300 leading-relaxed">
                {contextualEvidence.interpretation}
              </p>
              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/40 text-emerald-200 font-sans-editorial">
                <strong>Veredicto Final:</strong> {contextualEvidence.verdict} — {contextualEvidence.conclusion}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800 text-[10px] font-mono-tech text-zinc-500 flex items-center justify-between">
              <span>© 2026 EVO LABS // ZUDOKA PROGRAMING SYSTEM CORPORATION</span>
              <span>EXPEDIENTE VÁLIDO PARA PORTAFOLIO TÉCNICO</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
