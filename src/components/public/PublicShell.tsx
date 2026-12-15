import React, { useState, useEffect } from 'react';
import { PublicNavbar, PublicSection } from './PublicNavbar';
import { PublicLanding } from './PublicLanding';
import { EvoPublicAprenderHub } from './EvoPublicAprenderHub';
import { EvoPublicLabsCatalog } from './EvoPublicLabsCatalog';
import { EvoPublicToolsCatalog } from './EvoPublicToolsCatalog';
import { EvoPublicPricing } from './EvoPublicPricing';
import { PublicFooter } from './PublicFooter';
import { EVO_PRICING, EvoPriceItem } from '../../data/evoPricing';
import { EvoPlanConfiguratorModal } from '../commerce/EvoPlanConfiguratorModal';
import { EvoOrderSummaryModal } from '../commerce/EvoOrderSummaryModal';
import { EVO_DOMAIN_THEMES, domainCssVariables } from '../../design-system/evoDomains';

export type PublicNavigationTarget =
  | { type: 'PRACTICE_LAB'; labId: string }
  | { type: 'APP_HOME' }
  | { type: 'TOME'; tomeNumber: string }
  | { type: 'BOOT_LAB' }
  | { type: 'HOTSWAP'; subPanel?: string }
  | { type: 'WINDOWS_MATRIX'; scenario?: string }
  | { type: 'WINDOWS_XRAY'; scenario?: string }
  | { type: 'LAB_CORE'; phase?: string }
  | { type: 'CAMPUS_ZONE'; zoneId: string }
  | { type: 'TOOL'; toolId: string }
  | { type: 'APP_SECTION'; section: string };

interface PublicShellProps {
  initialSection?: PublicSection;
  onEnterPrivateApp?: (authContext?: string) => void;
  onNavigateTarget?: (target: PublicNavigationTarget) => void;
}

