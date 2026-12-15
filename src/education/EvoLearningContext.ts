import { createContext, useContext } from 'react';
import type { CausalProjectSubmission } from './assessmentEngine';
import type { CompetencyEvaluation, IntegratedLearningCycle, LearnerMode, LearnerProfile, LearningEvidence } from './contracts';
import type { PassportReadiness, TechnicalPassportV2 } from '../services/technicalPassportV2';
import type { LabExperimentResponses, LabExperimentRun, Tomo01RealInventoryBinding } from './tomo01/labExperimentEngine';
import type { Tomo01CapstoneV2Submission } from './tomo01/capstoneV2Engine';
import type { Tomo01LessonAppliedResponses } from './tomo01/lessonAppliedEngine';
import type { RamToolArtifactInput } from './tomo01/toolResultEngine';
import type { Tomo01Progress } from './tomo01/journeyEngine';
import type { EvoCurriculumEngine } from './curriculumEngine';
import type { EvoLearningEngine } from './learningEngine';

export interface EvoLearningContextValue {
  profile: LearnerProfile;
  curriculumEngine: EvoCurriculumEngine;
  learningEngine: EvoLearningEngine;
  evaluations: Record<string, CompetencyEvaluation>;
  allEvidence: LearningEvidence[];
  cycleState: ReturnType<EvoLearningEngine['evaluateCycle']>;
  passport: TechnicalPassportV2;
  passportReadiness: PassportReadiness;
  tomo01Progress: Tomo01Progress;
  savePassport: (passport: TechnicalPassportV2) => boolean;
  setTomo01Mode: (mode: LearnerMode) => void;
  openTomo01Activity: (activityId: string) => void;
  submitTomo01LessonCheck: (lessonId: string, selectedOptionId: string) => LearningEvidence | null;
  submitTomo01LessonApplied: (lessonId: string, responses: Tomo01LessonAppliedResponses) => LearningEvidence | null;
  saveTomo01Draft: (activityId: string, payload: Record<string, unknown>) => boolean;
  recordTomo01RamToolResult: (values: RamToolArtifactInput) => LearningEvidence | null;
  submitTomo01Lab: (input: { practiceId: string; protocolSeed: string; runs: LabExperimentRun[]; responses: LabExperimentResponses; realBinding?: Tomo01RealInventoryBinding | null }) => LearningEvidence | null;
  submitTomo01Capstone: (submission: Tomo01CapstoneV2Submission) => LearningEvidence | null;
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
