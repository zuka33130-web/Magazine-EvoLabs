import type { LessonContent, LessonSection } from '../contracts';
import type { Tomo01LessonSpec } from './packTypes';

export interface Tomo01LessonInput {
  slug: string;
  title: string;
  stage?: Tomo01LessonSpec['methodStage'];
  objective: string;
  objectives: string[];
  competencies: string[];
  minutes: number;
  introduction: string;
  sections: LessonSection[];
  terminology: NonNullable<LessonContent['terminology']>;
  diagram: NonNullable<LessonContent['diagram']>;
  example: NonNullable<LessonContent['workedExample']>;
  caseStudy: NonNullable<LessonContent['caseStudy']>;
  errors: NonNullable<LessonContent['commonErrors']>;
  comparison: NonNullable<LessonContent['comparisons']>[number];
  synthesis: string[];
  references: NonNullable<LessonContent['references']>;
  legacyNote: string;
  check: Tomo01LessonSpec['check'];
}

/** Presentation-agnostic editorial adapter: all Tomo 01 lessons satisfy the same completeness contract. */
export function buildTomo01Lesson(input: Tomo01LessonInput): Tomo01LessonSpec {
  const detailedSection = input.sections.find(section => section.callout) || input.sections[1] || input.sections[0];
  const technicalDetail = detailedSection
    ? `${detailedSection.title}: ${detailedSection.paragraphs.join(' ')}`
    : null;
  return {
    slug: input.slug,
    title: input.title,
    methodStage: input.stage || 'COMPRENDER',
    objective: input.objective,
    competencyIds: input.competencies,
    content: {
      explanation: input.introduction,
      technicalDetail,
      application: `${input.caseStudy.title}: ${input.caseStudy.resolution}`,
      decisionRule: input.synthesis[0],
      keyTakeaways: input.synthesis.slice(0, 4),
      objectives: input.objectives,
      estimatedMinutes: input.minutes,
      sections: input.sections,
      terminology: input.terminology,
      diagram: input.diagram,
      workedExample: input.example,
      caseStudy: input.caseStudy,
      commonErrors: input.errors,
      comparisons: [input.comparison],
      synthesis: input.synthesis,
      references: input.references,
      legacySourceNote: input.legacyNote,
    },
    check: input.check,
  };
}
