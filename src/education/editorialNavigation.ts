export interface EditorialChapterIdentity {
  id: string;
  chapterNumber?: string;
  moduleNumber?: string;
}

function normalizedOrdinal(value: string | undefined): string | null {
  if (!value || !/^\d{1,3}$/.test(value.trim())) return null;
  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isInteger(parsed) && parsed >= 0 ? String(parsed) : null;
}

/**
 * Resolves canonical curriculum sourceChapterId first. Numeric chapter ordinals are a
 * convenience fallback only; an unknown prefixed ID never falls through to another chapter.
 */
export function resolveEditorialChapterIndex(
  chapters: readonly EditorialChapterIdentity[],
  chapterId: string | undefined | null,
): number {
  const clean = chapterId?.trim();
  if (!clean) return -1;
  const exact = chapters.findIndex(chapter => chapter.id === clean);
  if (exact >= 0) return exact;
  const requestedOrdinal = normalizedOrdinal(clean);
  if (requestedOrdinal === null) return -1;
  return chapters.findIndex(chapter => normalizedOrdinal(chapter.chapterNumber) === requestedOrdinal
    || normalizedOrdinal(chapter.moduleNumber) === requestedOrdinal);
}

export function resolveEditorialModulePage(
  chapters: readonly EditorialChapterIdentity[],
  chapterId: string | undefined | null,
  firstModulePage: number,
): number | null {
  const index = resolveEditorialChapterIndex(chapters, chapterId);
  if (index < 0 || !Number.isInteger(firstModulePage) || firstModulePage < 1) return null;
  return firstModulePage + index;
}
