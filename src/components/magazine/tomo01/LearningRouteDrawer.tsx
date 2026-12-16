import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowRight, Award, CheckCircle2, Clock3, Database, Download, FileArchive,
  FileCheck2, FileJson, FileSpreadsheet, History, LoaderCircle, NotebookPen, Paperclip,
  Plus, RefreshCw, Route, ShieldCheck, Trash2, Upload, X,
} from 'lucide-react';
import { TOMO01_CURRICULUM, TOMO01_LAB_PAGES, TOMO01_PAGE_BY_ID } from './curriculum';
import {
  clearEvidenceSnapshot, downloadEvidence, readEvidenceSnapshot, TOMO01_EVIDENCE_EVENT, type EvidenceEntry,
} from './evidenceStore';
import { resetEvaluationSessions } from './EvaluationPages';
import { TOMO01_COMPETENCIES } from './learning/competencies';
import { TOMO01_SYMPTOM_ROUTES } from './learning/concepts';
import { downloadPracticeDataset, TOMO01_PRACTICE_DATASETS } from './learning/datasets';
import { TOMO01_EVALUATIONS, TOMO01_EVALUATION_BY_ID } from './learning/evaluations';
import { TOMO01_LAB_PEDAGOGY } from './learning/labPedagogy';
import {
  downloadLearningBackup, learningStore, readProfileFile, sha256Hex, type LearningStoreState,
} from './learning/learningStore';
import { TOMO01_MODULES } from './learning/modules';
import { deriveUnitStatus, getLevelProgress, getNextLearningAction, labDemonstrated } from './learning/progression';
import type { CompetencyLevel, EvidenceReference, LearningProfileV2, NotebookNote } from './learning/types';
import { TOMO01_UNITS, TOMO01_UNIT_BY_ID } from './learning/units';

export type LearningDrawerTab = 'route' | 'competencies' | 'evidence' | 'journal' | 'backup' | 'legacy';

interface DrawerProps {
  onClose: () => void;
  onOffline: () => void;
  onNavigate: (page: number) => void;
  busy: boolean;
  initialTab: LearningDrawerTab;
  learning: LearningStoreState;
}

const TABS: Array<{ id: LearningDrawerTab; label: string; icon: React.ReactNode }> = [
  { id: 'route', label: 'Mi ruta', icon: <Route size={14} /> },
  { id: 'competencies', label: 'Competencias', icon: <Award size={14} /> },
  { id: 'evidence', label: 'Evidencias', icon: <FileCheck2 size={14} /> },
  { id: 'journal', label: 'Notas e historial', icon: <History size={14} /> },
  { id: 'backup', label: 'Respaldo y datasets', icon: <Database size={14} /> },
  { id: 'legacy', label: 'Campos v1', icon: <NotebookPen size={14} /> },
];
const STATUS_LABEL = { 'not-started': 'No iniciada', read: 'Leída', practiced: 'Practicada', evaluated: 'Evaluada', 'needs-review': 'Repaso sugerido', 'in-progress': 'En construcción', 'demonstrated-local': 'Demostrada localmente', 'review-recommended': 'Repaso recomendado' } as const;
const SUPPORT_LABEL = { independent: 'independiente', 'with-hints': 'con pistas', review: 'requiere repaso' } as const;
const dateTime = (iso?: string) => iso ? new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const passed = (profile: LearningProfileV2, id: string) => profile.attempts.some((attempt) => attempt.activityId === id && attempt.passed);

function ownerOptions() {
  return [
    { id: 'tomo01', label: 'Tomo 01 · nota general' },
    ...TOMO01_UNITS.map((unit) => ({ id: unit.id, label: `${unit.id} · ${unit.navTitle}` })),
    ...Object.values(TOMO01_LAB_PEDAGOGY).map((lab) => ({ id: lab.labId, label: `${lab.labId} · ${lab.modality}` })),
    ...TOMO01_EVALUATIONS.map((assessment) => ({ id: assessment.id, label: `${assessment.id} · ${assessment.title}` })),
  ];
}
const OWNERS = ownerOptions();
const STAGE_BY_BLOCK = new Map<string, number>(TOMO01_MODULES.map((module) => [module.id, module.stage]));