export const PublicShell: React.FC<PublicShellProps> = ({
  initialSection = 'inicio',
  onEnterPrivateApp,
  onNavigateTarget,
}) => {
  const [activeSection, setActiveSection] = useState<PublicSection>(initialSection);
  const [sectionHistory, setSectionHistory] = useState<PublicSection[]>([]);
  const mainRef = React.useRef<HTMLElement>(null);
  const isNavigatingBackRef = React.useRef(false);
  const prevSectionRef = React.useRef<PublicSection>(initialSection);

  // Commerce Modals State
  const [configuratorProduct, setConfiguratorProduct] = useState<EvoPriceItem | null>(null);
  const [summaryProduct, setSummaryProduct] = useState<EvoPriceItem | null>(null);
  const [summaryTomeIds, setSummaryTomeIds] = useState<string[]>([]);

  useEffect(() => {
    if (initialSection && initialSection !== activeSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    if (isNavigatingBackRef.current) {
      isNavigatingBackRef.current = false;
      prevSectionRef.current = activeSection;
      return;
    }
    if (prevSectionRef.current !== activeSection) {
      setSectionHistory((prev) => [...prev, prevSectionRef.current]);
      prevSectionRef.current = activeSection;
    }
  }, [activeSection]);

  const navigateSection = (section: PublicSection, replace = false) => {
    setActiveSection(section);
    const url = new URL(window.location.href);
    if (section === 'inicio') url.searchParams.delete('public'); else url.searchParams.set('public', section);
    window.history[replace ? 'replaceState' : 'pushState']({ publicSection: section }, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    const onPopState = () => {
      const value = new URLSearchParams(window.location.search).get('public') as PublicSection | null;
      if (value && ['inicio', 'catalogo', 'laboratorios', 'herramientas', 'planes'].includes(value)) setActiveSection(value);
      else setActiveSection('inicio');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  useEffect(() => {
    const labels: Record<PublicSection, string> = { inicio: 'Ingeniería aplicada', catalogo: '12 Tomos', laboratorios: 'Laboratorios', herramientas: 'Herramientas', planes: 'Planes' };
    document.title = `${labels[activeSection]} | EVO LABS`;
  }, [activeSection]);

  const handleBack = () => {
    if (sectionHistory.length > 0) {
      const nextHistory = [...sectionHistory];
      const previous = nextHistory.pop()!;
      setSectionHistory(nextHistory);
      isNavigatingBackRef.current = true;
      setActiveSection(previous);
      const url = new URL(window.location.href); if (previous === 'inicio') url.searchParams.delete('public'); else url.searchParams.set('public', previous); window.history.replaceState({ publicSection: previous }, '', url);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      isNavigatingBackRef.current = true;
      setActiveSection('inicio');
      const url = new URL(window.location.href); url.searchParams.delete('public'); window.history.replaceState({ publicSection: 'inicio' }, '', url);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showBackButton = activeSection !== 'inicio';

  const handleSelectPlan = (planId: string) => {
    const product = Object.values(EVO_PRICING).find((p) => p.id === planId);
    if (!product) return;

    if (product.selectionRule) {
      setConfiguratorProduct(product);
    } else {
      setSummaryProduct(product);
      setSummaryTomeIds([]);
    }
  };

  return (
    <div data-evo-platform="public" data-evo-domain="public" style={domainCssVariables(EVO_DOMAIN_THEMES.public)} className="min-h-screen w-full bg-[#07090e] evo-global-ambient-bg text-zinc-100 flex flex-col relative font-sans-editorial">
      <a href="#evo-public-main" className="evo-skip-link">Saltar al contenido principal</a>
      {/* Fondo Global Unificado: #07090E con cuadrícula 26x26px estática compartida */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        aria-hidden="true"
        style={{
          backgroundColor: '#07090e',
          backgroundImage: `
            linear-gradient(to right, rgba(255, 255, 255, 0.025) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.025) 1px, transparent 1px)
          `,
          backgroundSize: '26px 26px',
        }}
      />
      
      {/* 1. Public Navbar */}
      <PublicNavbar
        activeSection={activeSection}
        showBackButton={showBackButton}
        onBack={handleBack}
        onNavigateSection={(section) => navigateSection(section)}
        onEnterPrivateApp={() => onEnterPrivateApp?.()}
      />

      {/* 2. Public Content Stage */}
      <main ref={mainRef} id="evo-public-main" tabIndex={-1} className="relative z-10 flex-1 w-full">
        {activeSection === 'inicio' && (
          <PublicLanding
            onExploreClick={() => navigateSection('catalogo')}
            onOpenLabs={() => navigateSection('laboratorios')}
            onOpenTools={() => navigateSection('herramientas')}
            onOpenAuthPlaceholder={() => onEnterPrivateApp?.()}
            onOpenTomo={(tomeNum) => {
              if (onNavigateTarget) {
                onNavigateTarget({ type: 'TOME', tomeNumber: tomeNum });
              }
            }}
          />
        )}
        {activeSection === 'catalogo' && (
          <EvoPublicAprenderHub
            onOpenTomo={(tomeNum) => {
              if (onNavigateTarget) {
                onNavigateTarget({ type: 'TOME', tomeNumber: tomeNum });
              }
            }}
            onOpenMagazineTomo01={() => {
              if (onNavigateTarget) {
                onNavigateTarget({ type: 'APP_SECTION', section: 'magazine' });
              }
            }}
            onOpenMagazineTomo02={() => {
              if (onNavigateTarget) {
                onNavigateTarget({ type: 'TOME', tomeNumber: '02' });
              }
            }}
            onOpenMagazineTomo03={() => {
              if (onNavigateTarget) {
                onNavigateTarget({ type: 'TOME', tomeNumber: '03' });
              }
            }}
            onOpenMagazineTomo04={() => {
              if (onNavigateTarget) {
                onNavigateTarget({ type: 'TOME', tomeNumber: '04' });
              }
            }}
            onOpenMagazineTomo08={() => {
              if (onNavigateTarget) {
                onNavigateTarget({ type: 'TOME', tomeNumber: '08' });
              }
            }}
          />
        )}
        {activeSection === 'laboratorios' && (
          <EvoPublicLabsCatalog
            onOpenRegisteredLab={(labId) => onNavigateTarget?.({ type: 'PRACTICE_LAB', labId })}
          />
        )}
        {activeSection === 'herramientas' && (
          <EvoPublicToolsCatalog
            onOpenLabs={() => navigateSection('laboratorios')}
            onExecuteToolAction={(tool) => {
              if (onNavigateTarget) {
                onNavigateTarget({ type: 'TOOL', toolId: tool.id });
              }
            }}
          />
        )}
        {activeSection === 'planes' && (
          <EvoPublicPricing
            onSelectPlan={handleSelectPlan}
            onSelectTomoOption={() => navigateSection('catalogo')}
          />
        )}
      </main>

      {/* 3. Public Footer */}
      <PublicFooter onNavigate={navigateSection} />

      {/* 4. Plan Configurator Modal (e.g. Pack 3 Tomos) */}
      {configuratorProduct && (
        <EvoPlanConfiguratorModal
          product={configuratorProduct}
          isOpen={true}
          onClose={() => setConfiguratorProduct(null)}
          onProceedToSummary={(tomeIds) => {
            const prod = configuratorProduct;
            setConfiguratorProduct(null);
            setSummaryProduct(prod);
            setSummaryTomeIds(tomeIds);
          }}
        />
      )}

      {/* 5. Order Summary Modal */}
      {summaryProduct && (
        <EvoOrderSummaryModal
          product={summaryProduct}
          selectedTomeIds={summaryTomeIds}
          isOpen={true}
          onClose={() => setSummaryProduct(null)}
          onChangeSelection={() => {
            const prod = summaryProduct;
            setSummaryProduct(null);
            if (prod.selectionRule) {
              setConfiguratorProduct(prod);
            } else {
              navigateSection('planes');
            }
          }}
          onRequireAuthToCheckout={(_productId, _tomeIds) => {
            setSummaryProduct(null);
            onEnterPrivateApp?.("Creá tu cuenta o iniciá sesión para continuar con la compra.");
          }}
        />
      )}

    </div>
  );
};
