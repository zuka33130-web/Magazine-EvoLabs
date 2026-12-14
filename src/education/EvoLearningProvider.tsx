import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEvoAuth } from '../auth/EvoAuthProvider';
import { EVO_EXAM_ATTEMPT_SAVED_EVENT } from '../components/exam/utils/examStorage';
import { useEvoData } from '../evoDataCore';
import { useEvoOperating } from '../evoLab/EvoOperatingContext';
import {
  candidatesFromDataCore, EVO_TECHNICAL_PASSPORT_V2_EVENT, evaluateTechnicalPassportReadiness,
  loadTechnicalPassportV2, mergeTechnicalPassportV2, saveTechnicalPassportV2, type TechnicalPassportV2,
} from '../services/technicalPassportV2';
import { collectExamEvidence, evaluateCausalProject, type CausalProjectSubmission } from './assessmentEngine';
import { EVO_CURRICULUM, HARDWARE_CAUSAL_CYCLE } from './curriculumBlueprint';
import { EVO_EDUCATION_SCHEMA_VERSION, type LearnerMode, type LearnerProfile, type LearningEvidence } from './contracts';
import { EvoCurriculumEngine } from './curriculumEngine';
import { EvoLearningContext, type EvoLearningContextValue } from './EvoLearningContext';
import { EvoLearningEngine } from './learningEngine';
import { EvoLearningRepository } from './learningRepository';
import { projectLegacyTomo01Completions } from './learningMigration';
import { createTomo01CapstoneEvidence, type Tomo01CapstoneSubmission } from './tomo01/capstoneEngine';
import { openTomo01JourneyActivity, sanitizeTomo01Journey } from './tomo01/journeyEngine';
import { createTomo01LabEvidence } from './tomo01/labEngine';
import { getTomo01Lab } from './tomo01/labDefinitions';
import { submitTomo01LessonCheck } from './tomo01/lessonCheckEngine';
import { TOMO01_JOURNEY, TOMO01_UNIT_BY_CODE, TOMO_01_MODULES, tomo01LessonId } from './tomo01/tomo01Pack';

