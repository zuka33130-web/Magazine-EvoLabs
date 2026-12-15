import React from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import type { LessonDiagram } from '../../../education/contracts';

const tones = {
  yellow: 'border-amber-400/45 bg-amber-400/[0.08] text-amber-100',
  blue: 'border-cyan-400/40 bg-cyan-400/[0.07] text-cyan-100',
  green: 'border-emerald-400/40 bg-emerald-400/[0.07] text-emerald-100',
  neutral: 'border-zinc-700 bg-zinc-900/80 text-zinc-200',
};

export const Tomo01Diagram: React.FC<{ diagram: LessonDiagram }> = ({ diagram }) => {
  const ordered = [...diagram.nodes].sort((a, b) => {
    const ai = diagram.edges.findIndex(edge => edge.from === a.id);
    const bi = diagram.edges.findIndex(edge => edge.from === b.id);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
  });
  // Preserve declared order for cycles/branches; linear diagrams get a clear flow presentation.
  const linear = ordered.length === diagram.nodes.length && diagram.edges.length >= diagram.nodes.length - 1;
  const nodes = linear ? ordered : diagram.nodes;
  return (
    <figure className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#080b11] p-4 sm:p-5" data-diagram-id={diagram.id}>
      <figcaption className="mb-4 flex items-center justify-between gap-3">
        <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">{diagram.title}</span>
        <span className="font-mono text-[9px] text-zinc-600">MODELO FUNCIONAL</span>
      </figcaption>
      <div role="img" aria-label={diagram.alt} className={`grid gap-2 ${diagram.direction === 'vertical' ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-[repeat(auto-fit,minmax(130px,1fr))]'}`}>
        {nodes.map((node, index) => (
          <React.Fragment key={node.id}>
            <div className={`min-w-0 rounded-xl border p-3 ${tones[node.tone || 'neutral']}`}>
              <div className="text-xs font-black">{node.label}</div>
              <div className="mt-1 text-[11px] leading-5 opacity-80">{node.detail}</div>
            </div>
            {index < nodes.length - 1 && diagram.direction !== 'vertical' && <ArrowRight aria-hidden="true" className="mx-auto hidden self-center text-zinc-600 lg:hidden" size={16} />}
            {index < nodes.length - 1 && <ArrowDown aria-hidden="true" className={`mx-auto text-zinc-600 ${diagram.direction === 'vertical' ? '' : 'lg:hidden'}`} size={15} />}
          </React.Fragment>
        ))}
      </div>
      <ol className="sr-only">{diagram.edges.map((edge, index) => <li key={index}>{diagram.nodes.find(n => n.id === edge.from)?.label} → {edge.label ? `${edge.label} → ` : ''}{diagram.nodes.find(n => n.id === edge.to)?.label}</li>)}</ol>
      {diagram.footer && <p className="mt-4 border-t border-zinc-800/80 pt-3 text-[11px] leading-5 text-zinc-500">{diagram.footer}</p>}
    </figure>
  );
};
