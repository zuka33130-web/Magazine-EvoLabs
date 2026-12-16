import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Download, ExternalLink, Lightbulb, Save, ShieldCheck } from 'lucide-react';
import { TOMO01_LAB_PAGES, TOMO01_PAGE_BY_ID, TOMO01_SOURCES_PAGE } from './curriculum';
import { CommandBlock, EvidenceBadge, EvidenceInput, NotebookButton } from './EditorialPrimitives';
import { readEvidenceSnapshot, TOMO01_NOTEBOOK_EVENT, useEvidenceValue, useEvidenceValues } from './evidenceStore';
import { downloadPracticeDataset, TOMO01_DATASET_BY_LAB } from './learning/datasets';
import { TOMO01_LAB_PEDAGOGY } from './learning/labPedagogy';
import { learningStore, useLearningStore } from './learning/learningStore';
import { evaluateLabRubric, labDemonstrated, validateLabPractice } from './learning/progression';
import { TOMO01_UNIT_BY_ID } from './learning/units';
import type { LabPedagogy, PracticeRecord } from './learning/types';
import type { Tomo01Lab } from './types';

const RUNS = ['A1', 'B1', 'B2', 'A2', 'A3', 'B3'] as const;
const DOCUMENTARY_RUNS = ['R1', 'R2', 'R3'] as const;
const pad = (value: number) => String(value).padStart(3, '0');
const LEVELS = { 1: 'NIVEL 1 · INICIAL', 2: 'NIVEL 2 · APLICADO', 3: 'NIVEL 3 · AVANZADO', 4: 'NIVEL 4 · SANDBOX EXPERTO' } as const;
const OPTICAL_BALANCED_A = new Set(['EVO-L04', 'EVO-M06', 'EVO-M04']);

function designDensity(lab: Tomo01Lab): 'roomy' | 'balanced' | 'compact' {
  const characters = [lab.technicalReality, lab.claim || '', lab.equipment, ...lab.prerequisites, ...lab.concepts,
    lab.objective, lab.hypothesis, ...lab.requirements, lab.baseline, ...lab.controls, ...lab.steps,
    lab.command.code, lab.command.explanation, ...lab.tools.flatMap((tool) => [tool.name, tool.access, tool.purpose, tool.limits]), lab.guardrail].join(' ').length;
  const score = characters + lab.command.code.split('\n').length * 28;
  if (OPTICAL_BALANCED_A.has(lab.id)) return 'balanced';
  return score >= 2700 ? 'compact' : score >= 2450 ? 'balanced' : 'roomy';
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function parseMetric(raw: string) {
  if (!raw.trim()) return null;
  const normalized = raw.trim().replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function formatNumber(value: number | null) {
  if (value === null) return '—';
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 3 }).format(value);
}

const ContractItem: React.FC<{ n: string; title: string; children: React.ReactNode; className?: string }> = ({ n, title, children, className = '' }) => (
  <section className={`t01-contract-item ${className}`} data-lab-field={n}><h3><span>{n}</span>{title}</h3>{children}</section>
);

const StringList: React.FC<{ items: string[]; ordered?: boolean }> = ({ items, ordered = false }) => {
  const Tag = ordered ? 'ol' : 'ul';
  return <Tag className="t01-compact-list">{items.map((item, i) => <li key={i}>{item}</li>)}</Tag>;
};

const PageLink: React.FC<{ pageId: string; onSelectPage?: (page: number) => void; children: React.ReactNode }> = ({ pageId, onSelectPage, children }) => {
  const page = TOMO01_PAGE_BY_ID.get(pageId);
  if (!page) return <span>{children}</span>;
  return <a href={`#magazine-page-${pad(page)}`} data-page-target={page} onClick={(event) => { if (onSelectPage) { event.preventDefault(); onSelectPage(page); } }}>{children}</a>;
};

