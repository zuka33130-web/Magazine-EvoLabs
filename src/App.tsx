import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  TOMO_01_HEADLINES,
  VOLUMES_COLLECTION,
  TOMO_01_CHAPTERS,
  TOMO_01_OUTCOMES,
} from './data/collections';
import { Header } from './components/Header';
import { EvoCommandCenter } from './components/navigation/EvoCommandCenter';
import { domainCssVariables, domainForView } from './design-system/evoDomains';
import { MagazineCover } from './components/MagazineCover';
import { HorizontalCollection } from './components/HorizontalCollection';
import { EditorialIndex } from './components/EditorialIndex';
const Chapter01View = React.lazy(() => import('./components/Chapter01View').then(m => ({ default: m.Chapter01View })));
const Chapter02View = React.lazy(() => import('./components/Chapter02View').then(m => ({ default: m.Chapter02View })));
const Chapter03View = React.lazy(() => import('./components/Chapter03View').then(m => ({ default: m.Chapter03View })));
const Chapter04View = React.lazy(() => import('./components/Chapter04View').then(m => ({ default: m.Chapter04View })));
const Chapter05View = React.lazy(() => import('./components/Chapter05View').then(m => ({ default: m.Chapter05View })));
const Chapter06View = React.lazy(() => import('./components/Chapter06View').then(m => ({ default: m.Chapter06View })));
const Chapter07View = React.lazy(() => import('./components/Chapter07View').then(m => ({ default: m.Chapter07View })));
import { LockedChapterModal } from './components/LockedChapterModal';
import { ChapterUnlockedCelebrationModal } from './components/ChapterUnlockedCelebrationModal';
import { getChapterRequirements, ChapterRequirementInfo } from './utils/chapterPrerequisites';
import { ChapterItem, EvoNarrativeProfile, EvoLabZone, UserHardwarePassport, Tome01DossierSummary } from './types';import { Chapter02Station } from './components/Chapter02View';
import { EvoWorldMap } from './components/world/EvoWorldMap';
import { PublicShell, PublicNavigationTarget } from './components/public/PublicShell';
import { EvoPaymentSuccessView } from './components/commerce/EvoPaymentSuccessView';
import { executeToolById, executeTomoById, resolveCanonicalToolId } from './utils/evoToolRouter';
import { EvoLatencyCalculator } from './components/tools/EvoLatencyCalculator';
import { EVO_MASTER_TOOLS_CATALOG } from './data/evoToolsData';
import { EvoIntroExperience } from './components/world/EvoIntroExperience';
import { EvoArchiveEntrance } from './components/world/EvoArchiveEntrance';
import { EvoMagazineView } from './components/magazine/EvoMagazineView';
const Tomo02MagazineView = React.lazy(() => import('./components/tomo02/Tomo02MagazineView').then(m => ({ default: m.Tomo02MagazineView })));
const Tomo03MagazineView = React.lazy(() => import('./components/tomo03/Tomo03MagazineView').then(m => ({ default: m.Tomo03MagazineView })));
const Tomo04MagazineView = React.lazy(() => import('./components/tomo04/Tomo04MagazineView').then(m => ({ default: m.Tomo04MagazineView })));
const Tomo05MagazineView = React.lazy(() => import('./components/tomo05/Tomo05MagazineView').then(m => ({ default: m.Tomo05MagazineView })));
const Tomo06MagazineView = React.lazy(() => import('./components/tomo06/Tomo06MagazineView').then(m => ({ default: m.Tomo06MagazineView })));
const Tomo07MagazineView = React.lazy(() => import('./components/tomo07/Tomo07MagazineView').then(m => ({ default: m.Tomo07MagazineView })));
const Tomo08MagazineView = React.lazy(() => import('./components/tomo08/Tomo08MagazineView').then(m => ({ default: m.Tomo08MagazineView })));
const Tomo09MagazineView = React.lazy(() => import('./components/tomo09/Tomo09MagazineView').then(m => ({ default: m.Tomo09MagazineView })));
const Tomo10MagazineView = React.lazy(() => import('./components/tomo10/Tomo10MagazineView').then(m => ({ default: m.Tomo10MagazineView })));
const Tomo11MagazineView = React.lazy(() => import('./components/tomo11/Tomo11MagazineView').then(m => ({ default: m.Tomo11MagazineView })));
const Tomo12MagazineView = React.lazy(() => import('./components/tomo12/Tomo12MagazineView').then(m => ({ default: m.Tomo12MagazineView })));
const EvoBootLab = React.lazy(() => import('./components/tomo08/EvoBootLab').then(m => ({ default: m.EvoBootLab })));
const EvoMasterLabSuite = React.lazy(() => import('./components/world/labs/EvoMasterLabSuite').then(m => ({ default: m.EvoMasterLabSuite })));
const EvoWindowsMatrixLab = React.lazy(() => import('./components/world/labs/windowsMatrix/EvoWindowsMatrixLab').then(m => ({ default: m.EvoWindowsMatrixLab })));
const EvoWindowsXRayLab = React.lazy(() => import('./components/world/labs/windowsMatrix/EvoWindowsXRayLab').then(m => ({ default: m.EvoWindowsXRayLab })));
const EvoLabCore = React.lazy(() => import('./components/evoLabCore/EvoLabCore').then(m => ({ default: m.EvoLabCore })));
const EvoEducationExperience = React.lazy(() => import('./components/education/EvoEducationExperience').then(m => ({ default: m.EvoEducationExperience })));
const EvoBsodRepairView = React.lazy(() => import('./components/tools/EvoBsodRepairView').then(m => ({ default: m.EvoBsodRepairView })));
const EvoWindowsErrorAnalyzerView = React.lazy(() => import('./components/tools/EvoWindowsErrorAnalyzerView').then(m => ({ default: m.EvoWindowsErrorAnalyzerView })));
const EvoFrametimeAnalyzer = React.lazy(() => import('./components/tools/EvoFrametimeAnalyzer').then(m => ({ default: m.EvoFrametimeAnalyzer })));
const EvoBottleneckSimulatorView = React.lazy(() => import('./components/tools/EvoBottleneckSimulatorView').then(m => ({ default: m.EvoBottleneckSimulatorView })));
import { MachineAdapter } from './components/evoLabCore/services/machineAdapter';
import { hasAgentPhysicalIdentity } from './evoLab/physicalIdentity';
import {
  EVO_HARDWARE_PASSPORT_UPDATED_EVENT,
  HardwarePassportUpdateDetail,
  loadPhysicalHardwarePassport,
  loadPreferredHardwarePassport,
  migrateLegacyHardwareRecords,
  sanitizeHardwarePassport,
} from './services/hardwareRecordStorage';
import { ForensicBenchTarget } from './components/common/EvoTomoDossierModal';
import { EvoHardwareDiscoveryModal } from './components/evoLabCore/components/EvoHardwareDiscoveryModal';
import { CatalogCoverageDashboard } from './components/evoLabCore/components/CatalogCoverageDashboard';
import { EvoTelemetryIntegrityModal } from './components/evoLabCore/components/EvoTelemetryIntegrityModal';
import { TelemetryIntegrityService, LiveScanIntegrityResult } from './components/evoLabCore/services/telemetryIntegrityService';
import { EvoCaseRepository } from './components/evoLabCore/services/caseRepository';
import { EvoCase } from './components/evoLabCore/types';
import { EvoTomo01FinalExam } from './components/tomo01/EvoTomo01FinalExam';
import { EvoTomo01CompletionScreen } from './components/tomo01/EvoTomo01CompletionScreen';
import { CheckCircle2, X, History, ArrowLeft } from 'lucide-react';
import { useEvoAuth } from './auth/EvoAuthProvider';
import { EvoAuthModal } from './components/auth/EvoAuthModal';
import { useEvoAccess, EvoAccessProvider } from './auth/EvoAccessContext';
import { EvoDataProvider } from './evoDataCore';
import { EvoContentGate } from './components/common/EvoContentGate';
import { EvoOperatingContextBar } from './components/common/EvoOperatingContextBar';
import { EvoDigitalTwinViewerModal } from './components/common/EvoDigitalTwinViewerModal';
import {
  TutorEvoProvider,
  useTutorEvo,
} from './components/tutor/TutorEvoContext';
import { TutorEvoDrawer } from './components/tutor/TutorEvoDrawer';
import { TutorOnboardingModal } from './components/tutor/TutorOnboardingModal';
import {
  isChapter01Complete,
  isChapter02Complete,
  isChapter03Complete,
  isChapter04Complete,
  isChapter05Complete,
  isChapter06Complete,
  isChapter07Complete,
  areAllTomo01ChaptersComplete,
  isTomo01ExamPassed,
} from './utils/tomo01Progress';

// Safe LocalStorage Helper for sandboxed iframe compatibility
const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // ignore
    }
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // ignore
    }
  },
};

import {
  getTomeNumberFromTarget,
  resolveTomeViewOrDossier,
  ResolvedTomeTarget,
} from './utils/evoTomeTargetRouter';

export { getTomeNumberFromTarget, resolveTomeViewOrDossier };
export type { ResolvedTomeTarget };

function operationalSurfaceForRoute(currentView: string, activeLabPanel?: string, scenario?: string): string | null {
  if (currentView === 'learning') return 'education-workspace';
  if (currentView === 'world-map') return 'campus';
  if (currentView === 'boot-lab') return 'boot-lab';
  if (currentView === 'lab-core') return 'lab-core';
  if (currentView === 'windows-matrix-lab') return scenario === 'services' ? 'windows-services' : 'windows-matrix';
  if (currentView === 'windows-xray-lab') return scenario === 'services' ? 'windows-services' : 'windows-xray';
  if (currentView === 'hotswap-lab') {
    return activeLabPanel === 'telemetry' || activeLabPanel === 'gaming' ? 'hotswap-telemetry'
      : activeLabPanel === 'sandbox' ? 'hotswap-sandbox'
      : activeLabPanel === 'software' ? 'hotswap-software' : 'hotswap-hardware';
  }
  if (/^chapter-0[1-7]$/.test(currentView)) return 'chapter-workstations';
  if (/^tomo-(05|06|07|09|10)$/.test(currentView)) return `framework-${currentView.slice(-2)}`;
  if (currentView === 'tomo-03') return 'tomo03-workbench';
  if (['bsod-repair-view', 'windows-error-analyzer-view', 'bottleneck-simulator-view'].includes(currentView)) return 'windows-matrix';
  return null;
}

import { useOptionalEvoLearning } from './education/EvoLearningContext';
const TOMO01_JOURNEY_LAST_ACTIVITY_ID = 'transition:tomo-02';

