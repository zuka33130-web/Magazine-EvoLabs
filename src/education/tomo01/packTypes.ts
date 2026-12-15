import type {
  CompetencyDomain, CurriculumCompetency, CurriculumPractice, EvoMethodStage,
  LessonContent, LessonKnowledgeCheck,
} from '../contracts';

export type Tomo01ModuleCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';

export interface Tomo01LessonSpec {
  slug: string;
  title: string;
  methodStage: 'COMPRENDER' | 'EXPLORAR' | 'PRACTICAR';
  objective: string;
  competencyIds: string[];
  content: Omit<LessonContent, 'nextLessonId'> & { objectives: string[]; estimatedMinutes: number };
  check: Omit<LessonKnowledgeCheck, 'id'>;
}

export interface Tomo01ModuleSpec {
  code: Tomo01ModuleCode;
  title: string;
  subtitle: string;
  summary: string;
  estimatedMinutes: number;
  competencyIds: string[];
  legacyChapterIds: string[];
  lessons: [Tomo01LessonSpec, Tomo01LessonSpec];
}

export interface Tomo01CompetencySpec {
  id: string;
  title: string;
  domain: CompetencyDomain;
  description: string;
  prerequisiteCompetencyIds: string[];
  requiredPracticeCount: number;
  requiresDiagnosticEvidence?: boolean;
}

export interface Tomo01ContentPack {
  id: 'tomo-01';
  version: string;
  competencies: CurriculumCompetency[];
  modules: Tomo01ModuleSpec[];
  practices: CurriculumPractice[];
}

export interface Tomo01JourneyStepSpec {
  id: string;
  stage: Extract<EvoMethodStage, 'COMPRENDER' | 'EXPLORAR' | 'PRACTICAR' | 'EXPERIMENTAR' | 'OBSERVAR' | 'DIAGNOSTICAR' | 'RESOLVER' | 'EVALUAR' | 'DOMINAR' | 'PROGRESAR'>;
  moduleCode: Tomo01ModuleCode;
  title: string;
  activityId: string;
  kind: 'LESSON' | 'CHECK' | 'LAB' | 'EXAM' | 'PROJECT' | 'TRANSITION';
}
