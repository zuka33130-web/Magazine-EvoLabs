import type { UserHardwarePassport, UserPcSpec } from '../types';
import { canonicalizeDataProvenance } from '../evoDataCore/types/provenance.types';
import { AGENT_PHYSICAL_MACHINE_ID_PATTERN } from '../evoLab/physicalIdentity';

/** Chapter 01 form only. Never a SYSTEM_REPORTED hardware passport. */
export const CHAPTER_SPECS_STORAGE_KEY = 'evo_c01_specs';
export const CHAPTER_SPECS_FALLBACK_KEY = 'evo_user_pc_specs';
export const PHYSICAL_PASSPORT_STORAGE_KEY = 'evo_physical_hardware_passport_v1';
export const IMPORTED_HARDWARE_STORAGE_KEY = 'evo_imported_hardware_record_v1';

export const EVO_PHYSICAL_MACHINE_UPDATED_EVENT = 'evo_physical_machine_updated';
export const EVO_HARDWARE_PASSPORT_UPDATED_EVENT = 'evo_hardware_passport_updated';
export const EVO_CHAPTER_SPECS_UPDATED_EVENT = 'evo_user_pc_specs_updated';

export interface HardwareRecordStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface StoredPassportEnvelope {
  schemaVersion: 'EVO_HARDWARE_RECORD_V1';
  origin: 'PHYSICAL_AGENT' | 'USER_RECORD';
  savedAtUtc: string;
  passport: UserHardwarePassport;
}

export interface HardwarePassportUpdateDetail {
  origin: 'PHYSICAL_AGENT' | 'USER_RECORD';
  passport: UserHardwarePassport;
}

function browserStorage(): HardwareRecordStorage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

function text(value: unknown, max = 256): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed && trimmed.toUpperCase() !== 'UNKNOWN' ? trimmed.slice(0, max) : undefined;
}
function positive(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}
function iso(value: unknown): string | undefined {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : undefined;
}

function looksLikeChapterSpecs(value: any): boolean {
  return Boolean(value && typeof value === 'object' && ['cpu', 'ram', 'gpu', 'storage', 'motherboard', 'os', 'monitor', 'peripherals']
    .some(key => Object.prototype.hasOwnProperty.call(value, key)));
}

function looksLikePassport(value: any): boolean {
  return Boolean(value && typeof value === 'object' && [
    'cpuModel', 'gpuModel', 'ramSpeedMhz', 'ramConfiguredClockMhz', 'ramCapacityGb', 'ramTotalGB', 'vramGb', 'gpuVramGB',
  ].some(key => value[key] !== undefined && value[key] !== null && value[key] !== ''));
}

export function sanitizeChapterSpecs(value: any): UserPcSpec {
  return {
    cpu: text(value?.cpu, 500) || '', ram: text(value?.ram, 500) || '', gpu: text(value?.gpu, 500) || '',
    storage: text(value?.storage, 500) || '', motherboard: text(value?.motherboard, 500) || '',
    os: text(value?.os, 500) || '', monitor: text(value?.monitor, 500) || '', peripherals: text(value?.peripherals, 1000) || '',
  };
}

export const PHYSICAL_PASSPORT_MAX_AGE_MS = 300_000;
export const PHYSICAL_PASSPORT_MAX_CLOCK_SKEW_MS = 120_000;

/** Returns a stable rejection code; a STALE physical passport is never promoted on read. */
export function physicalHardwarePassportRejection(value: any, nowMs = Date.now()): string | null {
  if (!Number.isFinite(nowMs)) return 'PHYSICAL_PASSPORT_EVALUATION_CLOCK_INVALID';
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'PHYSICAL_PASSPORT_INVALID';
  const capturedAt = iso(value.capturedAt);
  const capturedMs = capturedAt ? Date.parse(capturedAt) : Number.NaN;
  const hasExpiry = value.expiresAtUtc !== undefined;
  const expiresAtUtc = iso(value.expiresAtUtc);
  const expiresMs = expiresAtUtc ? Date.parse(expiresAtUtc) : Number.NaN;
  const legacyCanonical = canonicalizeDataProvenance(value.provenance);
  const declaredCanonical = value.canonicalProvenance === undefined ? legacyCanonical : canonicalizeDataProvenance(value.canonicalProvenance);
  if (value.schemaVersion !== 'EVO_HARDWARE_PASSPORT_V1' || value.recordOrigin !== 'PHYSICAL_AGENT') return 'PHYSICAL_PASSPORT_ORIGIN_INVALID';
  if (typeof value.machineId !== 'string' || !AGENT_PHYSICAL_MACHINE_ID_PATTERN.test(value.machineId)) return 'PHYSICAL_PASSPORT_IDENTITY_REQUIRED';
  if (!['AGENT_REPORTED', 'SYSTEM_REPORTED', 'DETECTED', 'MEASURED'].includes(value.provenance)
    || declaredCanonical !== legacyCanonical || !['AGENT_REPORTED', 'MEASURED'].includes(declaredCanonical)) return 'PHYSICAL_PASSPORT_PROVENANCE_CONTRADICTION';
  if (value.validity !== 'VALID') return value.validity === 'STALE' ? 'PHYSICAL_PASSPORT_STALE' : 'PHYSICAL_PASSPORT_VALIDITY_NOT_VALID';
  if (!Number.isFinite(capturedMs)) return 'PHYSICAL_PASSPORT_CAPTURE_TIMESTAMP_REQUIRED';
  if ((hasExpiry && !Number.isFinite(expiresMs)) || (Number.isFinite(expiresMs) && expiresMs < capturedMs)) return 'PHYSICAL_PASSPORT_EXPIRY_INVALID';
  if (capturedMs - nowMs > PHYSICAL_PASSPORT_MAX_CLOCK_SKEW_MS) return 'PHYSICAL_PASSPORT_CLOCK_SKEW';
  if (nowMs - capturedMs > PHYSICAL_PASSPORT_MAX_AGE_MS || (Number.isFinite(expiresMs) && expiresMs <= nowMs)) return 'PHYSICAL_PASSPORT_STALE';
  if (value.isVerified !== true || value.physicallyEligible !== true) return 'PHYSICAL_PASSPORT_NOT_VERIFIED';
  return null;
}