const RoutePanel: React.FC<{ profile: LearningProfileV2; goPage: (id: string) => void; goLab: (id: string) => void }> = ({ profile, goPage, goLab }) => {
  const level = getLevelProgress(profile);
  const next = getNextLearningAction(profile);
  const evaluated = TOMO01_UNITS.filter((unit) => profile.units[unit.id]?.evaluatedAt).length;
  const practicedLabs = Object.keys(TOMO01_LAB_PEDAGOGY).filter((id) => labDemonstrated(profile, id)).length;
  const evaluationsPassed = TOMO01_EVALUATIONS.filter((item) => passed(profile, item.id)).length;
  const dueUnits = TOMO01_UNITS.filter((unit) => deriveUnitStatus(profile.units[unit.id]) === 'needs-review');
  const [symptomId, setSymptomId] = useState(TOMO01_SYMPTOM_ROUTES[0].id);
  const symptom = TOMO01_SYMPTOM_ROUTES.find((route) => route.id === symptomId)!;
  const symptomUnit = TOMO01_UNIT_BY_ID.get(symptom.firstUnitId)!;
  return <div className="t01-route-panel">
    <div className="t01-route-metrics">
      <div><span>NIVEL LOCAL ACTUAL</span><strong>{level.level}</strong><small>{level.demonstrated}/20 competencias · no es certificación externa</small></div>
      <div><span>UNIDADES</span><strong>{evaluated}<i>/73</i></strong><small>{dueUnits.length ? `${dueUnits.length} con repaso sugerido` : 'Sin repasos vencidos'}</small></div>
      <div><span>PLIEGOS CON RÚBRICA</span><strong>{practicedLabs}<i>/26</i></strong><small>≥8/10 + críticos en 2 + guardrails</small></div>
      <div><span>EVALUACIONES</span><strong>{evaluationsPassed}<i>/7</i></strong><small>E1–E6 ≥80 % · E7 integral</small></div>
    </div>
    <section className="t01-next-action">
      <div><span>PRÓXIMA MEJOR ACCIÓN</span><h3>{next.title}</h3><p>{next.reason}</p>{level.nextLevel && <small>Para {level.nextLevel}: faltan {level.missingForNext.join(' · ') || 'consolidar evidencias'}.</small>}</div>
      {'pageId' in next && <button type="button" className="t01-route-primary" onClick={() => goPage(next.pageId)}>Abrir destino<ArrowRight size={15} /></button>}
    </section>
    {dueUnits.length > 0 && <section className="t01-route-section"><div className="t01-route-section__head"><h3><Clock3 size={14} />Repaso espaciado sugerido · 2 / 7 / 21 días</h3><span>No es una penalización</span></div><div className="t01-route-chip-list">{dueUnits.slice(0, 12).map((unit) => <button type="button" key={unit.id} onClick={() => goPage(unit.pageId)}>{unit.id} · {unit.navTitle}<small>{dateTime(profile.units[unit.id]?.reviewDueAt)}</small></button>)}</div></section>}
    <section className="t01-route-section"><div className="t01-route-section__head"><h3>Las siete etapas</h3><span>Podés abrir cualquier página; la preparación nunca bloquea</span></div><div className="t01-stage-list">{([1, 2, 3, 4, 5, 6, 7] as const).map((stage) => {
      const units = TOMO01_UNITS.filter((unit) => unit.stage === stage);
      const done = units.filter((unit) => profile.units[unit.id]?.evaluatedAt).length;
      const assessment = TOMO01_EVALUATIONS[stage - 1];
      const stageEntries = TOMO01_CURRICULUM.filter((entry) => STAGE_BY_BLOCK.get(entry.blockId) === stage);
      const labs = stageEntries.filter((entry) => entry.labId && entry.labPart === 'A');
      const labsDone = labs.filter((entry) => labDemonstrated(profile, entry.labId!)).length;
      const nextEntry = stageEntries.find((entry) => (entry.unitId && entry.unitPage === 1 && !profile.units[entry.unitId]?.evaluatedAt) || (entry.labId && entry.labPart === 'A' && !labDemonstrated(profile, entry.labId)));
      const targetPage = nextEntry?.unitId ? TOMO01_UNIT_BY_ID.get(nextEntry.unitId)!.pageId : nextEntry?.labId ? (profile.practices[nextEntry.labId] ? `${nextEntry.labId.toLowerCase()}-b` : nextEntry.id) : units[0].pageId;
      const targetLabel = nextEntry?.unitId || nextEntry?.labId;
      const modules = TOMO01_MODULES.filter((module) => module.stage === stage).map((module) => `M${module.id}`).join('–');
      return <article key={stage} className={passed(profile, assessment.id) ? 'is-passed' : ''}><div className="t01-stage-list__top"><strong>{stage}. {assessment.stage}</strong><span>{modules} · {done}/{units.length} u. · {labsDone}/{labs.length} pliegos</span></div><div className="t01-route-progress" aria-label={`${done} de ${units.length} unidades evaluadas y ${labsDone} de ${labs.length} pliegos demostrados`}><i style={{ width: `${(done + labsDone) / (units.length + labs.length) * 100}%` }} /></div><div className="t01-stage-list__actions"><button type="button" onClick={() => goPage(targetPage)}>{targetLabel ? `Seguir con ${targetLabel}` : 'Revisar unidades y pliegos'}</button><button type="button" onClick={() => goPage(assessment.pageId)}>{assessment.id} {passed(profile, assessment.id) ? '✓ aprobada' : '· abrir evaluación'}</button></div></article>;
    })}</div></section>
    <section className="t01-route-section t01-rescue"><div className="t01-route-section__head"><h3>Ruta de rescate por síntoma</h3><span>Empezá por la escena, no por comprar una pieza</span></div><label><span>¿Qué está pasando?</span><select value={symptomId} onChange={(event) => setSymptomId(event.target.value)}>{TOMO01_SYMPTOM_ROUTES.map((route) => <option key={route.id} value={route.id}>{route.title}</option>)}</select></label><div className="t01-rescue__card"><span>{symptom.platform}</span><p><strong>Observar primero:</strong> {symptom.observation}</p><p className="is-caution"><ShieldCheck size={13} />{symptom.caution}</p><div><button type="button" onClick={() => goPage(symptomUnit.pageId)}>Preparar con {symptom.firstUnitId}<ArrowRight size={12} /></button>{symptom.labId && <button type="button" onClick={() => goLab(symptom.labId!)}>Abrir {symptom.labId}</button>}</div></div></section>
  </div>;
};

