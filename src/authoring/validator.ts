// ============================================================================
// EVO LABS // CONTENT VALIDATOR
// Structural, graph, external-bank and provenance validation for authoring data.
// ============================================================================

import { ALL_EXAM_BANKS } from '../components/exam/data';
import type {
  AuthoringOrigin,
  AuthoringRegistry,
  ChapterSchema,
  EpistemicProvenance,
  ProvenanceSupport,
  TomoSchema,
} from './schema';

export interface ValidationError {
  entityType: 'TOMO' | 'CHAPTER' | 'LAB' | 'CASE' | 'SKILL' | 'CHECK' | 'EVIDENCE' | 'GLOBAL';
  entityId: string;
  field: string;
  message: string;
  severity: 'CRITICAL' | 'ERROR';
}

export interface ValidationWarning {
  entityType: 'TOMO' | 'CHAPTER' | 'LAB' | 'CASE' | 'SKILL' | 'CHECK' | 'EVIDENCE';
  entityId: string;
  field: string;
  message: string;
}

export interface ValidationReport {
  isValid: boolean;
  errorsCount: number;
  warningsCount: number;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  stats: {
    tomosCount: number;
    chaptersCount: number;
    labsCount: number;
    casesCount: number;
    skillsCount: number;
    checksCount: number;
    evidencesCount: number;
  };
  validatedAt: string;
}

type EntityType = ValidationError['entityType'];
type ErrorSink = (entityType: EntityType, entityId: string, field: string, message: string, severity?: 'CRITICAL' | 'ERROR') => void;

function findCycles(nodes: Iterable<string>, edges: (id: string) => string[]): string[][] {
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    const mark = state.get(id) || 0;
    if (mark === 1) {
      const start = stack.indexOf(id);
      const cycle = [...stack.slice(start), id];
      const key = cycle.slice(0, -1).sort().join('|');
      if (!seen.has(key)) { seen.add(key); cycles.push(cycle); }
      return;
    }
    if (mark === 2) return;
    state.set(id, 1);
    stack.push(id);
    edges(id).forEach(visit);
    stack.pop();
    state.set(id, 2);
  };
  [...nodes].forEach(visit);
  return cycles;
}

export class ContentValidator {
  static isValidSemver(version: string): boolean {
    return /^\d+\.\d+\.\d+$/.test(version);
  }

  static isValidIsoDate(dateStr: string): boolean {
    return typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(dateStr) && Number.isFinite(Date.parse(dateStr));
  }

  private static validateMetadata(entityType: EntityType, entity: { id: string; version: string; updatedAt: string }, fail: ErrorSink): void {
    if (!this.isValidSemver(entity.version)) fail(entityType, entity.id, 'version', `Invalid semver "${entity.version}"; expected x.y.z.`);
    if (!this.isValidIsoDate(entity.updatedAt)) fail(entityType, entity.id, 'updatedAt', `Invalid ISO timestamp "${entity.updatedAt}".`);
  }

  private static validateProvenance(
    entityType: EntityType,
    entityId: string,
    field: string,
    provenance: EpistemicProvenance,
    support: ProvenanceSupport | undefined,
    origin: AuthoringOrigin | undefined,
    fail: ErrorSink,
  ): void {
    if (origin === 'TEMPLATE_EXAMPLE' && (provenance === 'MEASURED' || provenance === 'SYSTEM_REPORTED')) {
      fail(entityType, entityId, field, `A fictional TEMPLATE_EXAMPLE cannot claim ${provenance}; use SIMULATED, ESTIMATED or UNKNOWN.`, 'CRITICAL');
      return;
    }
    if (provenance === 'MEASURED' || provenance === 'SYSTEM_REPORTED') {
      if (!support) {
        fail(entityType, entityId, field, `${provenance} requires explicit provenanceSupport with a native/system record. Static text is not a capture.`, 'CRITICAL');
        return;
      }
      const allowed = provenance === 'MEASURED'
        ? ['NATIVE_CAPTURE', 'AGENT_SNAPSHOT']
        : ['SYSTEM_OUTPUT_RECORD', 'AGENT_SNAPSHOT'];
      if (!allowed.includes(support.kind)) fail(entityType, entityId, field, `${support.kind} does not support ${provenance}.`);
      if (!support.recordId.trim() || !support.instrumentOrSource.trim() || !this.isValidIsoDate(support.capturedAtUtc)) {
        fail(entityType, entityId, field, 'provenanceSupport requires recordId, instrumentOrSource and a valid capturedAtUtc.');
      }
    } else if (support) {
      fail(entityType, entityId, field, `Physical/system provenanceSupport contradicts ${provenance}.`);
    }
  }

