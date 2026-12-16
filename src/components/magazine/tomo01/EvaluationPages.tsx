import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { BookOpen, Check, Lightbulb, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { EvidenceBadge } from './EditorialPrimitives';
import { learningStore, useLearningStore } from './learning/learningStore';
import { evaluateStage, gradeQuestionSet, selectNumericVariant } from './learning/progression';
import { announceLearningSessionReset, clearLearningDrafts, readSessionDraft as readDraft, writeSessionDraft } from './learning/draftSession';
import { PrintAnswerKey, QuestionSet } from './UnitPrimitives';
import type { StageAssessmentDefinition } from './learning/types';

interface EvaluationSession {
  formIndex: number;
  responses: Record<string, string | string[]>;
  practical: Record<string, string>;
  rubric: number[];
  hintsUsed: number;
  submittedAttemptId?: string;
  hydrated: boolean;
}

const sessions = new Map<string, EvaluationSession>();
const listeners = new Map<string, Set<() => void>>();
const writeDraft = writeSessionDraft;
function getSession(assessment: StageAssessmentDefinition): EvaluationSession {
  let session = sessions.get(assessment.id);
  if (!session) {
    session = { formIndex: 0, responses: {}, practical: {}, rubric: Array(assessment.rubric.length).fill(-1), hintsUsed: 0, hydrated: false };
    sessions.set(assessment.id, session);
  }
  return session;
}
function subscribe(assessmentId: string, listener: () => void) {
  let group = listeners.get(assessmentId);
  if (!group) { group = new Set(); listeners.set(assessmentId, group); }
  group.add(listener);
  return () => { group.delete(listener); };
}
function updateSession(assessment: StageAssessmentDefinition, patch: Partial<EvaluationSession>) {
  const next = { ...getSession(assessment), ...patch };
  sessions.set(assessment.id, next);
  writeDraft(`${assessment.id}.form`, next.formIndex);
  writeDraft(`${assessment.id}.responses.${next.formIndex}`, next.responses);
  writeDraft(`${assessment.id}.hints.${next.formIndex}`, next.hintsUsed);
  writeDraft(`${assessment.id}.practical`, next.practical);
  writeDraft(`${assessment.id}.rubric`, next.rubric);
  listeners.get(assessment.id)?.forEach((listener) => listener());
}

/** Limpia borradores efímeros al reemplazar o borrar todo el perfil local. */
export function resetEvaluationSessions() {
  sessions.clear();
  listeners.forEach((group) => group.forEach((listener) => listener()));
  clearLearningDrafts();
  announceLearningSessionReset();
}

const EvaluationContext: React.FC<{ assessment: StageAssessmentDefinition }> = ({ assessment }) => (
  <div className="t01-eval-context">
    <section><span>ESCENARIO DE TRANSFERENCIA</span><p>{assessment.scenario}</p></section>
    <section><div className="t01-eval-dataset__head"><strong>{assessment.dataset.title}</strong><EvidenceBadge kind={assessment.dataset.evidence} /></div><div className="t01-table-wrap is-compact"><table><thead><tr>{assessment.dataset.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead><tbody>{assessment.dataset.rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div></section>
  </div>
);

export const EvaluationPageView: React.FC<{ assessment: StageAssessmentDefinition; part?: 1 | 2 }> = ({ assessment, part = 1 }) => {
  const { profile, ready } = useLearningStore();
  const attempts = profile.attempts.filter((attempt) => attempt.activityId === assessment.id);
  const latest = attempts.at(-1);
  const session = useSyncExternalStore((listener) => subscribe(assessment.id, listener), () => getSession(assessment), () => getSession(assessment));
  const { formIndex, responses, practical, rubric, hintsUsed } = session;
  const savedPractice = profile.practices[assessment.id];
  useEffect(() => {
    if (!ready || session.hydrated) return;
    const count = attempts.length;
    sessions.set(assessment.id, {
      formIndex: count,
      responses: readDraft(`${assessment.id}.responses.${count}`, {}),
      practical: readDraft(`${assessment.id}.practical`, savedPractice?.responses || {}),
      rubric: readDraft(`${assessment.id}.rubric`, savedPractice?.rubric || latest?.rubric || Array(assessment.rubric.length).fill(-1)),
      hintsUsed: readDraft(`${assessment.id}.hints.${count}`, 0),
      hydrated: true,
    });
    listeners.get(assessment.id)?.forEach((listener) => listener());
  }, [assessment, attempts.length, latest?.rubric, ready, savedPractice?.responses, savedPractice?.rubric, session.hydrated]);
  const setResponses = (updater: Record<string, string | string[]> | ((current: Record<string, string | string[]>) => Record<string, string | string[]>)) => {
    const current = getSession(assessment);
    updateSession(assessment, { responses: typeof updater === 'function' ? updater(current.responses) : updater });
  };
  const setPractical = (updater: (current: Record<string, string>) => Record<string, string>) => updateSession(assessment, { practical: updater(getSession(assessment).practical) });
  const setRubric = (updater: (current: number[]) => number[]) => updateSession(assessment, { rubric: updater(getSession(assessment).rubric) });
  const setHintsUsed = (updater: (current: number) => number) => updateSession(assessment, { hintsUsed: updater(getSession(assessment).hintsUsed) });
  const [showSolution, setShowSolution] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const maxRubric = assessment.rubric.length * assessment.rubricScale;
  const rubricScore = rubric.filter((value) => value >= 0).reduce((sum, value) => sum + value, 0);
  const variants = Object.fromEntries(assessment.questions.filter((question) => question.kind === 'numeric').map((question) => [question.id, selectNumericVariant(question, assessment.id, formIndex)]));
  const liveGrade = gradeQuestionSet(assessment.questions, responses, variants);
  const liveResult = evaluateStage(assessment, liveGrade.score, practical, rubric);

  const saveDraft = async () => {
    setBusy(true);
    try {
      await learningStore.savePractice({ activityId: assessment.id, summary: Object.values(practical).join('\n\n'), responses: practical, rubric, guardrailsPassed: liveResult.practicalErrors.length === 0 && liveResult.criticalRubricPassed, origin: assessment.kind === 'capstone' ? 'own-pc' : 'calculation', supportLevel: hintsUsed ? 'with-hints' : 'independent' });
      setMessage('Borrador de tarea y rúbrica guardado. Todavía no cuenta como intento aprobado.');
    } catch (error) { setMessage(`No se pudo guardar el borrador en IndexedDB: ${error instanceof Error ? error.message : 'error local'}. La copia de sesión sigue disponible; exportá un respaldo.`); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    const current = getSession(assessment);
    if (current.submittedAttemptId) { setMessage('Este formulario ya quedó registrado. Elegí «Nuevo intento» para conservar la tarea y abrir otra variante.'); return; }
    if (current.formIndex !== attempts.length) { retry(); setMessage('Se sincronizó el formulario con el historial. Revisá las respuestas antes de enviar.'); return; }
    const unanswered = assessment.questions.filter((question) => { const value = current.responses[question.id]; return Array.isArray(value) ? !value.length : !value?.trim(); });
    if (unanswered.length) { setMessage(`Cara 1: respondé ${unanswered.length} ítem(es) antes de cerrar la evaluación.`); return; }
    setBusy(true);
    try {
      const result = await learningStore.submitStageAttempt(assessment.id, current.responses, current.practical, current.rubric, current.hintsUsed);
      updateSession(assessment, { submittedAttemptId: result.attempt.id });
      setMessage(result.evaluation.passed
        ? `${assessment.id} aprobada en esta bitácora local · automático ${Math.round(result.evaluation.automaticScore * 100)} % · rúbrica ${result.evaluation.rubricScore}/${maxRubric}. No es certificación externa.`
        : [`Automático ${Math.round(result.evaluation.automaticScore * 100)} % · rúbrica ${result.evaluation.rubricScore}/${maxRubric}.`, ...result.evaluation.practicalErrors, assessment.kind === 'capstone' && !result.evaluation.criticalRubricPassed ? 'En E7 ningún criterio puede quedar por debajo de 2.' : ''].filter(Boolean).join(' '));
      setShowSolution(true);
    } catch (error) { setMessage(`No se pudo registrar ${assessment.id}: ${error instanceof Error ? error.message : 'error local'}. Tus respuestas de sesión se conservaron.`); }
    finally { setBusy(false); }
  };
  const retry = () => {
    const next = profile.attempts.filter((attempt) => attempt.activityId === assessment.id).length;
    updateSession(assessment, { formIndex: next, responses: {}, hintsUsed: 0, submittedAttemptId: undefined });
    setShowSolution(false);
    setMessage('Nuevo formulario preparado; tu tarea práctica y el historial anterior se conservan.');
  };
  const changeResponse = (id: string, value: string | string[]) => {
    if (session.submittedAttemptId) {
      retry();
      setResponses({ [id]: value });
      setMessage('Nuevo intento iniciado al editar: revisá las variantes antes de volver a enviar.');
    } else setResponses((current) => ({ ...current, [id]: value }));
  };

  if (part === 1) return <div className="t01-evaluation is-part-1" data-assessment-id={assessment.id} data-assessment-part="1">
    <EvaluationContext assessment={assessment} />
    <section className="t01-eval-questions"><header><div><span>PARTE 1 · RECUPERAR, CALCULAR Y DECIDIR</span><h3>Cinco decisiones antes de aplicar el método.</h3></div><b>≥ {Math.round(assessment.passRatio * 100)} %</b></header>
      <QuestionSet activityId={assessment.id} questions={assessment.questions} formIndex={formIndex} responses={responses} onChange={changeResponse} feedback={latest && latest.id === session.submittedAttemptId ? latest.feedback : undefined} showSolution={Boolean(latest && latest.id === session.submittedAttemptId && showSolution)} />
      <div className="t01-eval-hintbar no-print"><button type="button" onClick={() => setHintsUsed((value) => Math.min(3, value + 1))} disabled={!ready || hintsUsed >= 3}><Lightbulb size={13} />Orientación {Math.min(3, hintsUsed + 1)}/3</button><span>Reintentos ilimitados · las pistas quedan declaradas como apoyo, nunca como castigo.</span></div>
      {hintsUsed > 0 && <ol className="t01-hints no-print">{[
        'Subrayá qué es observación, qué es especificación y qué conclusión quiere dar el escenario.',
        'Escribí la relación o fórmula con sus unidades antes de elegir una opción.',
        'Descartá primero la opción que cambia más de una variable o cruza una frontera instrumental sin sensor.',
      ].slice(0, hintsUsed).map((hint, index) => <li key={index}><b>{index + 1}</b> {hint}</li>)}</ol>}
      <p className="print-only t01-eval-print-hints"><strong>Orientación gradual:</strong> 1) Separá observación/especificación/conclusión. 2) Planteá fórmula y unidades. 3) Descartá cambios multivariable y límites de sensor.</p>
    </section>
    <footer className="t01-eval-next"><span>CONTINUÁ EN LA CARA 2</span><p>Tarea aplicada → rúbrica con evidencia → envío → clave razonada. El escenario no describe tu PC.</p></footer>
  </div>;

  return <div className="t01-evaluation is-part-2" data-assessment-id={assessment.id} data-assessment-part="2">
    <div className="t01-eval-applied">
      <section className="t01-eval-practical"><header><span>PARTE 2 · TAREA APLICADA</span><h3>Defendé una conclusión que también admita un “no”.</h3></header>
        <ol>{assessment.practical.map((item, index) => <li key={index}>{item}</li>)}</ol>
        <div className="t01-eval-practical-fields no-print">{assessment.practicalFields.map((field) => <label key={field.id}><span>{field.label}{field.minLength ? ` · mín. ${field.minLength} caracteres` : ''}</span><textarea data-practical-field={field.id} rows={assessment.kind === 'capstone' ? 3 : 3} value={practical[field.id] || ''} placeholder={field.placeholder} onChange={(event) => setPractical((current) => ({ ...current, [field.id]: event.target.value }))} /></label>)}</div>
        <div className="print-only t01-eval-practical-print">{assessment.practicalFields.map((field) => <div key={field.id}><b>{field.label}</b><p>{practical[field.id] || ''}</p></div>)}</div>
      </section>
      <section className="t01-eval-rubric"><header><span>AUTOEVALUACIÓN CON EVIDENCIA</span><h3>Rúbrica · mínimo {assessment.minimumScore}/{maxRubric}{assessment.kind === 'capstone' ? ' y ningún criterio < 2' : ''}</h3></header>
        <div className="t01-rubric-list">{assessment.rubric.map((criterion, index) => <div key={criterion} className="t01-rubric-row"><span><b>{String(index + 1).padStart(2, '0')}</b>{criterion}</span><div className="no-print" role="group" aria-label={`Puntaje para ${criterion}`}>{Array.from({ length: assessment.rubricScale + 1 }, (_, score) => <button type="button" key={score} className={rubric[index] === score ? 'is-active' : ''} onClick={() => setRubric((current) => current.map((value, i) => i === index ? score : value))} aria-pressed={rubric[index] === score}>{score}</button>)}</div><span className="print-only t01-rubric-boxes">{Array.from({ length: assessment.rubricScale + 1 }, (_, score) => `□${score}`).join('  ')}</span></div>)}</div>
        <p className="t01-rubric-anchor">{assessment.rubricScale === 2 ? '0 = ausente o incorrecto · 1 = parcial / requiere guía · 2 = correcto, con unidades y evidencia verificable.' : '0 = ausente/inseguro · 1 = parcial · 2 = reproducible y suficiente · 3 = auditado, con réplica/límite/transferencia explícitos.'}</p>
        <div className="t01-eval-submit no-print"><button type="button" onClick={() => void saveDraft()} disabled={!ready || busy}><Save size={13} />Guardar borrador</button><button type="button" className="is-primary" onClick={() => void submit()} disabled={!ready || busy || Boolean(session.submittedAttemptId)}><Check size={14} />{session.submittedAttemptId ? `${assessment.id} registrada` : `Enviar ${assessment.id}`}</button>{attempts.length > 0 && <button type="button" onClick={retry}><RotateCcw size={13} />Nuevo intento</button>}<span>Rúbrica actual: <b>{rubricScore}/{maxRubric}</b></span></div>
      </section>
    </div>
    {message && <p className="t01-learning-message no-print" role="status">{message}</p>}
    {showSolution && <section className="t01-eval-worked no-print"><header><BookOpen size={15} /><h3>Clave razonada y comparación con tu respuesta</h3></header><PrintAnswerKey activityId={assessment.id} questions={assessment.questions} formIndex={formIndex} /><ol>{assessment.workedSolution.map((item, index) => <li key={index}>{item}</li>)}</ol></section>}
    <section className="print-only t01-eval-worked"><header><ShieldCheck size={14} /><h3>CLAVE RAZONADA · REVISAR DESPUÉS DE RESOLVER</h3></header><PrintAnswerKey activityId={assessment.id} questions={assessment.questions} formIndex={formIndex} /><ol>{assessment.workedSolution.map((item, index) => <li key={index}>{item}</li>)}</ol></section>
    <footer className="t01-eval-scope"><ShieldCheck size={13} /><span>Competencias vinculadas: <b>{assessment.competencyIds.join(' · ')}</b>. Aprobar registra una demostración local fechada; no valida físicamente Windows ni reemplaza certificación profesional.</span></footer>
  </div>;
};