const CompetenciesPanel: React.FC<{ profile: LearningProfileV2; goPage: (id: string) => void; goLab: (id: string) => void }> = ({ profile, goPage, goLab }) => {
  const [level, setLevel] = useState<CompetencyLevel | 'ALL'>('ALL');
  const items = TOMO01_COMPETENCIES.filter((item) => level === 'ALL' || item.level === level);
  return <div><div className="t01-route-callout"><Award size={17} /><p><strong>Logro local auditable.</strong> Una competencia se demuestra cuando sus unidades están evaluadas, los laboratorios requeridos tienen evidencia/guardrails/rúbrica y las evaluaciones están aprobadas. No acredita validación física de Windows ni certificación profesional.</p></div><div className="t01-filter-pills" role="group" aria-label="Filtrar competencias por nivel">{(['ALL', 'EXPLORADOR', 'ANALISTA', 'TÉCNICO', 'ESPECIALISTA'] as const).map((id) => <button type="button" key={id} className={level === id ? 'is-active' : ''} onClick={() => setLevel(id)}>{id === 'ALL' ? 'Todas · 20' : id}</button>)}</div><div className="t01-competency-list">{items.map((item) => {
    const record = profile.competencies[item.id];
    const missingUnits = item.requiredUnits.filter((id) => !profile.units[id]?.evaluatedAt);
    const missingLabs = item.requiredLabs.filter((id) => !labDemonstrated(profile, id));
    const missingEvaluations = item.requiredEvaluations.filter((id) => !passed(profile, id));
    const firstUnit = TOMO01_UNIT_BY_ID.get(missingUnits[0]);
    return <article key={item.id} className={`t01-competency-card is-${record?.status || 'not-started'}`}><header><div><span>{item.id} · {item.level}</span><h3>{item.title}</h3></div><b>{STATUS_LABEL[record?.status || 'not-started']}</b></header><p>{item.description}</p><div className="t01-competency-missing"><span className={!missingUnits.length ? 'is-done' : ''}>Unidades {item.requiredUnits.length - missingUnits.length}/{item.requiredUnits.length}</span><span className={!missingLabs.length ? 'is-done' : ''}>Labs {item.requiredLabs.length - missingLabs.length}/{item.requiredLabs.length}</span><span className={!missingEvaluations.length ? 'is-done' : ''}>Evaluaciones {item.requiredEvaluations.length - missingEvaluations.length}/{item.requiredEvaluations.length}</span><span>Soporte: {!record || record.status === 'not-started' ? 'aún sin registro' : SUPPORT_LABEL[record.supportLevel]}</span></div>{(missingUnits.length || missingLabs.length || missingEvaluations.length) > 0 && <p className="t01-competency-pending">Pendiente: {[missingUnits.length && `${missingUnits.length} unidades`, missingLabs.length && missingLabs.join(', '), missingEvaluations.length && missingEvaluations.join(', ')].filter(Boolean).join(' · ')}</p>}<div className="t01-card-actions">{firstUnit && <button type="button" onClick={() => goPage(firstUnit.pageId)}>Ir a {firstUnit.id}</button>}{missingLabs[0] && <button type="button" onClick={() => goLab(missingLabs[0])}>Abrir {missingLabs[0]}</button>}{missingEvaluations[0] && <button type="button" onClick={() => goPage(TOMO01_EVALUATION_BY_ID.get(missingEvaluations[0])!.pageId)}>Abrir {missingEvaluations[0]}</button>}</div><details><summary>Criterios, evidencia y disparadores de repaso</summary><p><strong>Actividad:</strong> {item.practicalActivity}</p><ul>{item.approvalCriteria.map((criterion) => <li key={criterion}>{criterion}</li>)}</ul><p><strong>Evidencia:</strong> {item.evidence.join(' · ')}</p><p><strong>Revisar cuando:</strong> {item.reviewTriggers.join(' · ')}</p>{record?.demonstratedAt && <p>Demostrada localmente: {dateTime(record.demonstratedAt)} · {record.evidenceIds.length} referencias.</p>}</details></article>;
  })}</div></div>;
};

