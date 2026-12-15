import React, { useState } from 'react';
import { ArrowRight, BookOpen, FlaskConical, LayoutDashboard, Sparkles, Wrench } from 'lucide-react';
import { EvoUnifiedHeaderShell } from '../navigation/EvoUnifiedHeaderShell';
import { EvoAuthModal } from '../auth/EvoAuthModal';
import { useEvoAuth } from '../../auth/EvoAuthProvider';
import { EvoUserAccountMenu } from '../auth/EvoUserAccountMenu';

export type PublicSection = 'inicio' | 'catalogo' | 'laboratorios' | 'herramientas' | 'planes';
interface PublicNavbarProps { activeSection: PublicSection; onNavigateSection: (section: PublicSection) => void; onEnterPrivateApp?: () => void; showBackButton?: boolean; onBack?: () => void; }
const NAV_ITEMS: Array<{ id: PublicSection; label: string; description: string; icon: React.ElementType }> = [
  { id: 'catalogo', label: 'TOMOS', description: '12 volúmenes de ingeniería', icon: BookOpen },
  { id: 'laboratorios', label: 'LABORATORIOS', description: 'Bancos y simulaciones', icon: FlaskConical },
  { id: 'herramientas', label: 'HERRAMIENTAS', description: 'Instrumental técnico', icon: Wrench },
  { id: 'planes', label: 'PLANES', description: 'Acceso y licencias', icon: Sparkles },
];

export const PublicNavbar: React.FC<PublicNavbarProps> = ({ activeSection, onNavigateSection, onEnterPrivateApp, showBackButton = false, onBack }) => {
  const { user, emailVerified } = useEvoAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const verified = Boolean(user && emailVerified);
  const handleOpenAuth = () => onEnterPrivateApp ? onEnterPrivateApp() : setIsAuthModalOpen(true);

  const desktopNav = <nav className="evo-app-nav" aria-label="Navegación pública">{NAV_ITEMS.map(item => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => onNavigateSection(item.id)} aria-current={activeSection === item.id ? 'page' : undefined} className={`evo-app-nav__item ${activeSection === item.id ? 'is-active' : ''}`}><Icon aria-hidden="true" /><span>{item.label}</span></button>; })}</nav>;
  const rightActions = <div className="flex items-center gap-2">
    {verified ? <>
      {onEnterPrivateApp && <button type="button" onClick={onEnterPrivateApp} className="evo-button evo-button--yellow evo-button--small"><LayoutDashboard /><span className="hidden sm:inline">IR A MI CAMPUS</span><span className="sm:hidden">CAMPUS</span></button>}
      <EvoUserAccountMenu onNavigatePlans={() => onNavigateSection('planes')} onLogoutSuccess={() => {}} />
    </> : <button type="button" onClick={handleOpenAuth} className="evo-button evo-button--yellow evo-button--small"><span>ENTRAR</span><ArrowRight /></button>}
  </div>;
  const mobileNav = <div className="space-y-4">
    <nav className="evo-mobile-app-nav" aria-label="Navegación pública móvil">{NAV_ITEMS.map(item => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => onNavigateSection(item.id)} aria-current={activeSection === item.id ? 'page' : undefined} className={`evo-app-nav__item ${activeSection === item.id ? 'is-active' : ''}`}><Icon aria-hidden="true" /><span>{item.label}</span><small>{item.description}</small></button>; })}</nav>
    {verified && onEnterPrivateApp ? <button type="button" onClick={onEnterPrivateApp} className="evo-button evo-button--yellow w-full"><LayoutDashboard />Ir a mi campus<ArrowRight /></button> : <button type="button" onClick={handleOpenAuth} className="evo-button evo-button--yellow w-full">Entrar a EVO Labs<ArrowRight /></button>}
  </div>;

  return <>
    <EvoUnifiedHeaderShell variant="public" activeSectionTitle={NAV_ITEMS.find(item => item.id === activeSection)?.description || 'Portal público'} showBackButton={showBackButton} onBackClick={onBack} onBrandClick={() => onNavigateSection('inicio')} desktopNavItems={desktopNav} rightActions={rightActions} mobileNavItems={mobileNav} />
    {!onEnterPrivateApp && <EvoAuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />}
  </>;
};
