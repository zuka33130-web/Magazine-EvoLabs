import React from 'react';
import { ArrowRight, Command, Search, Sparkles } from 'lucide-react';
import type { EvoToolDefinition } from '../../data/evoToolsData';

export type SearchCategory = 'todos' | 'tomos' | 'laboratorios' | 'expedientes' | 'herramientas';
export interface EvoQuickSearchBarProps {
  onOpenTomo?: (tomoNumber: string) => void;
  onOpenLab?: (actionKey: string, subParam?: string) => void;
  onOpenCase?: (caseId?: string) => void;
  onOpenTool?: (tool: EvoToolDefinition) => void;
  className?: string;
}

/** Single entry point to EvoCommandCenter. App owns Ctrl/Cmd+K; no duplicate index/listener lives here. */
export const EvoQuickSearchBar: React.FC<EvoQuickSearchBarProps> = ({ className = '' }) => (
  <div className={`evo-quick-command-wrap ${className}`}>
    <button type="button" className="evo-quick-command" onClick={() => window.dispatchEvent(new CustomEvent('evo_open_command_center'))} aria-label="Abrir búsqueda global de tomos, laboratorios y herramientas">
      <span className="evo-quick-command__icon"><Search aria-hidden="true" /></span>
      <span className="evo-quick-command__copy"><strong>¿Qué necesitás encontrar?</strong><small>Buscá entre tomos, estaciones registradas e instrumental técnico</small></span>
      <kbd><Command aria-hidden="true" />K</kbd><ArrowRight className="evo-quick-command__arrow" aria-hidden="true" />
    </button>
    <span className="evo-quick-command__hint"><Sparkles aria-hidden="true" />También podés preguntarle al Tutor EVO dónde empezar.</span>
  </div>
);
