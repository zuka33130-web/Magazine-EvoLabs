import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEvoAuth } from '../auth/EvoAuthProvider';
import { EVO_EXAM_ATTEMPT_SAVED_EVENT } from '../components/exam/utils/examStorage';
import { useEvoOperating } from '../evoLab/EvoOperatingContext';
import { collectExamEvidence, evaluateCausalProject, type CausalProjectSubmission } from './assessmentEngine';
import { EVO_CURRICULUM, HARDWARE_CAUSAL_CYCLE } from './curriculumBlueprint';
import { EVO_EDUCATION_SCHEMA_VERSION, type LearnerProfile, type LearningEvidence } from './contracts';
import { EvoCurriculumEngine } from './curriculumEngine';
import { EvoLearningContext, type EvoLearningContextValue } from './EvoLearningContext';
import { EvoLearningEngine } from './learningEngine';
import { EvoLearningRepository } from './learningRepository';
import { projectLegacyTomo01Completions } from './learningMigration';

export const EvoLearningProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useEvoAuth();
  const operating = useEvoOperating();
  const learnerId = user?.uid || 'local-learner';
  const repositoryRef = useRef<EvoLearningRepository | null>(null);
  if (!repositoryRef.current) repositoryRef.current = new EvoLearningRepository();
  const repository = repositoryRef.current;
  const curriculumEngine = useMemo(() => new EvoCurriculumEngine(EVO_CURRICULUM), []);
  const learningEngine = useMemo(() => new EvoLearningEngine(EVO_CURRICULUM), []);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [profile, setProfile] = useState<LearnerProfile>(() => repository.load(learnerId, setStorageError));
  const [examRevision, setExamRevision] = useState(0);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    const loaded = repository.load(learnerId, setStorageError);
    profileRef.current = loaded;
    setProfile(loaded);
  }, [learnerId, repository]);

  const refreshEvidence = useCallback(() => setExamRevision(value => value + 1), []);
  useEffect(() => {
    window.addEventListener(EVO_EXAM_ATTEMPT_SAVED_EVENT, refreshEvidence);
    const onStorage = (event: StorageEvent) => {
      if (event.key === repository.keyFor(learnerId) || event.key?.startsWith('evo_labs_exam_history_')) {
        const loaded = repository.load(learnerId, setStorageError);
        profileRef.current = loaded;
        setProfile(loaded);
        refreshEvidence();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVO_EXAM_ATTEMPT_SAVED_EVENT, refreshEvidence);
      window.removeEventListener('storage', onStorage);
    };
  }, [learnerId, repository, refreshEvidence]);

  const recordEvidence = useCallback((evidence: LearningEvidence): boolean => {
    try {
      const next = repository.upsertEvidence(profileRef.current, evidence);
      profileRef.current = next;
      setProfile(next);
      setStorageError(null);
      return true;
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : 'LEARNING_EVIDENCE_REJECTED');
      return false;
    }
  }, [repository]);

  // One-time idempotent projection of legacy Tomo 01 chapter flags. Original keys remain untouched.
  const legacyMigratedFor = useRef<string | null>(null);
  useEffect(() => {
    if (legacyMigratedFor.current === learnerId) return;
    legacyMigratedFor.current = learnerId;
    const projected = projectLegacyTomo01Completions(profileRef.current, new Date().toISOString());
    if (!projected.added.length) return;
    const next: LearnerProfile = projected.profile;
    try {
      repository.save(next);
      profileRef.current = next;
      setProfile(next);
    } catch (error) { setStorageError(error instanceof Error ? error.message : 'LEGACY_LEARNING_MIGRATION_FAILED'); }
  }, [learnerId, repository]);

  const completeLesson = useCallback((lessonId: string): boolean => {
    const lesson = curriculumEngine.getLesson(lessonId);
    if (!lesson || lesson.availability === 'PLANNED') {
      setStorageError('LESSON_UNAVAILABLE_OR_PLANNED');
      return false;
    }
    const unit = curriculumEngine.getUnit(lesson.unitId);
    return recordEvidence({
      id: `lesson:${lessonId}`, activityId: lessonId, kind: 'LESSON_COMPLETION', status: 'COMPLETED', scorePct: null,
      competencyIds: unit?.competencyIds || lesson.competencyIds, provenance: 'USER_ENTERED', scope: 'NOT_APPLICABLE',
      observedAtUtc: new Date().toISOString(), source: 'EvoLearningWorkspace', verificationMethod: 'LEARNER_STUDY_CONFIRMATION_NOT_MASTERY',
      machineId: null, workspaceSessionId: operating.session.workspaceSessionId, experimentId: null,
      artifact: { delivery: lesson.delivery, note: 'Finalizar una lección registra estudio; no acredita dominio de competencia.' }, error: null,
    });
  }, [curriculumEngine, operating.session.workspaceSessionId, recordEvidence]);

  const setActiveSpecializations = useCallback((ids: string[]) => {
    const valid = [...new Set(ids)].filter(id => curriculumEngine.getSpecialization(id));
    if (!valid.length) return;
    const next: LearnerProfile = { ...profileRef.current, schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, activeSpecializationIds: valid, updatedAtUtc: new Date().toISOString() };
    try { repository.save(next); profileRef.current = next; setProfile(next); }
    catch (error) { setStorageError(error instanceof Error ? error.message : 'LEARNING_PROFILE_SAVE_FAILED'); }
  }, [curriculumEngine, repository]);

  const toggleSpecialization = useCallback((id: string) => {
    const current = profileRef.current.activeSpecializationIds;
    const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id];
    setActiveSpecializations(next.length ? next : [id]);
  }, [setActiveSpecializations]);

  const submitCausalProject = useCallback((submission: CausalProjectSubmission): LearningEvidence | null => {
    const project = curriculumEngine.getProject('project:hardware-causal-design');
    if (!project) return null;
    const examEvidence = collectExamEvidence(EVO_CURRICULUM);
    const evidence = evaluateCausalProject(project, [...profileRef.current.evidence, ...examEvidence], submission, {
      machineId: operating.activeRecord.ref.machineId,
      workspaceSessionId: operating.session.workspaceSessionId,
      nowUtc: new Date().toISOString(),
    });
    return recordEvidence(evidence) ? evidence : null;
  }, [curriculumEngine, operating.activeRecord.ref.machineId, operating.session.workspaceSessionId, recordEvidence]);

  const examEvidence = useMemo(() => collectExamEvidence(EVO_CURRICULUM), [examRevision]);
  const allEvidence = useMemo(() => [...profile.evidence, ...examEvidence], [profile.evidence, examEvidence]);
  const evaluations = useMemo(() => learningEngine.evaluateAll(profile, examEvidence), [learningEngine, profile, examEvidence]);
  const evaluateCycle = useCallback((cycle = HARDWARE_CAUSAL_CYCLE) => learningEngine.evaluateCycle(cycle, allEvidence), [learningEngine, allEvidence]);
  const cycleState = useMemo(() => evaluateCycle(HARDWARE_CAUSAL_CYCLE), [evaluateCycle]);
  const getActivityEvidence = useCallback((activityId: string) => allEvidence.filter(item => item.activityId === activityId), [allEvidence]);

  const value = useMemo<EvoLearningContextValue>(() => ({
    profile, curriculumEngine, learningEngine, evaluations, allEvidence, cycleState, storageError,
    completeLesson, recordEvidence, submitCausalProject, setActiveSpecializations, toggleSpecialization,
    getActivityEvidence, evaluateCycle, refreshEvidence,
  }), [profile, curriculumEngine, learningEngine, evaluations, allEvidence, cycleState, storageError, completeLesson, recordEvidence, submitCausalProject, setActiveSpecializations, toggleSpecialization, getActivityEvidence, evaluateCycle, refreshEvidence]);

  return <EvoLearningContext.Provider value={value}>{children}</EvoLearningContext.Provider>;
};
