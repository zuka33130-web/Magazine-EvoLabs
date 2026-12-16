export const LEARNING_DRAFT_PREFIX = 'evo.tomo01.learning.v2.draft.';
export const LEARNING_SESSION_RESET_EVENT = 'evo:tomo01-learning-session-reset';
export const PRINT_HANDOFF_CHANNEL = 'evo.tomo01.learning.v2.print-handoff';

export function readSessionDraft<T>(key: string, fallback: T): T {
  try {
    const raw = window.sessionStorage.getItem(`${LEARNING_DRAFT_PREFIX}${key}`);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}

export function writeSessionDraft(key: string, value: unknown) {
  try { window.sessionStorage.setItem(`${LEARNING_DRAFT_PREFIX}${key}`, JSON.stringify(value)); }
  catch { /* modo privado/cuota: el estado vivo sigue disponible para imprimir en esta pestaña */ }
}

export function clearLearningDrafts() {
  try {
    const keys: string[] = [];
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (key) keys.push(key);
    }
    keys.filter((key) => key.startsWith(LEARNING_DRAFT_PREFIX)).forEach((key) => window.sessionStorage.removeItem(key));
  } catch { /* modo privado */ }
}

export function announceLearningSessionReset() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(LEARNING_SESSION_RESET_EVENT));
}

/** Copia efímera sólo entre pestañas del mismo origen; nunca usa red ni localStorage. */
export function snapshotLearningDrafts(): Record<string, string> {
  const snapshot: Record<string, string> = {};
  try {
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (!key?.startsWith(LEARNING_DRAFT_PREFIX)) continue;
      const value = window.sessionStorage.getItem(key);
      if (value && value.length <= 300_000) snapshot[key] = value;
    }
  } catch { /* modo privado */ }
  return snapshot;
}

export function restoreLearningDrafts(snapshot: Record<string, string>) {
  try {
    for (const [key, value] of Object.entries(snapshot).slice(0, 500)) {
      if (!key.startsWith(LEARNING_DRAFT_PREFIX) || typeof value !== 'string' || value.length > 300_000) continue;
      try { JSON.parse(value); window.sessionStorage.setItem(key, value); }
      catch { /* ignorar sólo esta entrada y continuar con las válidas */ }
    }
  } catch { /* ignorar entradas ajenas o almacenamiento bloqueado */ }
}
