import { useEffect, useState } from 'react';
import type { EvidenceEntry } from '../evidenceStore';
import { TOMO01_COMPETENCIES } from './competencies';
import { TOMO01_EVALUATION_BY_ID } from './evaluations';
import { TOMO01_LAB_PEDAGOGY } from './labPedagogy';
import { TOMO01_UNIT_BY_ID } from './units';
import {
  evaluateStage, gradeQuestionSet, labPracticeDemonstrated, nextReviewDate, refreshCompetencies, selectNumericVariant, stableHash,
} from './progression';
import type {
  AssessmentAttempt, EvidenceReference, LearningProfileV2, LearningQuestion, NotebookEvent,
  NotebookNote, PracticeRecord, SupportLevel,
} from './types';

export const LEARNING_DB_NAME = 'evo.tomo01.learning.v2';
export const LEARNING_PROFILE_KEY = 'evo.tomo01.learning.v2.fallback';
export const LEARNING_EVENT = 'evo:tomo01-learning-change';
export const LEARNING_CHANNEL = 'evo.tomo01.learning.v2.sync';
export const LEGACY_V1_PREFIX = 'evo.tomo01.magazine.v1.';
const PUBLICATION = 'EVO LABS · Tomo 01 · Conocé tu PC' as const;

export type LearningStorageMode = 'indexeddb' | 'local-fallback' | 'memory';
export interface LearningStoreState { profile: LearningProfileV2; ready: boolean; mode: LearningStorageMode; error?: string }

