import type { ChoiceQuestion, ConceptIntroduction, LearningUnitDefinition, MultiQuestion, NumericQuestion, NumericVariant, UnitCheck } from './types';

export const concept = (id: string, term: string, definition: string, ...aliases: string[]): ConceptIntroduction => ({ id, term, definition, ...(aliases.length ? { aliases } : {}) });

export function choice(id: string, prompt: string, correct: string, distractors: [string, string, string], explanation: string): ChoiceQuestion {
  return {
    kind: 'choice', id, prompt, answer: 'correct', explanation,
    options: [{ id: 'correct', text: correct }, ...distractors.map((text, index) => ({ id: `d${index + 1}`, text }))],
  };
}

export function multi(id: string, prompt: string, correct: [string, string, ...string[]], distractors: [string, string, ...string[]], explanation: string): MultiQuestion {
  return {
    kind: 'multi', id, prompt, answers: correct.map((_, index) => `c${index + 1}`), explanation,
    options: [...correct.map((text, index) => ({ id: `c${index + 1}`, text })), ...distractors.map((text, index) => ({ id: `d${index + 1}`, text }))],
  };
}

export function numeric(id: string, base: NumericVariant, explanation: string, ...variants: NumericVariant[]): NumericQuestion {
  return { kind: 'numeric', id, variants: [base, ...variants], explanation };
}

type UnitInput = Omit<LearningUnitDefinition, 'check' | 'glossaryNote' | 'usesConceptIds'> & {
  check: Omit<UnitCheck, 'passRatio'> & { passRatio?: number };
  glossaryNote?: string;
  usesConceptIds?: string[];
};

export function unit(definition: UnitInput): LearningUnitDefinition {
  return {
    ...definition,
    usesConceptIds: definition.usesConceptIds || [],
    glossaryNote: definition.glossaryNote || (definition.introduces.length
      ? definition.introduces.map((item) => `${item.term}: ${item.definition}`).join(' · ')
      : 'Abrí los términos destacados para repasar su definición sin salir de la unidad.'),
    check: { ...definition.check, passRatio: definition.check.passRatio ?? 0.8 },
  };
}