const LabPreparation: React.FC<{ pedagogy: LabPedagogy; onSelectPage?: (page: number) => void }> = ({ pedagogy, onSelectPage }) => {
  const { profile } = useLearningStore();
  const missingUnits = pedagogy.requiredUnits.filter((id) => !profile.units[id]?.evaluatedAt);
  const missingLabs = pedagogy.requiredLabs.filter((id) => !labDemonstrated(profile, id));
  return (
    <div className="t01-lab-preparation">
      <strong>Ruta sugerida{missingUnits.length || missingLabs.length ? ' · preparación pendiente (no bloquea)' : ' · base registrada'}:</strong>
      <span>{pedagogy.requiredUnits.map((id) => {
        const unit = TOMO01_UNIT_BY_ID.get(id);
        return unit ? <PageLink key={id} pageId={unit.pageId} onSelectPage={onSelectPage}>{id}{missingUnits.includes(id) ? '○' : '✓'}</PageLink> : id;
      })}{pedagogy.requiredLabs.map((id) => <span key={id} className="t01-lab-preparation__lab">{id}{missingLabs.includes(id) ? '○' : '✓'}</span>)}</span>
    </div>
  );
};

const LabStepGuide: React.FC<{ pedagogy: LabPedagogy }> = ({ pedagogy }) => {
  const dataset = TOMO01_DATASET_BY_LAB.get(pedagogy.labId);
  return <section className="t01-step-guide" data-lab-field="08">
    <div className="t01-step-guide__head"><h3><span>08</span>{pedagogy.modality === 'Guiado' ? 'Pasos modelados: acción → propósito → observación' : pedagogy.modality === 'Investigación' ? 'Andamiaje de investigación · adaptalo sin perder controles' : 'Andamiaje opcional · diseñá y defendé tu recorrido'}</h3><div className="t01-step-guide__resource">{dataset ? <><small><strong>{dataset.id} · ESCENARIO ILUSTRATIVO · {dataset.filename}.</strong> {dataset.description}</small><button type="button" className="no-print" onClick={() => downloadPracticeDataset(dataset.id)}><Download size={10} />CSV</button></> : <small>Guardá el original al terminar cada operación; un error reversible también es evidencia.</small>}</div></div>
    <div className="t01-step-guide__rows">
      {pedagogy.stepGuides.map((step, index) => <div className="t01-step-guide__row" key={index}><b>{String(index + 1).padStart(2, '0')}</b><p><strong className="t01-step-guide__inline-label">Acción: </strong>{step.action}</p><p><strong className="t01-step-guide__inline-label">Propósito: </strong>{step.why}</p><p><strong className="t01-step-guide__inline-label">Observación / límite: </strong>{step.expect}</p></div>)}
    </div>
  </section>;
};

const LabHeader: React.FC<{ lab: Tomo01Lab; pedagogy: LabPedagogy; part: 'A' | 'B'; onSelectPage?: (page: number) => void }> = ({ lab, pedagogy, part, onSelectPage }) => {
  const pages = TOMO01_LAB_PAGES[lab.id];
  const otherPart = part === 'A' ? 'B' : 'A';
  const target = pages[otherPart];
  return <header className={`t01-lab__header ${part === 'B' ? 'is-analysis' : ''}`}>
    <div className="t01-lab__id"><span>{lab.kind}</span><strong>{lab.id}</strong><span>{LEVELS[lab.level]}</span><span className={`t01-lab__modality is-${pedagogy.modality.toLowerCase().replace(/\s/g, '-')}`}>{pedagogy.modality.toUpperCase()}</span><span>CARA {part}/2 · 16/16 + RÚBRICA</span></div>
    <h2>{part === 'B' ? 'Analizar, contrastar y decidir.' : lab.title}</h2>
    <p className="t01-lab__subtitle">{part === 'B' ? `${lab.title} · ${lab.subtitle}` : lab.subtitle}</p>
    <div className="t01-lab__pedagogy-meta"><span>{pedagogy.estimatedMinutes} min práctica</span><span>{pedagogy.risk}</span><span>Competencias: {pedagogy.competencyIds.join(' · ')}</span><span>{pedagogy.runDesign === 'abba' ? 'Diseño ABBA · n≥3' : 'Registro documental · sin ABBA'}</span></div>
    <nav className="t01-lab__spread-nav" aria-label={`Caras del protocolo ${lab.id}`}>
      {part === 'B' ? <ArrowLeft size={11} aria-hidden="true" /> : <ShieldCheck size={11} aria-hidden="true" />}
      <span>{part === 'A' ? `CARA A · DISEÑO Y EJECUCIÓN · p.${pad(pages.A)}` : `CARA B · INTERPRETACIÓN Y REGISTRO · p.${pad(pages.B)}`}</span>
      <a href={`#magazine-page-${pad(target)}`} data-page-target={target} onClick={(event) => { if (onSelectPage) { event.preventDefault(); onSelectPage(target); } }}>Ir a cara {otherPart} · p.{pad(target)} {part === 'A' && <ArrowRight size={10} />}</a>
    </nav>
  </header>;
};