const EvidencePanel: React.FC<{ profile: LearningProfileV2; ready: boolean }> = ({ profile, ready }) => {
  const [ownerId, setOwnerId] = useState('EVO-L01');
  const [kind, setKind] = useState<EvidenceReference['kind']>('lab-output');
  const [sourceScope, setSourceScope] = useState<EvidenceReference['sourceScope']>('own-pc');
  const [notes, setNotes] = useState('');
  const [redactions, setRedactions] = useState('');
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const entries = useMemo(() => profile.evidence.filter((item) => `${item.id} ${item.ownerId} ${item.fileName || ''} ${item.notes}`.toLowerCase().includes(filter.toLowerCase())).reverse(), [profile.evidence, filter]);
  const attach = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) { setStatus('Elegí un archivo original. No se sube a ningún servidor.'); return; }
    if (file.size > 10 * 1024 * 1024) { setStatus('El archivo supera 10 MB; guardá su ruta y SHA-256 como referencia sin adjuntar el blob.'); return; }
    setBusy(true); setStatus('Calculando SHA-256 y guardando en este navegador…');
    try {
      const buffer = await file.arrayBuffer();
      const digest = await sha256Hex(buffer);
      const saved = await learningStore.addEvidence({ ownerId, kind, sourceScope, fileName: file.name, sha256: digest, notes: notes || `Archivo local ${file.name} · ${file.size} bytes`, redactions: redactions.split(/[,\n]/).map((item) => item.trim()).filter(Boolean) }, file);
      if (fileRef.current) fileRef.current.value = '';
      setNotes(''); setRedactions(''); setStatus(`${saved.hasLocalBlob ? 'Archivo y metadatos guardados' : 'Metadatos guardados; el modo actual no conserva el binario'} · ${file.name} · SHA-256 ${digest.slice(0, 16)}… · revisá PII antes de compartir.`);
    } catch (error) { setStatus(`No se pudo adjuntar: ${error instanceof Error ? error.message : 'contexto criptográfico no disponible'}.`); }
    finally { setBusy(false); }
  };
  const downloadBlob = async (item: EvidenceReference) => {
    const blob = await learningStore.getEvidenceBlob(item.id);
    if (!blob) { setStatus('El blob no está disponible en este navegador; el metadato y hash sí se conservan.'); return; }
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = item.fileName || 'evidencia.bin'; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <div><section className="t01-evidence-form"><div className="t01-route-section__head"><h3><Paperclip size={14} />Adjuntar original con hash local</h3><span>Máx. 10 MB · nada se transmite</span></div><div className="t01-route-form-grid"><label><span>Unidad / pliego / evaluación</span><select value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>{OWNERS.map((owner) => <option key={owner.id} value={owner.id}>{owner.label}</option>)}</select></label><label><span>Tipo</span><select value={kind} onChange={(event) => setKind(event.target.value as EvidenceReference['kind'])}><option value="lab-output">Salida de laboratorio</option><option value="configuration">Configuración</option><option value="observation">Observación</option><option value="conclusion">Conclusión</option><option value="assessment">Evaluación</option><option value="note">Nota/documento</option></select></label><label><span>Origen epistémico</span><select value={sourceScope} onChange={(event) => setSourceScope(event.target.value as EvidenceReference['sourceScope'])}><option value="own-pc">PC propia · observación local</option><option value="provided-case">Caso suministrado · didáctico</option><option value="disposable-vm">VM descartable</option><option value="derived">Cálculo / derivado</option></select></label><label className="is-wide"><span>Archivo original (no lo edites después)</span><input ref={fileRef} type="file" accept=".csv,.json,.txt,.xml,.log,.png,.jpg,.jpeg,.webp,.zip,.etl" /></label><label className="is-wide"><span>Contexto, escena y límites</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Build, escena, instrumento, qué representa y qué no certifica…" rows={2} /></label><label className="is-wide"><span>Redacciones / PII revisada (separadas por coma)</span><input value={redactions} onChange={(event) => setRedactions(event.target.value)} placeholder="Ej.: usuario minimizado, sin seriales, rutas privadas excluidas" /></label></div><button type="button" className="t01-route-primary" disabled={!ready || busy} onClick={() => void attach()}>{busy ? <LoaderCircle size={14} className="animate-spin" /> : <Plus size={14} />}Calcular SHA-256 y guardar evidencia</button>{status && <p className="t01-route-status" role="status">{status}</p>}</section><label className="t01-route-search"><span>Buscar en {profile.evidence.length} referencias</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="EVO-L17, hash, nombre o nota…" /></label><div className="t01-evidence-list">{entries.slice(0, 200).map((item) => <article key={item.id}><header><strong>{item.ownerId} · {item.fileName || item.kind}</strong><span>{item.sourceScope}{item.hasLocalBlob ? ' · archivo local' : ' · metadato'}</span></header><p>{item.notes}</p>{item.sha256 && <code>SHA-256 {item.sha256}</code>}{item.redactions.length > 0 && <small>Privacidad: {item.redactions.join(' · ')}</small>}<footer><time>{dateTime(item.capturedAt)}</time>{item.hasLocalBlob && <button type="button" onClick={() => void downloadBlob(item)}><Download size={11} />Descargar copia</button>}</footer></article>)}{!entries.length && <div className="t01-drawer__empty">Todavía no hay evidencias que coincidan. Guardá una práctica o adjuntá un CSV/JSON/captura original.</div>}{entries.length > 200 && <p className="t01-route-status">Se muestran las 200 referencias más recientes; refiná el filtro para ver otras.</p>}</div></div>;
};

