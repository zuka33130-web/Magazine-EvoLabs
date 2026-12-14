import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowRight, BookOpen, Cpu, FlaskConical, GraduationCap, Home, Search, Trophy, Wrench } from 'lucide-react';
import { VOLUMES_COLLECTION } from '../../data/collections';
import { EVO_MASTER_TOOLS_CATALOG } from '../../data/evoToolsData';
import { CANONICAL_LABS } from '../../data/evoCatalog';
import { EvoDialog, EvoStatusPill } from '../system/EvoPrimitives';

type CommandKind = 'all' | 'section' | 'tome' | 'lab' | 'tool';
interface CommandItem { id: string; kind: Exclude<CommandKind, 'all'>; title: string; subtitle: string; badge: string; icon: React.ReactNode; run: () => void; }

export interface EvoCommandCenterProps {
  open: boolean;
  onClose: () => void;
  onNavigateSection: (section: 'campus' | 'escuela' | 'laboratorios' | 'diagnosticar' | 'herramientas' | 'progreso') => void;
  onOpenLearning: () => void;
  onOpenTomo: (tomeNumber: string) => void;
  onOpenTool: (toolId: string) => void;
  onOpenLab: (lab: 'boot' | 'core' | 'hotswap' | 'matrix' | 'xray') => void;
  onOpenPracticeLab: (labId: string) => void;
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const FILTERS: Array<{ id: CommandKind; label: string }> = [
  { id: 'all', label: 'Todo' }, { id: 'section', label: 'Secciones' }, { id: 'tome', label: '12 tomos' }, { id: 'lab', label: 'Laboratorios' }, { id: 'tool', label: 'Herramientas' },
];

export const EvoCommandCenter: React.FC<EvoCommandCenterProps> = ({ open, onClose, onNavigateSection, onOpenLearning, onOpenTomo, onOpenTool, onOpenLab, onOpenPracticeLab }) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CommandKind>('all');
  const [selected, setSelected] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const items = useMemo<CommandItem[]>(() => {
    const sections: CommandItem[] = [
      { id: 'section-campus', kind: 'section', title: 'Campus EVO', subtitle: 'Centro de operaciones, continuidad y accesos principales', badge: 'CAMPUS', icon: <Home />, run: () => onNavigateSection('campus') },
      { id: 'section-learning', kind: 'section', title: 'EVO Education · Ciclo y rutas', subtitle: 'Especializaciones, módulos, lecciones, grafo y Workspace', badge: 'EDUCATION', icon: <GraduationCap />, run: onOpenLearning },
      { id: 'section-tomes', kind: 'section', title: 'Biblioteca de tomos', subtitle: 'Los 12 volúmenes y su recorrido editorial', badge: 'BIBLIOTECA', icon: <BookOpen />, run: () => onNavigateSection('escuela') },
      { id: 'section-labs', kind: 'section', title: 'Catálogo de laboratorios', subtitle: 'Bancos, estaciones, misiones y experimentos', badge: 'LABS', icon: <FlaskConical />, run: () => onNavigateSection('laboratorios') },
      { id: 'section-diagnose', kind: 'section', title: 'Analizar mi PC', subtitle: 'Autodetección, expedientes, DataCore y observabilidad', badge: 'DIAGNÓSTICO', icon: <Activity />, run: () => onNavigateSection('diagnosticar') },
      { id: 'section-tools', kind: 'section', title: 'Herramientas EVO', subtitle: 'Catálogo completo de instrumental técnico', badge: 'TOOLS', icon: <Wrench />, run: () => onNavigateSection('herramientas') },
      { id: 'section-progress', kind: 'section', title: 'Mi EVO · Progreso y evidencias', subtitle: 'Niveles, pasaporte técnico y expediente personal', badge: 'PROGRESO', icon: <Trophy />, run: () => onNavigateSection('progreso') },
    ];
    const tomes: CommandItem[] = VOLUMES_COLLECTION.map(tome => ({ id: `command-${tome.id}`, kind: 'tome', title: `Tomo ${tome.number} · ${tome.title}`, subtitle: tome.description, badge: `TOMO ${tome.number}`, icon: <BookOpen />, run: () => onOpenTomo(tome.number) }));
    const labs: CommandItem[] = [
      { id: 'command-lab-core', kind: 'lab', title: 'EVO Lab Core', subtitle: 'Intake de máquina, arquitectura, diagnóstico y pruebas', badge: 'MACHINE FIRST', icon: <Cpu />, run: () => onOpenLab('core') },
      ...CANONICAL_LABS.filter(lab => lab.status === 'DISPONIBLE' && lab.target).map(lab => ({ id: `command-${lab.id}`, kind: 'lab' as const, title: lab.title, subtitle: `${lab.description} · ${lab.category}`, badge: lab.tomo ? `TOMO ${lab.tomo}` : lab.kind, icon: <FlaskConical />, run: () => onOpenPracticeLab(lab.id) })),
    ];
    const tools: CommandItem[] = EVO_MASTER_TOOLS_CATALOG.map(tool => ({ id: `command-${tool.id}`, kind: 'tool', title: tool.name, subtitle: `${tool.whatItDoes} · ${tool.provenance}`, badge: tool.status, icon: <Wrench />, run: () => onOpenTool(tool.id) }));
    return [...sections, ...tomes, ...labs, ...tools];
  }, [onNavigateSection, onOpenLearning, onOpenTomo, onOpenTool, onOpenLab, onOpenPracticeLab]);