const RubricCriterion: React.FC<{ labId: string; index: number; text: string; critical: boolean }> = ({ labId, index, text, critical }) => {
  const key = `${labId}.rubric.${index}`;
  const [value, setValue] = useEvidenceValue(key);
  const selectId = `${labId}-rubric-${index}`;
  return <label className="t01-lab-rubric__row" htmlFor={selectId}><span><b>{index + 1}</b>{text}{critical && <em className="t01-lab-rubric__critical">CRÍTICO · exige 2</em>}</span><select id={selectId} data-evidence-key={key} value={value} onChange={(event) => setValue(event.target.value)} aria-label={`Criterio ${index + 1}: ${text}`}><option value="">—</option><option value="0">0 · falta</option><option value="1">1 · parcial</option><option value="2">2 · evidenciado</option></select></label>;
};

const LabHints: React.FC<{ pedagogy: LabPedagogy }> = ({ pedagogy }) => {
  const key = `${pedagogy.labId}.hintsUsed`;
  const [raw, setRaw] = useEvidenceValue(key);
  const used = Math.max(0, Math.min(3, Number(raw) || 0));
  return <section className="t01-lab-hints"><div className="t01-lab-support__title"><Lightbulb size={11} /><strong>Pistas progresivas · no restan intentos</strong><span>{used}/3 usadas</span></div><ol className="t01-lab-hints__print">{pedagogy.hints.map((hint, index) => <li key={index}><strong>{index + 1}.</strong> {hint}</li>)}</ol><div className="t01-lab-hints__screen no-print">{pedagogy.hints.map((hint, index) => index < used ? <p key={index}><strong>Pista {index + 1}:</strong> {hint}</p> : index === used ? <button type="button" key={index} onClick={() => setRaw(String(index + 1))}>Mostrar pista {index + 1} · {['representar', 'recordar la relación', 'primer paso'][index]}</button> : null)}</div></section>;
};

const DocumentaryFields: React.FC<{ lab: Tomo01Lab; pedagogy: LabPedagogy }> = ({ lab, pedagogy }) => (
  <>
    <div className="t01-runs__inputs t01-runs__inputs--documentary">
      {DOCUMENTARY_RUNS.map((run, index) => <EvidenceInput key={run} id={`${lab.id}.capture.${run}`} label={`${run} · ${['escena / fuente original', 'repetición / contraste', 'comprobación / retorno'][index]}`} placeholder="Dato, referencia o UNKNOWN" />)}
    </div>
    <p className="t01-runs__caveat"><strong>Protocolo documental:</strong> este pliego no compara una condición B ni calcula Δ causal. Conservá salida, manual o CSV original; separá lo reportado de lo verificado. {pedagogy.sourceScope === 'provided-case-or-own-pc' ? 'El caso suministrado permite aprender sin intervenir tu equipo.' : 'No cambies configuración para completar una celda.'}</p>
  </>
);

