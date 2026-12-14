import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, GitBranch, Layers3, Network, Search } from 'lucide-react';
import { useEvoLearning } from '../../education/EvoLearningContext';
import { traceCompetency } from '../../education/knowledgeGraph';
import type { KnowledgeNode } from '../../education/contracts';
import { STATUS_LABELS, statusTone } from './learningUi';

const KIND_LABELS: Record<KnowledgeNode['kind'], string> = {
  SPECIALIZATION: 'Especialización', STAGE: 'Etapa', MODULE: 'Módulo', UNIT: 'Unidad', LESSON: 'Lección',
  PRACTICE: 'Práctica', ASSESSMENT: 'Evaluación', PROJECT: 'Proyecto', COMPETENCY: 'Competencia', SURFACE: 'Superficie',
};

export const EvoKnowledgeGraphExplorer: React.FC<{
  initialNodeId?: string;
  onOpenActivity: (activityId: string) => void;
  onOpenCompetency: (competencyId: string) => void;
}> = ({ initialNodeId, onOpenActivity, onOpenCompetency }) => {
  const { curriculumEngine, evaluations } = useEvoLearning();
  const graph = curriculumEngine.graph;
  const [selectedId, setSelectedId] = useState(initialNodeId || 'comp-method-evidence');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KnowledgeNode['kind'] | 'ALL'>('ALL');
  const audit = useMemo(() => curriculumEngine.audit(), [curriculumEngine]);
  const layout = useMemo(() => {
    const competencies = curriculumEngine.curriculum.competencies;
    const depths = new Map<string, number>();
    const depth = (id: string, seen = new Set<string>()): number => {
      if (depths.has(id)) return depths.get(id)!;
      if (seen.has(id)) return 0;
      seen.add(id);
      const item = competencies.find(comp => comp.id === id);
      const value = !item?.prerequisiteCompetencyIds.length ? 0 : 1 + Math.max(...item.prerequisiteCompetencyIds.map(pre => depth(pre, new Set(seen))));
      depths.set(id, value); return value;
    };
    const layers = new Map<number, typeof competencies>();
    competencies.forEach(item => { const d = depth(item.id); layers.set(d, [...(layers.get(d) || []), item]); });
    const positions = new Map<string, { x: number; y: number }>();
    const maxDepth = Math.max(...layers.keys());
    layers.forEach((items, d) => items.forEach((item, index) => positions.set(item.id, { x: 80 + (maxDepth ? d * (1020 / maxDepth) : 500), y: 48 + index * Math.max(62, 610 / Math.max(1, items.length)) })));
    return { positions, height: Math.max(700, ...[...layers.values()].map(items => 90 + items.length * 70)) };
  }, [curriculumEngine]);
  const results = graph.nodes.filter(node => (kind === 'ALL' || node.kind === kind) && `${node.label} ${node.id}`.toLowerCase().includes(query.toLowerCase())).slice(0, 80);
  const selected = graph.nodes.find(node => node.id === selectedId) || graph.nodes[0];
  const outgoing = graph.adjacency[selected.id] || [];
  const incoming = graph.reverseAdjacency[selected.id] || [];
  const selectedCompetency = selected.kind === 'COMPETENCY' ? traceCompetency(graph, selected.id) : null;
  const nodeLabel = (id: string) => graph.nodes.find(node => node.id === id)?.label || id;
  const isActivity = (id: string) => Boolean(curriculumEngine.getLesson(id) || curriculumEngine.getPractice(id) || curriculumEngine.getProject(id) || curriculumEngine.getAssessment(id));

  return <div className="space-y-5" data-testid="knowledge-graph-explorer">
    <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end"><div><span className="font-mono-tech text-[10px] uppercase tracking-widest text-cyan-300">Grafo derivado · una sola fuente curricular</span><h2 className="mt-2 font-display text-2xl font-black text-white">Prerrequisitos, actividades y reconocimiento cruzado</h2><p className="mt-1 text-sm text-zinc-400">{audit.counts.graphNodes} nodos · {audit.counts.graphEdges} aristas · {audit.counts.sharedCompetencies} competencias compartidas.</p></div><div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono-tech text-[10px] ${audit.valid ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-red-400/30 text-red-300'}`}><CheckCircle2 size={14} />{audit.valid ? 'AUDITORÍA VÁLIDA · 0 CICLOS' : `${audit.errors.length} ERRORES`}</div></div>
    <section className="overflow-hidden rounded-3xl border border-zinc-800 bg-[#0c1018]">
      <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3"><span className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-widest text-zinc-400"><Network size={15} className="text-cyan-300" />Mapa de prerrequisitos de competencias</span><span className="hidden text-[11px] text-zinc-500 sm:block">Seleccioná un nodo para inspeccionar su trazabilidad</span></div>
      <div className="overflow-x-auto"><svg viewBox={`0 0 1180 ${layout.height}`} className="min-w-[960px]" role="img" aria-label="Grafo acíclico de competencias">
        <defs><marker id="evo-graph-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#52525b" /></marker></defs>
        {curriculumEngine.curriculum.competencies.flatMap(competency => competency.prerequisiteCompetencyIds.map(preId => {
          const from = layout.positions.get(preId); const to = layout.positions.get(competency.id); if (!from || !to) return null;
          const active = selected.id === competency.id || selected.id === preId;
          return <path key={`${preId}-${competency.id}`} d={`M ${from.x} ${from.y} C ${(from.x + to.x) / 2} ${from.y}, ${(from.x + to.x) / 2} ${to.y}, ${to.x - 82} ${to.y}`} fill="none" stroke={active ? '#22d3ee' : '#3f3f46'} strokeWidth={active ? 1.8 : 1} strokeOpacity={active ? 0.9 : 0.55} markerEnd="url(#evo-graph-arrow)" />;
        }))}
        {curriculumEngine.curriculum.competencies.map(competency => {
          const pos = layout.positions.get(competency.id)!; const active = selected.id === competency.id; const status = evaluations[competency.id]?.status;
          const demonstrated = status === 'DEMONSTRATED_SIMULATED' || status === 'VALIDATED_REAL';
          const short = competency.title.length > 24 ? `${competency.title.slice(0, 23)}…` : competency.title;
          return <g key={competency.id} transform={`translate(${pos.x - 78}, ${pos.y - 25})`} role="button" tabIndex={0} aria-label={competency.title} onClick={() => setSelectedId(competency.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') setSelectedId(competency.id); }} className="cursor-pointer outline-none">
            <rect width="156" height="52" rx="11" fill={active ? '#10333d' : demonstrated ? '#102a2a' : '#11151f'} stroke={active ? '#22d3ee' : competency.availability === 'PLANNED' ? '#a16207' : '#3f3f46'} strokeWidth={active ? 2 : 1} />
            <text x="10" y="16" fill={competency.availability === 'PLANNED' ? '#fbbf24' : '#22d3ee'} fontSize="8" fontFamily="monospace">{competency.domain}{competency.availability === 'PLANNED' ? ' · PLAN' : ''}</text>
            <text x="10" y="33" fill="#f4f4f5" fontSize="10" fontWeight="700">{short}</text>
            <circle cx="144" cy="14" r="4" fill={demonstrated ? '#34d399' : status === 'COMPREHENSION_VERIFIED' ? '#38bdf8' : status && status !== 'NOT_STARTED' ? '#fbbf24' : '#52525b'} />
          </g>;
        })}
      </svg></div>
    </section>
    <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
      <section className="rounded-2xl border border-zinc-800 bg-[#0c1018] p-4"><div className="flex items-center gap-2 rounded-xl bg-zinc-950 px-3"><Search size={15} className="text-zinc-500" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar entre todos los nodos…" className="w-full bg-transparent py-2.5 text-xs text-white outline-none" /></div><select aria-label="Tipo de nodo" value={kind} onChange={event => setKind(event.target.value as typeof kind)} className="mt-2 w-full rounded-xl bg-zinc-950 px-3 py-2.5 text-xs text-zinc-300"><option value="ALL">Todos los tipos · {graph.nodes.length}</option>{Object.entries(KIND_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><div className="mt-3 max-h-[390px] space-y-1.5 overflow-y-auto">{results.map(node => <button key={node.id} type="button" onClick={() => setSelectedId(node.id)} className={`w-full rounded-xl border p-3 text-left ${selected.id === node.id ? 'border-cyan-400/50 bg-cyan-400/[0.06]' : 'border-zinc-800/70 hover:border-zinc-700'}`}><div className="font-mono-tech text-[8px] uppercase text-zinc-500">{KIND_LABELS[node.kind]}</div><div className="mt-1 line-clamp-2 text-xs font-bold text-zinc-200">{node.label}</div></button>)}{results.length === 80 && <div className="p-2 text-center text-[10px] text-zinc-500">Mostrando los primeros 80; refiná la búsqueda.</div>}</div></section>
      <section className="rounded-2xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><span className="font-mono-tech text-[10px] uppercase text-cyan-300">{KIND_LABELS[selected.kind]} · {selected.availability}</span><h3 className="mt-2 text-lg font-black text-white">{selected.label}</h3><code className="mt-1 block break-all text-[10px] text-zinc-500">{selected.id}</code></div>{selected.kind === 'COMPETENCY' && <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full border px-2.5 py-1 font-mono-tech text-[9px] ${statusTone(evaluations[selected.id]?.status || 'UNKNOWN')}`}>{STATUS_LABELS[evaluations[selected.id]?.status || 'UNKNOWN']}</span><button type="button" onClick={() => onOpenCompetency(selected.id)} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-[11px] text-zinc-300">Abrir competencia</button></div>}{isActivity(selected.id) && <button type="button" onClick={() => onOpenActivity(selected.id)} className="rounded-lg bg-amber-400 px-3 py-2 text-xs font-black text-zinc-950">ABRIR ACTIVIDAD</button>}</div>
        {selectedCompetency && <div className="mt-5 grid gap-3 md:grid-cols-3"><TraceCard icon={<GitBranch size={15} />} title="Actividades que enseñan / evalúan" values={selectedCompetency.activities.map(nodeLabel)} /><TraceCard icon={<Layers3 size={15} />} title="Superficies de ejecución" values={selectedCompetency.surfaces.map(nodeLabel)} /><TraceCard icon={<Network size={15} />} title="Rutas que la reconocen" values={selectedCompetency.specializations.map(nodeLabel)} /></div>}
        <div className="mt-6 grid gap-4 lg:grid-cols-2"><EdgeList title="Relaciones salientes" icon={<ArrowUpRight size={15} />} edges={outgoing} nodeLabel={nodeLabel} onSelect={setSelectedId} /><EdgeList title="Relaciones entrantes" icon={<ArrowDownLeft size={15} />} edges={incoming} nodeLabel={nodeLabel} onSelect={setSelectedId} incoming /></div>
      </section>
    </div>
  </div>;
};

function TraceCard({ icon, title, values }: { icon: React.ReactNode; title: string; values: string[] }) {
  return <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4"><div className="flex items-center gap-2 text-xs font-bold text-zinc-300">{icon}{title}</div><div className="mt-1 font-mono text-[10px] text-cyan-300">{values.length} vínculo(s)</div><ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-[11px] leading-5 text-zinc-500">{values.slice(0, 12).map(item => <li key={item}>· {item}</li>)}</ul></div>;
}
function EdgeList({ title, icon, edges, nodeLabel, onSelect, incoming = false }: { title: string; icon: React.ReactNode; edges: Array<{ from: string; to: string; relation: string }>; nodeLabel: (id: string) => string; onSelect: (id: string) => void; incoming?: boolean }) {
  return <div><h4 className="mb-2 flex items-center gap-2 text-xs font-bold text-zinc-300">{icon}{title} ({edges.length})</h4><div className="max-h-64 space-y-1.5 overflow-y-auto">{edges.map(edge => { const id = incoming ? edge.from : edge.to; return <button key={`${edge.from}:${edge.relation}:${edge.to}`} type="button" onClick={() => onSelect(id)} className="flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-left hover:border-cyan-400/30"><span className="line-clamp-2 text-[11px] text-zinc-300">{nodeLabel(id)}</span><span className="shrink-0 font-mono text-[8px] text-cyan-400">{edge.relation}</span></button>; })}{!edges.length && <div className="rounded-lg border border-dashed border-zinc-800 p-4 text-xs text-zinc-500">Sin aristas en esta dirección.</div>}</div></div>;
}
