import React, { useState } from 'react';
import { Check, Clipboard, ExternalLink, NotebookPen, TriangleAlert } from 'lucide-react';
import { TOMO01_ASSETS } from './assets';
import { TechnicalDiagram } from './TechnicalDiagrams';
import { TOMO01_NOTEBOOK_EVENT, useEvidenceValue } from './evidenceStore';
import type { CommandSpec, EditorialBlock, EvidenceKind, FieldSpec } from './types';

export const EvidenceBadge: React.FC<{ kind: EvidenceKind | string }> = ({ kind }) => (
  <span className={`t01-evidence-badge t01-evidence-badge--${kind.toLowerCase().replace(/[^a-z]+/g, '-')}`}>{kind}</span>
);

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text; area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.opacity = '0';
  document.body.appendChild(area); area.select();
  const ok = document.execCommand('copy'); area.remove();
  if (!ok) throw new Error('El navegador no permitió copiar');
}

export const CommandBlock: React.FC<{ command: CommandSpec; compact?: boolean; eyebrow?: string }> = ({ command, compact = false, eyebrow }) => {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const handleCopy = async () => {
    try {
      await copyText(command.code);
      setStatus('copied');
    } catch { setStatus('error'); }
    window.setTimeout(() => setStatus('idle'), 2600);
  };
  const readOnly = command.mode === 'Solo lectura';
  return (
    <section className={`t01-command ${compact ? 't01-command--compact' : ''}`} aria-label={command.title}>
      <div className="t01-command__bar">
        <span>{eyebrow ? `${eyebrow} · ` : ''}{command.shell || 'PS> POWERSHELL 5.1 / 7+'}</span>
        <span className={`t01-command__mode ${readOnly ? 'is-safe' : ''}`}>{command.mode}</span>
        <span>{command.privilege}</span>
        <button type="button" className="no-print" onClick={handleCopy} aria-label={`Copiar comando: ${command.title}`}>
          {status === 'copied' ? <Check size={13} /> : <Clipboard size={13} />}
          {status === 'copied' ? 'COPIADO' : status === 'error' ? 'SELECCIONÁ EL CÓDIGO' : 'COPIAR'}
        </button>
      </div>
      <pre className="lab-command-block"><code>{command.code}</code></pre>
      <p><strong>Qué hace y qué no:</strong> {command.explanation}</p>
      <span className="t01-sr-only" role="status" aria-live="polite">{status === 'copied' ? 'Comando copiado' : status === 'error' ? 'No se pudo copiar automáticamente' : ''}</span>
    </section>
  );
};

export const PhotoFigure: React.FC<{ asset: keyof typeof TOMO01_ASSETS; caption: string; fit?: 'cover' | 'contain'; position?: string; ratio?: string }> = ({ asset, caption, fit = 'cover', position = 'center', ratio = '16 / 10' }) => {
  const item = TOMO01_ASSETS[asset];
  return (
    <figure className="t01-photo">
      <div className="t01-photo__frame" style={{ aspectRatio: ratio }}>
        <img
          src={item.src}
          srcSet={`${item.thumb} 260w, ${item.src} ${item.width}w`}
          sizes="(max-width: 720px) 100vw, 700px"
          width={item.width}
          height={item.height}
          alt={item.alt}
          loading="eager"
          decoding="async"
          style={{ objectFit: fit, objectPosition: position }}
        />
        <span className="t01-photo__tag">FOTOGRAFÍA DOCUMENTAL</span>
      </div>
      <figcaption>
        <span>{caption}</span>
        <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">{item.shortCredit}<ExternalLink size={10} aria-hidden="true" /></a>
      </figcaption>
    </figure>
  );
};