export function isUsablePhysicalHardwarePassport(value: any, nowMs = Date.now()): boolean {
  return sanitizeHardwarePassport(value, 'PHYSICAL_AGENT', nowMs) !== null;
}

export function sanitizeHardwarePassport(
  value: any,
  origin: 'PHYSICAL_AGENT' | 'USER_RECORD',
  nowMs = Date.now()
): UserHardwarePassport | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const capturedAt = iso(value.capturedAt);
  const expiresAtUtc = iso(value.expiresAtUtc);
  const declaredCanonical = canonicalizeDataProvenance(value.canonicalProvenance ?? value.provenance);
  if (origin === 'PHYSICAL_AGENT' && physicalHardwarePassportRejection(value, nowMs)) return null;
  const passport: UserHardwarePassport = {
    schemaVersion: 'EVO_HARDWARE_PASSPORT_V1',
    recordOrigin: origin,
    machineId: origin === 'PHYSICAL_AGENT' ? value.machineId : undefined,
    cpuModel: text(value.cpuModel), cpuCores: text(value.cpuCores, 80),
    cores: positive(value.cores), threads: positive(value.threads), logicalProcessors: positive(value.logicalProcessors),
    ramCapacityGb: positive(value.ramCapacityGb), ramSizeGb: positive(value.ramSizeGb), ramTotalGB: positive(value.ramTotalGB),
    ramSpeedMhz: positive(value.ramSpeedMhz), ramConfiguredClockMhz: positive(value.ramConfiguredClockMhz), ramSpdSpeedMhz: positive(value.ramSpdSpeedMhz),
    ramChannels: positive(value.ramChannels) ?? null, ramSlotsUsed: positive(value.ramSlotsUsed) ?? null,
    ramType: text(value.ramType, 40), gpuModel: text(value.gpuModel), vramGb: positive(value.vramGb), gpuVramGB: positive(value.gpuVramGB),
    storageType: text(value.storageType, 80), storageModel: text(value.storageModel), displayHz: positive(value.displayHz),
    capturedAt, expiresAtUtc: origin === 'PHYSICAL_AGENT' ? expiresAtUtc : undefined,
    validity: 'VALID',
    physicallyEligible: origin === 'PHYSICAL_AGENT',
    canonicalProvenance: origin === 'PHYSICAL_AGENT' ? declaredCanonical : 'USER_ENTERED',
    osCaption: text(value.osCaption), osBuild: text(value.osBuild, 80), osVersion: text(value.osVersion, 80),
    isVerified: origin === 'PHYSICAL_AGENT',
    provenance: origin === 'PHYSICAL_AGENT' ? value.provenance : 'USER_ENTERED',
  };
  return looksLikePassport(passport) ? passport : null;
}

function readEnvelope(storage: HardwareRecordStorage | null, key: string, origin: 'PHYSICAL_AGENT' | 'USER_RECORD', nowMs = Date.now()): UserHardwarePassport | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const envelope = JSON.parse(raw) as StoredPassportEnvelope;
    if (envelope?.schemaVersion !== 'EVO_HARDWARE_RECORD_V1' || envelope.origin !== origin) return null;
    return sanitizeHardwarePassport(envelope.passport, origin, nowMs);
  } catch { return null; }
}

function emitPassportUpdate(detail: HardwarePassportUpdateDetail): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<HardwarePassportUpdateDetail>(EVO_HARDWARE_PASSPORT_UPDATED_EVENT, { detail }));
  }
}