const JournalPanel: React.FC<{ profile: LearningProfileV2 }> = ({ profile }) => {
  const [editingId, setEditingId] = useState<string | undefined>();
  const [ownerId, setOwnerId] = useState('tomo01');
  const [kind, setKind] = useState<NotebookNote['kind']>('learned');
  const [text, setText] = useState('');
  const [tags, setTags] = useState('');
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (text.trim().length < 3) { setStatus('Escribí al menos una observación breve.'); return; }
    setSaving(true);
    try {
      await learningStore.saveNote({ id: editingId, ownerId, kind, text: text.trim(), tags: tags.split(/[,\n]/).map((tag) => tag.trim()).filter(Boolean) });
      setEditingId(undefined); setText(''); setTags(''); setStatus('Nota guardada con fecha y revisión en el historial local.');
    } catch (error) { setStatus(`No se pudo guardar la nota: ${error instanceof Error ? error.message : 'almacenamiento no disponible'}`); }
    finally { setSaving(false); }
  };
  const notes = profile.notes.filter((note) => `${note.ownerId} ${note.kind} ${note.text} ${note.tags.join(' ')}`.toLowerCase().includes(filter.toLowerCase())).reverse();
  return <div className="t01-journal"><section className="t01-evidence-form"><div className="t01-route-section__head"><h3>{editingId ? 'Editar nota' : 'Nueva nota de aprendizaje'}</h3><span>Aprendí · dificultad · descubrimiento · conclusión</span></div><div className="t01-route-form-grid"><label><span>Vincular a</span><select value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>{OWNERS.map((owner) => <option key={owner.id} value={owner.id}>{owner.label}</option>)}</select></label><label><span>Tipo de nota</span><select value={kind} onChange={(event) => setKind(event.target.value as NotebookNote['kind'])}><option value="learned">Lo que aprendí</option><option value="difficulty">Dificultad / repaso</option><option value="discovery">Descubrimiento</option><option value="observation">Observación</option><option value="conclusion">Conclusión</option><option value="free">Libre</option></select></label><label className="is-wide"><span>Nota</span><textarea rows={3} value={text} onChange={(event) => setText(event.target.value)} placeholder="Qué puedo explicar ahora, con qué evidencia y qué límite todavía tiene…" /></label><label className="is-wide"><span>Etiquetas (opcional)</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="RAM, manual, réplica" /></label></div><div className="t01-card-actions"><button type="button" className="t01-route-primary" disabled={saving} onClick={() => void save()}>{saving ? <LoaderCircle size={13} className="animate-spin" /> : <Plus size={13} />}{editingId ? 'Guardar cambios' : 'Guardar nota'}</button>{editingId && <button type="button" onClick={() => { setEditingId(undefined); setText(''); }}>Cancelar edición</button>}</div>{status && <p className="t01-route-status" role="status">{status}</p>}</section><label className="t01-route-search"><span>Filtrar notas</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Concepto, unidad, dificultad…" /></label><div className="t01-note-list">{notes.map((note) => <article key={note.id}><header><strong>{note.ownerId} · {note.kind}</strong><button type="button" onClick={() => { setEditingId(note.id); setOwnerId(note.ownerId); setKind(note.kind); setText(note.text); setTags(note.tags.join(', ')); }}>Editar</button></header><p>{note.text}</p><footer><time>{dateTime(note.updatedAt)}</time><span>{note.tags.join(' · ')}</span></footer></article>)}{!notes.length && <div className="t01-drawer__empty">Aún no hay notas con ese filtro.</div>}</div><section className="t01-route-section"><div className="t01-route-section__head"><h3>Últimos intentos · variantes A/B y soporte</h3><span>{profile.attempts.length} registros</span></div><div className="t01-attempt-list">{[...profile.attempts].reverse().slice(0, 30).map((attempt) => <div key={attempt.id}><strong>{attempt.activityId} · {attempt.form}</strong><span>{Math.round(attempt.score * 100)} % · {attempt.passed ? 'aprobado' : 'repaso'} · {SUPPORT_LABEL[attempt.supportLevel]} · pistas {attempt.hintsUsed}</span><time>{dateTime(attempt.submittedAt)}</time></div>)}</div></section><section className="t01-route-section"><div className="t01-route-section__head"><h3>Historial revisionado</h3><span>rev. {profile.revision} · {profile.events.length} eventos</span></div><div className="t01-event-list">{[...profile.events].reverse().slice(0, 150).map((event, index) => <div key={`${event.revision}-${event.timestamp}-${index}`}><b>r{event.revision}</b><span><strong>{event.entityId} · {event.type}</strong>{event.summary}</span><time>{dateTime(event.timestamp)}</time></div>)}</div></section></div>;
};

