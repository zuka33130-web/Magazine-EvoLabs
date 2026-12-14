// ============================================================================
// EVO LABS // CONTENT FACTORY
// Canonical Curriculum V1 projection + isolated, non-crediting template examples.
// ============================================================================

import { createCanonicalAuthoringRegistry } from './canonicalAdapter';
import type {
  AuthoringRegistry,
  CaseSchema,
  ChapterSchema,
  LabSchema,
  SkillSchema,
  TomoSchema,
} from './schema';
import { AUTHORING_TEMPLATE_EXAMPLES, type AuthoringTemplateExamples } from './templateExamples';
import { ContentValidator, type ValidationReport } from './validator';

function upsert<T extends { id: string }>(list: T[], value: T): void {
  const index = list.findIndex(item => item.id === value.id);
  if (index >= 0) list[index] = value;
  else list.push(value);
}

export class EvoContentFactory {
  private static registry: AuthoringRegistry = createCanonicalAuthoringRegistry();

  static getRegistry(): AuthoringRegistry {
    return this.registry;
  }

  /** Fixtures are intentionally not part of the canonical registry or its counters. */
  static getTemplateExamples(): AuthoringTemplateExamples {
    return AUTHORING_TEMPLATE_EXAMPLES;
  }

  static resetCanonicalRegistry(): AuthoringRegistry {
    this.registry = createCanonicalAuthoringRegistry();
    return this.registry;
  }

  static validateAll(): ValidationReport {
    return ContentValidator.validateRegistry(this.registry);
  }

  static registerTomo(tomo: TomoSchema): void {
    upsert(this.registry.tomos, tomo);
  }

  static registerChapter(chapter: ChapterSchema): void {
    upsert(this.registry.chapters, chapter);
    const tomo = this.registry.tomos.find(item => item.id === chapter.tomoId);
    if (tomo) upsert(tomo.chapters, chapter);
  }

  static registerLab(lab: LabSchema): void {
    upsert(this.registry.labs, lab);
    const tomo = this.registry.tomos.find(item => item.id === lab.tomoId);
    if (tomo) upsert(tomo.labs, lab);
  }

  static registerCase(caseObj: CaseSchema): void {
    upsert(this.registry.cases, caseObj);
    if (caseObj.tomoId) {
      const tomo = this.registry.tomos.find(item => item.id === caseObj.tomoId);
      if (tomo) upsert(tomo.cases, caseObj);
    }
  }

  static registerSkill(skill: SkillSchema): void {
    upsert(this.registry.skills, skill);
  }
}