const AbbaFields: React.FC<{ lab: Tomo01Lab }> = ({ lab }) => {
  const keys = RUNS.map((run) => `${lab.id}.run.${run}`);
  const rawValues = useEvidenceValues(keys);
  const values = rawValues.map(parseMetric);
  const a = values.filter((_, i) => RUNS[i].startsWith('A')).filter((v): v is number => v !== null);
  const b = values.filter((_, i) => RUNS[i].startsWith('B')).filter((v): v is number => v !== null);
  const medianA = median(a); const medianB = median(b);
  const delta = medianA !== null && medianB !== null && medianA !== 0 ? ((medianB - medianA) / Math.abs(medianA)) * 100 : null;
  const range = (list: number[]) => list.length ? `${formatNumber(Math.min(...list))}–${formatNumber(Math.max(...list))}` : '—';
  const rangesOverlap = a.length && b.length ? Math.min(...a) <= Math.max(...b) && Math.min(...b) <= Math.max(...a) : null;
  const invalid = rawValues.filter((raw) => raw.trim() && parseMetric(raw) === null).length;
  return <>
    <div className="t01-runs__inputs">{RUNS.map((run) => <EvidenceInput key={run} id={`${lab.id}.run.${run}`} label={`${run} · ${run[0] === 'A' ? 'base' : 'cambio'}`} placeholder="—" inputMode="decimal" />)}</div>
    <div className="t01-runs__derived" aria-live="polite"><span>Mediana A <strong>{formatNumber(medianA)}</strong> <small>n={a.length}</small></span><span>Rango A <strong>{range(a)}</strong></span><span>Mediana B <strong>{formatNumber(medianB)}</strong> <small>n={b.length}</small></span><span>Rango B <strong>{range(b)}</strong></span><span>Δ medianas <strong>{delta === null ? '—' : `${delta > 0 ? '+' : ''}${formatNumber(delta)}%`}</strong><small>{rangesOverlap === null ? 'faltan datos' : rangesOverlap ? 'rangos superpuestos' : 'rangos disjuntos'}</small></span></div>
    <p className="t01-runs__caveat">Descriptivo de tus entradas: no corrige deriva, estima un IC ni asigna causalidad. Requiere ≥3 corridas por condición y una segunda sesión para afirmar repetibilidad. {invalid > 0 && <strong>Revisá {invalid} entrada(s) no numérica(s).</strong>}</p>
  </>;
};