const BackupPanel: React.FC<{ learning: LearningStoreState; onOffline: () => void; busy: boolean }> = ({ learning, onOffline, busy }) => {
  const { profile, ready, mode, error } = learning;
  const [pending, setPending] = useState<{ data: unknown; name: string } | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [status, setStatus] = useState('');
  const [working, setWorking] = useState(false);
  const [days, setDays] = useState(profile.settings.reviewDays.join(', '));
  const importRef = useRef<HTMLInputElement>(null);
  const chooseFile = async (file?: File) => {
    if (!file) return;
    setStatus('Validando esquema, publicación y afirmaciones físicas…');
    try { const data = await readProfileFile(file); setPending({ data, name: file.name }); setConfirmReplace(false); setStatus(`Respaldo válido: ${file.name}. Elegí fusionar o reemplazar.`); }
    catch (error) { setPending(null); setStatus(error instanceof Error ? error.message : 'No se pudo leer el respaldo.'); }
    finally { if (importRef.current) importRef.current.value = ''; }
  };
  const run = async (action: () => Promise<string>, resetDrafts = false) => {
    setWorking(true);
    try { const message = await action(); if (resetDrafts) resetEvaluationSessions(); setStatus(message); setPending(null); setConfirmReplace(false); setConfirmReset(false); setConfirmWipe(false); }
    catch (error) { setStatus(`Operación incompleta: ${error instanceof Error ? error.message : 'error desconocido'}`); }
    finally { setWorking(false); }
  };
  const saveDays = async () => {
    const parsed = days.split(',').map((value) => Number(value.trim()));
    if (parsed.length !== 3 || parsed.some((value) => !Number.isInteger(value) || value < 1 || value > 365)) { setStatus('Usá tres enteros entre 1 y 365, por ejemplo: 2, 7, 21.'); return; }
    try { await learningStore.setSettings({ reviewDays: parsed as [number, number, number] }); setStatus(`Repaso local actualizado: ${parsed.join(' / ')} días.`); }
    catch (error) { setStatus(`No se pudieron guardar los intervalos: ${error instanceof Error ? error.message : 'error local'}`); }
  };
  const syncLegacy = async () => {
    setWorking(true);
    try { setStatus(`Sincronización v1 no destructiva: ${await learningStore.syncLegacyV1()} referencias nuevas. Los borradores E1–E7 se conservaron.`); }
    catch (error) { setStatus(`No se pudo sincronizar v1: ${error instanceof Error ? error.message : 'Web Crypto no disponible'}`); }
    finally { setWorking(false); }
  };
  const modeLabel = mode === 'indexeddb' ? 'IndexedDB v2 · persistente en este origen' : mode === 'local-fallback' ? 'Fallback localStorage v2 · exportá seguido' : 'Memoria temporal · exportá antes de cerrar';
  return <div className="t01-backup"><div className={`t01-storage-card is-${mode}`}><Database size={20} /><div><strong>{modeLabel}</strong><p>Revisión {profile.revision} · actualizado {dateTime(profile.updatedAt)} · {profile.evidence.length} evidencias · {profile.notes.length} notas.</p><p>El progreso v2 usa <code>evo.tomo01.learning.v2</code> (IndexedDB). localStorage se conserva para campos v1 y sólo como fallback explícito. No hay cuenta, analítica ni envío a EVO.</p></div></div>{error && <p className="t01-route-error"><AlertTriangle size={14} />{error}</p>}<div className="t01-drawer__actions"><button type="button" className="t01-tool-button" disabled={!ready} onClick={() => downloadLearningBackup('json')}><FileJson size={15} />Exportar perfil JSON</button><button type="button" className="t01-tool-button" disabled={!ready} onClick={() => downloadLearningBackup('csv')}><FileSpreadsheet size={15} />Exportar progreso CSV</button><button type="button" className="t01-tool-button" onClick={onOffline} disabled={busy}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : <FileArchive size={15} />}Archivo offline</button></div><p className="t01-drawer__note"><strong>Qué incluye el JSON:</strong> unidades, variantes/respuestas, prácticas, rúbricas, competencias recalculadas, notas, historial y metadatos/SHA-256. Los blobs permanecen en IndexedDB y no se serializan; conservá también tus originales. El CSV neutraliza celdas que comienzan con <code>= + - @</code>, incluidos prefijos de control/espacio.</p><section className="t01-route-section"><div className="t01-route-section__head"><h3><Upload size={14} />Importar respaldo v2</h3><span>Validado antes de modificar datos</span></div><input ref={importRef} type="file" accept="application/json,.json" onChange={(event) => void chooseFile(event.target.files?.[0])} />{pending && <div className="t01-import-box"><p><strong>{pending.name}</strong> listo. Fusionar conserva todo lo local, añade intentos/evidencias por ID y archiva en notas cualquier versión alternativa de una práctica; reemplazar descarta perfil y blobs v2 actuales después de tu confirmación.</p><div className="t01-card-actions"><button type="button" className="t01-route-primary" disabled={working} onClick={() => void run(async () => `Fusión completa: ${await learningStore.importProfile(pending.data)}`)}>Fusionar sin borrar</button>{!confirmReplace ? <button type="button" className="is-danger-outline" disabled={working} onClick={() => setConfirmReplace(true)}>Preparar reemplazo…</button> : <button type="button" className="is-danger" disabled={working} onClick={() => void run(() => learningStore.replaceProfile(pending.data), true)}>Confirmar: reemplazar perfil v2</button>}</div></div>}<button type="button" className="t01-tool-button" disabled={!ready || working} onClick={() => void syncLegacy()}><RefreshCw size={14} />Sincronizar campos v1 nuevos</button></section><section className="t01-route-section"><div className="t01-route-section__head"><h3>Datasets didácticos autocontenidos</h3><span>Cuatro CSV deterministas · ninguno proviene de tu PC</span></div><div className="t01-dataset-list">{TOMO01_PRACTICE_DATASETS.map((dataset) => <article key={dataset.id}><div><strong>{dataset.id} · {dataset.title}</strong><span>ESCENARIO ILUSTRATIVO · {dataset.labIds.join(' / ')}</span><p>{dataset.description}</p></div><button type="button" onClick={() => downloadPracticeDataset(dataset.id)}><Download size={13} />Descargar CSV</button></article>)}</div></section><section className="t01-route-section"><div className="t01-route-section__head"><h3>Preferencias de repaso local</h3><span>Días después de practicar/evaluar</span></div><div className="t01-inline-setting"><label><span>Tres intervalos en días</span><input value={days} onChange={(event) => setDays(event.target.value)} inputMode="numeric" /></label><button type="button" onClick={() => void saveDays()}>Guardar intervalos</button></div></section>{status && <p className="t01-route-status" role="status">{status}</p>}<section className="t01-danger-zone"><h3><Trash2 size={14} />Zona de borrado · descargá un respaldo primero</h3><p>Restablecer v2 no toca los campos v1. El borrado total elimina perfil v2, blobs, borradores de unidades/evaluaciones y campos v1 de este origen; no se puede deshacer sin respaldo.</p><div className="t01-card-actions">{!confirmReset ? <button type="button" onClick={() => setConfirmReset(true)}>Restablecer sólo perfil v2…</button> : <button type="button" className="is-danger" disabled={working} onClick={() => void run(async () => { await learningStore.resetProfile(); return 'Perfil v2 restablecido; campos v1 intactos y borradores de unidades/E1–E7 limpiados.'; }, true)}>Confirmar reset v2</button>}{!confirmWipe ? <button type="button" onClick={() => setConfirmWipe(true)}>Preparar borrado total…</button> : <button type="button" className="is-danger" disabled={working} onClick={() => void run(async () => { clearEvidenceSnapshot(); await learningStore.resetProfile(); return 'Borrado total local completo: v2, blobs, borradores y campos v1.'; }, true)}>Confirmar: borrar TODO local</button>}</div></section><div className="t01-print-help"><strong>Dos PDF, dos propósitos</strong><b>PDF editorial:</b> edición A4 preflightada sin tus datos, lista para descargar. <b>Imprimir con mis datos:</b> abre el diálogo del navegador con los valores actuales. Elegí A4 vertical · escala 100% · márgenes ninguno · gráficos de fondo activados.</div></div>;
};