  static validateTomo(tomo: TomoSchema, registrySkillIds: Set<string>, allTomoIds: Set<string>): {
    errors: ValidationError[];
    warnings: ValidationWarning[];
  } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const fail: ErrorSink = (entityType, entityId, field, message, severity = 'ERROR') => errors.push({ entityType, entityId, field, message, severity });
    if (!tomo.id?.trim()) fail('TOMO', tomo.id || 'unknown', 'id', 'Tomo ID is required.', 'CRITICAL');
    if (!tomo.title?.trim()) fail('TOMO', tomo.id, 'title', 'Tomo title is required.');
    if (!/^\d{2}$/.test(tomo.tomoNumber || '')) fail('TOMO', tomo.id, 'tomoNumber', 'Tomo number must contain two digits.');
    this.validateMetadata('TOMO', tomo, fail);
    if (tomo.estimatedHours !== null && (!Number.isFinite(tomo.estimatedHours) || tomo.estimatedHours <= 0)) {
      fail('TOMO', tomo.id, 'estimatedHours', 'Estimated hours must be positive or null when unknown.');
    }
    tomo.prerequisiteTomoIds.forEach(prerequisite => {
      if (prerequisite === tomo.id) fail('TOMO', tomo.id, 'prerequisiteTomoIds', 'A Tomo cannot depend on itself.');
      else if (!allTomoIds.has(prerequisite)) fail('TOMO', tomo.id, 'prerequisiteTomoIds', `Missing prerequisite Tomo "${prerequisite}".`);
    });
    tomo.targetSkills.forEach(skillId => {
      if (!registrySkillIds.has(skillId)) fail('TOMO', tomo.id, 'targetSkills', `Target skill "${skillId}" is not registered.`);
    });
    if (!tomo.chapters.length) warnings.push({ entityType: 'TOMO', entityId: tomo.id, field: 'chapters', message: 'Tomo has no chapters defined.' });
    return { errors, warnings };
  }

  static validateChapter(chapter: ChapterSchema, registrySkillIds: Set<string>, allTomoIds: Set<string>): {
    errors: ValidationError[];
    warnings: ValidationWarning[];
  } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const fail: ErrorSink = (entityType, entityId, field, message, severity = 'ERROR') => errors.push({ entityType, entityId, field, message, severity });
    if (!chapter.id?.trim()) fail('CHAPTER', chapter.id || 'unknown', 'id', 'Chapter ID is required.', 'CRITICAL');
    if (!chapter.title?.trim()) fail('CHAPTER', chapter.id, 'title', 'Chapter title is required.');
    if (!allTomoIds.has(chapter.tomoId)) fail('CHAPTER', chapter.id, 'tomoId', `Missing parent Tomo "${chapter.tomoId}".`);
    if (!Number.isInteger(chapter.chapterNumber) || chapter.chapterNumber < 1) fail('CHAPTER', chapter.id, 'chapterNumber', 'Chapter number must be a positive integer.');
    if (chapter.readingTimeMin !== null && (!Number.isFinite(chapter.readingTimeMin) || chapter.readingTimeMin <= 0)) {
      fail('CHAPTER', chapter.id, 'readingTimeMin', 'Reading time must be positive or null when unknown.');
    }
    this.validateMetadata('CHAPTER', chapter, fail);
    const sectionIds = new Set<string>();
    chapter.sections.forEach(section => {
      if (!section.id?.trim() || sectionIds.has(section.id)) fail('CHAPTER', chapter.id, 'sections', `Missing or duplicate section ID "${section.id}".`);
      sectionIds.add(section.id);
      if (!section.contentText?.trim()) fail('CHAPTER', chapter.id, 'sections', `Section "${section.id}" has no content.`);
    });
    chapter.targetSkills.forEach(skillId => {
      if (!registrySkillIds.has(skillId)) fail('CHAPTER', chapter.id, 'targetSkills', `Missing skill "${skillId}".`);
    });
    return { errors, warnings };
  }

  static validateRegistry(registry: AuthoringRegistry): ValidationReport {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const fail: ErrorSink = (entityType, entityId, field, message, severity = 'ERROR') => errors.push({ entityType, entityId, field, message, severity });
    const allIds = new Map<string, EntityType>();
    const registerId = (id: string, entityType: EntityType) => {
      if (!id) return;
      if (allIds.has(id)) fail(entityType, id, 'id', `Duplicate global ID; already owned by ${allIds.get(id)}.`, 'CRITICAL');
      else allIds.set(id, entityType);
    };

    registry.skills.forEach(item => registerId(item.id, 'SKILL'));
    registry.tomos.forEach(item => registerId(item.id, 'TOMO'));
    registry.chapters.forEach(item => registerId(item.id, 'CHAPTER'));
    registry.labs.forEach(item => registerId(item.id, 'LAB'));
    registry.cases.forEach(item => registerId(item.id, 'CASE'));
    registry.checks.forEach(item => registerId(item.id, 'CHECK'));
    registry.evidences.forEach(item => registerId(item.id, 'EVIDENCE'));

    const skillIds = new Set(registry.skills.map(item => item.id));
    const tomoIds = new Set(registry.tomos.map(item => item.id));
    const chapterIds = new Set(registry.chapters.map(item => item.id));
    const checkIds = new Set(registry.checks.map(item => item.id));
    const evidenceIds = new Set(registry.evidences.map(item => item.id));
    const tomoNumbers = new Set<string>();

    for (const tomo of registry.tomos) {
      const report = this.validateTomo(tomo, skillIds, tomoIds);
      errors.push(...report.errors);
      warnings.push(...report.warnings);
      if (tomoNumbers.has(tomo.tomoNumber)) fail('TOMO', tomo.id, 'tomoNumber', `Duplicate Tomo number "${tomo.tomoNumber}".`, 'CRITICAL');
      tomoNumbers.add(tomo.tomoNumber);
      tomo.chapters.forEach(chapter => {
        if (chapter.tomoId !== tomo.id || !chapterIds.has(chapter.id)) fail('TOMO', tomo.id, 'chapters', `Nested chapter "${chapter.id}" is not a registered child of this Tomo.`);
      });
      tomo.labs.forEach(lab => {
        if (lab.tomoId !== tomo.id || !registry.labs.some(item => item.id === lab.id)) fail('TOMO', tomo.id, 'labs', `Nested lab "${lab.id}" is not a registered child of this Tomo.`);
      });
      tomo.cases.forEach(caseObj => {
        if (caseObj.tomoId !== tomo.id || !registry.cases.some(item => item.id === caseObj.id)) fail('TOMO', tomo.id, 'cases', `Nested case "${caseObj.id}" is not a registered child of this Tomo.`);
      });
    }

    for (const chapter of registry.chapters) {
      const report = this.validateChapter(chapter, skillIds, tomoIds);
      errors.push(...report.errors);
      warnings.push(...report.warnings);
      const parent = registry.tomos.find(tomo => tomo.id === chapter.tomoId);
      if (parent && !parent.chapters.some(item => item.id === chapter.id)) fail('CHAPTER', chapter.id, 'tomoId', 'Flat chapter is missing from its parent Tomo.chapters projection.');
      const localChecks = new Set<string>();
      chapter.checkpoints.forEach(check => {
        if (localChecks.has(check.id) || !checkIds.has(check.id)) fail('CHAPTER', chapter.id, 'checkpoints', `Duplicate or unregistered checkpoint "${check.id}".`);
        localChecks.add(check.id);
      });
      chapter.evidenceGenerated?.forEach(evidence => {
        if (!evidenceIds.has(evidence.id)) fail('CHAPTER', chapter.id, 'evidenceGenerated', `Evidence definition "${evidence.id}" must also be registered in registry.evidences.`);
      });
    }

    for (const lab of registry.labs) {
      if (!lab.title?.trim()) fail('LAB', lab.id, 'title', 'Lab title is required.');
      if (!tomoIds.has(lab.tomoId)) fail('LAB', lab.id, 'tomoId', `Missing parent Tomo "${lab.tomoId}".`);
      if (lab.chapterId && !chapterIds.has(lab.chapterId)) fail('LAB', lab.id, 'chapterId', `Missing parent chapter "${lab.chapterId}".`);
      const parent = registry.tomos.find(tomo => tomo.id === lab.tomoId);
      if (parent && !parent.labs.some(item => item.id === lab.id)) fail('LAB', lab.id, 'tomoId', 'Flat lab is missing from its parent Tomo.labs projection.');
      this.validateMetadata('LAB', lab, fail);
      if (!lab.steps.length) warnings.push({ entityType: 'LAB', entityId: lab.id, field: 'steps', message: 'Lab has no steps or verifiable criteria.' });
      const stepIds = new Set<string>();
      lab.steps.forEach((step, index) => {
        if (!step.id.trim() || stepIds.has(step.id)) fail('LAB', lab.id, 'steps', `Missing or duplicate step ID "${step.id}".`);
        stepIds.add(step.id);
        if (step.stepNumber !== index + 1) fail('LAB', lab.id, 'steps', `Step "${step.id}" must have contiguous stepNumber ${index + 1}.`);
        this.validateProvenance('LAB', lab.id, `steps.${step.id}.provenance`, step.provenance, step.provenanceSupport, lab.origin, fail);
      });
      lab.evidenceGenerated.forEach(evidence => {
        if (!evidenceIds.has(evidence.id)) fail('LAB', lab.id, 'evidenceGenerated', `Evidence definition "${evidence.id}" is not registered.`);
      });
    }

    for (const caseObj of registry.cases) {
      if (!caseObj.title?.trim()) fail('CASE', caseObj.id, 'title', 'Case title is required.');
      if (caseObj.tomoId && !tomoIds.has(caseObj.tomoId)) fail('CASE', caseObj.id, 'tomoId', `Missing parent Tomo "${caseObj.tomoId}".`);
      if (!caseObj.symptoms.length) fail('CASE', caseObj.id, 'symptoms', 'Case requires at least one symptom.');
      if (!caseObj.hypotheses.length || !caseObj.hypotheses.some(item => item.isCorrectCause)) fail('CASE', caseObj.id, 'hypotheses', 'Case requires a supported resolution hypothesis.');
      this.validateMetadata('CASE', caseObj, fail);
      const caseEvidenceIds = new Set<string>();
      caseObj.availableEvidence.forEach(evidence => {
        if (!evidence.id.trim() || caseEvidenceIds.has(evidence.id)) fail('CASE', caseObj.id, 'availableEvidence', `Missing or duplicate evidence ID "${evidence.id}".`);
        caseEvidenceIds.add(evidence.id);
        this.validateProvenance('CASE', caseObj.id, `availableEvidence.${evidence.id}.provenance`, evidence.provenance, evidence.provenanceSupport, caseObj.origin, fail);
      });
      caseObj.possibleActions.forEach(action => {
        if (!caseEvidenceIds.has(action.unlockedEvidenceId)) fail('CASE', caseObj.id, 'possibleActions', `Action "${action.id}" unlocks unknown evidence "${action.unlockedEvidenceId}".`);
      });
      caseObj.hypotheses.forEach(hypothesis => hypothesis.supportingEvidenceIds.forEach(id => {
        if (!caseEvidenceIds.has(id)) fail('CASE', caseObj.id, 'hypotheses', `Hypothesis "${hypothesis.id}" cites unknown evidence "${id}".`);
      }));
      caseObj.demonstratedSkills.forEach(id => { if (!skillIds.has(id)) fail('CASE', caseObj.id, 'demonstratedSkills', `Missing skill "${id}".`); });
      caseObj.evidenceGenerated.forEach(evidence => { if (!evidenceIds.has(evidence.id)) fail('CASE', caseObj.id, 'evidenceGenerated', `Evidence definition "${evidence.id}" is not registered.`); });
    }

    for (const skill of registry.skills) {
      if (!skill.name?.trim()) fail('SKILL', skill.id, 'name', 'Skill name is required.');
      this.validateMetadata('SKILL', skill, fail);
      [...skill.prerequisites, ...skill.supports].forEach(id => {
        if (id === skill.id || !skillIds.has(id)) fail('SKILL', skill.id, 'prerequisites', `Invalid or self skill reference "${id}".`);
      });
      skill.demonstratedBy.forEach(id => {
        if (!['CHAPTER', 'LAB', 'CASE'].includes(allIds.get(id) || '')) fail('SKILL', skill.id, 'demonstratedBy', `Unknown demonstrating activity "${id}".`);
      });
      skill.verifiedBy.forEach(id => { if (!checkIds.has(id)) fail('SKILL', skill.id, 'verifiedBy', `Unknown assessment check "${id}".`); });
    }

    for (const check of registry.checks) {
      if (!check.question?.trim()) fail('CHECK', check.id, 'question', 'Check question is required.');
      if (!skillIds.has(check.targetSkillId)) fail('CHECK', check.id, 'targetSkillId', `Missing target skill "${check.targetSkillId}".`);
      if (!Number.isFinite(check.weight) || check.weight < 1 || check.weight > 10) fail('CHECK', check.id, 'weight', 'Weight must be between 1 and 10.');
      this.validateMetadata('CHECK', check, fail);
      if (check.checkType === 'EXTERNAL_ASSESSMENT') {
        const ref = check.externalAssessment;
        const bank = ref ? ALL_EXAM_BANKS[ref.examBankId] : null;
        if (!ref || !bank) fail('CHECK', check.id, 'externalAssessment', 'External assessment must reference a registered exam bank.', 'CRITICAL');
        else {
          if (bank.isUnderDevelopment || !bank.questions.length) fail('CHECK', check.id, 'externalAssessment', `Exam bank "${ref.examBankId}" is unavailable.`);
          if (ref.passingScorePercent !== bank.passingScorePercent) fail('CHECK', check.id, 'externalAssessment', `Pass score ${ref.passingScorePercent} does not match bank threshold ${bank.passingScorePercent}.`);
          if (ref.scope !== 'COMPREHENSION_ONLY') fail('CHECK', check.id, 'externalAssessment', 'Exam checks cannot claim practical or physical mastery.');
        }
      } else {
        if (check.options.length < 2 || !check.options.some(option => option.isCorrect)) fail('CHECK', check.id, 'options', 'Interactive check requires at least two options and a correct answer.');
        const optionIds = new Set<string>();
        check.options.forEach(option => {
          if (!option.id.trim() || optionIds.has(option.id)) fail('CHECK', check.id, 'options', `Missing or duplicate option "${option.id}".`);
          optionIds.add(option.id);
        });
      }
    }

    for (const evidence of registry.evidences) {
      if (!evidence.title?.trim()) fail('EVIDENCE', evidence.id, 'title', 'Evidence title is required.');
      if (!allIds.has(evidence.sourceId)) fail('EVIDENCE', evidence.id, 'sourceId', `Unknown evidence source "${evidence.sourceId}".`);
      if (!skillIds.has(evidence.skillId)) fail('EVIDENCE', evidence.id, 'skillId', `Unknown skill "${evidence.skillId}".`);
      if (!evidence.expectedArtifacts.length) fail('EVIDENCE', evidence.id, 'expectedArtifacts', 'Evidence definition requires expected artifacts.');
      this.validateMetadata('EVIDENCE', evidence, fail);
      this.validateProvenance('EVIDENCE', evidence.id, 'provenance', evidence.provenance, evidence.provenanceSupport, evidence.origin, fail);
    }

    findCycles(tomoIds, id => registry.tomos.find(tomo => tomo.id === id)?.prerequisiteTomoIds || [])
      .forEach(cycle => fail('GLOBAL', cycle.join(' -> '), 'prerequisiteTomoIds', 'Tomo prerequisite cycle detected.', 'CRITICAL'));
    findCycles(skillIds, id => registry.skills.find(skill => skill.id === id)?.prerequisites || [])
      .forEach(cycle => fail('GLOBAL', cycle.join(' -> '), 'skills.prerequisites', 'Skill prerequisite cycle detected.', 'CRITICAL'));

    return {
      isValid: errors.length === 0,
      errorsCount: errors.length,
      warningsCount: warnings.length,
      errors,
      warnings,
      stats: {
        tomosCount: registry.tomos.length,
        chaptersCount: registry.chapters.length,
        labsCount: registry.labs.length,
        casesCount: registry.cases.length,
        skillsCount: registry.skills.length,
        checksCount: registry.checks.length,
        evidencesCount: registry.evidences.length,
      },
      validatedAt: new Date().toISOString(),
    };
  }
}