export const EvidenceInput: React.FC<FieldSpec & { inputMode?: 'text' | 'decimal' }> = ({ id: fieldKey, label, placeholder = 'Completar', wide = false, kind = 'text', inputMode = 'text' }) => {
  const [value, setValue] = useEvidenceValue(fieldKey);
  const id = `field-${fieldKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  return (
    <label className={`t01-field ${wide ? 't01-field--wide' : ''} ${kind === 'textarea' ? 't01-field--textarea' : ''}`} htmlFor={id}>
      <span>{label}</span>
      {kind === 'textarea'
        ? <textarea id={id} data-evidence-key={fieldKey} value={value} placeholder={placeholder} onChange={(event) => setValue(event.target.value)} autoComplete="off" rows={3} />
        : <input id={id} data-evidence-key={fieldKey} value={value} inputMode={inputMode} placeholder={placeholder} onChange={(event) => setValue(event.target.value)} autoComplete="off" />}
    </label>
  );
};

export const NotebookButton: React.FC<{ label?: string }> = ({ label = 'Abrir mi bitácora local' }) => (
  <button type="button" className="t01-notebook-button no-print" onClick={() => window.dispatchEvent(new CustomEvent(TOMO01_NOTEBOOK_EVENT))}>
    <NotebookPen size={15} />{label}
  </button>
);

const spanStyle = (span = 12) => ({ '--t01-span': span } as React.CSSProperties);

export const EditorialBlockView: React.FC<{ block: EditorialBlock; page: number }> = ({ block, page }) => {
  const content = (() => {
    switch (block.type) {
      case 'prose':
        return <section className="t01-prose">{block.title && <h3>{block.title}</h3>}{block.paragraphs.map((paragraph, i) => <p key={i} className={block.dropCap && i === 0 ? 't01-dropcap' : ''}>{paragraph}</p>)}</section>;
      case 'cards':
        return <section className="t01-block">{block.title && <h3 className="t01-block__title">{block.title}</h3>}<div className={`t01-cards t01-cards--${Math.min(3, block.items.length)}`}>{block.items.map((item, i) => <article key={i} className={`t01-card t01-card--${item.tone || 'neutral'}`}>{item.meta && <span className="t01-card__meta">{item.meta}</span>}<h4>{item.title}</h4><p>{item.text}</p></article>)}</div></section>;
      case 'table':
        return <section className={`t01-table-wrap ${block.compact ? 'is-compact' : ''}`}>{block.title && <h3 className="t01-block__title">{block.title}</h3>}<table><caption>{block.caption || block.title || `Tabla técnica de página ${page}`}</caption><thead><tr>{block.headers.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{block.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody></table></section>;
      case 'callout':
        return <aside className={`t01-callout t01-callout--${block.tone}`}><span>{block.label}</span>{block.title && <h3>{block.title}</h3>}<p>{block.text}</p></aside>;
      case 'diagram':
        return <TechnicalDiagram id={block.diagram} caption={block.caption} />;
      case 'photo':
        return <PhotoFigure asset={block.asset} caption={block.caption} fit={block.fit} position={block.position} ratio={block.ratio} />;
      case 'photo-grid':
        return <section className="t01-block">{block.title && <h3 className="t01-block__title">{block.title}</h3>}<div className="t01-photo-grid">{block.assets.map(({ id, caption }) => <PhotoFigure key={id} asset={id} caption={caption} ratio="4 / 3" />)}</div></section>;
      case 'command':
        return <CommandBlock command={block.command} />;
      case 'fields':
        return <section className="t01-fields-panel"><div className="t01-fields-panel__head"><div>{block.title && <h3>{block.title}</h3>}{block.description && <p>{block.description}</p>}</div><EvidenceBadge kind="MEDICIÓN DEL LECTOR" /></div><div className={`t01-fields t01-fields--${block.columns || 2}`}>{block.fields.map((field) => <EvidenceInput key={field.id} {...field} />)}</div></section>;
      case 'steps':
        return <section className="t01-block">{block.title && <h3 className="t01-block__title">{block.title}</h3>}<ol className="t01-steps">{block.items.map((item, i) => <li key={i}><span>{String(i + 1).padStart(2, '0')}</span><div><h4>{item.title}</h4><p>{item.text}</p></div></li>)}</ol></section>;
      case 'formula':
        return <section className="t01-formula"><EvidenceBadge kind="CÁLCULO DERIVADO" /><h3>{block.title}</h3><code>{block.expression}</code><p>{block.explanation}</p></section>;
      case 'notebook':
        return <aside className="t01-notebook-callout"><NotebookPen size={22} /><div><h3>{block.title}</h3><p>{block.text}</p><NotebookButton /></div></aside>;
    }
  })();
  return <div className={`t01-grid-item t01-grid-item--${block.type}`} style={spanStyle(block.span)}>{content}</div>;
};

export const SafetyNote: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="t01-safety"><TriangleAlert size={15} /><span>{children}</span></div>;
