import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Lightbulb, RotateCcw, Save, ShieldAlert, Sparkles } from 'lucide-react';
import { TOMO01_ASSETS } from './assets';
import { resolveTomo01PageReference } from './curriculum';
import { CommandBlock, EvidenceBadge } from './EditorialPrimitives';
import { learningStore, useLearningStore } from './learning/learningStore';
import { deriveUnitStatus, selectNumericVariant, stableHash, unitReadiness } from './learning/progression';
import { LEARNING_SESSION_RESET_EVENT, readSessionDraft, writeSessionDraft } from './learning/draftSession';
import { TOMO01_UNIT_BY_ID } from './learning/units';
import type { LearningQuestion, LearningUnitDefinition, PracticeRecord, UnitVisual } from './learning/types';
import { TechnicalDiagram } from './TechnicalDiagrams';
import './learning.css';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const pad3 = (value: number) => String(value).padStart(3, '0');

export function orderedQuestionOptions(question: LearningQuestion, activityId: string, formIndex: number) {
  if (question.kind === 'numeric') return [];
  return [...question.options].sort((a, b) => stableHash(`${activityId}|${formIndex}|${question.id}|${a.id}`) - stableHash(`${activityId}|${formIndex}|${question.id}|${b.id}`));
}

export function questionPrompt(question: LearningQuestion, activityId: string, formIndex: number): string {
  return question.kind === 'numeric' ? question.variants[selectNumericVariant(question, activityId, formIndex)].prompt : question.prompt;
}

export function PrintAnswerKey({ activityId, questions, formIndex = 0 }: { activityId: string; questions: LearningQuestion[]; formIndex?: number }) {
  return <ol className="t01-print-answer-key">{questions.map((question) => {
    let answer = '';
    let reason = question.explanation;
    if (question.kind === 'numeric') {
      const variant = question.variants[selectNumericVariant(question, activityId, formIndex)];
      answer = `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 4 }).format(variant.answer)} ${variant.unit}`;
      reason = `${variant.solution} ${question.explanation}`;
    } else {
      const options = orderedQuestionOptions(question, activityId, formIndex);
      const expected = question.kind === 'choice' ? [question.answer] : question.answers;
      answer = options.map((option, index) => expected.includes(option.id) ? `${LETTERS[index]} (${option.text})` : '').filter(Boolean).join(' + ');
    }
    return <li key={question.id}><strong>{answer}.</strong> {reason}</li>;
  })}</ol>;
}

interface QuestionSetProps {
  activityId: string;
  questions: LearningQuestion[];
  formIndex: number;
  responses: Record<string, string | string[]>;
  onChange: (id: string, value: string | string[]) => void;
  feedback?: Record<string, boolean>;
  showSolution?: boolean;
  compact?: boolean;
}

export const QuestionSet: React.FC<QuestionSetProps> = ({ activityId, questions, formIndex, responses, onChange, feedback, showSolution = false, compact = false }) => (
  <div className={`t01-question-set ${compact ? 'is-compact' : ''}`}>
    {questions.map((question, questionIndex) => {
      const options = orderedQuestionOptions(question, activityId, formIndex);
      const selected = responses[question.id];
      const result = feedback?.[question.id];
      const numericVariant = question.kind === 'numeric' ? question.variants[selectNumericVariant(question, activityId, formIndex)] : undefined;
      return <fieldset key={question.id} className={`t01-question ${result === true ? 'is-correct' : result === false ? 'is-wrong' : ''}`} data-question-id={question.id}>
        <legend><span>{questionIndex + 1}</span>{questionPrompt(question, activityId, formIndex)}</legend>
        {question.kind === 'numeric' ? <>
          <label className="t01-numeric-answer no-print"><span className="t01-sr-only">Respuesta numérica en {numericVariant!.unit}</span><input inputMode="decimal" autoComplete="off" value={typeof selected === 'string' ? selected : ''} onChange={(event) => onChange(question.id, event.target.value)} placeholder="Valor" /><b>{numericVariant!.unit}</b></label>
          <span className="print-only t01-print-numeric">Respuesta: __________________ {numericVariant!.unit}</span>
        </> : <>
          <div className="t01-question__options no-print">{options.map((option, index) => {
            const checked = question.kind === 'multi' ? Array.isArray(selected) && selected.includes(option.id) : selected === option.id;
            return <label key={option.id} className={checked ? 'is-selected' : ''}>
              <input type={question.kind === 'multi' ? 'checkbox' : 'radio'} name={`${activityId}-${formIndex}-${question.id}`} checked={checked} onChange={() => {
                if (question.kind === 'choice') onChange(question.id, option.id);
                else { const current = Array.isArray(selected) ? selected : []; onChange(question.id, checked ? current.filter((id) => id !== option.id) : [...current, option.id]); }
              }} /><b>{LETTERS[index]}</b><span>{option.text}</span>
            </label>;
          })}</div>
          <ol className="print-only t01-print-options" type="A">{options.map((option) => <li key={option.id}>□ {option.text}</li>)}</ol>
        </>}
        {result !== undefined && <div className={`t01-question__feedback no-print ${result ? 'is-correct' : 'is-wrong'}`} role="status">
          <strong>{result ? 'Correcto.' : 'Todavía no: revisemos el razonamiento.'}</strong>{' '}
          {result || showSolution ? question.explanation : question.kind !== 'numeric' && typeof selected === 'string' ? options.find((option) => option.id === selected)?.rationale || 'Volvé a la relación central y usá la siguiente pista antes de revelar la solución.' : 'Contrastá unidades, condiciones y qué dato falta; una pista puede orientarte sin revelar la clave.'}
        </div>}
      </fieldset>;
    })}
  </div>
);