  const results = useMemo(() => {
    const needle = normalize(query.trim());
    return items.filter(item => (filter === 'all' || item.kind === filter) && (!needle || normalize(`${item.title} ${item.subtitle} ${item.badge}`).includes(needle))).slice(0, 40);
  }, [items, filter, query]);
  useEffect(() => { setSelected(0); }, [query, filter, open]);
  useEffect(() => { if (!open) { setQuery(''); setFilter('all'); } }, [open]);

  useEffect(() => { if (open && results[selected]) document.getElementById(`command-option-${results[selected].id}`)?.scrollIntoView({ block: 'nearest' }); }, [selected, open, results]);

  const execute = (item?: CommandItem) => { if (!item) return; onClose(); window.setTimeout(() => item.run(), 0); };
  return (
    <EvoDialog open={open} onClose={onClose} title="¿Qué querés aprender o comprobar?" eyebrow="EVO COMMAND · NAVEGACIÓN GLOBAL" description="Buscá por tema, síntoma, tomo, laboratorio o instrumento. Enter abre el resultado seleccionado." size="lg" className="evo-command-dialog" initialFocusRef={searchRef}>
      <div className="evo-command-search"><Search aria-hidden="true" /><input ref={searchRef} data-autofocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Ej.: latencia RAM, BSOD, redes, Tomo 11…" aria-label="Buscar en EVO Labs" role="combobox" aria-expanded="true" aria-controls="evo-command-results" aria-autocomplete="list" aria-activedescendant={results[selected] ? `command-option-${results[selected].id}` : undefined} onKeyDown={event => {
        if (event.key === 'ArrowDown') { event.preventDefault(); setSelected(value => Math.min(Math.max(0, results.length - 1), value + 1)); }
        if (event.key === 'ArrowUp') { event.preventDefault(); setSelected(value => Math.max(0, value - 1)); }
        if (event.key === 'Enter') { event.preventDefault(); execute(results[selected]); }
      }} /><EvoStatusPill tone="blue">{results.length} resultados</EvoStatusPill></div>
      <div className="evo-command-filters" role="group" aria-label="Filtrar resultados">{FILTERS.map(item => <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)} className={`evo-context-chip ${filter === item.id ? '!border-amber-400/50 !text-amber-300 !bg-amber-400/10' : ''}`}>{item.label}</button>)}</div>
      <div ref={listRef} id="evo-command-results" role="listbox" aria-label="Destinos encontrados" className="evo-command-results">
        {results.map((item, index) => <button id={`command-option-${item.id}`} key={item.id} type="button" role="option" aria-selected={selected === index} onMouseEnter={() => setSelected(index)} onClick={() => execute(item)} className={`evo-command-result ${selected === index ? 'is-selected' : ''}`}><span className="evo-command-result__icon">{item.icon}</span><span><strong>{item.title}</strong><small>{item.subtitle}</small></span><span>{item.badge}</span></button>)}
        {results.length === 0 && <div className="py-12 text-center"><Search className="mx-auto mb-3 h-7 w-7 text-zinc-600" /><p className="font-bold text-white">Sin coincidencias para “{query}”</p><p className="mt-2 text-xs text-zinc-500">Probá con un componente, una métrica, un síntoma o cambiá el filtro.</p><button type="button" className="evo-button evo-button--secondary evo-button--small mt-4" onClick={() => { setQuery(''); setFilter('all'); }}>Limpiar búsqueda<ArrowRight /></button></div>}
      </div>
    </EvoDialog>
  );
};