export const EvoLearningProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useEvoAuth();
  const operating = useEvoOperating();
  const { snapshot } = useEvoData();
  const learnerId = user?.uid || 'local-learner';
  const repositoryRef = useRef<EvoLearningRepository | null>(null);
  if (!repositoryRef.current) repositoryRef.current = new EvoLearningRepository();
  const repository = repositoryRef.current;
  const curriculumEngine = useMemo(() => new EvoCurriculumEngine(EVO_CURRICULUM), []);
  const learningEngine = useMemo(() => new EvoLearningEngine(EVO_CURRICULUM), []);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [profile, setProfile] = useState<LearnerProfile>(() => repository.load(learnerId, setStorageError));
  const [passport, setPassport] = useState<TechnicalPassportV2>(() => loadTechnicalPassportV2());
  const [examRevision, setExamRevision] = useState(0);
  const profileRef = useRef(profile);
  const passportRef = useRef(passport);
  profileRef.current = profile;
  passportRef.current = passport;

  useEffect(() => {
    const loaded = repository.load(learnerId, setStorageError);
    profileRef.current = loaded;
    setProfile(loaded);
  }, [learnerId, repository]);

  const refreshEvidence = useCallback(() => setExamRevision(value => value + 1), []);
  useEffect(() => {
    const refreshPassport = () => { const next = loadTechnicalPassportV2(); passportRef.current = next; setPassport(next); };
    window.addEventListener(EVO_EXAM_ATTEMPT_SAVED_EVENT, refreshEvidence);
    window.addEventListener(EVO_TECHNICAL_PASSPORT_V2_EVENT, refreshPassport);
    const onStorage = (event: StorageEvent) => {
      if (event.key === repository.keyFor(learnerId) || event.key?.startsWith('evo_labs_exam_history_')) {
        const loaded = repository.load(learnerId, setStorageError);
        profileRef.current = loaded;
        setProfile(loaded);
        refreshEvidence();
      }
      if (event.key === 'evo_technical_passport_v2') refreshPassport();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVO_EXAM_ATTEMPT_SAVED_EVENT, refreshEvidence);
      window.removeEventListener(EVO_TECHNICAL_PASSPORT_V2_EVENT, refreshPassport);
      window.removeEventListener('storage', onStorage);
    };
  }, [learnerId, repository, refreshEvidence]);

  const persistProfile = useCallback((next: LearnerProfile): boolean => {
    try {
      repository.save(next); profileRef.current = next; setProfile(next); setStorageError(null); return true;
    } catch (error) { setStorageError(error instanceof Error ? error.message : 'LEARNING_PROFILE_SAVE_FAILED'); return false; }
  }, [repository]);

  const recordEvidence = useCallback((rawEvidence: LearningEvidence): boolean => {
    try {
      let evidence = rawEvidence;
      const current = profileRef.current;
      const previous = current.evidence.find(item => item.id === evidence.id);
      if (evidence.kind === 'PROJECT_RESULT' && evidence.activityId === 'project:tomo-01-integral' && previous?.status === 'VERIFIED' && evidence.status === 'SUBMITTED') {
        // A weaker retake cannot erase an already verified chain; history remains available in exam/passport artifacts.
        evidence = previous;
      }
      const next = repository.upsertEvidence(current, evidence);
      const journey = sanitizeTomo01Journey(next.journey?.tomo01);
      let recoveryActivityIds = journey.recoveryActivityIds;
      if (evidence.kind === 'LESSON_CHECK' && evidence.activityId.startsWith('lesson:tomo-01:')) {
        const lessonId = evidence.activityId.replace(/:check$/, '');
        recoveryActivityIds = evidence.status === 'PASSED' ? recoveryActivityIds.filter(id => id !== lessonId) : [...new Set([...recoveryActivityIds, lessonId])];
      } else if (evidence.kind === 'PRACTICE_RESULT' && evidence.activityId.startsWith('practice:tomo-01:')) {
        const lab = getTomo01Lab(evidence.activityId);
        const spec = TOMO_01_MODULES.find(item => item.code === lab?.moduleCode);
        const remediation = spec ? tomo01LessonId(spec.lessons[1].slug) : null;
        if (remediation) recoveryActivityIds = evidence.status === 'PASSED'
          ? recoveryActivityIds.filter(id => !TOMO01_JOURNEY.some(step => step.moduleCode === lab?.moduleCode && step.activityId === id))
          : [...new Set([...recoveryActivityIds, remediation])];
      }
      return persistProfile({ ...next, journey: { tomo01: { ...journey, recoveryActivityIds: recoveryActivityIds.slice(-30), updatedAtUtc: new Date().toISOString() } } });
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : 'LEARNING_EVIDENCE_REJECTED');
      return false;
    }
  }, [persistProfile, repository]);

  // One-time idempotent projection of legacy Tomo 01 chapter flags. Original keys remain untouched.
  const legacyMigratedFor = useRef<string | null>(null);
  useEffect(() => {
    if (legacyMigratedFor.current === learnerId) return;
    legacyMigratedFor.current = learnerId;
    const projected = projectLegacyTomo01Completions(profileRef.current, new Date().toISOString());
    if (projected.added.length) persistProfile(projected.profile);
  }, [learnerId, persistProfile]);

  // Physical DataCore ingestion is restricted to the selected, paired physical host. Simulation never writes AGENT_REPORTED fields.
  const physicalSnapshotKey = snapshot && operating.mode === 'REAL' && operating.activeRecord.ref.kind === 'PHYSICAL'
    && snapshot.hardware?.canonicalMachine?.id === operating.activeRecord.ref.machineId
    && snapshot.agentStatus === 'CONNECTED_PAIRED' && snapshot.agentHealth?.isWindows !== false
    ? `${snapshot.snapshotId}:${snapshot.capturedAtUtc}` : null;
  const ingestedSnapshotRef = useRef<string | null>(null);
  useEffect(() => {
    if (!physicalSnapshotKey || !snapshot || ingestedSnapshotRef.current === physicalSnapshotKey) return;
    ingestedSnapshotRef.current = physicalSnapshotKey;
    const candidates = candidatesFromDataCore(snapshot);
    if (!candidates.length) return;
    const merged = mergeTechnicalPassportV2(passportRef.current, candidates, { source: `DATACORE:${snapshot.snapshotId}`, summary: 'Sincronización de inventario físico emparejado; fusionado por campo y autoridad.' });
    try {
      const saved = saveTechnicalPassportV2(merged, undefined, `DATACORE:${snapshot.snapshotId}`, 'Sincronización automática DataCore REAL.');
      passportRef.current = saved; setPassport(saved);
    } catch (error) { setStorageError(error instanceof Error ? error.message : 'PASSPORT_DATACORE_SYNC_FAILED'); }
  }, [physicalSnapshotKey, snapshot]);

  const completeLesson = useCallback((lessonId: string): boolean => {
    const lesson = curriculumEngine.getLesson(lessonId);
    if (!lesson || lesson.availability === 'PLANNED') { setStorageError('LESSON_UNAVAILABLE_OR_PLANNED'); return false; }
    if (lessonId.startsWith('lesson:tomo-01:')) {
      const journey = openTomo01JourneyActivity(sanitizeTomo01Journey(profileRef.current.journey?.tomo01), lessonId);
      persistProfile({ ...profileRef.current, journey: { tomo01: journey }, updatedAtUtc: new Date().toISOString() });
    }
    const unit = curriculumEngine.getUnit(lesson.unitId);
    return recordEvidence({
      id: `lesson:${lessonId}`, activityId: lessonId, kind: 'LESSON_COMPLETION', status: 'COMPLETED', scorePct: null,
      competencyIds: unit?.competencyIds || lesson.competencyIds, provenance: 'USER_ENTERED', scope: 'NOT_APPLICABLE',
      observedAtUtc: new Date().toISOString(), source: 'EvoLearningWorkspace', verificationMethod: 'LEARNER_STUDY_CONFIRMATION_NOT_MASTERY',
      machineId: null, workspaceSessionId: operating.session.workspaceSessionId, experimentId: null,
      artifact: { delivery: lesson.delivery, note: 'Finalizar una lección registra estudio; no acredita dominio de competencia.' }, error: null,
    });
  }, [curriculumEngine, operating.session.workspaceSessionId, persistProfile, recordEvidence]);

  const setActiveSpecializations = useCallback((ids: string[]) => {
    const valid = [...new Set(ids)].filter(id => curriculumEngine.getSpecialization(id));
    if (!valid.length) return;
    persistProfile({ ...profileRef.current, schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, activeSpecializationIds: valid, updatedAtUtc: new Date().toISOString() });
  }, [curriculumEngine, persistProfile]);
  const toggleSpecialization = useCallback((id: string) => {
    const current = profileRef.current.activeSpecializationIds;
    const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id];
    setActiveSpecializations(next.length ? next : [id]);
  }, [setActiveSpecializations]);

  const savePassport = useCallback((next: TechnicalPassportV2): boolean => {
    try { const saved = saveTechnicalPassportV2(next); passportRef.current = saved; setPassport(saved); setStorageError(null); return true; }
    catch (error) { setStorageError(error instanceof Error ? error.message : 'PASSPORT_SAVE_FAILED'); return false; }
  }, []);
  const setTomo01Mode = useCallback((mode: LearnerMode) => {
    const journey = sanitizeTomo01Journey(profileRef.current.journey?.tomo01);
    persistProfile({ ...profileRef.current, journey: { tomo01: { ...journey, mode, updatedAtUtc: new Date().toISOString() } }, updatedAtUtc: new Date().toISOString() });
  }, [persistProfile]);
  const openTomo01Activity = useCallback((activityId: string) => {
    const journey = openTomo01JourneyActivity(sanitizeTomo01Journey(profileRef.current.journey?.tomo01), activityId);
    persistProfile({ ...profileRef.current, journey: { tomo01: journey }, updatedAtUtc: new Date().toISOString() });
  }, [persistProfile]);
  const submitLessonCheck = useCallback((lessonId: string, selectedOptionId: string): LearningEvidence | null => {
    const lesson = curriculumEngine.getLesson(lessonId);
    if (!lesson) { setStorageError('LESSON_NOT_REGISTERED'); return null; }
    try {
      const evidence = submitTomo01LessonCheck(lesson, selectedOptionId, { workspaceSessionId: operating.session.workspaceSessionId });
      return recordEvidence(evidence) ? evidence : null;
    } catch (error) { setStorageError(error instanceof Error ? error.message : 'LESSON_CHECK_REJECTED'); return null; }
  }, [curriculumEngine, operating.session.workspaceSessionId, recordEvidence]);

  const examEvidence = useMemo(() => collectExamEvidence(EVO_CURRICULUM), [examRevision]);
  const allEvidence = useMemo(() => [...profile.evidence, ...examEvidence], [profile.evidence, examEvidence]);
  const allEvidenceRef = useRef(allEvidence);
  allEvidenceRef.current = allEvidence;
  const submitLab = useCallback<EvoLearningContextValue['submitTomo01Lab']>(input => {
    const lab = getTomo01Lab(input.practiceId);
    if (!lab) { setStorageError('TOMO01_LAB_NOT_REGISTERED'); return null; }
    try {
      const evidence = createTomo01LabEvidence({ lab, scenario: input.scenario, prepared: input.prepared, responses: input.responses, workspaceSessionId: operating.session.workspaceSessionId });
      return recordEvidence(evidence) ? evidence : null;
    } catch (error) { setStorageError(error instanceof Error ? error.message : 'TOMO01_LAB_REJECTED'); return null; }
  }, [operating.session.workspaceSessionId, recordEvidence]);
  const submitCapstone = useCallback((submission: Tomo01CapstoneSubmission): LearningEvidence | null => {
    const project = curriculumEngine.getProject('project:tomo-01-integral');
    if (!project) return null;
    try {
      const evidence = createTomo01CapstoneEvidence({ project, submission, priorEvidence: allEvidenceRef.current, workspaceSessionId: operating.session.workspaceSessionId });
      return recordEvidence(evidence) ? evidence : null;
    } catch (error) { setStorageError(error instanceof Error ? error.message : 'TOMO01_CAPSTONE_REJECTED'); return null; }
  }, [curriculumEngine, operating.session.workspaceSessionId, recordEvidence]);

  const submitCausalProject = useCallback((submission: CausalProjectSubmission): LearningEvidence | null => {
    const project = curriculumEngine.getProject('project:hardware-causal-design');
    if (!project) return null;
    const evidence = evaluateCausalProject(project, allEvidenceRef.current, submission, {
      machineId: operating.activeRecord.ref.machineId, workspaceSessionId: operating.session.workspaceSessionId, nowUtc: new Date().toISOString(),
    });
    return recordEvidence(evidence) ? evidence : null;
  }, [curriculumEngine, operating.activeRecord.ref.machineId, operating.session.workspaceSessionId, recordEvidence]);

  const evaluations = useMemo(() => learningEngine.evaluateAll(profile, examEvidence), [learningEngine, profile, examEvidence]);
  const passportReadiness = useMemo(() => evaluateTechnicalPassportReadiness(passport), [passport, passport.updatedAtUtc]);
  const tomo01Progress = useMemo(() => learningEngine.evaluateTomo01Journey(profile, passport, examEvidence), [learningEngine, profile, passport, examEvidence]);
  const evaluateCycle = useCallback((cycle = HARDWARE_CAUSAL_CYCLE) => learningEngine.evaluateCycle(cycle, allEvidence), [learningEngine, allEvidence]);
  const cycleState = useMemo(() => evaluateCycle(HARDWARE_CAUSAL_CYCLE), [evaluateCycle]);
  const getActivityEvidence = useCallback((activityId: string) => allEvidence.filter(item => item.activityId === activityId), [allEvidence]);

  const value = useMemo<EvoLearningContextValue>(() => ({
    profile, curriculumEngine, learningEngine, evaluations, allEvidence, cycleState, storageError,
    passport, passportReadiness, tomo01Progress, savePassport, setTomo01Mode, openTomo01Activity,
    submitTomo01LessonCheck: submitLessonCheck, submitTomo01Lab: submitLab, submitTomo01Capstone: submitCapstone,
    completeLesson, recordEvidence, submitCausalProject, setActiveSpecializations, toggleSpecialization,
    getActivityEvidence, evaluateCycle, refreshEvidence,
  }), [profile, curriculumEngine, learningEngine, evaluations, allEvidence, cycleState, storageError, passport, passportReadiness, tomo01Progress,
    savePassport, setTomo01Mode, openTomo01Activity, submitLessonCheck, submitLab, submitCapstone, completeLesson, recordEvidence,
    submitCausalProject, setActiveSpecializations, toggleSpecialization, getActivityEvidence, evaluateCycle, refreshEvidence]);

  return <EvoLearningContext.Provider value={value}>{children}</EvoLearningContext.Provider>;
};