export const UnitVisualView: React.FC<{ visual: UnitVisual }> = ({ visual }) => {
  if (visual.kind === 'diagram') return <div className="t01-unit-visual"><TechnicalDiagram id={visual.diagram} caption={visual.caption} /></div>;
  if (visual.kind === 'photo') {
    const asset = TOMO01_ASSETS[visual.asset];
    return <figure className="t01-unit-photo"><div><img src={asset.src} srcSet={`${asset.thumb} 260w, ${asset.src} ${asset.width}w`} sizes="(max-width:680px) 100vw, 360px" width={asset.width} height={asset.height} alt={asset.alt} loading="lazy" style={{ objectFit: visual.fit || 'cover', objectPosition: visual.position || 'center' }} /></div><figcaption>{visual.caption}<small>{asset.shortCredit}</small></figcaption></figure>;
  }
  if (visual.kind === 'table') return <div className="t01-unit-visual"><div className="t01-table-wrap is-compact"><table><caption>{visual.title}</caption><thead><tr>{visual.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead><tbody>{visual.rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div>{visual.caption && <p className="t01-visual-caption">{visual.caption}</p>}</div>;
  return <section className={`t01-unit-visual-cards is-${visual.kind}`}><h3>{visual.title}</h3><div className="t01-unit-visual-cards__list">{visual.items.map((item, index) => <div className="t01-unit-mini-card" key={item.title}>{visual.kind === 'steps' && <b>{String(index + 1).padStart(2, '0')}</b>}<h4>{item.title}</h4><p>{item.text}</p>{'meta' in item && item.meta && <small>{item.meta}</small>}</div>)}</div></section>;
};

const UnitSection: React.FC<{ letter: string; title: string; className?: string; children: React.ReactNode }> = ({ letter, title, className = '', children }) => (
  <section className={`t01-learn-section t01-learn-${letter.toLowerCase()} ${className}`} data-learning-component={letter}><h3><span>{letter}</span>{title}</h3>{children}</section>
);

function useMarkUnitVisible(unitId: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !('IntersectionObserver' in window)) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry.isIntersecting && entry.intersectionRatio >= 0.25) timer = window.setTimeout(() => { void learningStore.openUnit(unitId); }, 1200);
    }, { threshold: [0, 0.25, 0.6] });
    observer.observe(element);
    return () => { window.clearTimeout(timer); observer.disconnect(); };
  }, [unitId]);
  return ref;
}