const LabEvidenceRecord: React.FC<{ lab: Tomo01Lab; pedagogy: LabPedagogy }> = ({ lab, pedagogy }) => {
  const { profile, ready } = useLearningStore();
  const [classification, setClassification] = useEvidenceValue(`${lab.id}.classification`);
  const [guardrailState, setGuardrailState] = useEvidenceValue(`${lab.id}.guardrailState`);
  const [origin, setOrigin] = useEvidenceValue(`${lab.id}.origin`);
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState<'ok' | 'pending' | 'error'>('pending');
  const [saving, setSaving] = useState(false);
  const saved = profile.practices[lab.id];
  const liveRubricRaw = useEvidenceValues(pedagogy.approvalCriteria.map((_, index) => `${lab.id}.rubric.${index}`));
  const liveRubric = liveRubricRaw.map((value) => value === '' ? -1 : Number(value));
  const liveRubricResult = evaluateLabRubric(pedagogy, liveRubric);
  const save = async () => {
    setSaving(true); setMessage('');
    try {
      await learningStore.syncLegacyV1();
      const responses = Object.fromEntries(readEvidenceSnapshot().filter((entry) => entry.key.startsWith(`${lab.id}.`)).map((entry) => [entry.key.slice(lab.id.length + 1), entry.value]));
      const rubric = pedagogy.approvalCriteria.map((_, index) => Number(responses[`rubric.${index}`]));
      const errors = validateLabPractice(pedagogy, responses, rubric);
      if (errors.length) { setMessageKind('error'); setMessage(errors.join(' ')); return; }
      const rubricResult = evaluateLabRubric(pedagogy, rubric);
      const conclusiveRecord = Boolean(responses.classification) && responses.classification !== 'INCONCLUSO';
      const selectedOrigin = (responses.origin || (pedagogy.sourceScope === 'disposable-vm' ? 'disposable-vm' : pedagogy.sourceScope === 'own-pc' ? 'own-pc' : 'provided-case')) as PracticeRecord['origin'];
      const guardrailsPassed = ['CUMPLIDOS', 'NO_APLICA'].includes(responses.guardrailState || '');
      const supportLevel = !rubricResult.passed || !conclusiveRecord ? 'review' : Number(responses.hintsUsed || 0) > 0 ? 'with-hints' : 'independent';
      const summary = [responses.rationale, `Anomalías / exclusiones: ${responses.anomalies}`, responses.transfer ? `Transferencia: ${responses.transfer}` : '', `Origen: ${selectedOrigin}; clase: ${responses.classification || 'documental'}; rúbrica: ${rubric.join('/')}`].filter(Boolean).join('\n');
      const attachedIds = profile.evidence.filter((item) => item.ownerId === lab.id).map((item) => item.id);
      const evidenceIds = [...new Set([`practice:${lab.id}`, ...attachedIds, ...(saved?.evidenceIds || [])])].slice(0, 30);
      await learningStore.savePractice({ activityId: lab.id, summary, responses, rubric, evidenceIds, guardrailsPassed, supportLevel, origin: selectedOrigin });
      const previousConclusion = profile.notes.find((note) => note.ownerId === lab.id && note.kind === 'conclusion' && note.tags.includes(lab.id));
      await learningStore.saveNote({ id: previousConclusion?.id, ownerId: lab.id, kind: 'conclusion', text: summary, tags: [lab.id, pedagogy.modality, selectedOrigin] });
      const demonstrated = rubricResult.passed && conclusiveRecord;
      setMessageKind(demonstrated ? 'ok' : 'pending');
      setMessage(demonstrated
        ? `Práctica demostrada localmente · ${rubricResult.score}/10 y críticos en 2 · guardada en Mi ruta. No es validación física externa.`
        : !conclusiveRecord ? 'Registro INCONCLUSO guardado como borrador: falta evidencia para marcar el pliego como demostrado.'
          : `Borrador guardado · ${rubricResult.score}/10. Para demostrar: ≥8/10, críticos en 2${rubricResult.missingCritical.length ? ` (revisá criterio ${rubricResult.missingCritical.map((index) => index + 1).join(', ')})` : ''} y guardrails.`);
    } catch (error) { setMessageKind('error'); setMessage(`No se pudo guardar: ${error instanceof Error ? error.message : 'error local'}. Exportá un respaldo.`); }
    finally { setSaving(false); }
  };
  return (
    <section className={`t01-runs ${pedagogy.runDesign === 'none' ? 'is-documentary' : ''}`} aria-label={`Registro de evidencia ${lab.id}`}>
      <div className="t01-runs__head"><div><span>{pedagogy.runDesign === 'abba' ? 'REGISTRO METROLÓGICO · SECUENCIA CRUZADA' : 'REGISTRO DOCUMENTAL · TRES COMPROBACIONES'} · CARA B</span><h3>{lab.metric} <small>({lab.unit}{lab.lowerIsBetter ? ' · menor es mejor' : lab.lowerIsBetter === false ? ' · mayor es mejor sólo en la métrica principal' : ''})</small></h3></div><EvidenceBadge kind="MEDICIÓN DEL LECTOR" /></div>
      {pedagogy.runDesign === 'abba' ? <AbbaFields lab={lab} /> : <DocumentaryFields lab={lab} pedagogy={pedagogy} />}
      <div className="t01-runs__protocol-fields"><EvidenceInput id={`${lab.id}.threshold`} label={pedagogy.runDesign === 'abba' ? 'Umbral práctico previo' : 'Criterio previo'} placeholder="Antes de interpretar" /><EvidenceInput id={`${lab.id}.artifacts`} label="Original + hash / referencia" placeholder="CSV, salida o manual" /><EvidenceInput id={`${lab.id}.rationale`} label="Justificación, alcance y alternativa viva" placeholder="Qué demuestra, qué no y bajo qué condiciones" /></div>
      <div className="t01-runs__decision">
        {pedagogy.runDesign === 'abba' ? <label htmlFor={`${lab.id}-class`}><span>Clase de evidencia · decisión manual</span><select id={`${lab.id}-class`} data-evidence-key={`${lab.id}.classification`} value={classification} onChange={(e) => setClassification(e.target.value)}><option value="">Seleccionar…</option><option value="MEJORA_REAL">MEJORA REAL · repetida + segunda sesión</option><option value="VARIACION">VARIACIÓN · compatible con ruido</option><option value="CASO_AISLADO">CASO AISLADO · válido sólo aquí</option><option value="IRREPRODUCIBLE">IRREPRODUCIBLE · no se repite</option><option value="REGRESION">REGRESIÓN · revertir</option><option value="INCONCLUSO">INCONCLUSO · faltan controles/datos</option><option value="NO_APLICA">NO APLICA · plataforma no soportada</option></select></label>
          : <label htmlFor={`${lab.id}-class`}><span>Estado del registro documental</span><select id={`${lab.id}-class`} data-evidence-key={`${lab.id}.classification`} value={classification} onChange={(e) => setClassification(e.target.value)}><option value="">Seleccionar…</option><option value="DOCUMENTAL_COMPLETO">DOCUMENTAL COMPLETO</option><option value="INCONCLUSO">INCONCLUSO · faltan fuentes</option><option value="NO_APLICA">NO APLICA · justificado</option></select></label>}
        <label htmlFor={`${lab.id}-guardrail`}><span>Guardrails · chequeo manual</span><select id={`${lab.id}-guardrail`} data-evidence-key={`${lab.id}.guardrailState`} value={guardrailState} onChange={(e) => setGuardrailState(e.target.value)}><option value="">Sin evaluar…</option><option value="CUMPLIDOS">CUMPLIDOS · evidencia adjunta</option><option value="ROTOS">ROTOS · abortar / revertir</option><option value="NO_APLICA">NO APLICA · justificar</option></select></label>
        {pedagogy.sourceScope === 'provided-case-or-own-pc' && <label htmlFor={`${lab.id}-origin`}><span>Origen de esta evidencia</span><select id={`${lab.id}-origin`} data-evidence-key={`${lab.id}.origin`} value={origin} onChange={(event) => setOrigin(event.target.value)}><option value="">Declarar origen…</option><option value="provided-case">CASO SUMINISTRADO · didáctico</option><option value="own-pc">PC PROPIA · observación local</option><option value="disposable-vm">VM DESCARTABLE</option></select></label>}
        <EvidenceInput id={`${lab.id}.replica`} label="Réplica / segunda sesión" placeholder="Fecha + referencia o pendiente" />
      </div>
      <div className="t01-lab-anomalies"><EvidenceInput id={`${lab.id}.anomalies`} kind="textarea" label="Anomalías, exclusiones justificadas y error reversible practicado" placeholder="Qué salió distinto, qué fila/corrida excluiste por regla previa (sin borrar el original) y cómo comprobaste el retorno; si no hubo: Sin anomalías." /></div>
      <div className="t01-lab-rubric"><div className="t01-lab-rubric__head"><strong>Rúbrica · 0 falta / 1 parcial / 2 evidenciado · aprobación ≥8/10 + críticos en 2</strong><span>{liveRubricResult.complete ? `Actual ${liveRubricResult.score}/10 · ${liveRubricResult.missingCritical.length ? `crítico pendiente: ${liveRubricResult.missingCritical.map((index) => index + 1).join(', ')}` : 'críticos OK'}` : 'Completá los 5 criterios'}{saved ? ` · guardada ${new Date(saved.updatedAt).toLocaleDateString('es-AR')}` : ''}</span></div><div className="t01-lab-rubric__grid">{pedagogy.approvalCriteria.map((criterion, index) => <RubricCriterion key={index} labId={lab.id} index={index} text={criterion} critical={pedagogy.criticalCriteria.includes(index)} />)}</div><div className="t01-lab-save no-print"><button type="button" onClick={() => void save()} disabled={!ready || saving}><Save size={12} />{saving ? 'Guardando…' : 'Guardar práctica en Mi ruta'}</button>{labDemonstrated(profile, lab.id) && <span className="is-saved"><Check size={12} />Demostrada localmente</span>}<button type="button" className="t01-lab-save__route" onClick={() => window.dispatchEvent(new CustomEvent(TOMO01_NOTEBOOK_EVENT))}>Ver progreso</button></div>{message && <p className={`t01-lab-save-message no-print is-${messageKind}`} role="status">{message}</p>}</div>
    </section>
  );
};