function writeEnvelope(
  storage: HardwareRecordStorage | null,
  key: string,
  origin: 'PHYSICAL_AGENT' | 'USER_RECORD',
  passport: UserHardwarePassport,
  nowMs = Date.now()
): UserHardwarePassport {
  const rejection = origin === 'PHYSICAL_AGENT' ? physicalHardwarePassportRejection(passport, nowMs) : null;
  if (rejection) throw new Error(rejection);
  const sanitized = sanitizeHardwarePassport(passport, origin, nowMs);
  if (!sanitized) throw new Error(origin === 'PHYSICAL_AGENT' ? 'PHYSICAL_PASSPORT_EMPTY' : 'USER_RECORD_EMPTY');
  if (storage) {
    const envelope: StoredPassportEnvelope = {
      schemaVersion: 'EVO_HARDWARE_RECORD_V1', origin, savedAtUtc: new Date(nowMs).toISOString(), passport: sanitized,
    };
    storage.setItem(key, JSON.stringify(envelope));
  }
  emitPassportUpdate({ origin, passport: sanitized });
  return sanitized;
}

export function savePhysicalHardwarePassport(passport: UserHardwarePassport, storage: HardwareRecordStorage | null = browserStorage(), nowMs = Date.now()): UserHardwarePassport {
  return writeEnvelope(storage, PHYSICAL_PASSPORT_STORAGE_KEY, 'PHYSICAL_AGENT', passport, nowMs);
}

export function saveImportedHardwareRecord(passport: UserHardwarePassport, storage: HardwareRecordStorage | null = browserStorage()): UserHardwarePassport {
  return writeEnvelope(storage, IMPORTED_HARDWARE_STORAGE_KEY, 'USER_RECORD', {
    ...passport, schemaVersion: 'EVO_HARDWARE_PASSPORT_V1', recordOrigin: 'USER_RECORD', machineId: undefined,
    isVerified: false, provenance: 'USER_ENTERED',
  });
}

export function loadPhysicalHardwarePassport(storage: HardwareRecordStorage | null = browserStorage(), nowMs = Date.now()): UserHardwarePassport | null {
  return readEnvelope(storage, PHYSICAL_PASSPORT_STORAGE_KEY, 'PHYSICAL_AGENT', nowMs);
}

export function loadImportedHardwareRecord(storage: HardwareRecordStorage | null = browserStorage()): UserHardwarePassport | null {
  return readEnvelope(storage, IMPORTED_HARDWARE_STORAGE_KEY, 'USER_RECORD');
}

/** PHYSICAL has priority; USER_RECORD remains explicitly marked when used as fallback. */
export function loadPreferredHardwarePassport(storage: HardwareRecordStorage | null = browserStorage(), nowMs = Date.now()): UserHardwarePassport | null {
  return loadPhysicalHardwarePassport(storage, nowMs) ?? loadImportedHardwareRecord(storage);
}

export function saveChapterSpecs(specs: UserPcSpec, storage: HardwareRecordStorage | null = browserStorage()): UserPcSpec {
  const sanitized = sanitizeChapterSpecs(specs);
  storage?.setItem(CHAPTER_SPECS_STORAGE_KEY, JSON.stringify(sanitized));
  storage?.setItem(CHAPTER_SPECS_FALLBACK_KEY, JSON.stringify(sanitized));
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVO_CHAPTER_SPECS_UPDATED_EVENT, { detail: sanitized }));
  return sanitized;
}

/**
 * One-way schema separation for the historical shared key. A legacy passport
 * has no authenticated machine binding in that key, so it migrates as USER_RECORD.
 */
export function migrateLegacyHardwareRecords(storage: HardwareRecordStorage | null = browserStorage()): void {
  if (!storage) return;
  try {
    const raw = storage.getItem(CHAPTER_SPECS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (looksLikeChapterSpecs(parsed)) {
      if (!storage.getItem(CHAPTER_SPECS_FALLBACK_KEY)) storage.setItem(CHAPTER_SPECS_FALLBACK_KEY, JSON.stringify(sanitizeChapterSpecs(parsed)));
      return;
    }
    if (!looksLikePassport(parsed)) return;
    if (!loadImportedHardwareRecord(storage)) saveImportedHardwareRecord(parsed, storage);
    const chapterFallback = storage.getItem(CHAPTER_SPECS_FALLBACK_KEY);
    if (chapterFallback && looksLikeChapterSpecs(JSON.parse(chapterFallback))) {
      storage.setItem(CHAPTER_SPECS_STORAGE_KEY, JSON.stringify(sanitizeChapterSpecs(JSON.parse(chapterFallback))));
    } else {
      storage.removeItem(CHAPTER_SPECS_STORAGE_KEY);
    }
  } catch {
    // Corrupt legacy content is never promoted; leave it untouched for user recovery.
  }
}
