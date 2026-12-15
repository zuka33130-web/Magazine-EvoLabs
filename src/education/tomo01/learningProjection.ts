import type { CompetencyEvaluation, LearnerProfile, LearningEvidence } from '../contracts';
import type { EvoCurriculumEngine } from '../curriculumEngine';
import type { PassportReadiness, TechnicalPassportV2 } from '../../services/technicalPassportV2';
import type { Tomo01Progress } from './journeyEngine';

/**
 * Read-only projection supplied by EvoLearningProvider. Progress surfaces must
 * consume this same recomputed graph instead of reopening another learner's
 * storage key or promoting legacy chapter flags to V2 mastery.
 */
export interface Tomo01LearningProjection {
  profile: LearnerProfile;
  curriculumEngine: EvoCurriculumEngine;
  evaluations: Record<string, CompetencyEvaluation>;
  allEvidence: LearningEvidence[];
  passport: TechnicalPassportV2;
  passportReadiness: PassportReadiness;
  tomo01Progress: Tomo01Progress;
}