const LegacyPanel: React.FC<{ onOffline: () => void; busy: boolean }> = ({ onOffline, busy }) => {
  const [entries, setEntries] = useState<EvidenceEntry[]>(readEvidenceSnapshot);
  const [filter, setFilter] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => { const sync = () => setEntries(readEvidenceSnapshot()); window.addEventListener(TOMO01_EVIDENCE_EVENT, sync); window.addEventListener('storage', sync); return () => { window.removeEventListener(TOMO01_EVIDENCE_EVENT, sync); window.removeEventListener('storage', sync); }; }, []);
  const filtered = useMemo(() => entries.filter((entry) => `${entry.key} ${entry.value}`.toLowerCase().includes(filter.toLowerCase())), [entries, filter]);
  return <div><div className="t01-drawer__actions"><button type="button" className="t01-tool-button" onClick={() => downloadEvidence('json')} disabled={!entries.length}><FileJson size={15} />Exportar JSON</button><button type="button" className="t01-tool-button" onClick={() => downloadEvidence('csv')} disabled={!entries.length}><FileSpreadsheet size={15} />Exportar CSV</button><button type="button" className="t01-tool-button" onClick={onOffline} disabled={busy}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : <FileArchive size={15} />}Archivo offline</button></div><p className="t01-drawer__note"><strong>Compatibilidad no destructiva:</strong> estos {entries.length} campos v1 siguen en localStorage y se importan por hash a IndexedDB v2 como referencias. Exportá desde aquí el formato histórico <code>schema: 1</code>; para progreso, intentos y rúbricas usá “Respaldo y datasets”. Borrar este listado no elimina referencias ya migradas a v2.</p><label className="t01-field"><span>Filtrar por laboratorio, campo o valor</span><input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Ej.: EVO-M04 o frametime" style={{ height: 40, background: '#081018', color: '#fff' }} /></label><div className="t01-drawer__entries" style={{ marginTop: 12 }}>{filtered.length ? filtered.map((entry) => <div className="t01-drawer__entry" key={entry.key}><b>{entry.key}</b><span>{entry.value}</span></div>) : <div className="t01-drawer__empty">{entries.length ? 'Ningún campo coincide con el filtro.' : 'Todavía no completaste campos v1. Abrí cualquier laboratorio o ficha de práctica para empezar.'}</div>}</div>{entries.length > 0 && <button type="button" className="t01-tool-button" style={{ marginTop: 12, color: confirmClear ? '#071019' : '#ffac96', background: confirmClear ? '#ffac96' : undefined }} onClick={() => { if (confirmClear) { clearEvidenceSnapshot(); setEntries([]); setConfirmClear(false); } else { setConfirmClear(true); window.setTimeout(() => setConfirmClear(false), 4000); } }}><Trash2 size={14} />{confirmClear ? 'Confirmar: borrar campos v1 (v2 queda intacto)' : 'Vaciar sólo campos v1'}</button>}</div>;
};