export const LabProtocol: React.FC<{ lab: Tomo01Lab; part?: 'A' | 'B'; onSelectPage?: (page: number) => void }> = ({ lab, part = 'A', onSelectPage }) => {
  const pedagogy = TOMO01_LAB_PEDAGOGY[lab.id];
  if (!pedagogy) throw new Error(`Falta pedagogía v2 para ${lab.id}`);
  return (
    <div className={`t01-lab t01-lab--part-${part.toLowerCase()} t01-lab--${pedagogy.modality.toLowerCase().replace(/\s/g, '-')} ${pedagogy.runDesign === 'none' ? 'is-documentary' : ''}`} data-lab-id={lab.id} data-lab-density={designDensity(lab)} data-lab-part={part} data-lab-contract="16" data-lab-modality={pedagogy.modality} data-lab-run-design={pedagogy.runDesign}>
      <LabHeader lab={lab} pedagogy={pedagogy} part={part} onSelectPage={onSelectPage} />
      {part === 'A' ? <>
        <div className={`t01-lab__thesis ${lab.claim ? 'has-claim' : ''}`}>{lab.claim && <blockquote className="t01-myth-claim"><span>LO QUE CIRCULA</span><p>“{lab.claim.replace(/^“|”$/g, '')}”</p></blockquote>}<section className="t01-lab__reality"><span>QUÉ DICE LA ARQUITECTURA</span><p>{lab.technicalReality}</p></section></div>
        <div className="t01-contract-segment t01-contract-segment--design">
          <ContractItem n="01" title="ID + alcance + prerrequisitos"><p><strong>{lab.id} · pp. {pad(lab.page)}–{pad(lab.page + 1)}</strong> · {lab.equipment}</p><p><strong>Antes:</strong> {lab.prerequisites.join(' · ')}.</p><LabPreparation pedagogy={pedagogy} onSelectPage={onSelectPage} /><p className="t01-contract__sources">Fuentes: {lab.sourceIds.join(' · ')} · aparato pp. {TOMO01_SOURCES_PAGE}–{TOMO01_SOURCES_PAGE + 3}</p></ContractItem>
          <ContractItem n="02" title="Conceptos que vas a demostrar"><StringList items={lab.concepts} /></ContractItem>
          <ContractItem n="03" title="Objetivo"><p>{lab.objective}</p></ContractItem>
          <ContractItem n="04" title="Hipótesis falsable"><p>{lab.hypothesis}</p></ContractItem>
          <ContractItem n="05" title="Requisitos"><StringList items={lab.requirements} /></ContractItem>
          <ContractItem n="06" title="Baseline / condición A"><p>{lab.baseline}</p></ContractItem>
          <ContractItem n="07" title="Controles obligatorios"><StringList items={lab.controls} /></ContractItem>
        </div>
        <LabStepGuide pedagogy={pedagogy} />
        <section className="t01-contract-command" data-lab-field="09" aria-label="09 · Comando explicado y revisado"><CommandBlock command={lab.command} compact eyebrow="09 · COMANDO REVISADO" /></section>
        <ContractItem n="10" title="Instrumentos, acceso y límite metrológico" className="t01-contract-item--tools"><table className="t01-lab-tools"><thead><tr><th>Herramienta · costo/licencia</th><th>Para qué se usa</th><th>Qué NO certifica</th></tr></thead><tbody>{lab.tools.map((tool) => <tr key={tool.name}><th scope="row"><a href={tool.url} target="_blank" rel="noopener noreferrer">{tool.name}<ExternalLink size={8} /></a><small>{tool.access}</small></th><td>{tool.purpose}</td><td>{tool.limits}</td></tr>)}</tbody></table><div className="t01-lab__platform-grid"><p><strong>Plataforma y doble vía:</strong> {pedagogy.platformNotes}</p><p><strong>Alternativa $0 / abierta:</strong> {pedagogy.freeAlternative}</p></div></ContractItem>
        <div className="t01-lab__part-note"><strong>Antes de pasar a B:</strong> verificá ruta de retorno, originales y guardrail: <span>{lab.guardrail}</span></div>
      </> : <>
        <div className="t01-lab__question"><span>PREGUNTA A REFUTAR</span><p>{lab.hypothesis}</p></div>
        <aside className="t01-lab-scenario t01-lab-scenario--band"><span>{pedagogy.illustrativeExample.label} · NO ES TU RESULTADO</span><p>{pedagogy.illustrativeExample.text}</p></aside>
        <div className="t01-contract-segment t01-contract-segment--analysis"><ContractItem n="11" title="Resultado esperado"><p>{lab.expected}</p></ContractItem><ContractItem n="12" title="Interpretación por mecanismo"><p>{lab.interpretation}</p></ContractItem><ContractItem n="13" title="Errores frecuentes"><StringList items={lab.commonErrors} /></ContractItem><ContractItem n="14" title="Reversión / retorno seguro"><p>{lab.reversal}</p></ContractItem><ContractItem n="15" title="Evidencia a conservar"><StringList items={lab.evidence} /></ContractItem><ContractItem n="16" title="Regla de conclusión + guardrail"><p>{lab.conclusionRule}</p><p className="t01-guardrail"><strong>Guardrail:</strong> {lab.guardrail}</p></ContractItem></div>
        <LabEvidenceRecord lab={lab} pedagogy={pedagogy} />
        <div className="t01-lab-support"><LabHints pedagogy={pedagogy} /><section className="t01-lab-recovery"><div className="t01-lab-support__title"><ShieldCheck size={11} /><strong>Ejercicio de recuperación / reversión</strong></div><p>{pedagogy.recoveryDrill}</p></section></div>
        <section className="t01-lab__transfer"><div><span>TRANSFERENCIA · NO EXTRAPOLES SIN OTRA PRUEBA</span><ol><li>¿Qué observación habría refutado tu hipótesis?</li><li>¿El efecto supera la dispersión y el umbral práctico?</li><li>¿Qué cambia en otra RAM, formato, driver o carga?</li></ol></div><EvidenceInput id={`${lab.id}.transfer`} label="Alcance / próxima prueba" placeholder="Válido sólo para…; próximo discriminante…" /></section>
      </>}
      <div className="t01-lab__footer no-print"><NotebookButton label="Abrir Mi ruta, evidencias y respaldos" /><span>Campos v1 + progreso v2 locales · nada se envía a EVO</span></div>
    </div>
  );
};