function AppContent({
  initialPendingTarget,
  onClearPendingTarget,
  onReturnToPublic,
  onNavigateToPlans,
}: {
  initialPendingTarget?: PublicNavigationTarget | null;
  onClearPendingTarget?: () => void;
  onReturnToPublic?: () => void;
  onNavigateToPlans?: () => void;
}) {
  const { updateLocation, saveCurrentLocationHistory } = useTutorEvo();
  const { canAccess, openUpgradeModal, isFreeUser } = useEvoAccess();
  const learning = useOptionalEvoLearning();
  const isEditorialPrintMode = (() => { const q = new URLSearchParams(window.location.search); return q.get('print') === 'true' || q.get('pdf') === 'true' || q.get('mode') === 'magazine'; })();

  useEffect(() => {
    if (initialPendingTarget) {
      setIsIntroActive(false);
      try {
        localStorage.setItem('evo_academia_intro_dismissed', 'true');
      } catch {}
      if (initialPendingTarget.type === 'PRACTICE_LAB') {
        setCampusSection('laboratorios');
        setCurrentView('world-map');
        setInitialPracticeLabId(initialPendingTarget.labId);
      } else if (initialPendingTarget.type === 'TOME') {
        const tomoNum = getTomeNumberFromTarget(initialPendingTarget);
        if (tomoNum) {
          handleNavigateTomo(tomoNum);
        } else {
          const rawDisplay =
            'tomeNumber' in initialPendingTarget
              ? String(initialPendingTarget.tomeNumber)
              : 'desconocido';
          setActiveNotice(`Error: El Tomo solicitado "${rawDisplay}" no es válido.`);
        }
      } else if (initialPendingTarget.type === 'BOOT_LAB') {
        handleNavigateBootLab();
      } else if (initialPendingTarget.type === 'HOTSWAP') {
        if (isFreeUser) {
          openUpgradeModal('Laboratorio Hot-Swap de Hardware');
          setCurrentView('world-map');
          setCampusSection('laboratorios');
        } else {
          setCurrentView('hotswap-lab');
          const sp = (initialPendingTarget as any).subPanel;
          if (sp && ['sandbox', 'gaming', 'architecture', 'hardware', 'software', 'telemetry', 'matrix', 'all'].includes(sp)) {
            setActiveLabPanel(sp);
          } else {
            setActiveLabPanel('hardware');
          }
        }
      } else if (initialPendingTarget.type === 'WINDOWS_MATRIX') {
        if (isFreeUser) {
          openUpgradeModal('Laboratorio Windows Matrix & Kernel NT');
          setCurrentView('world-map');
          setCampusSection('laboratorios');
        } else {
          setMatrixInitialScenario((initialPendingTarget as any).scenario);
          setCurrentView('windows-matrix-lab');
        }
      } else if (initialPendingTarget.type === 'WINDOWS_XRAY') {
        if (isFreeUser) {
          openUpgradeModal('Laboratorio Windows X-Ray Kernel');
          setCurrentView('world-map');
          setCampusSection('laboratorios');
        } else {
          setMatrixInitialScenario((initialPendingTarget as any).scenario || 'xray');
          setCurrentView('windows-xray-lab');
        }
      } else if (initialPendingTarget.type === 'CAMPUS_ZONE') {
        const zId = (initialPendingTarget as any).zoneId || 'zona-1';
        setActiveZoneId(zId);
        setCampusSection('diagnosticar');
        setCurrentView('world-map');
      } else if (initialPendingTarget.type === 'LAB_CORE') {
        if (isFreeUser) {
          openUpgradeModal('EVO Lab Core');
          setCurrentView('world-map');
          setCampusSection('laboratorios');
        } else {
          setCurrentView('lab-core');
          const ph = (initialPendingTarget as any).phase;
          if (ph) setLabCorePhase(ph);
          const ms = (initialPendingTarget as any).mission;
          if (ms) setActiveLabMission(ms);
        }
      } else if (initialPendingTarget.type === 'TOOL') {
        const toolId = resolveCanonicalToolId((initialPendingTarget as any).toolId) || '';
        const freeTools = ['med-latency-calc', 'diag-autodetect-pc', 'diag-bottleneck-calc', 'diag-bsod-decoder'];
        if (isFreeUser && !freeTools.includes(toolId)) {
          openUpgradeModal('Herramienta Técnica Premium');
          setCurrentView('world-map');
          setCampusSection('herramientas');
        } else {
          executeToolById(toolId, {
            setCurrentView,
            setCampusSection,
            setActiveLabPanel,
            setActiveLabMission,
            setLabCorePhase,
            setMatrixInitialScenario,
            setShowDiscoveryModal,
            setShowCoverageDashboard,
            setShowIntegrityModal,
            openDossierModal: (tId) => setDossierModalTomoId(tId),
            openDigitalTwin,
            openLatencyCalculator,
            openFrametimeAnalyzer: () => setCurrentView('frametime-analyzer-view'),
          });
        }
      } else if (initialPendingTarget.type === 'APP_SECTION') {
        if (initialPendingTarget.section === 'magazine') {
          setCurrentView('magazine');
        } else {
          setCurrentView('world-map');
          setCampusSection(initialPendingTarget.section as typeof campusSection);
        }
      } else if (initialPendingTarget.type === 'APP_HOME') {
        setCurrentView('world-map');
        setCampusSection('campus');
      }
      onClearPendingTarget?.();
    }
  }, [initialPendingTarget, isFreeUser]);
  const [currentView, setCurrentView] = useState<
    | 'magazine'
    | 'tomo-02'
    | 'tomo-03'
    | 'tomo-04'
    | 'tomo-05'
    | 'tomo-06'
    | 'tomo-07'
    | 'tomo-08'
    | 'tomo-09'
    | 'tomo-10'
    | 'tomo-11'
    | 'tomo-12'
    | 'boot-lab'
    | 'world-map'
    | 'learning'
    | 'archivo'
    | 'cover'
    | 'index'
    | 'chapter-01'
    | 'chapter-02'
    | 'chapter-03'
    | 'chapter-04'
    | 'chapter-05'
    | 'chapter-06'
    | 'chapter-07'
    | 'hotswap-lab'
    | 'windows-matrix-lab'
    | 'windows-xray-lab'
    | 'lab-core'
    | 'tomo01-quiz'
    | 'tomo01-completion'
    | 'bsod-repair-view'
    | 'windows-error-analyzer-view'
    | 'bottleneck-simulator-view'
    | 'frametime-analyzer-view'
  >(() => {
    if (initialPendingTarget) {
      if (initialPendingTarget.type === 'APP_SECTION' && initialPendingTarget.section === 'magazine') return 'magazine';
      if (initialPendingTarget.type === 'TOME') {
        const tomoNum = getTomeNumberFromTarget(initialPendingTarget);
        if (tomoNum) {
          const resolved = resolveTomeViewOrDossier(tomoNum);
          if (resolved && resolved.kind === 'reader') {
            return resolved.view;
          }
        }
        return 'world-map';
      }
      if (initialPendingTarget.type === 'BOOT_LAB') return 'boot-lab';
      if (initialPendingTarget.type === 'HOTSWAP') return 'hotswap-lab';
      if (initialPendingTarget.type === 'WINDOWS_MATRIX') return 'windows-matrix-lab';
      if (initialPendingTarget.type === 'WINDOWS_XRAY') return 'windows-xray-lab';
      if (initialPendingTarget.type === 'LAB_CORE') return 'lab-core';
    }
    try {
      const url = new URL(window.location.href);
      const vol = url.searchParams.get('volume');
      const viewParam = url.searchParams.get('view');
      if (viewParam === 'learning' || viewParam === 'education') return 'learning';
      if (viewParam === 'hotswap') return 'hotswap-lab';
      if (viewParam === 'matrix') return 'windows-matrix-lab';
      if (viewParam === 'xray' || viewParam === 'windows-xray' || viewParam === 'windows-xray-lab') return 'windows-xray-lab';
      if (viewParam === 'core' || viewParam === 'lab-core') return 'lab-core';
      if (vol === '02' || vol === '2') return 'tomo-02';
      if (vol === '03' || vol === '3') return 'tomo-03';
      if (vol === '04' || vol === '4') return 'tomo-04';
      if (vol === '05' || vol === '5') return 'tomo-05';
      if (vol === '06' || vol === '6') return 'tomo-06';
      if (vol === '07' || vol === '7') return 'tomo-07';
      if (vol === '08' || vol === '8') return 'tomo-08';
      if (vol === '09' || vol === '9') return 'tomo-09';
      if (vol === '10') return 'tomo-10';
      if (vol === '11') return 'tomo-11';
      if (vol === '12') return 'tomo-12';
      if (viewParam === 'boot' || viewParam === 'boot-lab') return 'boot-lab';
      if (viewParam === 'index') return 'index';
      if (viewParam === 'world' || viewParam === 'map') return 'world-map';
      if (viewParam === 'chapter-01') return 'chapter-01';
      if (viewParam === 'bsod' || viewParam === 'bsod-repair-view') return 'bsod-repair-view';
      if (viewParam === 'windows-errors' || viewParam === 'windows-error-analyzer-view') return 'windows-error-analyzer-view';
      if (viewParam === 'bottleneck' || viewParam === 'bottleneck-simulator-view') return 'bottleneck-simulator-view';
      if (viewParam === 'frametime-analyzer-view' || viewParam === 'frametimes') return 'frametime-analyzer-view';
      if (
        url.searchParams.get('print') === 'true' ||
        url.searchParams.get('mode') === 'magazine' ||
        url.searchParams.get('pdf') === 'true'
      ) {
        if (vol === '02' || vol === '2') return 'tomo-02';
        if (vol === '03' || vol === '3') return 'tomo-03';
        if (vol === '04' || vol === '4') return 'tomo-04';
        if (vol === '05' || vol === '5') return 'tomo-05';
        if (vol === '06' || vol === '6') return 'tomo-06';
        if (vol === '07' || vol === '7') return 'tomo-07';
        if (vol === '08' || vol === '8') return 'tomo-08';
        if (vol === '09' || vol === '9') return 'tomo-09';
        if (vol === '10') return 'tomo-10';
        if (vol === '11') return 'tomo-11';
        if (vol === '12') return 'tomo-12';
        return 'magazine';
      }
    } catch {
      // ignore
    }
    return 'world-map';
  });

  const [isCommandCenterOpen, setIsCommandCenterOpen] = useState(false);
  const [initialPracticeLabId, setInitialPracticeLabId] = useState<string | undefined>(undefined);
  const [editorialChapterTarget, setEditorialChapterTarget] = useState<{ tomeId: string; chapterId: string } | null>(null);

  // Sub-panel & Lab states
  const [activeZoneId, setActiveZoneId] = useState<string | undefined>(undefined);
  const [activeLabPanel, setActiveLabPanel] = useState<'sandbox' | 'gaming' | 'architecture' | 'hardware' | 'software' | 'telemetry' | 'matrix' | 'all'>('sandbox');
  const [activeLabMission, setActiveLabMission] = useState<'IDLE' | 'REPAIR' | 'TEST' | 'BOTTLENECK' | 'OPTIMIZE' | 'UPGRADE'>('IDLE');
  const [labCorePhase, setLabCorePhase] = useState<'SELECT_PC' | 'BUILD_PC' | 'LAB_ACTIVE'>('SELECT_PC');
  const [matrixInitialScenario, setMatrixInitialScenario] = useState<string | undefined>(undefined);

  // Modals state
  const [showDiscoveryModal, setShowDiscoveryModal] = useState<boolean>(false);
  const [showCoverageDashboard, setShowCoverageDashboard] = useState<boolean>(false);
  const [showIntegrityModal, setShowIntegrityModal] = useState<boolean>(false);
  const [showDigitalTwinModal, setShowDigitalTwinModal] = useState<boolean>(false);
  const [showRoutedLatencyCalculator, setShowRoutedLatencyCalculator] = useState<boolean>(false);
  const openLatencyCalculator = useCallback(() => setShowRoutedLatencyCalculator(true), []);
  const openDigitalTwin = useCallback(() => setShowDigitalTwinModal(true), []);
  useEffect(() => {
    window.addEventListener('evo_open_digital_twin', openDigitalTwin);
    window.addEventListener('evo_open_latency_calc', openLatencyCalculator);
    return () => {
      window.removeEventListener('evo_open_digital_twin', openDigitalTwin);
      window.removeEventListener('evo_open_latency_calc', openLatencyCalculator);
    };
  }, [openDigitalTwin, openLatencyCalculator]);
  const [isScanningIntegrity, setIsScanningIntegrity] = useState<boolean>(false);
  const [liveScanResult, setLiveScanResult] = useState<LiveScanIntegrityResult | null>(null);
  const [showCaseHistoryModal, setShowCaseHistoryModal] = useState<boolean>(false);
  const [caseHistoryList, setCaseHistoryList] = useState<EvoCase[]>([]);
  const [dossierModalTomoId, setDossierModalTomoId] = useState<string | null>(() => {
    if (initialPendingTarget && initialPendingTarget.type === 'TOME') {
      const tomoNum = getTomeNumberFromTarget(initialPendingTarget);
      if (tomoNum) {
        const resolved = resolveTomeViewOrDossier(tomoNum);
        if (resolved && resolved.kind === 'dossier') {
          return resolved.dossierId;
        }
      }
    }
    return null;
  });

  const [campusSection, setCampusSection] = useState<
    'campus' | 'escuela' | 'biblioteca' | 'laboratorios' | 'diagnosticar' | 'progreso' | 'herramientas' | 'como-usar' | 'planes'
  >(() => {
    try {
      const url = new URL(window.location.href);
      const viewParam = url.searchParams.get('view');
      if (viewParam === 'planes' || viewParam === 'pricing' || viewParam === 'precios') return 'planes';
      if (viewParam === 'como-usar' || viewParam === 'como-funciona' || viewParam === 'how-to-use') return 'como-usar';
      if (viewParam === 'escuela' || viewParam === 'aprender') return 'escuela';
      if (viewParam === 'laboratorios' || viewParam === 'practicar') return 'laboratorios';
      if (viewParam === 'diagnosticar' || viewParam === 'analizar') return 'diagnosticar';
      if (viewParam === 'herramientas' || viewParam === 'tools') return 'herramientas';
      if (viewParam === 'progreso' || viewParam === 'mievo') return 'progreso';
    } catch {
      // ignore
    }
    return 'campus';
  });

  // Global Navigation History Stack
  const [historyStack, setHistoryStack] = useState<{
    view: string;
    campusSection: 'campus' | 'escuela' | 'biblioteca' | 'laboratorios' | 'diagnosticar' | 'progreso' | 'herramientas' | 'como-usar' | 'planes';
    activeLabPanel?: string;
    activeLabMission?: string;
    labCorePhase?: string;
    matrixInitialScenario?: string;
  }[]>([]);
  const isNavigatingBackRef = useRef(false);
  const prevLocationRef = useRef<{
    view: string;
    campusSection: 'campus' | 'escuela' | 'biblioteca' | 'laboratorios' | 'diagnosticar' | 'progreso' | 'herramientas' | 'como-usar' | 'planes';
    activeLabPanel?: string;
    activeLabMission?: string;
    labCorePhase?: string;
    matrixInitialScenario?: string;
  }>({
    view: currentView,
    campusSection,
    activeLabPanel,
    activeLabMission,
    labCorePhase,
    matrixInitialScenario,
  });
  const subViewBackHandlerRef = useRef<(() => boolean) | null>(null);
  const [hasWorldMapSubView, setHasWorldMapSubView] = useState(false);

  useEffect(() => {
    if (isNavigatingBackRef.current) {
      isNavigatingBackRef.current = false;
      prevLocationRef.current = {
        view: currentView,
        campusSection,
        activeLabPanel,
        activeLabMission,
        labCorePhase,
        matrixInitialScenario,
      };
      return;
    }
    const prev = prevLocationRef.current;
    if (prev.view !== currentView || prev.campusSection !== campusSection) {
      setHistoryStack((stack) => [...stack, prev].slice(-50));
      prevLocationRef.current = {
        view: currentView,
        campusSection,
        activeLabPanel,
        activeLabMission,
        labCorePhase,
        matrixInitialScenario,
      };
    } else {
      prevLocationRef.current = {
        view: currentView,
        campusSection,
        activeLabPanel,
        activeLabMission,
        labCorePhase,
        matrixInitialScenario,
      };
    }
  }, [currentView, campusSection, activeLabPanel, activeLabMission, labCorePhase, matrixInitialScenario]);

  const isAtHome = currentView === 'world-map' && campusSection === 'campus' && !hasWorldMapSubView;
  const showBackButton = !isAtHome;
  const operationalSurfaceId = operationalSurfaceForRoute(currentView, activeLabPanel, matrixInitialScenario);

  const handleGlobalBack = () => {
    if (showDigitalTwinModal) { setShowDigitalTwinModal(false); return; }
    if (showRoutedLatencyCalculator) { setShowRoutedLatencyCalculator(false); return; }
    setEditorialChapterTarget(null);
    setActiveZoneId(undefined);
    // 1. If in world-map and a sub-view/modal is open, close that first
    if (subViewBackHandlerRef.current) {
      const handled = subViewBackHandlerRef.current();
      if (handled) return;
    }

    // 2. If there is history, pop previous location
    if (historyStack.length > 0) {
      const nextStack = [...historyStack];
      const prev = nextStack.pop()!;
      setHistoryStack(nextStack);
      const isDifferent = prev.view !== currentView || prev.campusSection !== campusSection;
      if (isDifferent) {
        isNavigatingBackRef.current = true;
      }
      setCurrentView(prev.view as any);
      setCampusSection(prev.campusSection as any);
      if (prev.activeLabPanel) setActiveLabPanel(prev.activeLabPanel as any);
      if (prev.activeLabMission) setActiveLabMission(prev.activeLabMission as any);
      if (prev.labCorePhase) setLabCorePhase(prev.labCorePhase as any);
      if (prev.matrixInitialScenario) setMatrixInitialScenario(prev.matrixInitialScenario);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 3. Fallback: return to INICIO
    const isDifferent = currentView !== 'world-map' || campusSection !== 'campus';
    if (isDifferent) {
      isNavigatingBackRef.current = true;
    }
    setCurrentView('world-map');
    setCampusSection('campus');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [deepLinkDest, setDeepLinkDest] = useState<{ view: any; volume?: string | null } | null>(() => {
    try {
      const url = new URL(window.location.href);
      const vol = url.searchParams.get('volume');
      const viewParam = url.searchParams.get('view');
      if (viewParam || vol) {
        let viewToSave: any = 'world-map';
        if (viewParam === 'hotswap') viewToSave = 'hotswap-lab';
        else if (viewParam === 'matrix') viewToSave = 'windows-matrix-lab';
        else if (viewParam === 'core' || viewParam === 'lab-core') viewToSave = 'lab-core';
        else if (viewParam === 'boot' || viewParam === 'boot-lab') viewToSave = 'boot-lab';
        else if (viewParam === 'index') viewToSave = 'index';
        else if (viewParam === 'world' || viewParam === 'map') viewToSave = 'world-map';
        else if (viewParam === 'chapter-01') viewToSave = 'chapter-01';
        
        if (vol === '02') viewToSave = 'tomo-02';
        else if (vol === '03') viewToSave = 'tomo-03';
        else if (vol === '04') viewToSave = 'tomo-04';
        else if (vol === '08') viewToSave = 'tomo-08';
        
        return { view: viewToSave, volume: vol };
      }
    } catch {}
    return null;
  });

  const [isIntroActive, setIsIntroActive] = useState<boolean>(() => {
    if (initialPendingTarget) {
      try {
        localStorage.setItem('evo_academia_intro_dismissed', 'true');
      } catch {}
      return false;
    }
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('intro') === 'true') {
        return true;
      }
      if (
        url.searchParams.get('volume') ||
        url.searchParams.get('view') ||
        url.searchParams.get('mode') ||
        url.searchParams.get('pdf') ||
        url.searchParams.get('print') === 'true'
      ) {
        return false;
      }
      const dismissed = localStorage.getItem('evo_academia_intro_dismissed') === 'true';
      return !dismissed;
    } catch {
      return true;
    }
  });
  const [activeProfile, setActiveProfile] = useState<EvoNarrativeProfile>('investigador');
  const [activeNotice, setActiveNotice] = useState<string | null>(() => {
    if (initialPendingTarget && initialPendingTarget.type === 'TOME') {
      const tomoNum = getTomeNumberFromTarget(initialPendingTarget);
      if (!tomoNum) {
        const rawDisplay =
          'tomeNumber' in initialPendingTarget
            ? String(initialPendingTarget.tomeNumber)
            : 'desconocido';
        return `Error: El Tomo solicitado "${rawDisplay}" no es válido.`;
      }
    }
    return null;
  });
  const [userPassport, setUserPassport] = useState<UserHardwarePassport | null>(() => {
    migrateLegacyHardwareRecords();
    try {
      const active = MachineAdapter.loadExistingMachine();
      if (hasAgentPhysicalIdentity(active)) {
        const physical = sanitizeHardwarePassport(MachineAdapter.toHardwarePassport(active), 'PHYSICAL_AGENT');
        if (physical) return physical;
      }
      return loadPreferredHardwarePassport();
    } catch { return loadPreferredHardwarePassport(); }
  });

  useEffect(() => {
    const handlePassportUpdated = (event: Event) => {
      const detail = (event as CustomEvent<HardwarePassportUpdateDetail>).detail;
      if (!detail?.passport) return;
      setUserPassport(current => {
        if (detail.origin === 'USER_RECORD') {
          const imported = sanitizeHardwarePassport(detail.passport, 'USER_RECORD');
          return loadPhysicalHardwarePassport() ?? imported;
        }
        return sanitizeHardwarePassport(detail.passport, 'PHYSICAL_AGENT') ?? loadPreferredHardwarePassport();
      });
    };
    window.addEventListener(EVO_HARDWARE_PASSPORT_UPDATED_EVENT, handlePassportUpdated);
    return () => window.removeEventListener(EVO_HARDWARE_PASSPORT_UPDATED_EVENT, handlePassportUpdated);
  }, []);

  // Load saved profile & handle URL query parameters for direct PDF printing / magazine mode
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const vol = url.searchParams.get('volume');
      const viewParam = url.searchParams.get('view');
      const hasDeepLink = Boolean(
        vol ||
        viewParam ||
        url.searchParams.get('print') === 'true' ||
        url.searchParams.get('mode') === 'magazine' ||
        url.searchParams.get('pdf') === 'true'
      );
      const playIntro = !hasDeepLink && localStorage.getItem('evo_academia_intro_dismissed') !== 'true';
      const playExplicitIntro = url.searchParams.get('intro') === 'true';

      if (playExplicitIntro) {
        setIsIntroActive(true);
      } else if (hasDeepLink) {
        setIsIntroActive(false);
      }

      if (viewParam === 'hotswap') {
        setCurrentView('hotswap-lab');
      } else if (viewParam === 'matrix') {
        setCurrentView('windows-matrix-lab');
      } else if (viewParam === 'core' || viewParam === 'lab-core') {
        setCurrentView('lab-core');
      } else if (vol === '02') {
        setCurrentView('tomo-02');
        if (playIntro) setIsIntroActive(true);
      } else if (vol === '03') {
        setCurrentView('tomo-03');
        if (playIntro) setIsIntroActive(true);
      } else if (vol === '04') {
        setCurrentView('tomo-04');
        if (playIntro) setIsIntroActive(true);
      } else if (vol === '08') {
        setCurrentView('tomo-08');
        if (playIntro) setIsIntroActive(true);
      } else if (viewParam === 'boot' || viewParam === 'boot-lab') {
        setCurrentView('boot-lab');
        if (playIntro) setIsIntroActive(true);
      } else if (
        url.searchParams.get('print') === 'true' ||
        url.searchParams.get('mode') === 'magazine' ||
        url.searchParams.get('pdf') === 'true'
      ) {
        if (vol === '02') {
          setCurrentView('tomo-02');
        } else if (vol === '03') {
          setCurrentView('tomo-03');
        } else if (vol === '04') {
          setCurrentView('tomo-04');
        } else if (vol === '08') {
          setCurrentView('tomo-08');
        } else {
          setCurrentView('magazine');
        }
        setIsIntroActive(false);
      }
    } catch {
      // ignore
    }

    try {
      const savedProfile = localStorage.getItem('evo_narrative_profile') as EvoNarrativeProfile | null;
      if (savedProfile) {
        setActiveProfile(savedProfile);
      }
    } catch {
      // ignore
    }
  }, []);

  // Sync Tutor Location with currentView
  useEffect(() => {
    switch (currentView) {
      case 'world-map': {
        const campusCopy = {
          campus: {
            academySection: 'CAMPUS EVO', activityTitle: 'Centro de operaciones', activityType: 'mundo' as const,
            whatIs: 'Tu centro de tareas para conectar teoría, banco, instrumental y evidencias.',
            whatFor: 'Elegir qué querés aprender o comprobar sin perder la máquina activa ni tu progreso.',
            currentAction: 'Elegí una de las cuatro intenciones o usá “Iniciar misión” para continuar el Tomo 01.',
            whatToLookFor: 'El contexto operativo distingue CONTEXTO FÍSICO de ESCENARIO SIMULADO y declara la semilla activa.',
            whyItMatters: 'Una misma pregunta técnica necesita teoría, práctica y evidencia con alcance explícito.',
            nextStep: 'Comenzá o retomá el capítulo indicado en Tu primera misión.',
          },
          escuela: {
            academySection: 'TOMOS EVO LABS', activityTitle: 'Biblioteca técnica', activityType: 'lectura' as const,
            whatIs: 'La colección de 12 tomos y el acceso al ciclo curricular integrado.',
            whatFor: 'Estudiar una disciplina por capas y enlazar cada tema con su práctica.',
            currentAction: 'Abrí la ficha de un tomo o entrá al ciclo integrado de EVO Education.',
            whatToLookFor: 'Nivel, capítulos, laboratorio asociado y disponibilidad real de cada experiencia.',
            whyItMatters: 'Comprender el modelo antes de intervenir evita diagnósticos por prueba y error.',
            nextStep: 'Elegí un capítulo y avanzá por Entender, Profundizar y Practicar.',
          },
          laboratorios: {
            academySection: 'LABORATORIOS', activityTitle: 'Catálogo de estaciones', activityType: 'laboratorio' as const,
            whatIs: 'Bancos guiados, simuladores y casos organizados por tomo y propósito.',
            whatFor: 'Contrastar una hipótesis en un entorno controlado y guardar evidencia reproducible.',
            currentAction: 'Filtrá las estaciones y abrí una marcada como DISPONIBLE.',
            whatToLookFor: 'Objetivo, variable controlada, origen SIMULATED y evidencia esperada.',
            whyItMatters: 'Una simulación sirve para aprender causalidad, pero no reemplaza sensores físicos.',
            nextStep: 'Seguí Misión → Sistema → Baseline → Hipótesis → Experimento → Medición.',
          },
          diagnosticar: {
            academySection: 'ANALIZAR MI PC', activityTitle: 'Diagnóstico con procedencia', activityType: 'diagnostico' as const,
            whatIs: 'El espacio para registrar inventario, observar fuentes disponibles y generar informes.',
            whatFor: 'Trabajar sobre tu equipo sin rellenar datos faltantes ni confundir reporte con medición.',
            currentAction: 'Conectá EVO Local Agent o importá un reporte PowerShell como USER_RECORD.',
            whatToLookFor: 'SYSTEM_REPORTED, PHYSICAL_AGENT, BROWSER_REPORTED, USER_RECORD y UNKNOWN.',
            whyItMatters: 'La procedencia determina qué conclusiones son válidas y cuáles todavía no.',
            nextStep: 'Detectá tu equipo y revisá qué campos quedaron UNKNOWN antes de diagnosticar.',
          },
          herramientas: {
            academySection: 'HERRAMIENTAS EVO', activityTitle: 'Instrumental técnico', activityType: 'practica' as const,
            whatIs: 'Utilidades de cálculo, inspección, diagnóstico guiado y documentación.',
            whatFor: 'Responder una pregunta concreta con entradas y alcance declarados.',
            currentAction: 'Buscá por tarea o síntoma y abrí la ficha de la herramienta adecuada.',
            whatToLookFor: 'Qué hace, qué no hace, procedencia y tipo de salida.',
            whyItMatters: 'El instrumento correcto evita convertir una estimación en una falsa certeza.',
            nextStep: 'Revisá entradas y límites antes de ejecutar la herramienta.',
          },
          progreso: {
            academySection: 'MI EVO', activityTitle: 'Progreso y evidencias', activityType: 'comprobacion' as const,
            whatIs: 'Tu historial local de capítulos, exámenes, prácticas y competencias.',
            whatFor: 'Distinguir estudio declarado, comprensión comprobada, simulación y validación física.',
            currentAction: 'Revisá tu próxima mejor acción y las evidencias ya registradas.',
            whatToLookFor: 'Qué competencias tienen evidencia suficiente y cuáles todavía no.',
            whyItMatters: 'El avance útil se demuestra con artefactos, no solo con porcentajes.',
            nextStep: 'Ejecutá la próxima acción sugerida o abrí tu expediente técnico.',
          },
        };
        const sectionKey = campusSection === 'biblioteca' ? 'escuela' : campusSection === 'mievo' ? 'progreso' : campusSection;
        const copy = campusCopy[sectionKey as keyof typeof campusCopy] || {
          ...campusCopy.campus,
          academySection: campusSection === 'planes' ? 'PLANES EVO' : campusSection === 'como-usar' ? 'CÓMO USAR EVO' : 'CAMPUS EVO',
          currentAction: campusSection === 'planes' ? 'Compará modalidades y revisá el resumen antes de elegir.' : 'Seguí el recorrido del método y elegí tu primera tarea.',
        };
        updateLocation({ tomoNumber: undefined, tomoTitle: 'EVO LABS', chapterTitle: undefined, ...copy });
        saveCurrentLocationHistory(`world-map:${campusSection}`, undefined, copy.academySection);
        break;
      }
      case 'cover':
        updateLocation({
          academySection: 'TOMOS EVO LABS',
          tomoNumber: '01',
          tomoTitle: 'CONOCÉ TU PC',
          chapterTitle: 'Portada',
          activityTitle: 'Tomo Interactivo',
          activityType: 'lectura',
          whatIs: 'Tomo 01: Conocé tu PC. El punto de partida de la formación.',
          whatFor: 'Aprender a identificar la arquitectura de tu máquina, procesador, memoria y métricas reales.',
          currentAction: 'Seleccioná un capítulo para comenzar o abrí el Magazine para lectura completa.',
          whatToLookFor: 'Los 7 capítulos progresivos y el Examen Final al completar el recorrido.',
          whyItMatters: 'Es la base obligatoria antes de diagnosticar fallas o reparar hardware.',
          nextStep: 'Comenzá por el Capítulo 01: ¿Qué PC tenés realmente?.',
        });
        saveCurrentLocationHistory('cover', '01', 'Portada');
        break;
      case 'index':
        updateLocation({
          academySection: 'TOMOS EVO LABS',
          tomoNumber: '01',
          tomoTitle: 'CONOCÉ TU PC',
          chapterTitle: 'Índice de Capítulos',
          activityTitle: 'Tomo Interactivo',
          activityType: 'lectura',
          whatIs: 'Tomo 01: Conocé tu PC. El punto de partida de la formación.',
          whatFor: 'Aprender a identificar la arquitectura de tu máquina, procesador, memoria y métricas reales.',
          currentAction: 'Seleccioná un capítulo para comenzar o abrí el Magazine para lectura completa.',
          whatToLookFor: 'Los 7 capítulos progresivos y el Examen Final al completar el recorrido.',
          whyItMatters: 'Es la base obligatoria antes de diagnosticar fallas o reparar hardware.',
          nextStep: 'Comenzá por el Capítulo 01: ¿Qué PC tenés realmente?.',
        });
        saveCurrentLocationHistory('index', '01', 'Índice de Capítulos');
        break;
      case 'chapter-01':
      case 'chapter-02':
      case 'chapter-03':
      case 'chapter-04':
      case 'chapter-05':
      case 'chapter-06':
      case 'chapter-07': {
        const chNum = currentView.replace('chapter-', '');
        updateLocation({
          academySection: 'TOMOS EVO LABS',
          tomoNumber: '01',
          tomoTitle: 'CONOCÉ TU PC',
          chapterTitle: `Capítulo ${chNum}`,
          activityTitle: 'Módulo Activo',
          activityType: 'practica',
          whatIs: `Capítulo ${chNum} del Tomo 01: aprendizaje guiado con teoría, prácticas y comprobaciones.`,
          whatFor: 'Dominar la materia del capítulo y generar evidencia pericial para desbloquear el siguiente.',
          currentAction: 'Leé el contenido, interactuá con las estaciones y completá la comprobación final.',
          whatToLookFor: 'Los bloques didácticos, las definiciones de conceptos y las métricas en tiempo real.',
          whyItMatters: 'Cada capítulo completado afianza tu pasaporte técnico y te prepara para el Examen Final.',
          nextStep: 'Completá la actividad para marcar el capítulo como completado.',
        });
        saveCurrentLocationHistory(currentView, '01', `Capítulo ${chNum}`);
        break;
      }
      case 'tomo01-quiz':
        updateLocation({
          academySection: 'EXAMEN FINAL INTERACTIVO',
          tomoNumber: '01',
          tomoTitle: 'CONOCÉ TU PC',
          chapterTitle: 'Examen clásico · historial no acreditativo V2',
          activityTitle: '15 preguntas · edición clásica',
          activityType: 'examen',
          whatIs: 'Evaluación histórica del lector clásico, conservada para práctica y consulta.',
          whatFor: 'Repasar hardware, telemetría y diagnóstico. No reemplaza el examen Academy V2 ni desbloquea Tomo 02.',
          currentAction: 'Podés practicar aquí; para acreditar Tomo 01 abrí Academy y su gate de examen v2.',
          whatToLookFor: 'Academy V2 usa 18 de 45 ítems estratificados A–I, seed, replay y corte ≥80% con alcance COMPREHENSION_ONLY.',
          whyItMatters: 'Separar práctica clásica de acreditación V2 evita presentar un flag o banco retirado como prueba vigente.',
          nextStep: 'Volvé a EVO Academy · Tomo 01 para continuar el recorrido y sus gates verificables.',
        });
        saveCurrentLocationHistory('tomo01-quiz', '01', 'Examen Final Tomo 01');
        break;
      case 'tomo-02':
        updateLocation({
          academySection: 'TOMOS EVO LABS',
          tomoNumber: '02',
          tomoTitle: 'LA BIBLIA NEGRA DE WINDOWS',
          activityTitle: 'Ficha del Tomo',
          activityType: 'lectura',
          whatIs: 'Tomo 02: La Biblia Negra de Windows. El lado oscuro del sistema operativo.',
          whatFor: 'Comprender el kernel, registros, telemetría, servicios ocultos y auditoría de Windows.',
          currentAction: 'Ingresá a la Biblia Virtual del Tomo 02 y explorá sus 40 sectores, del 00 al 39.',
          whyItMatters: 'Dominar Windows a nivel pericial te permite detectar cuellos de botella y fallas invisibles.',
          nextStep: 'Accedé al Laboratorio Virtual Guiado de Windows (Matrix Lab).',
        });
        saveCurrentLocationHistory('tomo-02', '02', 'La Biblia Negra de Windows');
        break;
      case 'tomo-03':
        updateLocation({
          academySection: 'TOMOS EVO LABS',
          tomoNumber: '03',
          tomoTitle: 'REPARACIÓN DE PC',
          activityTitle: 'Sistema Virtual Guiado',
          activityType: 'diagnostico',
          whatIs: 'Tomo 03: Reparación de PC. Diagnóstico metódico y resolución de averías.',
          whatFor: 'Aislar fallas de encendido, cuelgues, memorias defectuosas y fuentes de alimentación.',
          currentAction: 'Explorá los casos de taller, leé los procedimientos o rendí el Examen Final.',
          whyItMatters: 'Evita el cambio de piezas a ciegas aplicando el método de descarte pericial.',
          nextStep: 'Comprobá tu teoría en el Examen Final del Tomo 03.',
        });
        saveCurrentLocationHistory('tomo-03', '03', 'Reparación de PC');
        break;
      case 'tomo-04':
        updateLocation({
          academySection: 'TOMOS EVO LABS',
          tomoNumber: '04',
          tomoTitle: 'REPARACIÓN DE NOTEBOOKS',
          activityTitle: 'Sistema Virtual Guiado',
          activityType: 'diagnostico',
          whatIs: 'Tomo 04: Reparación de Notebooks. Diagnóstico de arquitecturas portátiles y circuitos de potencia.',
          whatFor: 'Comprender cargadores, chips EC/KBC, líneas de standby de 3.3V/5V y secuencias de encendido.',
          currentAction: 'Analizá los esquemáticos y casos de fallas en placas de notebooks.',
          whyItMatters: 'Las notebooks tienen arquitecturas compactas y fuentes conmutadas complejas.',
          nextStep: 'Rendí el Examen Final del Tomo 04.',
        });
        saveCurrentLocationHistory('tomo-04', '04', 'Reparación de Notebooks');
        break;
      case 'tomo-08':
      case 'boot-lab':
        updateLocation({
          academySection: 'LABORATORIOS EVO',
          tomoNumber: '08',
          tomoTitle: 'ARRANQUE Y DIAGNÓSTICO',
          activityTitle: 'Laboratorio de Arranque y Fallas Guiado',
          activityType: 'laboratorio',
          whatIs: 'Laboratorio del Tomo 08: Del botón POWER al escritorio de Windows paso a paso.',
          whatFor: 'Aprender la secuencia de señales de hardware, POST, inicialización UEFI y carga del kernel.',
          currentAction: 'Provocá fallas en cada etapa de arranque y observá la telemetría y códigos de error.',
          whyItMatters: 'Comprender el arranque te permite aislar en qué segundo exacto muere una máquina.',
          nextStep: 'Rendí el Examen Final del Tomo 08 para validar tus conocimientos.',
        });
        saveCurrentLocationHistory(currentView, '08', 'Laboratorio de Arranque');
        break;
      case 'hotswap-lab':
        updateLocation({
          academySection: 'LABORATORIOS EVO',
          tomoNumber: '01',
          tomoTitle: 'CONOCÉ TU PC',
          activityTitle: 'Laboratorio Virtual de Identidad y Hardware',
          activityType: 'laboratorio',
          whatIs: 'El banco interactivo de hardware del Tomo 01.',
          whatFor: 'Intercambiar CPUs, GPUs, RAMs y discos para observar en tiempo real cuellos de botella y telemetría.',
          currentAction: 'Cambiá componentes, ejecutá simulaciones de carga y analizá el frametime.',
          whyItMatters: 'Permite experimentar sin riesgo de quemar silicio real.',
          nextStep: 'Comprobá el impacto de las configuraciones en el rendimiento general.',
        });
        saveCurrentLocationHistory('hotswap-lab', '01', 'Laboratorio de Identidad y Hardware');
        break;
      case 'windows-matrix-lab':
        updateLocation({
          academySection: 'LABORATORIOS EVO',
          tomoNumber: '02',
          tomoTitle: 'LA BIBLIA NEGRA DE WINDOWS',
          activityTitle: 'Laboratorio Virtual Guiado de Windows',
          activityType: 'laboratorio',
          whatIs: 'Laboratorio de auditoría de Windows del Tomo 02.',
          whatFor: 'Inspeccionar procesos, servicios, registros y telemetría en escenarios controlados.',
          currentAction: 'Elegí un escenario de diagnóstico e investigá las anomalías de sistema.',
          whyItMatters: 'Te capacita para resolver problemas avanzados de sistema operativo.',
          nextStep: 'Validá los hallazgos periciales con los comandos recomendados.',
        });
        saveCurrentLocationHistory('windows-matrix-lab', '02', 'Matrix Lab Windows');
        break;
      case 'lab-core':
        updateLocation({
          academySection: 'EVO LAB CORE',
          activityTitle: 'Banco Machine First',
          activityType: 'diagnostico',
          whatIs: 'Banco de arquitectura y diagnóstico que exige una Machine activa antes de habilitar misiones.',
          whatFor: 'Armar, comparar y evaluar configuraciones físicas importadas o virtuales declaradas.',
          currentAction: 'Importá inventario con EVO Local Agent, creá una PC virtual o elegí una Machine guardada.',
          whatToLookFor: 'Procedencia de cada componente y campos UNKNOWN antes de iniciar una misión.',
          whyItMatters: 'Sin una máquina definida no hay baseline ni conclusión técnica reproducible.',
          nextStep: 'Definí la PC, revisá su inventario y elegí una misión del banco.',
        });
        saveCurrentLocationHistory('lab-core', undefined, 'Taller Multitomo');
        break;
      case 'magazine':
        updateLocation({
          academySection: 'MAGAZINE A4',
          tomoNumber: '01',
          tomoTitle: 'CONOCÉ TU PC',
          activityTitle: 'Edición Editorial Descargable',
          activityType: 'lectura',
          whatIs: 'Revista técnica editorial oficial del Tomo 01 en formato A4 de alta calidad.',
          whatFor: 'Lectura pausada, comprensión profunda y descarga para tu biblioteca offline.',
          currentAction: 'Navegá las páginas con las flechas, usá el índice o descargá el archivo.',
          whyItMatters: 'Leer y entender es el primer paso indispensable del Método EVO.',
          nextStep: 'Pasá al Tomo Interactivo para realizar las prácticas guiadas.',
        });
        saveCurrentLocationHistory('magazine', '01', 'Magazine Editorial A4');
        break;
      default:
        break;
    }
  }, [currentView, campusSection, updateLocation, saveCurrentLocationHistory]);

  // Navigation target station for Chapter 02
  const [c02TargetStation, setC02TargetStation] = useState<Chapter02Station | undefined>(undefined);

  // Locked chapter modal state
  const [lockedRequirements, setLockedRequirements] = useState<ChapterRequirementInfo | null>(null);
  const [isLockedModalOpen, setIsLockedModalOpen] = useState(false);

  // Celebration modal state
  const [celebrationData, setCelebrationData] = useState<{
    completedNumber: string;
    completedTitle: string;
    unlockedNumber: string;
    unlockedTitle: string;
  } | null>(null);

  // Refresh chapters function
  const computeChaptersList = (): ChapterItem[] => {
    try {
      // Classic flags are reading history only. They never unlock Academy, exams or Tomo 02.
      const classicCompletion: Record<string, boolean> = {
        '01': isChapter01Complete(), '02': isChapter02Complete(), '03': isChapter03Complete(),
        '04': isChapter04Complete(), '05': isChapter05Complete(), '06': isChapter06Complete(), '07': isChapter07Complete(),
      };

      return TOMO_01_CHAPTERS.map((c) => ({
        ...c, status: classicCompletion[c.number] ? ('COMPLETADO' as const) : ('DISPONIBLE' as const),
      }));
    } catch {
      return TOMO_01_CHAPTERS;
    }
  };

  const [chaptersList, setChaptersList] = useState<ChapterItem[]>(computeChaptersList);

  useEffect(() => {
    const handleStorage = () => {
      setChaptersList(computeChaptersList());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const isChapter02Unlocked = chaptersList.find((c) => c.number === '02')?.status !== 'BLOQUEADO';

  const handleOpenEdition = () => {
    setCurrentView('index');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChapter01 = () => {
    setCurrentView('chapter-01');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChapter02 = () => {
    setC02TargetStation(undefined);
    setCurrentView('chapter-02');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChapter03 = () => {
    if (isFreeUser) {
      openUpgradeModal('Tomo 01 · Capítulo 03: CUANDO LOS FPS MIENTEN');
      return;
    }
    setCurrentView('chapter-03');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChapter04 = () => {
    if (isFreeUser) {
      openUpgradeModal('Tomo 01 · Capítulo 04: ENCONTRÁ EL LÍMITE');
      return;
    }
    setCurrentView('chapter-04');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChapter05 = () => {
    if (isFreeUser) {
      openUpgradeModal('Tomo 01 · Capítulo 05: PRIMERA INTERVENCIÓN');
      return;
    }
    setCurrentView('chapter-05');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChapter06 = () => {
    if (isFreeUser) {
      openUpgradeModal('Tomo 01 · Capítulo 06: TALLER DE DIAGNÓSTICO EVO');
      return;
    }
    setCurrentView('chapter-06');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChapter07 = () => {
    if (isFreeUser) {
      openUpgradeModal('Tomo 01 · Capítulo 07: LABORATORIO FINAL');
      return;
    }
    setCurrentView('chapter-07');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToIndex = () => {
    if (historyStack.at(-1)?.view === 'world-map' && historyStack.at(-1)?.campusSection === 'laboratorios') {
      handleGlobalBack();
      return;
    }
    setChaptersList(computeChaptersList());
    setCurrentView('index');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectLockedChapter = (chapter: ChapterItem) => {
    const req = getChapterRequirements(chapter.number, chaptersList);
    setLockedRequirements(req);
    setIsLockedModalOpen(true);
  };

  const handleGoToMissing = (targetChapterNumber: string, targetStationOrSection?: string) => {
    setIsLockedModalOpen(false);

    if (targetChapterNumber === '01') {
      setCurrentView('chapter-01');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (targetChapterNumber === '02') {
      if (targetStationOrSection) {
        setC02TargetStation(targetStationOrSection as Chapter02Station);
      }
      setCurrentView('chapter-02');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (targetChapterNumber === '03') {
      setCurrentView('chapter-03');
      if (targetStationOrSection) {
        setTimeout(() => {
          const el = document.getElementById(targetStationOrSection);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    if (targetChapterNumber === '04') {
      setCurrentView('chapter-04');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (targetChapterNumber === '05') {
      setCurrentView('chapter-05');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (targetChapterNumber === '06') {
      setCurrentView('chapter-06');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (targetChapterNumber === '07') {
      setCurrentView('chapter-07');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setCurrentView('index');
  };

  const handleChapterCompleted = () => {
    try {
      localStorage.setItem('evo_c02_unlocked', 'true');
    } catch {
      // ignore
    }

    setChaptersList(computeChaptersList());

    setCelebrationData({
      completedNumber: '01',
      completedTitle: 'CONOCÉ TU PC',
      unlockedNumber: '02',
      unlockedTitle: 'CÓMO TRABAJAN JUNTOS',
    });

    setActiveNotice(
      '¡Capítulo 01 completado! Lectura registrada en el historial editorial. El Capítulo 02 está disponible; la acreditación se verifica por separado en Academy.'
    );
  };

  const handleChapter02Completed = () => {
    try {
      localStorage.setItem('evo_c02_status', 'completed');
    } catch {
      // ignore
    }

    setChaptersList(computeChaptersList());

    setCelebrationData({
      completedNumber: '02',
      completedTitle: 'CÓMO TRABAJAN JUNTOS',
      unlockedNumber: '03',
      unlockedTitle: 'CUANDO LOS FPS MIENTEN',
    });

    setActiveNotice(
      '¡Capítulo 02 completado! Mapa de Flujo conservado como artefacto editorial. El Capítulo 03 está disponible para lectura; no emite dominio Academy.'
    );
  };

  const handleChapter03Completed = () => {
    try {
      localStorage.setItem('evo_c03_status', 'completed');
      localStorage.setItem('evo_c04_unlocked', 'true');
    } catch {
      // ignore
    }

    setChaptersList(computeChaptersList());

    setCelebrationData({
      completedNumber: '03',
      completedTitle: 'CUANDO LOS FPS MIENTEN',
      unlockedNumber: '04',
      unlockedTitle: 'ENCONTRÁ EL LÍMITE',
    });

    setActiveNotice(
      '¡Capítulo 03 completado! Perfil de Fluidez conservado como historial. Continuá con el Capítulo 04 o contrastá el criterio en Academy.'
    );
  };

  const handleChapter04Completed = () => {
    try {
      localStorage.setItem('evo_c04_status', 'completed');
      localStorage.setItem('evo_c05_unlocked', 'true');
    } catch {
      // ignore
    }

    setChaptersList(computeChaptersList());

    setCelebrationData({
      completedNumber: '04',
      completedTitle: 'ENCONTRÁ EL LÍMITE',
      unlockedNumber: '05',
      unlockedTitle: 'WINDOWS TAMBIÉN ES HARDWARE EN MOVIMIENTO',
    });

    setActiveNotice(
      '¡Capítulo 04 completado! Matriz conservada como artefacto editorial; el Capítulo 05 ya está disponible para lectura.'
    );
  };

  const handleChapter05Completed = () => {
    try {
      localStorage.setItem('evo_c05_status', 'completed');
      localStorage.setItem('evo_c06_unlocked', 'true');
    } catch {
      // ignore
    }

    setChaptersList(computeChaptersList());

    setCelebrationData({
      completedNumber: '05',
      completedTitle: 'WINDOWS TAMBIÉN ES HARDWARE EN MOVIMIENTO',
      unlockedNumber: '06',
      unlockedTitle: 'TALLER EVO // DIAGNÓSTICO EN PROFUNDIDAD',
    });

    setActiveNotice(
      '¡Capítulo 05 completado! Se han consolidado tus Artefactos de Optimización Controlada.'
    );
  };

  const handleChapter06Completed = () => {
    try {
      localStorage.setItem('evo_c06_status', 'completed');
      localStorage.setItem('evo_c07_unlocked', 'true');
    } catch {
      // ignore
    }

    setChaptersList(computeChaptersList());

    setCelebrationData({
      completedNumber: '06',
      completedTitle: 'TALLER EVO // ENCONTRÁ LA FALLA',
      unlockedNumber: '07',
      unlockedTitle: 'LABORATORIO FINAL // OPTIMIZACIÓN A/B',
    });

    setActiveNotice(
      '¡Capítulo 06 completado! Expediente clásico conservado. El Capítulo 07 está disponible como lectura; el cierre formal exige Academy V2.'
    );
  };

  const handleChapter07Completed = () => {
    try {
      localStorage.setItem('evo_c07_status', 'completed');
      localStorage.setItem('evo_tome01_status', 'completed');
    } catch {
      // ignore
    }

    setChaptersList(computeChaptersList());

    setActiveNotice(
      '¡Capítulo 07 completado! Se ha generado tu Informe de Laboratorio EVO 001 en el historial clásico. El cierre acreditativo del Tomo 01 se recomputa en Academy V2.'
    );
  };

  const openAcademyGate = (activityId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'learning'); url.searchParams.set('tab', 'academy'); url.searchParams.set('activity', activityId);
    url.searchParams.delete('volume'); url.searchParams.delete('node'); url.searchParams.delete('competency');
    window.history.pushState({}, '', url); setCurrentView('learning'); window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const handleStartFinalExam = () => {
    if (isFreeUser) {
      openUpgradeModal('Examen Integral V2 y constancia local de comprensión // Tomo 01');
      return;
    }
    if (!learning || learning.tomo01Progress.activities['tomo-01']?.locked) {
      setActiveNotice('El examen se abre desde Academy después de 18 lecciones completas (estudio + check + aplicación) y 9 bancos paramétricos PASSED.');
      openAcademyGate('tomo-01'); return;
    }
    setCurrentView('tomo01-quiz'); window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCompletionScreen = () => {
    setCurrentView('tomo01-completion');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteExam = (score: number, total: number) => {
    setChaptersList(computeChaptersList());
    const passed = total > 0 ? score / total >= 0.8 : false;
    if (passed) {
      try {
        localStorage.setItem('evo_labs_tomo_theory_verified_tomo-01', 'true');
        localStorage.setItem('evo_theory_verified_01', 'true');
      } catch {
        // ignore
      }
      setCelebrationData({
        completedNumber: 'TOMO 01',
        completedTitle: 'TOMO 01 // COMPRENSIÓN INTEGRAL V2',
        unlockedNumber: 'ACADEMY',
        unlockedTitle: 'PASAPORTE V2, CAPSTONE V2 Y COMPETENCIAS (SUJETOS A GATES)',
      });
      setActiveNotice(
        `Examen integral superado con ${score}/${total} (${Math.round((score / total) * 100)}%) · COMPREHENSION_ONLY. El cierre Academy exige además 18 lecciones completas, 9 bancos experimentales, Pasaporte V2, Capstone V2 y 12 competencias.`
      );
    }
  };

  const handleEnterZone = (zone: EvoLabZone) => {
    setActiveZoneId(zone.id);
    setCampusSection('diagnosticar');
    setCurrentView('world-map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenVolume = (volume: (typeof VOLUMES_COLLECTION)[0]) => {
    if (volume.id === 'tomo-01') {
      handleOpenEdition();
    } else {
      const tomoCleanNum = volume.id.replace('tomo-', '').padStart(2, '0');
      if (isFreeUser) {
        openUpgradeModal(`Tomo ${tomoCleanNum} // ${volume.title}`);
        setDossierModalTomoId(volume.id);
        return;
      }
      if (volume.id === 'tomo-02') {
        handleNavigateTomo02();
      } else if (volume.id === 'tomo-03') {
        setCurrentView('tomo-03');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (volume.id === 'tomo-04') {
        setCurrentView('tomo-04');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleWorldIntentionChange = useCallback((intention: any) => {
    setCampusSection(current => current === intention ? current : intention);
  }, []);

  const handleNavigateHome = () => {
    setEditorialChapterTarget(null);
    setActiveZoneId(undefined);
    setCampusSection('campus');
    setCurrentView('world-map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateCampusSection = (
    section: 'campus' | 'escuela' | 'biblioteca' | 'laboratorios' | 'diagnosticar' | 'progreso' | 'herramientas' | 'como-usar' | 'planes'
  ) => {
    setEditorialChapterTarget(null);
    if (section === 'planes') {
      if (onNavigateToPlans) {
        onNavigateToPlans();
        return;
      }
    }
    setActiveZoneId(undefined);
    setCampusSection(section);
    setCurrentView('world-map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateArchive = () => {
    setEditorialChapterTarget(null);
    setCurrentView('archivo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateTomo01 = () => {
    setEditorialChapterTarget(null);
    setCurrentView('cover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateTomo02 = () => {
    setEditorialChapterTarget(null);
    if (!learning?.tomo01Progress.tomo02Unlocked) {
      setActiveNotice('Tomo 02 requiere el handoff completo de Tomo 01 Academy V2. Los flags clásicos no lo desbloquean.');
      openAcademyGate(TOMO01_JOURNEY_LAST_ACTIVITY_ID); return;
    }
    setCurrentView('tomo-02'); window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateTomo03 = () => {
    setEditorialChapterTarget(null);
    setCurrentView('tomo-03');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateTomo04 = () => {
    setEditorialChapterTarget(null);
    setCurrentView('tomo-04');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExploreTomo01 = () => {
    setEditorialChapterTarget(null);
    setCurrentView('index');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeProfile = (newProfile: EvoNarrativeProfile) => {
    setActiveProfile(newProfile);
    try {
      localStorage.setItem('evo_narrative_profile', newProfile);
    } catch {
      // ignore
    }
  };

  const handleOpenLiveScanAudit = async () => {
    setIsScanningIntegrity(true);
    setShowIntegrityModal(true);
    try {
      const result = await TelemetryIntegrityService.scanAndValidateLiveEndpoint();
      setLiveScanResult(result);
    } catch (err) {
      console.error('[App] Error comparing telemetry against allowed components:', err);
    } finally {
      setIsScanningIntegrity(false);
    }
  };

  const handleOpenCaseHistory = () => {
    setCaseHistoryList(EvoCaseRepository.getAllCases());
    setShowCaseHistoryModal(true);
  };

  const handleNavigateHotSwapLab = (subPanel?: 'sandbox' | 'gaming' | 'architecture' | 'hardware' | 'software' | 'telemetry' | 'all') => {
    if (subPanel) {
      setActiveLabPanel(subPanel);
    }
    setCurrentView('hotswap-lab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateLabCore = (phase?: 'SELECT_PC' | 'BUILD_PC' | 'LAB_ACTIVE', mission?: 'IDLE' | 'REPAIR' | 'TEST' | 'BOTTLENECK' | 'OPTIMIZE' | 'UPGRADE') => {
    if (mission) setActiveLabMission(mission);
    if (phase) {
      setLabCorePhase(phase);
    }
    setCurrentView('lab-core');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const completedChaptersCount = chaptersList.filter((c) => c.status === 'COMPLETADO').length;

  const dossierSummary: Tome01DossierSummary = {
    passport: Boolean(loadPreferredHardwarePassport()),
    flowMap: localStorage.getItem('evo_c02_status') === 'completed',
    fluidezProfile: localStorage.getItem('evo_c03_status') === 'completed',
    limitMatrix: localStorage.getItem('evo_c04_status') === 'completed',
    activityMap: localStorage.getItem('evo_c05_status') === 'completed',
    optimizationLog: (() => {
      try {
        const rawCases = localStorage.getItem('evo_c06_cases');
        if (rawCases) {
          const parsed = JSON.parse(rawCases);
          return Array.isArray(parsed) && parsed.some((c: any) => c?.completed === true);
        }
        return false;
      } catch {
        return false;
      }
    })(),
    diagnosticCase:
      localStorage.getItem('evo_c07_status') === 'completed' ||
      Boolean(localStorage.getItem('evo_c07_report')),
    labReport:
      localStorage.getItem('evo_c07_status') === 'completed' ||
      Boolean(localStorage.getItem('evo_c07_report')),
    allCompleted: completedChaptersCount >= 7,
  };

  if (isIntroActive) {
    const handleIntroFinish = () => {
      setIsIntroActive(false);
      try {
        localStorage.setItem('evo_academia_intro_dismissed', 'true');
      } catch {
        // ignore
      }
      if (deepLinkDest) {
        setCurrentView(deepLinkDest.view);
        setDeepLinkDest(null);
      } else {
        setCampusSection('campus');
        setCurrentView('world-map');
      }
    };

    return (
      <EvoIntroExperience
        onEnterCampus={handleIntroFinish}
        onStartTomo01={() => {
          setIsIntroActive(false);
          try {
            localStorage.setItem('evo_academia_intro_dismissed', 'true');
          } catch {
            // ignore
          }
          handleNavigateTomo01();
        }}
        onSkipAndRemember={() => {
          try {
            localStorage.setItem('evo_academia_intro_dismissed', 'true');
          } catch {
            // ignore
          }
          handleIntroFinish();
        }}
        onComplete={handleIntroFinish}
        onSkip={handleIntroFinish}
      />
    );
  }

  const handleNavigateTomo = (tomo: string | any) => {
    setEditorialChapterTarget(null);
    const tId = typeof tomo === 'string' ? tomo : (tomo?.tomoNumber || tomo?.id || (typeof tomo === 'object' ? '' : String(tomo || '')));
    executeTomoById(tId, {
      setCurrentView,
      openDossierModal: (tId) => setDossierModalTomoId(tId),
    });
  };

  const handleOpenEducationTomo = (tomoId: string, chapterId?: string) => {
    const tome = tomoId.replace('tomo-', '').padStart(2, '0');
    if (tome === '01' && chapterId) {
      const chapter = chapterId.replace(/\D/g, '').padStart(2, '0');
      const handlers: Record<string, () => void> = { '01': handleStartChapter01, '02': handleStartChapter02, '03': handleStartChapter03, '04': handleStartChapter04, '05': handleStartChapter05, '06': handleStartChapter06, '07': handleStartChapter07 };
      (handlers[chapter] || handleStartChapter01)();
      return;
    }
    if (chapterId && /^(?:0[2-9]|1[0-2])$/.test(tome)) {
      setEditorialChapterTarget({ tomeId: tome, chapterId });
      setCurrentView(`tomo-${tome}` as typeof currentView);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    handleNavigateTomo(tome);
  };

  useEffect(() => {
    const openCommand = () => setIsCommandCenterOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setIsCommandCenterOpen(true);
      }
    };
    window.addEventListener('evo_open_command_center', openCommand);
    window.addEventListener('keydown', onKeyDown);
    return () => { window.removeEventListener('evo_open_command_center', openCommand); window.removeEventListener('keydown', onKeyDown); };
  }, []);

  useEffect(() => {
    const toolId = new URLSearchParams(window.location.search).get('tool');
    if (toolId && !initialPendingTarget) handleOpenLearningTool(toolId);
    // Deep-link intake runs once; subsequent navigation is owned by App history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeDomain = domainForView(currentView, campusSection, activeLabPanel);
  useEffect(() => {
    const viewLabel = currentView === 'world-map' ? `Campus · ${campusSection}` : currentView === 'learning' ? 'EVO Education' : activeDomain.label;
    document.title = `${viewLabel} | EVO LABS`;
  }, [currentView, campusSection, activeDomain.label]);

  const handleBackFromEditorial = () => {
    // Desapilar evita dejar el tomo detrás de Educación en el siguiente «Atrás».
    if (editorialChapterTarget) { handleGlobalBack(); return; }
    handleNavigateHome();
  };

  const handleOpenLearningTool = (requestedToolId: string) => {
    const toolId = resolveCanonicalToolId(requestedToolId) || requestedToolId;
    if (!canAccess({ type: 'tool', toolId }).allowed) {
      openUpgradeModal(`Herramienta técnica · ${toolId}`);
      return;
    }
    const opened = executeToolById(toolId, {
      setCurrentView,
      setCampusSection,
      setActiveLabPanel,
      setActiveLabMission,
      setLabCorePhase,
      setMatrixInitialScenario,
      setShowDiscoveryModal,
      setShowCoverageDashboard,
      setShowIntegrityModal,
      openDigitalTwin,
      openLatencyCalculator,
      openFrametimeAnalyzer: () => setCurrentView('frametime-analyzer-view'),
    });
    if (!opened) setActiveNotice(`Herramienta no disponible o ID no registrado: ${toolId}`);
  };

  const handleOpenLearningSurface = (surfaceId: string) => {
    const framework = /^framework-(\d{2})$/.exec(surfaceId);
    if (framework) { handleNavigateTomo(framework[1]); return; }
    if (surfaceId === 'digital-twin') { openDigitalTwin(); return; }
    if (surfaceId.startsWith('hotswap-')) {
      const panel = surfaceId === 'hotswap-telemetry' ? 'telemetry' : surfaceId === 'hotswap-software' ? 'software' : surfaceId === 'hotswap-sandbox' ? 'sandbox' : 'hardware';
      handleNavigateHotSwapLab(panel); return;
    }
    if (surfaceId === 'boot-lab') { handleNavigateBootLab(); return; }
    if (surfaceId === 'windows-services' || surfaceId === 'windows-matrix') { setMatrixInitialScenario(surfaceId === 'windows-services' ? 'services' : undefined); setCurrentView('windows-matrix-lab'); return; }
    if (surfaceId === 'windows-xray') { setMatrixInitialScenario(undefined); setCurrentView('windows-xray-lab'); return; }
    if (surfaceId === 'lab-core' || surfaceId === 'tool-builder') { handleNavigateLabCore('SELECT_PC'); return; }
    if (surfaceId === 'tool-latency') { openLatencyCalculator(); return; }
    if (surfaceId === 'tomo02-protocols' || surfaceId === 'tomo02-sectors' || surfaceId === 'embedded-sector01') { handleNavigateTomo02(); return; }
    if (surfaceId === 'tomo03-workbench') { handleNavigateTomo03(); return; }
    if (surfaceId === 'embedded-electronics') { handleNavigateTomo('11'); return; }
    if (surfaceId === 'embedded-game') { handleNavigateTomo('12'); return; }
    if (surfaceId === 'embedded-pcb') { handleNavigateHotSwapLab('hardware'); return; }
    if (surfaceId === 'embedded-live-bench') { handleNavigateHotSwapLab('telemetry'); return; }
    if (surfaceId === 'chapter-workstations') { handleStartChapter01(); return; }
    setInitialPracticeLabId(undefined); setCampusSection(surfaceId === 'observability' || surfaceId === 'tool-autodetect' ? 'diagnosticar' : 'laboratorios'); setCurrentView('world-map');
  };

  const handleNavigateTomo08 = () => {
    setEditorialChapterTarget(null);
    setCurrentView('tomo-08');
    try { window.scrollTo(0, 0); } catch {}
  };

  const handleNavigateBootLab = () => {
    setCurrentView('boot-lab');
    try { window.scrollTo(0, 0); } catch {}
  };

  const handleOpenForensicBench = (target: ForensicBenchTarget) => {
    if (isFreeUser) {
      openUpgradeModal(`Banco Forense de Laboratorio // ${target.moduleNumber || 'Simulación'}`);
      return;
    }
    if (target.labView === 'boot-lab') {
      setCurrentView('boot-lab');
      setActiveNotice(`Cargando Laboratorio de Arranque y Fallas: ${target.moduleNumber}`);
    } else if (target.labView === 'windows-matrix') {
      setMatrixInitialScenario(target.scenario);
      setCurrentView('windows-matrix-lab');
      setActiveNotice(`Cargando banco de pruebas de Kernel NT: ${target.moduleNumber} (${target.scenario || 'Diagnóstico'})`);
    } else if (target.labView === 'hotswap-lab') {
      setCurrentView('hotswap-lab');
      setActiveNotice(`Cargando Banco Hot-Swap de Hardware: ${target.moduleNumber} (${target.scenario || 'Diagnóstico'})`);
    } else {
      setCurrentView('hotswap-lab');
    }
  };

  return (
    <div data-evo-platform="app" data-evo-domain={activeDomain.id} style={domainCssVariables(activeDomain)} className="evo-app-root min-h-screen bg-[#07090e] evo-global-ambient-bg text-[#f4f4f5] flex flex-col selection:bg-amber-400 selection:text-black">
      <a href="#evo-main-content" className="evo-skip-link">Saltar al contenido principal</a>
      <div className="evo-route-announcer" role="status" aria-live="polite" aria-atomic="true">{activeDomain.label}</div>
      {/* Streamlined Clean Header with Upper Navigation Bar */}
      <Header
        currentView={currentView}
        campusSection={campusSection}
        showBackButton={showBackButton}
        onBack={handleGlobalBack}
        activeLabPanel={activeLabPanel}
        activeLabMission={activeLabMission}
        onNavigateHome={handleNavigateHome}
        onNavigateCampusSection={handleNavigateCampusSection}
        onNavigateArchive={handleNavigateArchive}
        onNavigateLearning={() => { setCurrentView('learning'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        onNavigateTomo01={handleNavigateTomo01}
        onNavigateTomo02={handleNavigateTomo02}
        onNavigateTomo03={handleNavigateTomo03}
        onNavigateTomo04={handleNavigateTomo04}
        onNavigateTomo05={() => handleNavigateTomo('05')}
        onNavigateTomo06={() => handleNavigateTomo('06')}
        onNavigateTomo08={handleNavigateTomo08}
        onNavigateTomo={handleNavigateTomo}
        onNavigateBootLab={handleNavigateBootLab}
        onNavigateMagazine={() => setCurrentView('magazine')}
        onNavigateHotSwapLab={handleNavigateHotSwapLab}
        onNavigateLabCore={handleNavigateLabCore}
        onNavigateWindowsMatrixLab={() => {
          setMatrixInitialScenario(undefined);
          setCurrentView('windows-matrix-lab');
        }}
        onOpenDiscoveryModal={() => setShowDiscoveryModal(true)}
        onOpenCoverageDashboard={() => setShowCoverageDashboard(true)}
        onOpenCaseHistory={handleOpenCaseHistory}
        onOpenLiveScanAudit={handleOpenLiveScanAudit}
        onOpenForensicBench={handleOpenForensicBench}
        activeProfile={activeProfile}
        onReplayIntro={() => setIsIntroActive(true)}
        onHardwareDetected={(passport) => setUserPassport(passport)}
        hasHardwarePassport={Boolean(userPassport)}
        onOpenCommand={() => setIsCommandCenterOpen(true)}
        dossierModalTomoId={dossierModalTomoId}
        onCloseDossierModal={() => setDossierModalTomoId(null)}
        onReturnToPublic={onReturnToPublic}
      />

      {operationalSurfaceId && (
        <EvoOperatingContextBar
          surfaceId={operationalSurfaceId}
          showTelemetry={['world-map', 'lab-core', 'windows-matrix-lab', 'windows-xray-lab', 'hotswap-lab'].includes(currentView)}
        />
      )}

      {/* Main Body Container */}
      <div className="flex-1 min-h-screen print:min-h-0 flex flex-col relative print:p-0 print:m-0">
        {/* Subtle Ambient Workspace Top Glow */}
        <div
          className="absolute top-0 left-0 right-0 h-[380px] pointer-events-none opacity-40 -z-10 print:hidden"
          style={{
            background:
              'radial-gradient(ellipse 80% 300px at 50% 0%, rgba(251, 191, 36, 0.05), transparent 70%)',
          }}
        />

        {/* Main View Render Stage */}
        <main id="evo-main-content" tabIndex={-1} className="flex-1 w-full print:p-0 print:m-0 print:min-h-0">
          <React.Suspense fallback={
            <div className="min-h-[70vh] flex flex-col items-center justify-center bg-[#090b11] text-amber-400 font-mono-tech text-xs uppercase tracking-widest gap-3.5">
              <div className="w-8 h-8 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
              <span>CARGANDO MÓDULO PERICIAL EVO...</span>
            </div>
          }>
          {currentView === 'magazine' && (
            <EvoMagazineView
              onBackToApp={handleNavigateTomo01}
              onBackToTomo01={handleNavigateTomo01}
              onOpenInteractive={handleExploreTomo01}
              onOpenLab={handleNavigateHotSwapLab}
            />
          )}

          {currentView === 'tomo-02' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 02 // La Biblia Negra de Windows"
                subtitle="La lectura integral de la Biblia Negra de Windows, arquitectura del Kernel NT y optimización de drivers requiere Plan Complete."
                requiredPlan="Tomo 02 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : !learning?.tomo01Progress.tomo02Unlocked && !isEditorialPrintMode ? (
              <div className="mx-auto max-w-2xl rounded-3xl border border-cyan-400/30 bg-[#0c1018] p-8 text-center" data-testid="tomo02-handoff-gate-denied"><h2 className="font-display text-2xl font-black text-white">Tomo 02 bloqueado hasta completar el handoff</h2><p className="mt-3 text-sm leading-6 text-zinc-300">Academy recomputa 18 lecciones completas, 9 bancos paramétricos, examen, Pasaporte, Capstone V2 y 12 competencias. El historial clásico no reemplaza esas puertas.</p><button type="button" onClick={() => openAcademyGate(TOMO01_JOURNEY_LAST_ACTIVITY_ID)} className="mt-5 rounded-xl bg-cyan-400 px-5 py-3 text-xs font-black text-zinc-950">REVISAR FRONTERA TOMO 01 → 02</button></div>
            ) : (
              <Tomo02MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '02' ? editorialChapterTarget.chapterId : undefined}
                onBackToApp={handleBackFromEditorial}
                onNavigateTomo={handleNavigateTomo}
                onOpenLab={() => {
                  setCurrentView('windows-matrix-lab');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )
          )}

          {currentView === 'tomo-03' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 03 // Reparación de PC"
                subtitle="El manual de reparación física de motherboard, VRM, fuentes ATX y osciloscopio requiere Plan Complete."
                requiredPlan="Tomo 03 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo03MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '03' ? editorialChapterTarget.chapterId : undefined}
                onBackToApp={handleBackFromEditorial}
                onNavigateTomo={handleNavigateTomo}
              />
            )
          )}

          {currentView === 'tomo-04' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 04 // Reparación de Notebooks"
                subtitle="La ingeniería inversa de esquemáticos boardview y microsoldadura de portátiles requiere Plan Complete."
                requiredPlan="Tomo 04 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo04MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '04' ? editorialChapterTarget.chapterId : undefined}
                onBackToApp={handleBackFromEditorial}
                onNavigateTomo={handleNavigateTomo}
              />
            )
          )}

          {currentView === 'tomo-05' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 05 // Redes y Tráfico"
                subtitle="El tratado de protocolos TCP/IP, Wireshark, switches y VLANs requiere Plan Complete."
                requiredPlan="Tomo 05 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo05MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '05' ? editorialChapterTarget.chapterId : undefined}
                subViewBackHandlerRef={subViewBackHandlerRef}
                onBack={handleBackFromEditorial}
              />
            )
          )}

          {currentView === 'tomo-06' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 06 // Ciberseguridad Defensiva"
                subtitle="El mapa táctico MITRE ATT&CK, hardening y contención de incidentes requiere Plan Complete."
                requiredPlan="Tomo 06 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo06MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '06' ? editorialChapterTarget.chapterId : undefined}
                subViewBackHandlerRef={subViewBackHandlerRef}
                onBack={handleBackFromEditorial}
              />
            )
          )}

          {currentView === 'tomo-07' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 07 // Optimización y Rendimiento"
                subtitle="La calibración de latencia de entrada, DPC/ISR y frametimes competitivos requiere Plan Complete."
                requiredPlan="Tomo 07 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo07MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '07' ? editorialChapterTarget.chapterId : undefined}
                subViewBackHandlerRef={subViewBackHandlerRef}
                onBack={handleBackFromEditorial}
              />
            )
          )}

          {currentView === 'tomo-08' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 08 // Arquitectura de Arranque y POST"
                subtitle="El desglose de los 35 estados de inicio, Power Good y BIOS/UEFI requiere Plan Complete."
                requiredPlan="Tomo 08 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo08MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '08' ? editorialChapterTarget.chapterId : undefined}
                onBackToApp={handleBackFromEditorial}
                onNavigateTomo={handleNavigateTomo}
                onOpenLab={handleNavigateBootLab}
              />
            )
          )}

          {currentView === 'tomo-09' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 09 // Ingeniería de Código y Software"
                subtitle="La optimización de compiladores y arquitectura de bajo nivel requiere Plan Complete."
                requiredPlan="Tomo 09 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo09MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '09' ? editorialChapterTarget.chapterId : undefined}
                subViewBackHandlerRef={subViewBackHandlerRef}
                onBack={handleBackFromEditorial}
              />
            )
          )}

          {currentView === 'tomo-10' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 10 // Sistemas de Inteligencia Artificial"
                subtitle="La infraestructura de hardware para entrenamiento y aceleración por GPU requiere Plan Complete."
                requiredPlan="Tomo 10 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo10MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '10' ? editorialChapterTarget.chapterId : undefined}
                subViewBackHandlerRef={subViewBackHandlerRef}
                onBack={handleBackFromEditorial}
              />
            )
          )}

          {currentView === 'tomo-11' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 11 // Electrónica Aplicada a la Informática"
                subtitle="La física del electrón, semiconductores, VRMs y diagnóstico pericial de placas madre requieren Plan Complete."
                requiredPlan="Tomo 11 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo11MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '11' ? editorialChapterTarget.chapterId : undefined}
                onBack={handleBackFromEditorial}
              />
            )
          )}

          {currentView === 'tomo-12' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 12 // Ingeniería y Creación de Videojuegos // EVO Game Forge"
                subtitle="La arquitectura de motores lúdicos, game loop desacoplado, físicas vectoriales y shaders requieren Plan Complete."
                requiredPlan="Tomo 12 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <Tomo12MagazineView
                initialChapterId={editorialChapterTarget?.tomeId === '12' ? editorialChapterTarget.chapterId : undefined}
                onBack={handleBackFromEditorial}
              />
            )
          )}

          {currentView === 'boot-lab' && (
            isFreeUser ? (
              <EvoContentGate
                title="Laboratorio de Arranque y POST (Tomo 08)"
                subtitle="El laboratorio interactivo de 35 estados de encendido y multímetro virtual requiere Plan Complete."
                requiredPlan="Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6">
                <EvoBootLab
                  onClose={handleNavigateHome}
                  onOpenTomo08={handleNavigateTomo08}
                />
              </div>
            )
          )}

          {currentView === 'lab-core' && (
            isFreeUser ? (
              <EvoContentGate
                title="EVO Lab Core // Entorno de Pruebas"
                subtitle="El simulador de estabilidad, arquitecto de hardware y banco de estrés requiere Plan Complete."
                requiredPlan="Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <EvoLabCore
                initialPhase={labCorePhase}
                initialMission={activeLabMission}
                onNavigateToTomo={handleNavigateTomo}
                onOpenGlobalAutoDetectModal={() => {
                  const event = new CustomEvent('evo_open_autodetect');
                  window.dispatchEvent(event);
                }}
                onExitToWorld={handleNavigateHome}
              />
            )
          )}

          {currentView === 'windows-matrix-lab' && (
            isFreeUser ? (
              <EvoContentGate
                title="Laboratorio de Windows Matrix & Kernel NT"
                subtitle="La matriz de análisis de BSOD, latencias DPC/ISR y controladores requiere Plan Complete."
                requiredPlan="Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
                <EvoWindowsMatrixLab
                  initialScenario={matrixInitialScenario}
                  onNavigateToHardwareBench={() => {
                    setActiveLabPanel('hardware');
                    setCurrentView('hotswap-lab');
                  }}
                  onOpenTomo={handleNavigateTomo}
                />
              </div>
            )
          )}

          {currentView === 'windows-xray-lab' && (
            isFreeUser ? (
              <EvoContentGate
                title="Laboratorio de Windows X-Ray Kernel"
                subtitle="La inspección radiológica del kernel NT y subsistemas de Windows requiere Plan Complete."
                requiredPlan="Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
                <EvoWindowsXRayLab initialScenario={matrixInitialScenario} />
              </div>
            )
          )}

          {currentView === 'hotswap-lab' && (
            isFreeUser ? (
              <EvoContentGate
                title="Banco de Hardware Hot-Swap"
                subtitle="El banco de componentes y simulación eléctrica de taller requiere Plan Complete."
                requiredPlan="Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleNavigateTomo01}
              />
            ) : (
              <EvoMasterLabSuite
                initialPanel={activeLabPanel}
                onNavigateTomo={handleNavigateTomo}
                onNavigateHome={handleNavigateHome}
                passport={userPassport}
              />
            )
          )}

          {currentView === 'learning' && (
            <EvoEducationExperience
              onOpenLab={(labId) => { setInitialPracticeLabId(labId); setCampusSection('laboratorios'); setCurrentView('world-map'); }}
              onOpenTomo={handleOpenEducationTomo}
              onOpenSurface={handleOpenLearningSurface}
              onOpenTool={handleOpenLearningTool}
        onOpenPracticeLab={labId => { setInitialPracticeLabId(labId); setCampusSection('laboratorios'); setCurrentView('world-map'); }}
              onWorkspaceAction={(action) => {
                if (action === 'IMPORT_THIS_PC') { void handleOpenLiveScanAudit(); return; }
                if (action === 'BUILD') { handleNavigateLabCore('BUILD_PC'); return; }
                if (['REPAIR', 'TEST', 'BOTTLENECK', 'OPTIMIZE', 'UPGRADE'].includes(action)) handleNavigateLabCore('SELECT_PC', action as 'REPAIR' | 'TEST' | 'BOTTLENECK' | 'OPTIMIZE' | 'UPGRADE');
              }}
              onOpenEditorialArchive={handleNavigateArchive}
            />
          )}

          {currentView === 'world-map' && (
            <EvoWorldMap
              initialIntention={campusSection}
              onOpenLearning={() => setCurrentView('learning')}
              onOpenLatencyCalculator={openLatencyCalculator}
              initialPracticeLabId={initialPracticeLabId}
              onPracticeLabConsumed={() => setInitialPracticeLabId(undefined)}
              onNavigateWindowsXRayLab={(scenario) => {
                setMatrixInitialScenario(scenario);
                setCurrentView('windows-xray-lab');
              }}
              onNavigatePracticeChapter={(chapter) => {
                if (chapter === '02') {
                  setC02TargetStation('lab');
                  setCurrentView('chapter-02');
                } else if (chapter === '03') handleStartChapter03();
                else if (chapter === '04') handleStartChapter04();
                else if (chapter === '05') handleStartChapter05();
                else if (chapter === '06') handleStartChapter06();
                else handleStartChapter07();
              }}
              initialZoneId={activeZoneId}
              subViewBackHandlerRef={subViewBackHandlerRef}
              onSubViewStateChange={setHasWorldMapSubView}
              onIntentionChange={handleWorldIntentionChange}
              onOpenIntroPresentation={() => setIsIntroActive(true)}
              passport={userPassport}
              completedChaptersCount={completedChaptersCount}
              onEnterZone={handleEnterZone}
              activeProfile={activeProfile}
              onChangeProfile={handleChangeProfile}
              onOpenTomo={handleNavigateTomo}
              onNavigateToolView={(view) => setCurrentView(view as any)}
              onNavigateBootLab={handleNavigateBootLab}
              onNavigateHotSwapLab={handleNavigateHotSwapLab}
              onNavigateWindowsMatrixLab={(scenario) => {
                setMatrixInitialScenario(scenario);
                setCurrentView('windows-matrix-lab');
              }}
              onNavigateLabCore={handleNavigateLabCore}
              onOpenForensicBench={handleOpenForensicBench}
              onOpenDossier={(tomoId) => setDossierModalTomoId(tomoId)}
              onNavigateMagazine={() => setCurrentView('magazine')}
              onNavigateTomo01={handleNavigateTomo01}
              onGoToChapter={(ch) => {
                if (ch === '01') handleStartChapter01();
                else if (ch === '02') handleStartChapter02();
                else if (ch === '03') handleStartChapter03();
                else if (ch === '04') handleStartChapter04();
                else if (ch === '05') handleStartChapter05();
                else if (ch === '06') handleStartChapter06();
                else if (ch === '07') handleStartChapter07();
                else handleStartChapter01();
              }}
              onStartFinalExam={handleStartFinalExam}
              onOpenCompletionScreen={handleOpenCompletionScreen}
              onOpenCaseHistory={handleOpenCaseHistory}
              onHardwareDetected={(passport) => setUserPassport(passport)}
            />
          )}

          {currentView === 'archivo' && (
            <EvoArchiveEntrance
              dossierSummary={dossierSummary}
              onEnterTome01={handleExploreTomo01}
              onEnterMagazine={() => setCurrentView('magazine')}
              onEnterTome={handleNavigateTomo}
              onEnterBootLab={handleNavigateBootLab}
              onBackToMap={handleNavigateHome}
            />
          )}

          {currentView === 'cover' && (
            <div className="max-w-7xl w-full mx-auto px-6 sm:px-8 lg:px-12 py-6">
              <MagazineCover
                headlines={TOMO_01_HEADLINES}
                onOpenEdition={handleOpenEdition}
                onOpenA4Magazine={() => setCurrentView('magazine')}
                onBackToWorldMap={handleNavigateHome}
              />
            </div>
          )}

          {currentView === 'index' && (
            <div className="max-w-7xl w-full mx-auto px-6 sm:px-8 lg:px-12">
              <EditorialIndex
                chapters={chaptersList}
                outcomes={TOMO_01_OUTCOMES}
                onBackToCover={handleNavigateTomo01}
                onOpenA4Magazine={() => setCurrentView('magazine')}
                onOpenLab={handleNavigateHotSwapLab}
                onBackToWorldMap={handleNavigateHome}
                onStartResearch={handleStartChapter01}
                onStartChapter02={handleStartChapter02}
                onStartChapter03={handleStartChapter03}
                onStartChapter04={handleStartChapter04}
                onStartChapter05={handleStartChapter05}
                onStartChapter06={handleStartChapter06}
                onStartChapter07={handleStartChapter07}
                onSelectLockedChapter={handleSelectLockedChapter}
                onStartFinalExam={handleStartFinalExam}
                onOpenCompletionScreen={handleOpenCompletionScreen}
              />
            </div>
          )}

          {currentView === 'chapter-01' && (
            <Chapter01View
              onBackToIndex={handleBackToIndex}
              onChapterCompleted={handleChapterCompleted}
              isChapter02Unlocked={!!isChapter02Unlocked}
              onStartChapter02={handleStartChapter02}
            />
          )}

          {currentView === 'chapter-02' && (
            <Chapter02View
              onBackToIndex={handleBackToIndex}
              onChapterCompleted={handleChapter02Completed}
              initialStation={c02TargetStation}
              onOpenChapter01={handleStartChapter01}
              onOpenChapter03={handleStartChapter03}
            />
          )}

          {currentView === 'chapter-03' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 01 · Capítulo 03: CUANDO LOS FPS MIENTEN"
                subtitle="El análisis de frametimes, percentiles 1% / 0.1% Low y telemetría de micro-stuttering requiere el Tomo 01 o Plan Complete."
                requiredPlan="Tomo 01 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleBackToIndex}
              />
            ) : (
              <Chapter03View
                onBackToIndex={handleBackToIndex}
                onOpenChapter02={handleStartChapter02}
                onOpenChapter04={handleStartChapter04}
                onChapterCompleted={handleChapter03Completed}
              />
            )
          )}

          {currentView === 'chapter-04' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 01 · Capítulo 04: ENCONTRÁ EL LÍMITE"
                subtitle="La matriz de saturación y diagnóstico de componentes limitantes requiere el Tomo 01 o Plan Complete."
                requiredPlan="Tomo 01 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleBackToIndex}
              />
            ) : (
              <Chapter04View
                onBackToIndex={handleBackToIndex}
                onOpenChapter03={handleStartChapter03}
                onOpenChapter05={handleStartChapter05}
                onChapterCompleted={handleChapter04Completed}
              />
            )
          )}

          {currentView === 'chapter-05' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 01 · Capítulo 05: PRIMERA INTERVENCIÓN"
                subtitle="La optimización guiada de 8 estaciones y ajustes de latencia requiere el Tomo 01 o Plan Complete."
                requiredPlan="Tomo 01 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleBackToIndex}
              />
            ) : (
              <Chapter05View
                onBackToIndex={handleBackToIndex}
                onOpenChapter04={handleStartChapter04}
                onOpenChapter06={handleStartChapter06}
                onChapterCompleted={handleChapter05Completed}
              />
            )
          )}

          {currentView === 'chapter-06' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 01 · Capítulo 06: TALLER DE DIAGNÓSTICO EVO"
                subtitle="El taller de descarte deductivo y formulación de hipótesis periciales requiere el Tomo 01 o Plan Complete."
                requiredPlan="Tomo 01 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleBackToIndex}
              />
            ) : (
              <Chapter06View
                onBackToIndex={handleBackToIndex}
                onOpenChapter05={handleStartChapter05}
                onOpenChapter07={handleStartChapter07}
                onChapterCompleted={handleChapter06Completed}
              />
            )
          )}

          {currentView === 'chapter-07' && (
            isFreeUser ? (
              <EvoContentGate
                title="Tomo 01 · Capítulo 07: LABORATORIO FINAL"
                subtitle="El laboratorio final de optimización A/B y emisión de dictamen requiere el Tomo 01 o Plan Complete."
                requiredPlan="Tomo 01 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleBackToIndex}
              />
            ) : (
              <Chapter07View
                onBackToIndex={handleBackToIndex}
                onOpenChapter06={handleStartChapter06}
                onGoToFinalExam={handleStartFinalExam}
                onChapterCompleted={handleChapter07Completed}
              />
            )
          )}

          {currentView === 'tomo01-quiz' && (
            isFreeUser ? (
              <EvoContentGate
                title="Examen Integral V2 y constancia local de comprensión // Tomo 01"
                subtitle="La evaluación integral de 18 decisiones con replay y su constancia local COMPREHENSION_ONLY requiere Tomo 01 o Plan Complete."
                requiredPlan="Tomo 01 o Plan Complete"
                onReturnHome={handleNavigateHome}
                onReturnToDemo={handleBackToIndex}
              />
            ) : !learning || learning.tomo01Progress.activities['tomo-01']?.locked ? (
              <div className="mx-auto max-w-2xl rounded-3xl border border-amber-400/30 bg-[#0c1018] p-8 text-center" data-testid="magazine-exam-gate-denied"><h2 className="font-display text-2xl font-black text-white">Examen bloqueado por gates Academy</h2><p className="mt-3 text-sm leading-6 text-zinc-300">{learning?.tomo01Progress.activities['tomo-01']?.lockReason || 'Abrí Academy para recomputar tu recorrido.'}</p><button type="button" onClick={() => openAcademyGate('tomo-01')} className="mt-5 rounded-xl bg-amber-400 px-5 py-3 text-xs font-black text-zinc-950">REVISAR GATE EN ACADEMY</button></div>
            ) : (
              <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <EvoTomo01FinalExam
                  onBackToIndex={handleBackToIndex}
                  onBackToTomoCover={handleNavigateTomo01}
                  onGoToChapter={(ch) => handleGoToMissing(ch)}
                  onCompleteExam={handleCompleteExam}
                  onOpenCompletionScreen={handleOpenCompletionScreen}
                  onContinueToLab={() => {
                    setActiveLabPanel('hardware');
                    setCurrentView('hotswap-lab');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </div>
            )
          )}

          {currentView === 'tomo01-completion' && (
            <div className="max-w-7xl w-full mx-auto px-6 sm:px-8 lg:px-12 py-6">
              <EvoTomo01CompletionScreen
                onBackToIndex={handleBackToIndex}
                onGoToLab={() => {
                  setActiveLabPanel('hardware');
                  setCurrentView('hotswap-lab');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onGoToCampusFormation={() => handleNavigateCampusSection('escuela')}
                onGoToProgress={() => handleNavigateCampusSection('progreso')}
                onReviewExam={handleStartFinalExam}
                onGoToAcademy={() => {
                  const url = new URL(window.location.href);
                  url.searchParams.set('view', 'learning');
                  url.searchParams.set('tab', 'academy');
                  ['node', 'competency', 'module', 'activity'].forEach(key => url.searchParams.delete(key));
                  window.history.pushState({}, '', url);
                  setCurrentView('learning');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}

          {currentView === 'frametime-analyzer-view' && (
            <React.Suspense fallback={<div className="p-12 text-center text-zinc-400 font-mono">Cargando analizador de frametimes...</div>}>
              <EvoFrametimeAnalyzer onBack={handleNavigateHome} />
            </React.Suspense>
          )}

          {currentView === 'bsod-repair-view' && (
            <React.Suspense fallback={<div className="p-12 text-center text-zinc-400 font-mono">Cargando herramienta de solución de pantallas azules...</div>}>
              <EvoBsodRepairView
                onReturnToTools={() => {
                  setCurrentView('world-map');
                  setCampusSection('herramientas');
                }}
              />
            </React.Suspense>
          )}

          {currentView === 'windows-error-analyzer-view' && (
            <React.Suspense fallback={<div className="p-12 text-center text-cyan-400 font-mono">Cargando analizador de errores de Windows...</div>}>
              <EvoWindowsErrorAnalyzerView
                onReturnToTools={() => {
                  setCurrentView('world-map');
                  setCampusSection('herramientas');
                }}
              />
            </React.Suspense>
          )}

          {currentView === 'bottleneck-simulator-view' && (
            <React.Suspense fallback={<div className="p-12 text-center text-amber-400 font-mono">Cargando simulador de cuellos de botella...</div>}>
              <EvoBottleneckSimulatorView
                onReturnToTools={() => {
                  setCurrentView('world-map');
                  setCampusSection('herramientas');
                }}
              />
            </React.Suspense>
          )}
          </React.Suspense>
        </main>

        {/* Minimal Footer */}
        <footer className="app-global-footer border-t border-zinc-800/60 py-6 bg-[#06070a] text-zinc-500 text-xs font-mono-tech mt-auto print:hidden no-print">
          <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1 text-left">
              <p className="text-zinc-300 font-bold">
                © 2026 EVO LABS — ZUDOKA PROGRAMING SYSTEM CORPORATION
              </p>
              <p className="text-zinc-400 text-[11px]">
                Todos los derechos reservados.
              </p>
              <p className="text-[10px] text-zinc-500">
                Creado y dirigido por ZuKA · Denis Galperin
              </p>
            </div>
            <div className="text-zinc-500 text-[11px] tracking-wider uppercase">
              METROLOGÍA EMPÍRICA // HARDWARE & KERNEL NT
            </div>
          </div>
        </footer>
      </div>

      {/* Global Modals from Navigation */}
      <EvoHardwareDiscoveryModal
        isOpen={showDiscoveryModal}
        onClose={() => setShowDiscoveryModal(false)}
        onComponentIncorporated={() => {
          setActiveNotice('Componente incorporado al catálogo de silicio con éxito.');
        }}
      />

      <CatalogCoverageDashboard
        isOpen={showCoverageDashboard}
        onClose={() => setShowCoverageDashboard(false)}
      />

      <EvoTelemetryIntegrityModal
        isOpen={showIntegrityModal}
        onClose={() => setShowIntegrityModal(false)}
        integrityResult={liveScanResult}
        isLoading={isScanningIntegrity}
        onReScan={handleOpenLiveScanAudit}
        onApplyMachine={() => {
          setShowIntegrityModal(false);
          setCurrentView('lab-core');
        }}
      />

      {/* Case History Dossier Modal */}
      {showCaseHistoryModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in select-none">
          <div className="w-full max-w-3xl max-h-[85vh] rounded-2xl border border-zinc-700 bg-[#0e1219] shadow-2xl flex flex-col font-mono-tech overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-zinc-800 bg-[#080a0d] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-cyan-400" />
                <h3 className="font-display font-bold text-white text-base uppercase">
                  EXPEDIENTES Y CASOS REGISTRADOS
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCaseHistoryModal(false)}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1 text-xs">
              {caseHistoryList.length === 0 ? (
                <div className="text-center p-8 text-zinc-500">
                  Aún no se han completado expedientes en esta sesión.
                </div>
              ) : (
                caseHistoryList.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl border border-zinc-800 bg-[#121620] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">{c.title}</span>
                      <span className="text-[10px] text-zinc-400 font-mono">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-zinc-400 text-xs font-sans-editorial">{c.summary}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Locked Chapter Modal */}
      <LockedChapterModal
        isOpen={isLockedModalOpen}
        onClose={() => setIsLockedModalOpen(false)}
        requirements={lockedRequirements}
        onGoToMissing={handleGoToMissing}
      />

      {/* Celebration Modal */}
      {celebrationData && (
        <ChapterUnlockedCelebrationModal
          isOpen={!!celebrationData}
          onClose={() => setCelebrationData(null)}
          completedChapterNumber={celebrationData.completedNumber}
          completedChapterTitle={celebrationData.completedTitle}
          unlockedChapterNumber={celebrationData.unlockedNumber}
          unlockedChapterTitle={celebrationData.unlockedTitle}
          onOpenNextChapter={() => {
            if (celebrationData.unlockedNumber === '02') {
              handleStartChapter02();
            } else if (celebrationData.unlockedNumber === '03') {
              handleStartChapter03();
            } else if (celebrationData.unlockedNumber === '04') {
              handleStartChapter04();
            } else if (celebrationData.unlockedNumber === '05') {
              handleStartChapter05();
            } else if (celebrationData.unlockedNumber === '06') {
              handleStartChapter06();
            } else if (celebrationData.unlockedNumber === '07') {
              handleStartChapter07();
            } else {
              handleBackToIndex();
            }
          }}
        />
      )}

      {showRoutedLatencyCalculator && <EvoLatencyCalculator isModal onClose={() => setShowRoutedLatencyCalculator(false)} />}
      <EvoDigitalTwinViewerModal
        isOpen={showDigitalTwinModal}
        onClose={() => setShowDigitalTwinModal(false)}
      />

      {/* Subtle Toast / Notification */}
      {activeNotice && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-[#16171d] border border-yellow-400 text-white p-4 rounded-xl shadow-2xl flex items-start gap-3 text-xs font-mono-tech animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-bold text-yellow-400 block mb-1">
              EVO LABS // EXPEDIENTE ACTUALIZADO
            </span>
            <p className="text-zinc-300 font-sans-editorial text-xs leading-relaxed">
              {activeNotice}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveNotice(null)}
            className="text-zinc-400 hover:text-white cursor-pointer p-1"
            aria-label="Cerrar aviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      <EvoCommandCenter
        open={isCommandCenterOpen}
        onClose={() => setIsCommandCenterOpen(false)}
        onNavigateSection={section => handleNavigateCampusSection(section)}
        onOpenLearning={() => { setCurrentView('learning'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        onOpenTomo={handleNavigateTomo}
        onOpenTool={handleOpenLearningTool}
        onOpenLab={lab => {
          if (lab === 'boot') handleNavigateBootLab();
          else if (lab === 'core') handleNavigateLabCore('SELECT_PC');
          else if (lab === 'hotswap') handleNavigateHotSwapLab('hardware');
          else if (lab === 'matrix') { setMatrixInitialScenario(undefined); setCurrentView('windows-matrix-lab'); }
          else { setMatrixInitialScenario(undefined); setCurrentView('windows-xray-lab'); }
        }}
      />
      {/* TUTOR EVO: Sistema de Acompañamiento Global */}
      <TutorEvoDrawer />
      <TutorOnboardingModal />
    </div>
  );
}

function getTargetFriendlyLabel(target: PublicNavigationTarget | null): string | null {
  if (!target) return null;
  switch (target.type) {
    case 'TOME':
      return `Tomo ${target.tomeNumber}`;
    case 'PRACTICE_LAB':
      return 'Laboratorio de PRACTICAR';
    case 'BOOT_LAB':
      return 'Laboratorio de Arranque y POST';
    case 'HOTSWAP':
      return 'Laboratorio de Hardware y Hot-Swap';
    case 'WINDOWS_MATRIX':
      return 'Laboratorio Matriz de Windows';
    case 'WINDOWS_XRAY':
      return 'Laboratorio Windows X-Ray Kernel';
    case 'CAMPUS_ZONE':
      return `Zona del Campus (${target.zoneId})`;
    case 'LAB_CORE':
      return 'Laboratorio EVO Core';
    case 'TOOL':
      return `Herramienta (${target.toolId})`;
    case 'APP_SECTION':
      return target.section === 'magazine' ? 'Revista editorial A4 · Tomo 01' : `Sección ${target.section}`;
    case 'APP_HOME':
      return 'Campus EVO LABS';
    default:
      return null;
  }
}

export default function App() {
  const isPaymentSuccessRoute = window.location.pathname.includes('/payment/success') || window.location.search.includes('order_id');
  if (isPaymentSuccessRoute) {
    return (
      <EvoPaymentSuccessView
        onEnterApp={() => {
          window.history.pushState({}, '', '/');
          window.location.reload();
        }}
        onReturnToPlans={() => {
          window.history.pushState({}, '', '/');
          window.location.reload();
        }}
      />
    );
  }

  const { user, emailVerified, loading } = useEvoAuth();
  const [isAuthGateOpen, setIsAuthGateOpen] = useState<boolean>(false);

  const [isAppMode, setIsAppMode] = useState<boolean>(() => {
    try {
      const url = new URL(window.location.href);
      const vol = url.searchParams.get('volume');
      const viewParam = url.searchParams.get('view');
      const modeParam = url.searchParams.get('mode');
      const toolParam = url.searchParams.get('tool');
      if (vol || viewParam || modeParam || toolParam) return true;
    } catch {}
    return false;
  });

  const [pendingPublicTarget, setPendingPublicTarget] = useState<PublicNavigationTarget | null>(null);
  const [publicSection, setPublicSection] = useState<'inicio' | 'catalogo' | 'laboratorios' | 'herramientas' | 'planes'>(() => {
    const value = new URLSearchParams(window.location.search).get('public');
    return value && ['catalogo', 'laboratorios', 'herramientas', 'planes'].includes(value) ? value as 'catalogo' | 'laboratorios' | 'herramientas' | 'planes' : 'inicio';
  });

  // Universal Auth Gate check: Verified authenticated users only
  const canEnterPrivateApp = !loading && !!user && emailVerified === true;
  const showPrivateApp = isAppMode && canEnterPrivateApp;

  // Si el usuario está registrado/logueado pero no verificado, mantener el modal en vista de verificación fija
  useEffect(() => {
    if (!loading && user && !emailVerified) {
      setIsAuthGateOpen(true);
    }
  }, [loading, user, emailVerified]);

  // Al detectarse emailVerified === true: desbloquear y continuar automáticamente al target o app
  useEffect(() => {
    if (!loading && user && emailVerified && isAuthGateOpen) {
      setIsAuthGateOpen(false);
      setIsAppMode(true);
    }
  }, [loading, user, emailVerified, isAuthGateOpen]);

  const handleRequestPrivateAccess = (action?: () => void) => {
    if (canEnterPrivateApp) {
      action?.();
      setIsAppMode(true);
    } else {
      setIsAuthGateOpen(true);
    }
  };

  const handleNavigateToPlans = () => {
    setPublicSection('planes');
    setIsAppMode(false);
    setPendingPublicTarget(null);
  };

  return (
    <EvoDataProvider>
      <EvoAccessProvider onNavigateToPlans={handleNavigateToPlans}>
        {!showPrivateApp ? (
          <>
            <PublicShell
              initialSection={publicSection}
              onEnterPrivateApp={() => {
                handleRequestPrivateAccess();
              }}
              onNavigateTarget={(target) => {
                setPendingPublicTarget(target);
                handleRequestPrivateAccess();
              }}
            />
            <EvoAuthModal
              isOpen={isAuthGateOpen}
              onClose={() => {
                setIsAuthGateOpen(false);
              }}
              targetLabel={getTargetFriendlyLabel(pendingPublicTarget)}
              onVerifiedSuccess={() => {
                setIsAuthGateOpen(false);
                setIsAppMode(true);
              }}
            />
          </>
        ) : (
          <TutorEvoProvider>
            <AppContent
              initialPendingTarget={pendingPublicTarget}
              onClearPendingTarget={() => setPendingPublicTarget(null)}
              onReturnToPublic={() => {
                setPublicSection('inicio');
                setIsAppMode(false);
                setPendingPublicTarget(null);
              }}
              onNavigateToPlans={handleNavigateToPlans}
            />
          </TutorEvoProvider>
        )}
      </EvoAccessProvider>
    </EvoDataProvider>
  );
}
