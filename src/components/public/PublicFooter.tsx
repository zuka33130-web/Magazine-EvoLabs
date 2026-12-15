import React from 'react';
import type { PublicSection } from './PublicNavbar';

export const PublicFooter: React.FC<{ onNavigate?: (section: PublicSection) => void }> = ({ onNavigate }) => (
  <footer className="evo-public-footer">
    <div className="evo-public-footer__inner">
      <div className="evo-public-footer__brand">
        <strong>EVO LABS · ZUDOKA PROGRAMING SYSTEM CORPORATION</strong>
        <span>© 2026 · Todos los derechos reservados. Creado y dirigido por ZuKA · Denis Galperin.</span>
        <span>Plataforma educativa de ingeniería. Las lecturas físicas requieren Windows y EVO Local Agent; los escenarios simulados se identifican explícitamente.</span>
      </div>
      <div className="grid justify-items-start gap-4 sm:justify-items-end">
        <span className="evo-public-footer__principle">No lo creas. Comprobalo.</span>
        {onNavigate && <nav aria-label="Navegación de pie de página" className="flex flex-wrap gap-x-4 gap-y-2 text-[10px] font-mono-tech text-zinc-400">
          {([['catalogo', 'TOMOS'], ['laboratorios', 'LABORATORIOS'], ['herramientas', 'HERRAMIENTAS'], ['planes', 'PLANES']] as Array<[PublicSection, string]>).map(([id, label]) => <button key={id} type="button" onClick={() => onNavigate(id)} className="py-1.5 hover:text-amber-300">{label}</button>)}
        </nav>}
      </div>
    </div>
  </footer>
);
