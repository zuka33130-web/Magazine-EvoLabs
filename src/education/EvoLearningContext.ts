import { createContext, useContext } from 'react';
import type { CausalProjectSubmission } from './assessmentEngine';
import type { CompetencyEvaluation, IntegratedLearningCycle, LearnerProfile, LearningEvidence } from './contracts';
import type { EvoCurriculumEngine } from './curriculumEngine';
import type { EvoLearningEngine } from './learningEngine';

export interface EvoLearningContextValue {
  profile: LearnerProfile;
  curriculumEngine: EvoCurriculumEngine;
  learningEngine: EvoLearningEngine;
  evaluations: Record<string, CompetencyEvaluation>;
  allEvidence: LearningEvidence[];
  cycleState: ReturnType<EvoLearningEngine['evaluateCycle']>;
  storageError: string | null;
  completeLesson: (lessonId: string) => boolean;
  recordEvidence: (evidence: LearningEvidence) => boolean;
  submitCausalProject: (submission: CausalProjectSubmission) => LearningEvidence | null;
  setActiveSpecializations: (ids: string[]) => void;
  toggleSpecialization: (id: string) => void;
  getActivityEvidence: (activityId: string) => LearningEvidence[];
  evaluateCycle: (cycle?: IntegratedLearningCycle) => ReturnType<EvoLearningEngine['evaluateCycle']>;
  refreshEvidence: () => void;
}

export const EvoLearningContext = createContext<EvoLearningContextValue | null>(null);
export function useEvoLearning(): EvoLearningContextValue {
  const value = useContext(EvoLearningContext);
  if (!value) throw new Error('useEvoLearning must be used inside EvoLearningProvider');
  return value;
}
export function useOptionalEvoLearning() { return useContext(EvoLearningContext); }