export const LearningRouteDrawer: React.FC<DrawerProps> = ({ onClose, onOffline, onNavigate, busy, initialTab, learning }) => {
  const [tab, setTab] = useState<LearningDrawerTab>(initialTab);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const { profile, ready, mode } = learning;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
      if (event.key === 'Tab') {
        const dialog = closeRef.current?.closest('[role="dialog"]');
        const focusable = dialog ? [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]')].filter((item: HTMLElement) => item.offsetParent !== null && item.tabIndex >= 0) : [];
        if (!focusable.length) return;
        const first = focusable[0]; const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = oldOverflow; window.removeEventListener('keydown', key); previous?.focus(); };
  }, []);
  const goPage = (pageId: string) => { const page = TOMO01_PAGE_BY_ID.get(pageId); if (page) { onNavigate(page); onClose(); } };
  const goLab = (labId: string) => { const page = TOMO01_LAB_PAGES[labId]?.A; if (page) { onNavigate(page); onClose(); } };
  return <div className="t01-drawer-backdrop no-print" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="t01-drawer t01-drawer--learning" role="dialog" aria-modal="true" aria-labelledby="t01-notebook-title"><header className="t01-drawer__head"><div><span className="t01-drawer__eyebrow">APRENDIZAJE LOCAL · INDEXEDDB V2 · REV. {profile.revision}</span><h2 id="t01-notebook-title">Mi ruta y bitácora de evidencia</h2><p>{ready ? mode === 'indexeddb' ? 'Guardado persistente en este navegador' : mode === 'local-fallback' ? 'Fallback local · exportá tu respaldo' : 'Sesión en memoria · exportá antes de cerrar' : 'Abriendo almacenamiento local…'} · sin cuenta ni envío · logro no certificante</p></div><button ref={closeRef} type="button" className="t01-icon-button" onClick={onClose} aria-label="Cerrar bitácora"><X size={18} /></button></header><nav className="t01-drawer-tabs" role="tablist" aria-label="Secciones de Mi ruta" onKeyDown={(event) => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return; event.preventDefault(); const index = TABS.findIndex((item) => item.id === tab); const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length; const next = TABS[nextIndex].id; setTab(next); requestAnimationFrame(() => document.getElementById(`t01-tab-${next}`)?.focus()); }}>{TABS.map((item) => <button type="button" role="tab" tabIndex={tab === item.id ? 0 : -1} aria-selected={tab === item.id} aria-controls={`t01-panel-${item.id}`} id={`t01-tab-${item.id}`} key={item.id} className={tab === item.id ? 'is-active' : ''} onClick={() => setTab(item.id)}>{item.icon}<span>{item.label}</span></button>)}</nav><div className="t01-drawer__body" role="tabpanel" id={`t01-panel-${tab}`} aria-labelledby={`t01-tab-${tab}`}>{!ready && tab !== 'legacy' ? <div className="t01-drawer__empty"><LoaderCircle size={18} className="animate-spin" /> Inicializando tu perfil local v2…</div> : tab === 'route' ? <RoutePanel profile={profile} goPage={goPage} goLab={goLab} /> : tab === 'competencies' ? <CompetenciesPanel profile={profile} goPage={goPage} goLab={goLab} /> : tab === 'evidence' ? <EvidencePanel profile={profile} ready={ready} /> : tab === 'journal' ? <JournalPanel profile={profile} /> : tab === 'backup' ? <BackupPanel learning={learning} onOffline={onOffline} busy={busy} /> : <LegacyPanel onOffline={onOffline} busy={busy} />}</div><footer className="t01-drawer__foot"><CheckCircle2 size={12} /><span>physicalWindowsHardwareValidated: false</span><span>Los datos no salen de este origen salvo que vos exportes o compartas un archivo.</span></footer></section></div>;
};