const uid = () => globalThis.crypto?.randomUUID?.() || `evo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const clampText = (value: unknown, max = 100_000) => typeof value === 'string' ? value.slice(0, max) : '';

export function createEmptyProfile(now = new Date().toISOString()): LearningProfileV2 {
  return {
    schema: 2, publication: PUBLICATION, profileId: 'local', createdAt: now, updatedAt: now, revision: 0,
    physicalWindowsHardwareValidated: false, units: {}, attempts: [], practices: {},
    competencies: Object.fromEntries(TOMO01_COMPETENCIES.map((item) => [item.id, { status: 'not-started' as const, evidenceIds: [], supportLevel: 'independent' as const }])),
    evidence: [], notes: [], events: [], settings: { reviewDays: [2, 7, 21], includeBlobsInExport: false },
  };
}

export async function sha256Hex(data: ArrayBuffer | Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto no está disponible en este contexto; copiá el hash calculado localmente.');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function ownerFromLegacyKey(key: string): string {
  const first = key.split('.')[0];
  if (/^EVO-[LM]\d+$/.test(first)) return first;
  if (/^(u\d+|U\d+)/i.test(first)) return first.toUpperCase();
  return key.startsWith('ficha.') || key.startsWith('intake.') ? 'U09' : key.startsWith('method.') ? 'U45' : 'legacy-v1';
}

export async function migrateLegacyEntries(profile: LearningProfileV2, entries: EvidenceEntry[], importedAt = new Date().toISOString()): Promise<{ profile: LearningProfileV2; added: number }> {
  const next = structuredClone(profile);
  const known = new Set(next.evidence.map((item) => item.id));
  let added = 0;
  for (const entry of entries.slice(0, 5000)) {
    const key = clampText(entry.key, 300); const value = clampText(entry.value);
    if (!key || !value) continue;
    const digest = await sha256Hex(`${key}\u0000${value}`);
    const id = `legacy-v1-${digest.slice(0, 24)}`;
    if (known.has(id)) continue;
    known.add(id); added += 1;
    next.evidence.push({ id, ownerId: ownerFromLegacyKey(key), kind: 'observation', sourceScope: 'derived', fileName: `${key}.txt`, sha256: digest, capturedAt: importedAt, notes: `Importado sin destruir v1 · ${key}: ${value.slice(0, 600)}`, redactions: ['Revisar PII/seriales antes de compartir'], hasLocalBlob: false });
  }
  if (added || !next.legacyImport) {
    next.legacyImport = { importedAt, entries: entries.length, sourcePrefix: LEGACY_V1_PREFIX };
    next.revision += 1; next.updatedAt = importedAt;
    next.events.push({ revision: next.revision, timestamp: importedAt, actor: 'system', entityId: 'legacy-v1', type: 'legacy-import', summary: `${added} referencias nuevas; ${entries.length} campos v1 conservados intactos.` });
  }
  return { profile: next, added };
}

function sanitizeProfile(input: unknown): LearningProfileV2 {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('El archivo no contiene un perfil.');
  const raw = input as Partial<LearningProfileV2>;
  if (raw.schema !== 2 || raw.publication !== PUBLICATION || raw.physicalWindowsHardwareValidated !== false) throw new Error('Esquema/publicación incompatible o afirmación de validación física no admitida.');
  const iso = (value: unknown): string | undefined => typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value)) ? value : undefined;
  const textRecord = (value: unknown, max = 100_000): Record<string, string> => Object.fromEntries(Object.entries(value && typeof value === 'object' && !Array.isArray(value) ? value : {}).slice(0, 40).map(([key, text]) => [clampText(key, 100), clampText(text, max)]));
  const support = (value: unknown): SupportLevel => value === 'independent' || value === 'with-hints' || value === 'review' ? value : 'review';
  const rubricOf = (value: unknown): number[] | undefined => Array.isArray(value) ? value.slice(0, 12).map((score) => Number.isInteger(score) ? Math.max(0, Math.min(3, score as number)) : 0) : undefined;
  const createdAt = iso(raw.createdAt);
  const base = createEmptyProfile(createdAt);
  const allowedActivity = (id: string) => TOMO01_UNIT_BY_ID.has(id) || TOMO01_EVALUATION_BY_ID.has(id) || Boolean(TOMO01_LAB_PEDAGOGY[id]) || id.startsWith('legacy');
  base.revision = Number.isSafeInteger(raw.revision) ? Math.max(0, Math.min(Number.MAX_SAFE_INTEGER - 1, raw.revision!)) : 0;
  base.updatedAt = iso(raw.updatedAt) || base.updatedAt;
  for (const [id, value] of Object.entries(raw.units && typeof raw.units === 'object' ? raw.units : {}).slice(0, 73)) {
    if (!TOMO01_UNIT_BY_ID.has(id) || !value || typeof value !== 'object') continue;
    const status = ['not-started', 'read', 'practiced', 'evaluated', 'needs-review'].includes(value.status) ? value.status : 'not-started';
    const reviewStage = Number.isInteger(value.reviewStage) ? Math.max(0, Math.min(3, value.reviewStage!)) as 0 | 1 | 2 | 3 : 0;
    base.units[id] = {
      status,
      firstReadAt: iso(value.firstReadAt), lastOpenedAt: iso(value.lastOpenedAt), practicedAt: iso(value.practicedAt),
      evaluatedAt: iso(value.evaluatedAt), reviewDueAt: iso(value.reviewDueAt), reviewStage, lastReviewedAt: iso(value.lastReviewedAt),
      bestScore: typeof value.bestScore === 'number' && Number.isFinite(value.bestScore) ? Math.max(0, Math.min(1, value.bestScore)) : undefined,
    };
  }
  base.attempts = (Array.isArray(raw.attempts) ? raw.attempts : []).slice(-5000).filter((item) => item && typeof item === 'object' && typeof item.activityId === 'string' && allowedActivity(item.activityId) && typeof item.id === 'string').map((item) => {
    const isStage = TOMO01_EVALUATION_BY_ID.has(item.activityId);
    const score = typeof item.score === 'number' && Number.isFinite(item.score) ? Math.max(0, Math.min(1, item.score)) : 0;
    const automaticScore = typeof item.automaticScore === 'number' && Number.isFinite(item.automaticScore) ? Math.max(0, Math.min(1, item.automaticScore)) : score;
    return {
      id: clampText(item.id, 100), activityId: clampText(item.activityId, 100), form: isStage ? 'stage' as const : item.form === 'B' ? 'B' as const : 'A' as const,
      startedAt: iso(item.startedAt) || base.updatedAt, submittedAt: iso(item.submittedAt) || base.updatedAt,
      score, automaticScore, passed: item.passed === true, supportLevel: support(item.supportLevel),
      hintsUsed: Number.isInteger(item.hintsUsed) ? Math.max(0, Math.min(3, item.hintsUsed)) : 0,
      rubric: rubricOf(item.rubric),
      responses: Object.fromEntries(Object.entries(item.responses && typeof item.responses === 'object' ? item.responses : {}).slice(0, 30).map(([key, value]) => [clampText(key, 100), Array.isArray(value) ? value.map((entry) => clampText(entry, 100)).slice(0, 12) : clampText(value, 2000)])),
      feedback: Object.fromEntries(Object.entries(item.feedback && typeof item.feedback === 'object' ? item.feedback : {}).slice(0, 30).map(([key, value]) => [clampText(key, 100), value === true])),
    };
  }).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  for (const [id, value] of Object.entries(raw.practices && typeof raw.practices === 'object' ? raw.practices : {}).slice(0, 120)) {
    if (!allowedActivity(id) || !value || typeof value !== 'object') continue;
    const origin = value.origin === 'own-pc' || value.origin === 'provided-case' || value.origin === 'disposable-vm' || value.origin === 'calculation' ? value.origin : 'calculation';
    base.practices[id] = {
      activityId: id, updatedAt: iso(value.updatedAt) || base.updatedAt, summary: clampText(value.summary), responses: textRecord(value.responses), rubric: rubricOf(value.rubric),
      evidenceIds: (Array.isArray(value.evidenceIds) ? value.evidenceIds : []).slice(0, 30).map((item) => clampText(item, 120)).filter(Boolean),
      guardrailsPassed: value.guardrailsPassed === true, supportLevel: support(value.supportLevel), origin,
      replica: value.replica && typeof value.replica === 'object' && typeof value.replica.reference === 'string' && iso(value.replica.recordedAt) ? { reference: clampText(value.replica.reference, 1000), recordedAt: iso(value.replica.recordedAt)! } : undefined,
    };
  }
  const kinds = new Set(['lab-output', 'configuration', 'assessment', 'observation', 'conclusion', 'note']);
  const scopes = new Set(['own-pc', 'provided-case', 'disposable-vm', 'derived']);
  base.evidence = (Array.isArray(raw.evidence) ? raw.evidence : []).slice(-5000).filter((item) => item && typeof item === 'object' && typeof item.id === 'string').map((item) => ({
    id: clampText(item.id, 120), ownerId: clampText(item.ownerId, 100) || 'legacy-v1',
    kind: kinds.has(item.kind) ? item.kind : 'observation', sourceScope: scopes.has(item.sourceScope) ? item.sourceScope : 'derived',
    fileName: item.fileName ? clampText(item.fileName, 255).replace(/[\\/]/g, '_') : undefined,
    sha256: typeof item.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(item.sha256) ? item.sha256.toLowerCase() : undefined,
    capturedAt: iso(item.capturedAt) || base.updatedAt, notes: clampText(item.notes, 2000),
    redactions: (Array.isArray(item.redactions) ? item.redactions : []).slice(0, 20).map((text) => clampText(text, 300)), hasLocalBlob: false,
  }));
  const noteKinds = new Set(['learned', 'difficulty', 'discovery', 'observation', 'conclusion', 'free']);
  base.notes = (Array.isArray(raw.notes) ? raw.notes : []).slice(-2000).filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.text === 'string').map((item) => ({
    id: clampText(item.id, 160), ownerId: clampText(item.ownerId, 100) || 'tomo01', kind: noteKinds.has(item.kind) ? item.kind : 'free',
    text: clampText(item.text), createdAt: iso(item.createdAt) || base.updatedAt, updatedAt: iso(item.updatedAt) || base.updatedAt,
    tags: (Array.isArray(item.tags) ? item.tags : []).slice(0, 20).map((tag) => clampText(tag, 60)),
  }));
  base.events = (Array.isArray(raw.events) ? raw.events : []).slice(-5000).filter((item) => item && typeof item === 'object' && typeof item.type === 'string').map((item) => ({
    revision: Number.isSafeInteger(item.revision) ? Math.max(0, item.revision) : 0, timestamp: iso(item.timestamp) || base.updatedAt,
    actor: item.actor === 'system' ? 'system' : 'reader', entityId: clampText(item.entityId, 100), type: clampText(item.type, 80), summary: clampText(item.summary, 1000),
  }));
  if (raw.legacyImport && typeof raw.legacyImport === 'object') base.legacyImport = {
    importedAt: iso(raw.legacyImport.importedAt) || base.updatedAt,
    entries: Number.isInteger(raw.legacyImport.entries) ? Math.max(0, Math.min(5000, raw.legacyImport.entries)) : 0,
    sourcePrefix: LEGACY_V1_PREFIX,
  };
  const days = raw.settings?.reviewDays;
  if (Array.isArray(days) && days.length === 3 && days.every((day) => Number.isInteger(day) && day >= 1 && day <= 365)) base.settings.reviewDays = [days[0], days[1], days[2]];
  base.settings.includeBlobsInExport = false;
  for (const item of TOMO01_COMPETENCIES) {
    const importedRecord = raw.competencies?.[item.id];
    if (importedRecord && typeof importedRecord === 'object') base.competencies[item.id] = {
      ...base.competencies[item.id], demonstratedAt: iso(importedRecord.demonstratedAt), lastReplicaAt: iso(importedRecord.lastReplicaAt),
    };
  }
  base.competencies = refreshCompetencies(base);
  return base;
}

export function mergeLearningProfiles(current: LearningProfileV2, importedInput: unknown, importedAt = new Date().toISOString()): { profile: LearningProfileV2; summary: string } {
  const imported = sanitizeProfile(importedInput);
  const next = structuredClone(current);
  for (const [id, incoming] of Object.entries(imported.units)) {
    const existing = next.units[id];
    if (!existing) { next.units[id] = incoming; continue; }
    const stageDifference = (incoming.reviewStage || 0) - (existing.reviewStage || 0);
    const recency = (item: typeof incoming) => item.lastReviewedAt || item.evaluatedAt || item.practicedAt || item.lastOpenedAt || '';
    const preferred = stageDifference > 0 || (stageDifference === 0 && recency(incoming) > recency(existing)) ? incoming : existing;
    const firstReadAt = [existing.firstReadAt, incoming.firstReadAt].filter((value): value is string => Boolean(value)).sort()[0];
    const lastOpenedAt = [existing.lastOpenedAt, incoming.lastOpenedAt].filter((value): value is string => Boolean(value)).sort().at(-1);
    const practicedAt = [existing.practicedAt, incoming.practicedAt].filter((value): value is string => Boolean(value)).sort().at(-1);
    const evaluatedAt = [existing.evaluatedAt, incoming.evaluatedAt].filter((value): value is string => Boolean(value)).sort().at(-1);
    next.units[id] = {
      ...preferred, status: evaluatedAt ? 'evaluated' : practicedAt ? 'practiced' : firstReadAt || lastOpenedAt ? 'read' : 'not-started',
      firstReadAt, lastOpenedAt, practicedAt, evaluatedAt,
      lastReviewedAt: [existing.lastReviewedAt, incoming.lastReviewedAt].filter((value): value is string => Boolean(value)).sort().at(-1),
      bestScore: Math.max(existing.bestScore || 0, incoming.bestScore || 0) || undefined,
      reviewStage: Math.max(existing.reviewStage || 0, incoming.reviewStage || 0) as 0 | 1 | 2 | 3,
    };
  }
  const attemptIds = new Set(next.attempts.map((item) => item.id));
  let attemptsAdded = 0;
  for (const attempt of imported.attempts) if (!attemptIds.has(attempt.id)) { next.attempts.push(attempt); attemptIds.add(attempt.id); attemptsAdded += 1; }
  const knownEvidenceIds = new Set([...next.evidence, ...imported.evidence].map((item) => item.id));
  const practiceStrength = (id: string, record: PracticeRecord) => {
    const pedagogy = TOMO01_LAB_PEDAGOGY[id];
    const demonstrated = Boolean(pedagogy && labPracticeDemonstrated(pedagogy, record, knownEvidenceIds));
    return (record.guardrailsPassed ? 1 : 0) + (demonstrated ? 2 : 0);
  };
  let practicesArchived = 0;
  for (const [id, incoming] of Object.entries(imported.practices)) {
    const existing = next.practices[id];
    if (!existing) { next.practices[id] = incoming; continue; }
    const strengthDifference = practiceStrength(id, incoming) - practiceStrength(id, existing);
    const keepIncoming = strengthDifference > 0 || (strengthDifference === 0 && incoming.updatedAt > existing.updatedAt);
    const chosen = keepIncoming ? incoming : existing;
    const displaced = keepIncoming ? existing : incoming;
    const latestReplica = [existing.replica, incoming.replica].filter((value): value is NonNullable<PracticeRecord['replica']> => Boolean(value)).sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)).at(-1);
    next.practices[id] = { ...chosen, replica: latestReplica, evidenceIds: [...new Set([...existing.evidenceIds, ...incoming.evidenceIds])].slice(0, 30) };
    const displacedPayload = JSON.stringify({ summary: displaced.summary, responses: displaced.responses, rubric: displaced.rubric, origin: displaced.origin, guardrailsPassed: displaced.guardrailsPassed, replica: displaced.replica });
    const chosenPayload = JSON.stringify({ summary: chosen.summary, responses: chosen.responses, rubric: chosen.rubric, origin: chosen.origin, guardrailsPassed: chosen.guardrailsPassed, replica: chosen.replica });
    if (displacedPayload !== chosenPayload) {
      const archiveId = `import-practice-${stableName(id)}-${stableHash(displacedPayload).toString(36)}`;
      if (!next.notes.some((note) => note.id === archiveId)) {
        const responseText = Object.entries(displaced.responses || {}).map(([key, value]) => `${key}: ${value}`).join('\n');
        next.notes.push({ id: archiveId, ownerId: id, kind: 'observation', createdAt: displaced.updatedAt, updatedAt: importedAt, tags: ['respaldo-fusionado', 'versión-conservada'], text: clampText(`Versión conservada al fusionar ${id} (${displaced.updatedAt}). Guardrails: ${displaced.guardrailsPassed ? 'OK' : 'pendientes'}; rúbrica: ${displaced.rubric?.join('/') || '—'}; origen: ${displaced.origin}.\n\n${displaced.summary}${responseText ? `\n\n${responseText}` : ''}`) });
        practicesArchived += 1;
      }
    }
  }
  const evidenceIds = new Set(next.evidence.map((item) => item.id));
  let evidenceAdded = 0;
  for (const evidence of imported.evidence) if (!evidenceIds.has(evidence.id)) { next.evidence.push(evidence); evidenceIds.add(evidence.id); evidenceAdded += 1; }
  const noteIds = new Set(next.notes.map((item) => item.id));
  for (const note of imported.notes) if (!noteIds.has(note.id)) next.notes.push(note);
  const eventIds = new Set(next.events.map((item) => `${item.revision}|${item.timestamp}|${item.entityId}|${item.type}`));
  for (const event of imported.events) { const key = `${event.revision}|${event.timestamp}|${event.entityId}|${event.type}`; if (!eventIds.has(key)) { next.events.push(event); eventIds.add(key); } }
  next.events.sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.revision - b.revision);
  next.revision = Math.max(current.revision, imported.revision) + 1;
  next.updatedAt = importedAt;
  next.events.push({ revision: next.revision, timestamp: importedAt, actor: 'reader', entityId: 'profile', type: 'profile-import', summary: `Importación idempotente: +${attemptsAdded} intentos, +${evidenceAdded} evidencias, ${practicesArchived} versiones de práctica archivadas; ningún dato local eliminado.` });
  next.attempts = next.attempts.sort((a, b) => a.submittedAt.localeCompare(b.submittedAt)).slice(-5000); next.events = next.events.slice(-5000); next.notes = next.notes.slice(-2000);
  for (const item of TOMO01_COMPETENCIES) {
    const local = next.competencies[item.id]; const incoming = imported.competencies[item.id];
    next.competencies[item.id] = {
      ...local,
      demonstratedAt: [local?.demonstratedAt, incoming?.demonstratedAt].filter((value): value is string => Boolean(value)).sort()[0],
      lastReplicaAt: [local?.lastReplicaAt, incoming?.lastReplicaAt].filter((value): value is string => Boolean(value)).sort().at(-1),
    };
  }
  next.competencies = refreshCompetencies(next);
  return { profile: next, summary: `${attemptsAdded} intentos y ${evidenceAdded} evidencias nuevos; ${practicesArchived} versiones de práctica archivadas en notas. Los registros existentes se conservaron.` };
}

export function csvCellSafe(value: unknown): string {
  let text = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function profileToCsv(profile: LearningProfileV2): string {
  const rows: unknown[][] = [['tipo', 'id', 'fecha', 'estado', 'puntaje', 'detalle']];
  Object.entries(profile.units).forEach(([id, item]) => rows.push(['unidad', id, item.evaluatedAt || item.lastOpenedAt || '', item.status, item.bestScore ?? '', `repaso=${item.reviewDueAt || '—'}`]));
  profile.attempts.forEach((item) => rows.push(['intento', item.activityId, item.submittedAt, item.passed ? 'aprobado' : 'repaso', item.score.toFixed(3), `${item.form} · ${item.supportLevel} · pistas=${item.hintsUsed}`]));
  Object.values(profile.practices).forEach((item) => rows.push(['practica', item.activityId, item.updatedAt, item.guardrailsPassed ? 'guardrails-ok' : 'revisar', '', `${item.origin} · ${item.summary}`]));
  Object.entries(profile.competencies).forEach(([id, item]) => rows.push(['competencia-local', id, item.demonstratedAt || '', item.status, '', item.supportLevel]));
  profile.evidence.forEach((item) => rows.push(['evidencia', item.id, item.capturedAt, item.sourceScope, '', `${item.ownerId} · ${item.fileName || item.notes} · sha256=${item.sha256 || '—'}`]));
  profile.notes.forEach((item) => rows.push(['nota', item.id, item.updatedAt, item.kind, '', `${item.ownerId} · ${item.text}`]));
  profile.events.forEach((item) => rows.push(['evento', item.entityId, item.timestamp, item.type, item.revision, item.summary]));
  return `\uFEFF${rows.map((row) => row.map(csvCellSafe).join(',')).join('\r\n')}`;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error || new Error('IndexedDB request failed')); });
}
function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); transaction.onabort = () => reject(transaction.error || new Error('IndexedDB transaction aborted')); });
}
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(LEARNING_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('profile')) db.createObjectStore('profile');
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error); request.onblocked = () => reject(new Error('IndexedDB bloqueado por otra pestaña'));
  });
}

function readV1Entries(): EvidenceEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const entries: EvidenceEntry[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key?.startsWith(LEGACY_V1_PREFIX)) continue;
      const value = window.localStorage.getItem(key);
      if (value) entries.push({ key: key.slice(LEGACY_V1_PREFIX.length), value });
    }
    return entries.sort((a, b) => a.key.localeCompare(b.key));
  } catch { return []; }
}

export class Tomo01LearningRepository {
  private state: LearningStoreState = { profile: createEmptyProfile(), ready: false, mode: 'memory' };
  private listeners = new Set<() => void>();
  private db?: IDBDatabase;
  private channel?: BroadcastChannel;
  private initPromise?: Promise<void>;
  private queue: Promise<unknown> = Promise.resolve();

  getState = (): LearningStoreState => this.state;
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private emit(broadcast = true) {
    this.listeners.forEach((listener) => listener());
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(LEARNING_EVENT));
    if (broadcast) this.channel?.postMessage({ revision: this.state.profile.revision });
  }
  private setState(patch: Partial<LearningStoreState>, broadcast = false) { this.state = { ...this.state, ...patch }; this.emit(broadcast); }

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.initialize();
    return this.initPromise;
  }

  private async initialize() {
    if (typeof window === 'undefined') { this.setState({ ready: true, mode: 'memory' }); return; }
    try {
      if ('BroadcastChannel' in window) {
        this.channel = new BroadcastChannel(LEARNING_CHANNEL);
        this.channel.onmessage = () => { void this.reloadFromStorage(); };
      }
      window.addEventListener('storage', this.onStorage);
    } catch { /* cross-tab sync is optional */ }
    let profile: LearningProfileV2 | undefined;
    let mode: LearningStorageMode = 'memory';
    try {
      if (!window.indexedDB) throw new Error('IndexedDB no disponible');
      this.db = await openDatabase();
      const tx = this.db.transaction('profile', 'readonly');
      profile = await requestResult(tx.objectStore('profile').get('local'));
      mode = 'indexeddb';
    } catch {
      this.db?.close(); this.db = undefined;
      try {
        const raw = window.localStorage.getItem(LEARNING_PROFILE_KEY);
        if (raw) profile = sanitizeProfile(JSON.parse(raw));
        mode = 'local-fallback';
      } catch { mode = 'memory'; }
    }
    profile ||= createEmptyProfile();
    this.state = { profile, ready: true, mode };
    const legacy = readV1Entries();
    if (legacy.length && !profile.legacyImport) {
      try { const migrated = await migrateLegacyEntries(profile, legacy); await this.replacePersisted(migrated.profile); }
      catch { this.setState({ error: 'La migración v1 quedó pendiente: Web Crypto/almacenamiento no disponible. Tus campos v1 siguen intactos.' }); }
    }
    this.emit(false);
  }

  private onStorage = (event: StorageEvent) => {
    if (event.key === LEARNING_PROFILE_KEY && this.state.mode !== 'indexeddb') void this.reloadFromStorage();
  };

  private async reloadFromStorage() {
    try {
      const profile = await this.readLatestProfile();
      if (profile && profile.revision >= this.state.profile.revision) this.setState({ profile }, false);
    } catch { /* keep last valid snapshot */ }
  }

  private async readLatestProfile(): Promise<LearningProfileV2 | undefined> {
    if (this.db) return requestResult(this.db.transaction('profile', 'readonly').objectStore('profile').get('local'));
    if (this.state.mode === 'local-fallback') {
      const raw = window.localStorage.getItem(LEARNING_PROFILE_KEY);
      if (raw) return sanitizeProfile(JSON.parse(raw));
    }
    return this.state.profile;
  }

  private async withWriteLock<T>(operation: () => Promise<T>): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request(`${LEARNING_DB_NAME}.write`, { mode: 'exclusive' }, operation);
    }
    return operation();
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const run = async () => { await this.init(); return this.withWriteLock(operation); };
    const result = this.queue.then(run, run);
    this.queue = result.then(() => undefined, () => undefined);
    return result;
  }

  private async replacePersisted(profile: LearningProfileV2) {
    if (this.db) {
      const tx = this.db.transaction('profile', 'readwrite');
      tx.objectStore('profile').put(profile, 'local');
      await transactionDone(tx);
    } else if (this.state.mode === 'local-fallback') {
      try { window.localStorage.setItem(LEARNING_PROFILE_KEY, JSON.stringify(profile)); }
      catch { this.state = { ...this.state, mode: 'memory', error: 'Cuota local agotada: la sesión continúa en memoria. Exportá tu respaldo.' }; }
    }
    this.state = { ...this.state, profile, ready: true };
  }

  private commit(entityId: string, type: string, summary: string | ((draft: LearningProfileV2) => string), mutator: (draft: LearningProfileV2, timestamp: string) => void, actor: NotebookEvent['actor'] = 'reader'): Promise<LearningProfileV2> {
    return this.enqueue(async () => {
      const timestamp = new Date().toISOString();
      const base = (await this.readLatestProfile()) || this.state.profile;
      const draft = structuredClone(base);
      mutator(draft, timestamp);
      draft.revision = base.revision + 1; draft.updatedAt = timestamp;
      draft.events.push({ revision: draft.revision, timestamp, actor, entityId, type, summary: typeof summary === 'function' ? summary(draft) : summary });
      draft.events = draft.events.slice(-5000); draft.attempts = draft.attempts.slice(-5000);
      draft.competencies = refreshCompetencies(draft, new Date(timestamp));
      await this.replacePersisted(draft);
      this.emit(true);
      return draft;
    });
  }

  async openUnit(unitId: string) {
    if (!TOMO01_UNIT_BY_ID.has(unitId)) return this.state.profile;
    await this.init();
    const previous = this.state.profile.units[unitId];
    if (previous?.lastOpenedAt && Date.now() - new Date(previous.lastOpenedAt).getTime() < 60_000) return this.state.profile;
    return this.commit(unitId, 'unit-opened', `${unitId} abierta`, (draft, timestamp) => {
      const current = draft.units[unitId];
      draft.units[unitId] = { ...current, status: current?.status || 'read', firstReadAt: current?.firstReadAt || timestamp, lastOpenedAt: timestamp };
    });
  }

  async savePractice(record: Omit<PracticeRecord, 'updatedAt' | 'evidenceIds'> & { evidenceIds?: string[] }) {
    // La referencia sintética del registro es independiente de los originales adjuntos:
    // guardar una práctica jamás reescribe notas/fecha/SHA de un archivo del lector.
    const evidenceId = `practice:${record.activityId}`;
    return this.commit(record.activityId, 'practice-saved', `Práctica ${record.activityId} · ${record.origin}`, (draft, timestamp) => {
      const previousPractice = draft.practices[record.activityId];
      const replicaReference = clampText(record.responses?.replica?.trim() || '', 1000);
      const hasReplica = replicaReference.length >= 8 && !/^(pendiente|no|n\/?a|—|-+)\.?$/i.test(replicaReference);
      const replica = hasReplica ? previousPractice?.replica?.reference === replicaReference ? previousPractice.replica : { reference: replicaReference, recordedAt: timestamp } : undefined;
      const responses = record.responses && hasReplica ? { ...record.responses, replica: replicaReference } : record.responses;
      draft.practices[record.activityId] = { ...record, responses, updatedAt: timestamp, replica, evidenceIds: [...new Set([evidenceId, ...(record.evidenceIds || [])])].slice(0, 30) };
      if (!draft.evidence.some((item) => item.id === evidenceId)) draft.evidence.push({ id: evidenceId, ownerId: record.activityId, kind: 'observation', sourceScope: record.origin === 'calculation' ? 'derived' : record.origin === 'provided-case' ? 'provided-case' : record.origin === 'disposable-vm' ? 'disposable-vm' : 'own-pc', capturedAt: timestamp, notes: record.summary.slice(0, 1200), redactions: [], hasLocalBlob: false });
      else draft.evidence = draft.evidence.map((item) => item.id === evidenceId ? { ...item, capturedAt: timestamp, notes: record.summary.slice(0, 1200) } : item);
      if (TOMO01_UNIT_BY_ID.has(record.activityId)) {
        const previous = draft.units[record.activityId];
        draft.units[record.activityId] = { ...previous, status: previous?.evaluatedAt ? 'evaluated' : 'practiced', firstReadAt: previous?.firstReadAt || timestamp, lastOpenedAt: timestamp, practicedAt: timestamp, reviewStage: previous?.reviewStage || 0, reviewDueAt: previous?.evaluatedAt ? previous.reviewDueAt : nextReviewDate(timestamp, draft.settings.reviewDays, 0) };
      }
    });
  }

  async submitUnitAttempt(unitId: string, questions: LearningQuestion[], responses: Record<string, string | string[]>, hintsUsed: number) {
    const item = TOMO01_UNIT_BY_ID.get(unitId);
    if (!item) throw new Error(`Unidad desconocida ${unitId}`);
    let attemptId = '';
    let eventSummary = `${unitId} · comprobación`;
    await this.commit(unitId, 'unit-attempt', () => eventSummary, (draft, timestamp) => {
      const previousAttempts = draft.attempts.filter((attempt) => attempt.activityId === unitId);
      const form: 'A' | 'B' = previousAttempts.length ? 'B' : 'A';
      const variants = Object.fromEntries(questions.filter((question) => question.kind === 'numeric').map((question) => [question.id, selectNumericVariant(question, unitId, previousAttempts.length)]));
      const graded = gradeQuestionSet(questions, responses, variants);
      const hasPractice = Boolean(draft.practices[unitId]);
      const automaticPassed = graded.score >= item.check.passRatio;
      const passed = automaticPassed && hasPractice;
      const supportLevel: SupportLevel = !automaticPassed ? 'review' : hintsUsed ? 'with-hints' : 'independent';
      const startedAt = new Date(new Date(timestamp).getTime() - 60_000).toISOString();
      attemptId = uid();
      const attempt: AssessmentAttempt = { id: attemptId, activityId: unitId, form, startedAt, submittedAt: timestamp, score: graded.score, automaticScore: graded.score, passed, supportLevel, hintsUsed, responses, feedback: graded.feedback };
      draft.attempts.push(attempt);
      eventSummary = `${unitId} ${form}: ${Math.round(graded.score * 100)} % · ${passed ? 'evaluada' : hasPractice ? 'requiere refuerzo' : 'guardá la práctica para evaluar'} · ${supportLevel}`;
      const previous = draft.units[unitId];
      let reviewStage: 0 | 1 | 2 | 3 = previous?.reviewStage || 0;
      if (passed && form === 'B') reviewStage = Math.min(3, reviewStage + 1) as 0 | 1 | 2 | 3;
      draft.units[unitId] = {
        ...previous, status: passed || previous?.evaluatedAt ? 'evaluated' : hasPractice ? 'practiced' : 'read',
        firstReadAt: previous?.firstReadAt || timestamp, lastOpenedAt: timestamp,
        evaluatedAt: passed ? previous?.evaluatedAt || timestamp : previous?.evaluatedAt,
        lastReviewedAt: passed && form === 'B' ? timestamp : previous?.lastReviewedAt,
        bestScore: Math.max(previous?.bestScore || 0, graded.score), reviewStage,
        reviewDueAt: passed ? nextReviewDate(timestamp, draft.settings.reviewDays, reviewStage) : previous?.evaluatedAt ? timestamp : nextReviewDate(timestamp, draft.settings.reviewDays, 0),
      };
    });
    const attempt = this.state.profile.attempts.find((entry) => entry.id === attemptId)!;
    return { profile: this.state.profile, attempt };
  }

  async submitStageAttempt(evaluationId: string, responses: Record<string, string | string[]>, practicalResponses: Record<string, string>, rubric: number[], hintsUsed: number) {
    const assessment = TOMO01_EVALUATION_BY_ID.get(evaluationId);
    if (!assessment) throw new Error(`Evaluación desconocida ${evaluationId}`);
    let attemptId = '';
    let result!: ReturnType<typeof evaluateStage>;
    await this.commit(evaluationId, 'stage-attempt', () => `${evaluationId}: ${Math.round(result.automaticScore * 100)} % automático · ${result.rubricScore}/${assessment.rubric.length * assessment.rubricScale} rúbrica · ${result.passed ? 'aprobada' : 'pendiente'}`, (draft, timestamp) => {
      const previousAttempts = draft.attempts.filter((attempt) => attempt.activityId === evaluationId);
      const variants = Object.fromEntries(assessment.questions.filter((question) => question.kind === 'numeric').map((question) => [question.id, selectNumericVariant(question, evaluationId, previousAttempts.length)]));
      const graded = gradeQuestionSet(assessment.questions, responses, variants);
      result = evaluateStage(assessment, graded.score, practicalResponses, rubric);
      attemptId = uid();
      const supportLevel: SupportLevel = !result.passed ? 'review' : hintsUsed ? 'with-hints' : 'independent';
      draft.attempts.push({ id: attemptId, activityId: evaluationId, form: 'stage', startedAt: new Date(new Date(timestamp).getTime() - 300_000).toISOString(), submittedAt: timestamp, score: graded.score, automaticScore: graded.score, rubric, passed: result.passed, supportLevel, hintsUsed, responses, feedback: graded.feedback });
      const evidenceId = `attempt:${attemptId}`;
      draft.evidence.push({ id: evidenceId, ownerId: evaluationId, kind: 'assessment', sourceScope: 'derived', capturedAt: timestamp, notes: `${evaluationId} · automático ${Math.round(graded.score * 100)} % · rúbrica ${result.rubricScore} · ${result.passed ? 'APROBADA LOCALMENTE' : 'pendiente: ' + result.practicalErrors.join(' | ')}`, redactions: [], hasLocalBlob: false });
      draft.practices[evaluationId] = { activityId: evaluationId, updatedAt: timestamp, summary: Object.values(practicalResponses).join('\n\n').slice(0, 90_000), responses: practicalResponses, rubric, evidenceIds: [evidenceId], guardrailsPassed: result.criticalRubricPassed, supportLevel, origin: assessment.kind === 'capstone' ? 'own-pc' : 'calculation' };
    });
    return { profile: this.state.profile, attempt: this.state.profile.attempts.find((item) => item.id === attemptId)!, evaluation: result };
  }

  async addEvidence(input: Omit<EvidenceReference, 'id' | 'capturedAt' | 'hasLocalBlob'>, blob?: Blob) {
    if (blob && blob.size > 10 * 1024 * 1024) throw new Error('La evidencia supera el máximo local de 10 MB.');
    if (blob && input.sha256) {
      const actual = await sha256Hex(await blob.arrayBuffer());
      if (actual !== input.sha256.toLowerCase()) throw new Error('El SHA-256 no coincide con el archivo; no se modificó el perfil.');
    }
    return this.enqueue(async () => {
      const base = (await this.readLatestProfile()) || this.state.profile;
      const timestamp = new Date().toISOString();
      const id = input.sha256
        ? `ev-${stableName(input.ownerId)}-${input.sha256.slice(0, 20).toLowerCase()}-${stableName(input.fileName || input.kind)}`
        : `ev-${stableName(input.ownerId)}-${uid()}`;
      const existing = base.evidence.find((item) => item.id === id);
      const prepare = (hasLocalBlob: boolean, blobOmitted: boolean) => {
        const draft = structuredClone(base);
        const reference: EvidenceReference = { ...existing, ...input, id, capturedAt: existing?.capturedAt || timestamp, hasLocalBlob, redactions: [...input.redactions].slice(0, 20) };
        if (existing) draft.evidence = draft.evidence.map((item) => item.id === id ? reference : item);
        else draft.evidence.push(reference);
        const practice = draft.practices[input.ownerId];
        if (practice && !practice.evidenceIds.includes(id)) practice.evidenceIds = [id, ...practice.evidenceIds].slice(0, 30);
        draft.revision = base.revision + 1; draft.updatedAt = timestamp;
        draft.events.push({ revision: draft.revision, timestamp, actor: 'reader', entityId: input.ownerId, type: blobOmitted ? 'blob-fallback' : 'evidence-added', summary: `${input.ownerId} · ${input.fileName || input.kind}${input.sha256 ? ` · SHA ${input.sha256.slice(0, 12)}…` : ''}${blobOmitted ? ' · sólo metadatos (blob no persistido)' : ''}` });
        draft.events = draft.events.slice(-5000);
        draft.competencies = refreshCompetencies(draft, new Date(timestamp));
        return draft;
      };
      if (this.db) {
        if (blob) {
          try {
            const draft = prepare(true, false);
            const tx = this.db.transaction(['profile', 'blobs'], 'readwrite');
            tx.objectStore('blobs').put(blob, id);
            tx.objectStore('profile').put(draft, 'local');
            await transactionDone(tx);
            this.state = { ...this.state, profile: draft, ready: true };
            this.emit(true);
            return draft.evidence.find((item) => item.id === id)!;
          } catch { /* transacción abortada: conservar al menos el metadato verificable */ }
        }
        const draft = prepare(Boolean(existing?.hasLocalBlob), Boolean(blob));
        await this.replacePersisted(draft);
        this.emit(true);
        return draft.evidence.find((item) => item.id === id)!;
      }
      const draft = prepare(false, Boolean(blob));
      await this.replacePersisted(draft);
      this.emit(true);
      return draft.evidence.find((item) => item.id === id)!;
    });
  }

  async getEvidenceBlob(id: string): Promise<Blob | undefined> {
    await this.init();
    if (!this.db) return undefined;
    return requestResult(this.db.transaction('blobs', 'readonly').objectStore('blobs').get(id));
  }

  async saveNote(note: Pick<NotebookNote, 'ownerId' | 'kind' | 'text' | 'tags'> & { id?: string }) {
    const id = note.id || `note-${uid()}`;
    await this.commit(note.ownerId, 'note-saved', `Nota ${note.kind} · ${note.ownerId}`, (draft, timestamp) => {
      const existing = draft.notes.find((item) => item.id === id);
      if (existing) Object.assign(existing, note, { id, updatedAt: timestamp, text: clampText(note.text) });
      else draft.notes.push({ ...note, id, text: clampText(note.text), createdAt: timestamp, updatedAt: timestamp });
    });
    return id;
  }

  async syncLegacyV1() {
    return this.enqueue(async () => {
      const base = (await this.readLatestProfile()) || this.state.profile;
      const migrated = await migrateLegacyEntries(base, readV1Entries());
      if (migrated.added || !base.legacyImport) {
        migrated.profile.competencies = refreshCompetencies(migrated.profile);
        await this.replacePersisted(migrated.profile); this.emit(true);
      }
      return migrated.added;
    });
  }

  async importProfile(input: unknown) {
    const snapshot = sanitizeProfile(input);
    return this.enqueue(async () => {
      const base = (await this.readLatestProfile()) || this.state.profile;
      const merged = mergeLearningProfiles(base, snapshot);
      await this.replacePersisted(merged.profile); this.emit(true);
      return merged.summary;
    });
  }

  /** Reemplazo explícito tras confirmación; sanea el archivo, limpia blobs y mantiene revisión monotónica. */
  async replaceProfile(input: unknown) {
    const snapshot = sanitizeProfile(input);
    return this.enqueue(async () => {
      const base = (await this.readLatestProfile()) || this.state.profile;
      const timestamp = new Date().toISOString();
      snapshot.revision = base.revision + 1;
      snapshot.updatedAt = timestamp;
      snapshot.events.push({ revision: snapshot.revision, timestamp, actor: 'reader', entityId: 'profile', type: 'profile-replaced', summary: 'Perfil y blobs v2 reemplazados desde un respaldo validado; campos v1 intactos.' });
      snapshot.events = snapshot.events.slice(-5000);
      snapshot.competencies = refreshCompetencies(snapshot);
      if (this.db) {
        const tx = this.db.transaction(['profile', 'blobs'], 'readwrite');
        tx.objectStore('blobs').clear();
        tx.objectStore('profile').put(snapshot, 'local');
        await transactionDone(tx);
        this.state = { ...this.state, profile: snapshot, ready: true };
      } else await this.replacePersisted(snapshot);
      this.emit(true);
      return `Perfil v2 y blobs reemplazados · revisión ${snapshot.revision}. Los campos v1 no se modificaron.`;
    });
  }

  async setSettings(settings: Partial<LearningProfileV2['settings']>) {
    await this.commit('settings', 'settings-updated', 'Preferencias locales actualizadas', (draft) => {
      if (settings.reviewDays?.length === 3 && settings.reviewDays.every((day) => Number.isInteger(day) && day >= 1 && day <= 365)) draft.settings.reviewDays = settings.reviewDays;
      if (typeof settings.includeBlobsInExport === 'boolean') draft.settings.includeBlobsInExport = settings.includeBlobsInExport;
    });
  }

  async resetProfile() {
    return this.enqueue(async () => {
      const base = (await this.readLatestProfile()) || this.state.profile;
      const timestamp = new Date().toISOString();
      const empty = createEmptyProfile(timestamp);
      empty.revision = base.revision + 1;
      empty.events.push({ revision: empty.revision, timestamp, actor: 'reader', entityId: 'profile', type: 'profile-reset', summary: 'Perfil v2 y blobs locales restablecidos; campos v1 conservados.' });
      if (this.db) { const tx = this.db.transaction(['profile', 'blobs'], 'readwrite'); tx.objectStore('profile').put(empty, 'local'); tx.objectStore('blobs').clear(); await transactionDone(tx); }
      else if (this.state.mode === 'local-fallback') { try { window.localStorage.setItem(LEARNING_PROFILE_KEY, JSON.stringify(empty)); } catch { this.state = { ...this.state, mode: 'memory', error: 'No se pudo persistir el reset; la sesión quedó en memoria.' }; } }
      this.setState({ profile: empty, ready: true }, true);
    });
  }

  exportJson(): string { return JSON.stringify(this.state.profile, null, 2); }
}

function stableName(value: string) { return value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'archivo'; }

export const learningStore = new Tomo01LearningRepository();

export function useLearningStore(): LearningStoreState {
  const [state, setState] = useState(learningStore.getState);
  useEffect(() => { const unsubscribe = learningStore.subscribe(() => setState(learningStore.getState())); void learningStore.init(); return unsubscribe; }, []);
  return state;
}

export function downloadLearningBackup(format: 'json' | 'csv') {
  const profile = learningStore.getState().profile;
  const payload = format === 'json' ? JSON.stringify(profile, null, 2) : profileToCsv(profile);
  const blob = new Blob([payload], { type: format === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
  anchor.href = url; anchor.download = `EVO_TOMO_01_APRENDIZAJE_V2_${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readProfileFile(file: File): Promise<unknown> {
  if (file.size > 15 * 1024 * 1024) throw new Error('El respaldo supera 15 MB; importá metadatos sin blobs.');
  const text = await file.text();
  try { return sanitizeProfile(JSON.parse(text)); }
  catch (error) { throw new Error(`Respaldo inválido: ${error instanceof Error ? error.message : 'JSON ilegible'}`); }
}