const UnitHeader: React.FC<{ unit: LearningUnitDefinition; compact?: boolean; onSelectPage?: (page: number) => void }> = ({ unit, compact = false, onSelectPage }) => {
  const { profile, ready } = useLearningStore();
  const readiness = unitReadiness(profile, unit.id);
  const status = deriveUnitStatus(profile.units[unit.id]);
  const statusLabel = { 'not-started': 'Sin empezar', read: 'En lectura', practiced: 'Práctica guardada', evaluated: 'Evaluada', 'needs-review': 'Repaso sugerido' }[status];
  return <>
    <div className={`t01-unit-goal ${compact ? 'is-compact' : ''}`} data-learning-component="A">
      <div><span>A · QUÉ VAS A APRENDER</span><p>{unit.goal}</p></div>
      <div className="t01-unit-goal__meta"><b>{statusLabel}</b><span>{unit.readMinutes} min lectura + {unit.practiceMinutes} min práctica</span><small>{unit.competencyIds.join(' · ')}</small></div>
    </div>
    <nav className="t01-unit-prereqs" aria-label={`Prerrequisitos de ${unit.id}`} data-learning-component="B">
      <span>B · ANTES</span>{unit.prerequisites.map((id) => { const page = resolveTomo01PageReference(TOMO01_UNIT_BY_ID.get(id)!.pageId)!; const missing = readiness.missingUnits.includes(id); return <a key={id} className={missing ? 'is-missing' : 'is-ready'} href={`#magazine-page-${pad3(page)}`} onClick={(event) => { if (onSelectPage) { event.preventDefault(); onSelectPage(page); } }}>{id}{missing ? ' · preparar' : ' · lista'}</a>; })}
      {readiness.missingUnits.length > 0 && <small><ShieldAlert size={11} />Ruta sugerida, no bloqueo: revisá {readiness.missingUnits.join(', ')} antes de una operación delicada.</small>}
    </nav>
  </>;
};

const ConceptGloss: React.FC<{ unit: LearningUnitDefinition }> = ({ unit }) => (
  <div className="t01-concept-gloss" aria-label="Vocabulario de la unidad">
    <div className="no-print">{unit.introduces.map((concept) => <details key={concept.id} id={`concept-${concept.id}`} data-concept-id={concept.id}><summary>{concept.term}</summary><p>{concept.definition}{concept.aliases?.length ? ` También: ${concept.aliases.join(', ')}.` : ''}</p></details>)}</div>
    <div className="print-only t01-concept-gloss__print">{unit.introduces.map((concept) => <span key={concept.id} id={`concept-print-${concept.id}`}><b>{concept.term}:</b> {concept.definition}</span>)}</div>
  </div>
);

const UnitFoundations: React.FC<{ unit: LearningUnitDefinition; onSelectPage?: (page: number) => void; continuation?: boolean }> = ({ unit, onSelectPage, continuation = false }) => (
  <>
    <UnitHeader unit={unit} compact={continuation} onSelectPage={onSelectPage} />
    <div className={`t01-unit-foundations layout-${unit.layout}`}>
      <div className="t01-unit-narrative">
        <UnitSection letter="C" title="Desde cero"><p>{unit.plain}</p></UnitSection>
        <UnitSection letter="D" title="Ejemplo reconocible"><p>{unit.example}</p></UnitSection>
        <UnitSection letter="F" title="Funcionamiento técnico" className="t01-unit-f">
          <div className="no-print"><details open={unit.pageCount === 2}><summary>Profundización y límites</summary>{unit.technical.map((text, index) => <p key={index}>{text}</p>)}</details></div>
          <div className="print-only">{unit.technical.map((text, index) => <p key={index}>{text}</p>)}</div>
        </UnitSection>
      </div>
      <div className="t01-unit-visual-demo">
        <UnitSection letter="E" title="Visualizar" className="t01-unit-e"><UnitVisualView visual={unit.visual} /></UnitSection>
        <UnitSection letter="G" title="Demostración modelada" className="t01-unit-g">
          <div className="t01-unit-demo"><div><strong>{unit.demo.title}</strong><EvidenceBadge kind={unit.demo.evidence} /></div><p>{unit.demo.text}</p>{unit.demo.expression && <code>{unit.demo.expression}</code>}{unit.demo.command && <CommandBlock command={unit.demo.command} compact />}</div>
        </UnitSection>
      </div>
      <ConceptGloss unit={unit} />
    </div>
  </>
);

