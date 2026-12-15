import React, { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, ChevronRight, FlaskConical, MapPin, X } from 'lucide-react';
import { useEvoDialogA11y } from './useEvoDialogA11y';

export const EvoEyebrow: React.FC<{ children: React.ReactNode; tone?: 'domain' | 'yellow' | 'blue' | 'muted'; className?: string }> = ({ children, tone = 'domain', className = '' }) => (
  <div className={`evo-eyebrow evo-eyebrow--${tone} ${className}`}><span aria-hidden="true" />{children}</div>
);

export const EvoStatusPill: React.FC<{ children: React.ReactNode; tone?: 'domain' | 'yellow' | 'blue' | 'success' | 'warning' | 'danger' | 'neutral'; dot?: boolean }> = ({ children, tone = 'neutral', dot = false }) => (
  <span className={`evo-status-pill evo-status-pill--${tone}`}>{dot && <i aria-hidden="true" />}{children}</span>
);

export const EvoSectionHeader: React.FC<{
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  aside?: React.ReactNode;
  level?: 2 | 3;
  className?: string;
  id?: string;
}> = ({ eyebrow, title, description, aside, level = 2, className = '', id }) => {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <div className={`evo-section-header ${className}`}>
      <div className="evo-section-header__copy">
        {eyebrow && <EvoEyebrow>{eyebrow}</EvoEyebrow>}
        <Heading id={id}>{title}</Heading>
        {description && <p>{description}</p>}
      </div>
      {aside && <div className="evo-section-header__aside">{aside}</div>}
    </div>
  );
};

export const EvoSurfaceHero: React.FC<{
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  visual?: React.ReactNode;
  compact?: boolean;
  className?: string;
}> = ({ eyebrow, title, description, meta, actions, visual, compact = false, className = '' }) => (
  <section className={`evo-surface-hero ${compact ? 'evo-surface-hero--compact' : ''} ${visual ? 'evo-surface-hero--split' : ''} ${className}`}>
    <div className="evo-surface-hero__grid" aria-hidden="true" />
    <div className="evo-surface-hero__copy">
      <EvoEyebrow>{eyebrow}</EvoEyebrow>
      <h1>{title}</h1>
      <p className="evo-surface-hero__description">{description}</p>
      {meta && <div className="evo-surface-hero__meta">{meta}</div>}
      {actions && <div className="evo-surface-hero__actions">{actions}</div>}
    </div>
    {visual && <div className="evo-surface-hero__visual">{visual}</div>}
  </section>
);

export const EvoTaskStrip: React.FC<{
  location: React.ReactNode;
  objective: React.ReactNode;
  next: React.ReactNode;
  onNext?: () => void;
  nextLabel?: string;
  step?: number;
  total?: number;
  status?: React.ReactNode;
  className?: string;
}> = ({ location, objective, next, onNext, nextLabel = 'Continuar', step, total, status, className = '' }) => (
  <section className={`evo-task-strip ${className}`} aria-label="Ubicación, tarea y siguiente paso">
    <div className="evo-task-strip__location"><MapPin aria-hidden="true" /><div><span>UBICACIÓN</span><strong>{location}</strong></div></div>
    <div className="evo-task-strip__objective"><FlaskConical aria-hidden="true" /><div><span>TAREA ACTUAL</span><strong>{objective}</strong></div></div>
    <div className="evo-task-strip__next"><CheckCircle2 aria-hidden="true" /><div><span>SIGUIENTE PASO{step && total ? ` · ${step}/${total}` : ''}</span><strong>{next}</strong></div></div>
    {(status || onNext) && <div className={`evo-task-strip__controls ${onNext ? '' : 'evo-task-strip__controls--status-only'}`}>{status && <div className="evo-task-strip__status">{status}</div>}{onNext && <button type="button" className="evo-button evo-button--primary evo-task-strip__action" onClick={onNext}>{nextLabel}<ArrowRight aria-hidden="true" /></button>}</div>}
  </section>
);

export const EvoMetric: React.FC<{
  label: React.ReactNode;
  value: React.ReactNode;
  detail?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'domain' | 'yellow' | 'blue' | 'success' | 'warning' | 'neutral';
}> = ({ label, value, detail, icon, tone = 'neutral' }) => (
  <div className={`evo-metric evo-metric--${tone}`}>
    <div className="evo-metric__label">{icon}{label}</div>
    <strong className="evo-metric__value">{value}</strong>
    {detail && <span className="evo-metric__detail">{detail}</span>}
  </div>
);

export const EvoProgress: React.FC<{ value: number; max?: number; label: string; tone?: 'domain' | 'yellow' | 'blue' | 'success'; showValue?: boolean }> = ({ value, max = 100, label, tone = 'domain', showValue = true }) => {
  const safeMax = Math.max(1, max);
  const safeValue = Math.min(safeMax, Math.max(0, Number.isFinite(value) ? value : 0));
  const percentage = Math.round((safeValue / safeMax) * 100);
  return (
    <div className={`evo-progress evo-progress--${tone}`}>
      <div className="evo-progress__label"><span>{label}</span>{showValue && <strong>{percentage}%</strong>}</div>
      <div className="evo-progress__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={safeMax} aria-valuenow={safeValue}><span style={{ width: `${percentage}%` }} /></div>
    </div>
  );
};

export const EvoBreadcrumbs: React.FC<{ items: Array<{ label: string; onClick?: () => void; current?: boolean }>; label?: string }> = ({ items, label = 'Ruta de navegación' }) => (
  <nav className="evo-breadcrumbs" aria-label={label}><ol>{items.map((item, index) => <li key={`${item.label}-${index}`}>{index > 0 && <ChevronRight aria-hidden="true" />}{item.onClick && !item.current ? <button type="button" onClick={item.onClick}>{item.label}</button> : <span aria-current={item.current ? 'page' : undefined}>{item.label}</span>}</li>)}</ol></nav>
);

export const EvoDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  className?: string;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}> = ({ open, onClose, title, eyebrow, description, children, footer, size = 'lg', className = '', initialFocusRef }) => {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEvoDialogA11y(open, onClose, ref, initialFocusRef || closeRef);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="evo-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} className={`evo-dialog evo-dialog--${size} ${className}`}>
        <header className="evo-dialog__header">
          <div>{eyebrow && <EvoEyebrow>{eyebrow}</EvoEyebrow>}<h2 id={titleId}>{title}</h2>{description && <p id={descriptionId}>{description}</p>}</div>
          <button ref={closeRef} type="button" className="evo-icon-button" onClick={onClose} aria-label="Cerrar diálogo"><X aria-hidden="true" /></button>
        </header>
        <div className="evo-dialog__body">{children}</div>
        {footer && <footer className="evo-dialog__footer">{footer}</footer>}
      </div>
    </div>, document.body,
  );
};
