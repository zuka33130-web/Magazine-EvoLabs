import { TOMO01_BLOCK_BY_ID, TOMO01_CURRICULUM } from '../curriculum';
import { TOMO01_LEGACY_CURRICULUM } from '../learning/legacyCurriculum';
import type { EditorialBlock, Tomo01BlockId, Tomo01PageDefinition } from '../types';

export const BLOCK_ACCENTS: Record<Tomo01BlockId, string> = {
  '00': '#F5C400', '01': '#F5C400', '02': '#FF9F43', '03': '#39C6A5', '04': '#64A8FF',
  '05': '#C7A5FF', '06': '#63D2E8', '07': '#FF8A70', '08': '#63B3FF', '09': '#F5C400',
  '10': '#73D69C', '11': '#F5C400', '12': '#5DE4FF', '13': '#FF9F43', '14': '#9DF0B8', '15': '#FFE600', '90': '#F5C400',
};

export type ExpansionDefinition = Omit<Tomo01PageDefinition, 'id' | 'number' | 'blockId' | 'accent' | 'section' | 'sourceIds'> & {
  accent?: string;
  section?: string;
  sourceIds?: string[];
};

export function expansionPage(id: string, definition: ExpansionDefinition): Tomo01PageDefinition {
  const index = TOMO01_CURRICULUM.findIndex((entry) => entry.id === id);
  // Archived v3 source pages remain importable for traceability after their IDs
  // become aliases of learning units. Only active curriculum entries get a folio.
  const entry = index >= 0 ? TOMO01_CURRICULUM[index] : undefined;
  const archiveIndex = TOMO01_LEGACY_CURRICULUM.findIndex((item) => item.id === id);
  const blockId = entry?.blockId || TOMO01_LEGACY_CURRICULUM[archiveIndex]?.blockId || '00';
  const block = TOMO01_BLOCK_BY_ID.get(blockId);
  return {
    ...definition,
    id,
    // Archived v3 definitions keep their former 140-page folio for traceability;
    // they are never inserted into TOMO01_PAGES or emitted with a physical anchor.
    number: index >= 0 ? index + 1 : archiveIndex + 1,
    blockId,
    section: definition.section || block?.shortTitle || 'Archivo editorial Tomo 01',
    accent: definition.accent || BLOCK_ACCENTS[blockId],
    sourceIds: definition.sourceIds || entry?.sourceIds || [],
  };
}

export const prose = (title: string, paragraphs: string[], span = 6): EditorialBlock => ({ type: 'prose', title, paragraphs, span });
export const callout = (tone: 'yellow' | 'blue' | 'green' | 'red', label: string, title: string, text: string, span = 6): EditorialBlock => ({ type: 'callout', tone, label, title, text, span });
export const table = (title: string, headers: string[], rows: string[][], span = 12, compact = true): EditorialBlock => ({ type: 'table', title, headers, rows, span, compact });
export const cards = (title: string, items: Array<{ title: string; text: string; meta?: string; tone?: 'yellow' | 'blue' | 'green' | 'red' | 'neutral' }>, span = 12): EditorialBlock => ({ type: 'cards', title, items, span });