const UnitPracticeAndCheck: React.FC<{ unit: LearningUnitDefinition; onSelectPage?: (page: number) => void }> = ({ unit, onSelectPage }) => {
  const { profile, ready } = useLearningStore();
  const savedPractice = profile.practices[unit.id];
  const attempts = profile.attempts.filter((attempt) => attempt.activityId === unit.id);
  const [practiceResponses, setPracticeResponses] = useState<Record<string, string>>({});
  const [origin, setOrigin] = useState<PracticeRecord['origin']>('calculation');
  const [responses, setResponses] = useState<Record<string, string | string[]>>({});
  const [feedback, setFeedback] = useState<Record<string, boolean> | undefined>();
  const [formIndex, setFormIndex] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const hydrated = useRef('');
  useEffect(() => {
    if (!ready || hydrated.current === unit.id) return;
    hydrated.current = unit.id;
    const nextForm = attempts.length;
    const defaultOrigin = savedPractice?.origin || (unit.demo.command ? 'own-pc' : 'calculation');
    setPracticeResponses(readSessionDraft(`${unit.id}.practice`, savedPractice?.responses || {}));
    setOrigin(readSessionDraft(`${unit.id}.origin`, defaultOrigin));
    setFormIndex(nextForm);
    setResponses(readSessionDraft(`${unit.id}.responses.${nextForm}`, {}));
    setHintsUsed(readSessionDraft(`${unit.id}.hints.${nextForm}`, 0));
    const latest = attempts.at(-1);
    if (latest) setMessage(`Último intento: ${Math.round(latest.score * 100)} %. El formulario ${attempts.length + 1} está listo con una nueva variante.`);
  }, [unit.id, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const reset = () => {
      hydrated.current = unit.id;
      setPracticeResponses({}); setOrigin(unit.demo.command ? 'own-pc' : 'calculation');
      setResponses({}); setFeedback(undefined); setFormIndex(0); setHintsUsed(0);
      setShowSolution(false); setMessage('');
    };
    window.addEventListener(LEARNING_SESSION_RESET_EVENT, reset);
    return () => window.removeEventListener(LEARNING_SESSION_RESET_EVENT, reset);
  }, [unit.demo.command, unit.id]);
  const changePractice = (fieldId: string, value: string) => {
    setPracticeResponses((current) => { const next = { ...current, [fieldId]: value }; writeSessionDraft(`${unit.id}.practice`, next); return next; });
  };
  const changeOrigin = (value: PracticeRecord['origin']) => { setOrigin(value); writeSessionDraft(`${unit.id}.origin`, value); };
  const persistForm = (nextForm: number, nextResponses: Record<string, string | string[]>, nextHints: number) => {
    writeSessionDraft(`${unit.id}.form`, nextForm);
    writeSessionDraft(`${unit.id}.responses.${nextForm}`, nextResponses);
    writeSessionDraft(`${unit.id}.hints.${nextForm}`, nextHints);
  };
  const changeHints = () => {
    const next = Math.min(3, hintsUsed + 1); setHintsUsed(next); writeSessionDraft(`${unit.id}.hints.${formIndex}`, next);
  };
  const questions = [unit.check.concept, unit.check.application, unit.check.transfer];
  const next = unit.nextUnitId ? TOMO01_UNIT_BY_ID.get(unit.nextUnitId) : undefined;
  const nextPage = next ? resolveTomo01PageReference(next.pageId)! : resolveTomo01PageReference('t01-e7')!;
  const savePractice = async () => {
    const incomplete = unit.practice.fields.filter((field) => (practiceResponses[field.id] || '').trim().length < (field.minLength || 8));
    if (incomplete.length) { setMessage(`Completá con una observación propia: ${incomplete.map((field) => field.label).join(', ')}.`); return; }
    setBusy(true);
    try {
      await learningStore.savePractice({ activityId: unit.id, summary: Object.entries(practiceResponses).map(([key, value]) => `${key}: ${value}`).join('\n'), responses: practiceResponses, guardrailsPassed: true, origin, supportLevel: hintsUsed ? 'with-hints' : 'independent' });
      setMessage('Práctica y referencia de evidencia guardadas en tu bitácora local.');
    } catch { setMessage('No se pudo persistir; conservá una copia antes de cerrar.'); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    if (feedback) { setMessage('Este intento ya quedó registrado. Pulsá «Nuevo intento» para obtener otra variante.'); return; }
    if (formIndex !== attempts.length) { retry(); return; }
    const unanswered = questions.filter((question) => { const value = responses[question.id]; return Array.isArray(value) ? !value.length : !value?.trim(); });
    if (unanswered.length) { setMessage(`Respondé los ${unanswered.length} ítems pendientes; podés usar pistas sin penalización.`); return; }
    setBusy(true);
    try {
      const result = await learningStore.submitUnitAttempt(unit.id, questions, responses, hintsUsed);
      setFeedback(result.attempt.feedback);
      const reviewStage = result.profile.units[unit.id]?.reviewStage ?? 0;
      const reviewCopy = reviewStage === 3 ? 'Secuencia de repaso espaciado completada.' : `Repaso sugerido en ${result.profile.settings.reviewDays[reviewStage]} días.`;
      setMessage(result.attempt.passed ? `Unidad evaluada · ${Math.round(result.attempt.score * 100)} %. ${reviewCopy}` : !savedPractice ? 'El check quedó registrado; guardá H · Práctica para que la unidad pase a evaluada.' : `Resultado ${Math.round(result.attempt.score * 100)} %. Revisá el feedback, probá una pista y reintentá sin penalización.`);
    } catch (error) { setMessage(`No se pudo registrar el intento: ${error instanceof Error ? error.message : 'almacenamiento no disponible'}. Exportá un respaldo antes de cerrar.`); }
    finally { setBusy(false); }
  };
  const retry = () => {
    const count = profile.attempts.filter((attempt) => attempt.activityId === unit.id).length;
    setFormIndex(count); setResponses({}); setFeedback(undefined); setHintsUsed(0); setShowSolution(false); persistForm(count, {}, 0); setMessage('Nuevo intento: se reordenaron opciones y rotaron las variantes disponibles.');
  };
  return <>
    <div className="t01-unit-practice-check">
      <UnitSection letter="H" title={unit.practice.title} className="t01-unit-h">
        <ol className="t01-practice-steps">{unit.practice.instructions.map((text, index) => <li key={index}>{text}</li>)}</ol>
        <details className="t01-practice-disclosure no-print" open={unit.pageCount === 2}><summary>{savedPractice ? 'Editar planilla guardada' : 'Abrir planilla guiada'} · {unit.practice.fields.length} campos</summary>
          <div className="t01-practice-inputs">{unit.practice.fields.map((field) => <label key={field.id} className={field.wide ? 'is-wide' : ''}><span>{field.label}</span><textarea data-learning-field={`${unit.id}.${field.id}`} rows={unit.pageCount === 2 ? 3 : 2} value={practiceResponses[field.id] || ''} placeholder={field.placeholder} onChange={(event) => changePractice(field.id, event.target.value)} /></label>)}</div>
          <div className="t01-practice-actions"><label>Origen<select value={origin} onChange={(event) => changeOrigin(event.target.value as PracticeRecord['origin'])}><option value="calculation">Cálculo / simulación</option><option value="own-pc">Mi PC</option><option value="provided-case">Caso suministrado</option><option value="disposable-vm">VM descartable</option></select></label><button type="button" onClick={() => void savePractice()} disabled={busy}><Save size={13} />{savedPractice ? 'Actualizar práctica' : 'Guardar práctica'}</button></div>
        </details>
        <div className="print-only t01-practice-print">{unit.practice.fields.map((field) => <div key={field.id}><b>{field.label}</b><span>{practiceResponses[field.id] || ''}</span></div>)}</div>
        <p className="t01-practice-expected"><strong>Criterio:</strong> {unit.practice.expected}</p>
      </UnitSection>
      <UnitSection letter="I" title="Comprobación · concepto, aplicación y transferencia" className="t01-unit-i">
        <QuestionSet activityId={unit.id} questions={questions} formIndex={formIndex} responses={responses} onChange={(id, value) => {
          if (feedback) { retry(); const next = { [id]: value }; setResponses(next); writeSessionDraft(`${unit.id}.responses.${attempts.length}`, next); setMessage('Nuevo intento iniciado al editar: revisá las variantes antes de comprobar.'); }
          else setResponses((current) => { const next = { ...current, [id]: value }; writeSessionDraft(`${unit.id}.responses.${formIndex}`, next); return next; });
        }} feedback={feedback} showSolution={showSolution} compact={unit.pageCount === 1} />
        <div className="t01-check-actions no-print">
          <button type="button" className="is-primary" onClick={() => void submit()} disabled={busy || !ready || Boolean(feedback)}><Check size={13} />{feedback ? 'Intento registrado' : 'Comprobar'}</button>
          <button type="button" onClick={changeHints} disabled={hintsUsed >= 3}><Lightbulb size={13} />Pista {Math.min(3, hintsUsed + 1)}/3</button>
          {attempts.length > 0 && <button type="button" onClick={retry}><RotateCcw size={12} />Nuevo intento</button>}
          {feedback && <button type="button" onClick={() => setShowSolution((value) => !value)}><BookOpen size={12} />{showSolution ? 'Ocultar' : 'Solución'}</button>}
        </div>
        {hintsUsed > 0 && <ol className="t01-hints no-print">{unit.hints.slice(0, hintsUsed).map((hint, index) => <li key={index}><b>{index + 1} · {['Representá', 'Recordá la relación', 'Primer paso'][index]}:</b> {hint}</li>)}</ol>}
        <div className="print-only t01-print-hints"><strong>Pistas graduadas:</strong><ol>{unit.hints.map((hint, index) => <li key={index}>{hint}</li>)}</ol></div>
        {showSolution && <div className="t01-solution no-print"><strong>Solución razonada</strong><p>{unit.solution}</p><PrintAnswerKey activityId={unit.id} questions={questions} formIndex={formIndex} /></div>}
        <div className="print-only t01-print-solution"><strong>Solución razonada:</strong> {unit.solution}<PrintAnswerKey activityId={unit.id} questions={questions} formIndex={formIndex} /></div>
      </UnitSection>
    </div>
    {message && <p className="t01-learning-message no-print" role="status">{message}</p>}
    <div className="t01-unit-transfer-grid">
      <UnitSection letter="J" title="Afianzamiento · otro contexto"><p>{unit.reinforcement}</p></UnitSection>
      <UnitSection letter="K" title="Desafío opcional"><Sparkles size={13} /><p>{unit.challenge}</p></UnitSection>
      <UnitSection letter="L" title="Ahora podés…"><p><CheckCircle2 size={13} />{unit.skill}</p><small>Evidencia: {savedPractice ? `practice:${unit.id}` : 'guardá H para registrarla'}</small></UnitSection>
      <UnitSection letter="M" title="Conexión siguiente"><a href={`#magazine-page-${pad3(nextPage)}`} onClick={(event) => { if (onSelectPage) { event.preventDefault(); onSelectPage(nextPage); } }}><span>{next ? `${next.id} · ${next.navTitle}` : 'E7 · Proyecto integrador'}</span><ChevronRight size={14} /></a><p>{next ? next.goal : 'Integrá el recorrido en una investigación propia.'}</p></UnitSection>
    </div>
  </>;
};

export const LearningUnitView: React.FC<{ unit: LearningUnitDefinition; part?: 1 | 2; onSelectPage?: (page: number) => void }> = ({ unit, part = 1, onSelectPage }) => {
  const ref = useMarkUnitVisible(unit.id);
  const isSpread = unit.pageCount === 2;
  const otherPage = resolveTomo01PageReference(isSpread && part === 1 ? `${unit.pageId}-b` : unit.pageId)!;
  return <div ref={ref} className={`t01-learning-unit ${isSpread ? 'is-spread' : 'is-single'} is-part-${part} layout-${unit.layout}`} data-unit-id={unit.id} data-unit-part={part} data-unit-layout={unit.layout}>
    {(!isSpread || part === 1) ? <>
      <UnitFoundations unit={unit} onSelectPage={onSelectPage} />
      {isSpread && <a className="t01-unit-spread-link" href={`#magazine-page-${pad3(otherPage)}`} onClick={(event) => { if (onSelectPage) { event.preventDefault(); onSelectPage(otherPage); } }}><span>CONTINÚA EN CARA 2 · PRÁCTICA H → COMPROBACIÓN I → TRANSFERENCIA J–M</span><ArrowRight size={15} /></a>}
    </> : <div className="t01-unit-continuation"><span>{unit.id} · CARA 2/2</span><strong>{unit.goal}</strong><a href={`#magazine-page-${pad3(otherPage)}`} onClick={(event) => { if (onSelectPage) { event.preventDefault(); onSelectPage(otherPage); } }}>Volver a fundamentos C–G</a></div>}
    {(!isSpread || part === 2) && <UnitPracticeAndCheck unit={unit} onSelectPage={onSelectPage} />}
  </div>;
};
