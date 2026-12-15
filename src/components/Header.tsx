import React, { useEffect, useState } from 'react';
import { EvoNarrativeProfile, UserHardwarePassport } from '../types';
import { Activity, BookOpen, Gauge, Globe2, GraduationCap, Home, Search, Sparkles, Trophy, Wrench, Zap } from 'lucide-react';
import { EvoAutoDetectPcModal } from './common/EvoAutoDetectPcModal';
import { EvoTomoDossierModal, ForensicBenchTarget } from './common/EvoTomoDossierModal';
import { EvoUnifiedHeaderShell } from './navigation/EvoUnifiedHeaderShell';
import { useEvoAccess } from '../auth/EvoAccessContext';
import { useEvoAuth } from '../auth/EvoAuthProvider';
import { EvoUserAccountMenu } from './auth/EvoUserAccountMenu';
import { TutorEvoFloatingButton } from './tutor/TutorEvoFloatingButton';

export interface HeaderProps {
  currentView?: string;
  activeLabPanel?: string;
  activeLabMission?: string;
  campusSection?: 'campus' | 'escuela' | 'biblioteca' | 'laboratorios' | 'diagnosticar' | 'progreso' | 'herramientas' | 'como-usar' | 'planes';
  showBackButton?: boolean;
  onBack?: () => void;
  onNavigateHome?: () => void;
  onNavigateCampusSection?: (section: 'campus' | 'escuela' | 'biblioteca' | 'laboratorios' | 'diagnosticar' | 'progreso' | 'herramientas' | 'como-usar' | 'planes') => void;
  onNavigateArchive?: () => void;
  onNavigateLearning?: () => void;
  onNavigateTomo01?: () => void;
  onNavigateTomo02?: () => void;
  onNavigateTomo03?: () => void;
  onNavigateTomo04?: () => void;
  onNavigateTomo05?: () => void;
  onNavigateTomo06?: () => void;
  onNavigateTomo08?: () => void;
  onNavigateTomo?: (tomoNumber: string) => void;
  onNavigateBootLab?: () => void;
  onNavigateMagazine?: () => void;
  onNavigateHotSwapLab?: (subPanel?: 'sandbox' | 'hardware' | 'software' | 'telemetry' | 'all') => void;
  onNavigateWindowsMatrixLab?: () => void;
  onNavigateLabCore?: (phase?: 'SELECT_PC' | 'BUILD_PC' | 'LAB_ACTIVE') => void;
  onOpenDiscoveryModal?: () => void;
  onOpenCoverageDashboard?: () => void;
  onOpenCaseHistory?: () => void;
  onOpenLiveScanAudit?: () => void;
  onOpenForensicBench?: (target: ForensicBenchTarget) => void;
  onOpenCommand?: () => void;
  activeProfile?: EvoNarrativeProfile;
  onReplayIntro?: () => void;
  onHardwareDetected?: (hardware: UserHardwarePassport) => void;
  hasHardwarePassport?: boolean;
  dossierModalTomoId?: string | null;
  onCloseDossierModal?: () => void;
  onReturnToPublic?: () => void;
  onOpenOwnerConsole?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView = 'world-map', campusSection = 'campus', showBackButton = false, onBack,
  onNavigateHome, onNavigateCampusSection, onNavigateLearning, onNavigateTomo01, onNavigateTomo02,
  onNavigateTomo03, onNavigateTomo04, onNavigateTomo08, onNavigateTomo, onOpenForensicBench,
  onHardwareDetected, hasHardwarePassport = false, dossierModalTomoId = null, onCloseDossierModal,
  onReturnToPublic, onOpenCommand,
}) => {
  const [isAutoDetectOpen, setIsAutoDetectOpen] = useState(false);
  const [internalDossierTomoId, setInternalDossierTomoId] = useState<string | null>(null);
  const { user } = useEvoAuth();
  const { isFreeUser, openUpgradeModal } = useEvoAccess();
  const activeDossierId = dossierModalTomoId || internalDossierTomoId;

  useEffect(() => {
    const openAutoDetect = () => setIsAutoDetectOpen(true);
    window.addEventListener('evo_open_autodetect', openAutoDetect);
    return () => window.removeEventListener('evo_open_autodetect', openAutoDetect);
  }, []);

  const handleProceedToTomoView = (id: string) => {
    setInternalDossierTomoId(null); onCloseDossierModal?.();
    const cleanId = id.replace('tomo-', '').padStart(2, '0');
    if (cleanId === '01' && onNavigateTomo01) onNavigateTomo01();
    else if (cleanId === '02' && onNavigateTomo02) onNavigateTomo02();
    else if (cleanId === '03' && onNavigateTomo03) onNavigateTomo03();
    else if (cleanId === '04' && onNavigateTomo04) onNavigateTomo04();
    else if (cleanId === '08' && onNavigateTomo08) onNavigateTomo08();
    else if (onNavigateTomo) onNavigateTomo(cleanId);
    else setInternalDossierTomoId(`tomo-${cleanId}`);
  };

  const isTomosActive = currentView === 'magazine' || currentView === 'cover' || currentView === 'index' || currentView.startsWith('chapter-') || currentView.startsWith('tomo-');
  const isLabsActive = ['lab-core', 'hotswap-lab', 'windows-matrix-lab', 'windows-xray-lab', 'boot-lab'].includes(currentView);
  const goSection = (section: NonNullable<HeaderProps['campusSection']>) => {
    if (onNavigateCampusSection) onNavigateCampusSection(section); else onNavigateHome?.();
  };
  const navItems = [
    { id: 'campus', label: 'CAMPUS', mobileLabel: 'Centro de operaciones', icon: Home, active: currentView === 'world-map' && campusSection === 'campus', action: () => goSection('campus') },
    { id: 'tomes', label: 'TOMOS', mobileLabel: '12 volúmenes y capítulos', icon: BookOpen, active: isTomosActive || (currentView === 'world-map' && ['escuela', 'biblioteca'].includes(campusSection)), action: () => goSection('escuela') },
    { id: 'learning', label: 'RUTAS EVO', mobileLabel: 'Ciclo, módulos y Workspace', icon: GraduationCap, active: currentView === 'learning', action: () => onNavigateLearning ? onNavigateLearning() : goSection('escuela') },
    { id: 'labs', label: 'LABORATORIOS', mobileLabel: 'Bancos y simulaciones', icon: Zap, active: (currentView === 'world-map' && campusSection === 'laboratorios') || (isLabsActive && currentView !== 'lab-core'), action: () => goSection('laboratorios') },
    { id: 'diagnose', label: 'ANALIZAR MI PC', mobileLabel: 'Analizar y diagnosticar', icon: Activity, active: (currentView === 'world-map' && campusSection === 'diagnosticar') || currentView === 'lab-core', action: () => goSection('diagnosticar') },
    { id: 'tools', label: 'HERRAMIENTAS', mobileLabel: 'Instrumental técnico', icon: Wrench, active: currentView === 'world-map' && campusSection === 'herramientas', action: () => goSection('herramientas') },
    { id: 'progress', label: 'MI EVO', mobileLabel: 'Progreso y evidencias', icon: Trophy, active: currentView === 'world-map' && campusSection === 'progreso', action: () => goSection('progreso') },
  ];

  const renderNav = (mobile = false) => (
    <nav className={mobile ? 'evo-mobile-app-nav' : 'evo-app-nav'} aria-label={mobile ? 'Navegación principal móvil' : 'Navegación principal del campus'}>
      {navItems.map(item => {
        const Icon = item.icon;
        return <button key={item.id} type="button" onClick={item.action} aria-current={item.active ? 'page' : undefined} className={`evo-app-nav__item ${item.active ? 'is-active' : ''}`} title={item.mobileLabel}>
          <Icon aria-hidden="true" /><span>{item.label}</span>{mobile && <small>{item.mobileLabel}</small>}
        </button>;
      })}
    </nav>
  );

  const rightActions = (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
      {onOpenCommand && <button type="button" className="evo-command-trigger" onClick={onOpenCommand} aria-label="Buscar en toda la plataforma (Control K)" title="Buscar tomos, laboratorios y herramientas"><Search aria-hidden="true" /><span>BUSCAR</span><kbd>⌘K</kbd></button>}
      <TutorEvoFloatingButton placement="header" />
      <EvoUserAccountMenu className="evo-account-menu" onNavigatePlans={() => onNavigateCampusSection ? onNavigateCampusSection('planes') : onReturnToPublic?.()} onLogoutSuccess={() => onReturnToPublic?.()} />
      {!user && <button type="button" onClick={() => onNavigateCampusSection ? onNavigateCampusSection('planes') : openUpgradeModal('Planes EVO LABS')} className="evo-button evo-button--secondary evo-button--small">PLAN GRATIS</button>}
      <button type="button" onClick={() => goSection('progreso')} className="evo-context-chip evo-passport-action" title="Abrir identidad técnica y evidencias">
        <Gauge aria-hidden="true" /><span>PASAPORTE</span><strong className={hasHardwarePassport ? 'text-emerald-300' : 'text-zinc-400'}>{hasHardwarePassport ? 'VINCULADO' : 'PENDIENTE'}</strong>
      </button>
      {onReturnToPublic && <button type="button" onClick={onReturnToPublic} className="evo-context-chip evo-public-site-action" aria-label="Ir al sitio público" title="Ir al sitio público"><Globe2 aria-hidden="true" /><span>SITIO PÚBLICO</span></button>}
      {isFreeUser && <span className="sr-only">Cuenta con acceso gratuito</span>}
    </div>
  );

  const mobileNav = <div className="space-y-4">{renderNav(true)}<button type="button" onClick={() => { document.querySelector<HTMLElement>('.evo-mobile-menu-button')?.focus({ preventScroll: true }); window.dispatchEvent(new CustomEvent('evo_open_tutor')); }} className="evo-button evo-button--secondary w-full"><Sparkles aria-hidden="true" />Abrir Tutor EVO</button>{onOpenCommand && <button type="button" onClick={onOpenCommand} className="evo-button evo-button--blue w-full"><Search aria-hidden="true" />Buscar en EVO Labs</button>}{onReturnToPublic && <button type="button" onClick={onReturnToPublic} className="evo-button evo-button--secondary w-full">Ir al sitio público</button>}</div>;

  return (
    <>
      <EvoUnifiedHeaderShell variant="app" activeSectionTitle={navItems.find(item => item.active)?.mobileLabel} showBackButton={showBackButton} onBackClick={onBack} onBrandClick={() => onNavigateHome ? onNavigateHome() : goSection('campus')} desktopNavItems={renderNav()} rightActions={rightActions} mobileNavItems={mobileNav} />
      <EvoAutoDetectPcModal isOpen={isAutoDetectOpen} onClose={() => setIsAutoDetectOpen(false)} onHardwareDetected={hardware => { onHardwareDetected?.(hardware); }} />
      <EvoTomoDossierModal isOpen={!!activeDossierId} tomoId={activeDossierId} onClose={() => { setInternalDossierTomoId(null); onCloseDossierModal?.(); }} onOpenTomoView={handleProceedToTomoView} onOpenForensicBench={target => { setInternalDossierTomoId(null); onCloseDossierModal?.(); onOpenForensicBench?.(target); }} />
    </>
  );
};
