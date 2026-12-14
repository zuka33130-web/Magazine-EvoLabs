// Durable, fail-closed storage for reversible Windows service experiments.
// V1 journals are accepted for controlled migration and disaster recovery.

import { randomUUID } from 'crypto';
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'fs';
import { dirname } from 'path';
import type {
  ServiceExperimentAction,
  ServiceExperimentResult,
  WindowsServiceSnapshot,
} from './windowsServices.js';

export const SERVICE_JOURNAL_V1 = 'EVO_AGENT_SERVICE_JOURNAL_V1' as const;
export const SERVICE_JOURNAL_V2 = 'EVO_AGENT_SERVICE_JOURNAL_V2' as const;
export type ServiceJournalProtocol = typeof SERVICE_JOURNAL_V1 | typeof SERVICE_JOURNAL_V2 | 'UNVERIFIED';
export type ServiceJournalPhase = 'PREPARED' | 'ACTIVE' | 'ROLLBACK_REQUESTED' | 'RESTORED' | 'UNVERIFIED';

export interface ServiceJournalEvent {
  sequence: number;
  atUtc: string;
  type: string;
  phase: ServiceJournalPhase;
  detail: string;
  observedState?: string | null;
  observedStartMode?: string | null;
}

/** V2 keeps the complete operation record; V1 fields remain for wire compatibility. */
export interface ServiceJournalRecord {
  schemaVersion: typeof SERVICE_JOURNAL_V2;
  experimentId: string;
  clientTransactionId: string | null;
  serviceName: string;
  action: ServiceExperimentAction;
  restoreAction: ServiceExperimentAction;
  requestedState: 'Running' | 'Stopped';
  requestedStartMode: string;
  initialState: string;
  initialStartMode: string;
  originalSnapshot: WindowsServiceSnapshot | null;
  appliedSnapshot: WindowsServiceSnapshot | null;
  restoredSnapshot: WindowsServiceSnapshot | null;
  observedState: string | null;
  observedStartMode: string | null;
  restoredState: string | null;
  restoredStartMode: string | null;
  requestedAtUtc: string;
  preparedAtUtc: string | null;
  appliedAtUtc: string | null;
  verifiedAtUtc: string | null;
  expiresAtUtc: string;
  restoreRequestedAtUtc: string | null;
  restoredAtUtc: string | null;
  rollbackVerifiedAtUtc: string | null;
  completedAtUtc: string | null;
  changeAttempts: number;
  rollbackAttempts: number;
  expiresAtMs: number;
  phase: ServiceJournalPhase;
  changeResult: ServiceExperimentResult | null;
  rollbackResult: ServiceExperimentResult | null;
  lastError: string | null;
  updatedAtUtc: string;
  history: ServiceJournalEvent[];
}

interface JournalEnvelopeV2 {
  schemaVersion: typeof SERVICE_JOURNAL_V2;
  records: ServiceJournalRecord[];
}

const MAX_RECORDS = 4096;
const MAX_JOURNAL_BYTES = 32 * 1024 * 1024;
const ID_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/;
const TX_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;
const PHASES = new Set<ServiceJournalPhase>(['PREPARED', 'ACTIVE', 'ROLLBACK_REQUESTED', 'RESTORED', 'UNVERIFIED']);

const corrupt = (): Error => new Error(
  'SERVICE_JOURNAL_CORRUPT: evidencia intacta; no se iniciarán mutaciones hasta revisar/respaldar el journal del agente.'
);
const validDate = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value));
const nullableDate = (value: unknown): boolean => value === null || validDate(value);
const objectOrNull = (value: unknown): boolean => value === null || (typeof value === 'object' && !Array.isArray(value));

function validateCommon(value: any, allowOrphan: boolean): boolean {
  const actionValid = value?.action === 'STOP' || value?.action === 'START';
  const txValid = (allowOrphan && value?.clientTransactionId === null)
    || (typeof value?.clientTransactionId === 'string' && TX_PATTERN.test(value.clientTransactionId));
  return typeof value?.experimentId === 'string' && ID_PATTERN.test(value.experimentId)
    && txValid
    && typeof value?.serviceName === 'string' && /^[A-Za-z0-9_.-]{1,128}$/.test(value.serviceName)
    && actionValid
    && value.restoreAction === (value.action === 'STOP' ? 'START' : 'STOP')
    && typeof value.initialState === 'string' && /^(running|stopped)$/i.test(value.initialState)
    && typeof value.initialStartMode === 'string' && value.initialStartMode.length > 0 && value.initialStartMode.length <= 64
    && Number.isSafeInteger(value.expiresAtMs) && value.expiresAtMs > 0
    && PHASES.has(value.phase)
    && objectOrNull(value.changeResult)
    && objectOrNull(value.rollbackResult)
    && (value.phase !== 'ACTIVE' || value.changeResult?.success === true)
    && (value.phase !== 'RESTORED' || value.rollbackResult?.success === true)
    && (value.lastError === null || typeof value.lastError === 'string')
    && validDate(value.updatedAtUtc);
}

function isV1(value: any): boolean {
  return value?.schemaVersion === SERVICE_JOURNAL_V1
    && validateCommon(value, true)
    && (value.phase !== 'ACTIVE' || value.changeResult !== null);
}

function isV2(value: any): value is ServiceJournalRecord {
  const expectedRequested = value?.action === 'STOP' ? 'Stopped' : 'Running';
  return value?.schemaVersion === SERVICE_JOURNAL_V2
    && validateCommon(value, true)
    && value.requestedState === expectedRequested
    && typeof value.requestedStartMode === 'string' && value.requestedStartMode.length > 0
    && objectOrNull(value.originalSnapshot) && objectOrNull(value.appliedSnapshot) && objectOrNull(value.restoredSnapshot)
    && (value.observedState === null || typeof value.observedState === 'string')
    && (value.observedStartMode === null || typeof value.observedStartMode === 'string')
    && (value.restoredState === null || typeof value.restoredState === 'string')
    && (value.restoredStartMode === null || typeof value.restoredStartMode === 'string')
    && validDate(value.requestedAtUtc) && validDate(value.expiresAtUtc)
    && Date.parse(value.expiresAtUtc) === value.expiresAtMs
    && nullableDate(value.preparedAtUtc) && nullableDate(value.appliedAtUtc) && nullableDate(value.verifiedAtUtc)
    && nullableDate(value.restoreRequestedAtUtc) && nullableDate(value.restoredAtUtc)
    && nullableDate(value.rollbackVerifiedAtUtc) && nullableDate(value.completedAtUtc)
    && Number.isSafeInteger(value.changeAttempts) && value.changeAttempts >= 0
    && Number.isSafeInteger(value.rollbackAttempts) && value.rollbackAttempts >= 0
    && Array.isArray(value.history) && value.history.length > 0 && value.history.every((event: any, index: number) =>
      event?.sequence === index + 1 && validDate(event.atUtc) && typeof event.type === 'string'
      && event.type.length <= 96 && PHASES.has(event.phase) && typeof event.detail === 'string'
    )
    && (value.phase !== 'RESTORED' || (value.rollbackVerifiedAtUtc !== null && value.completedAtUtc !== null));
}

export function migrateV1Record(value: any): ServiceJournalRecord {
  if (!isV1(value)) throw corrupt();
  const changeTimestamp = validDate(value.changeResult?.timestamp) ? value.changeResult.timestamp : null;
  const rollbackTimestamp = validDate(value.rollbackResult?.timestamp) ? value.rollbackResult.timestamp : null;
  const changed = value.changeResult?.success === true ? value.changeResult : null;
  const restored = value.rollbackResult?.success === true ? value.rollbackResult : null;
  const appliedSnapshot = changed?.after && typeof changed.after === 'object' ? changed.after : null;
  const restoredSnapshot = restored?.after && typeof restored.after === 'object' ? restored.after : null;
  const originalSnapshot = changed?.before && typeof changed.before === 'object'
    ? changed.before
    : restored?.before && typeof restored.before === 'object' ? restored.before : null;
  const imported: ServiceJournalRecord = {
    schemaVersion: SERVICE_JOURNAL_V2,
    experimentId: value.experimentId,
    clientTransactionId: value.clientTransactionId,
    serviceName: value.serviceName,
    action: value.action,
    restoreAction: value.restoreAction,
    requestedState: value.action === 'STOP' ? 'Stopped' : 'Running',
    requestedStartMode: value.initialStartMode,
    initialState: value.initialState,
    initialStartMode: value.initialStartMode,
    originalSnapshot,
    appliedSnapshot,
    restoredSnapshot,
    observedState: restoredSnapshot?.state ?? appliedSnapshot?.state ?? null,
    observedStartMode: restoredSnapshot?.startMode ?? appliedSnapshot?.startMode ?? null,
    restoredState: restoredSnapshot?.state ?? null,
    restoredStartMode: restoredSnapshot?.startMode ?? null,
    requestedAtUtc: value.updatedAtUtc,
    preparedAtUtc: value.updatedAtUtc,
    appliedAtUtc: changeTimestamp,
    verifiedAtUtc: changeTimestamp,
    expiresAtUtc: new Date(value.expiresAtMs).toISOString(),
    restoreRequestedAtUtc: rollbackTimestamp,
    restoredAtUtc: rollbackTimestamp,
    rollbackVerifiedAtUtc: rollbackTimestamp,
    completedAtUtc: value.phase === 'RESTORED' ? rollbackTimestamp : null,
    changeAttempts: value.changeResult ? 1 : 0,
    rollbackAttempts: value.rollbackResult ? 1 : 0,
    expiresAtMs: value.expiresAtMs,
    phase: value.phase,
    changeResult: value.changeResult,
    rollbackResult: value.rollbackResult,
    lastError: value.lastError,
    updatedAtUtc: value.updatedAtUtc,
    history: [{
      sequence: 1,
      atUtc: value.updatedAtUtc,
      type: 'LEGACY_V1_IMPORTED',
      phase: value.phase,
      detail: 'Registro V1 migrado sin descartar campos ni resultados previos.',
      observedState: restoredSnapshot?.state ?? appliedSnapshot?.state ?? null,
      observedStartMode: restoredSnapshot?.startMode ?? appliedSnapshot?.startMode ?? null,
    }],
  };
  if (!isV2(imported)) throw corrupt();
  return imported;
}

function validateCollection(records: ServiceJournalRecord[], allowlist: (name: string) => boolean): ServiceJournalRecord[] {
  if (records.length > MAX_RECORDS || !records.every(isV2)) throw corrupt();
  const experimentIds = new Set<string>();
  const transactionIds = new Set<string>();
  let pendingCount = 0;
  for (const record of records) {
    if (!allowlist(record.serviceName) || experimentIds.has(record.experimentId)) throw corrupt();
    experimentIds.add(record.experimentId);
    if (record.clientTransactionId) {
      if (transactionIds.has(record.clientTransactionId)) throw corrupt();
      transactionIds.add(record.clientTransactionId);
    }
    if (record.phase !== 'RESTORED') pendingCount += 1;
  }
  if (pendingCount > 1) throw corrupt();
  return records;
}

export function appendRecordEvent(
  record: ServiceJournalRecord,
  type: string,
  atUtc: string,
  detail: string,
  observed?: Pick<WindowsServiceSnapshot, 'state' | 'startMode'> | null
): void {
  record.updatedAtUtc = atUtc;
  record.history.push({
    sequence: record.history.length + 1,
    atUtc,
    type: type.slice(0, 96),
    phase: record.phase,
    detail: detail.slice(0, 2000),
    ...(observed ? { observedState: observed.state, observedStartMode: observed.startMode } : {}),
  });
}

/** Atomic temp-file + fsync + rename + directory fsync where the OS permits it. */
export function writeJournalAtomic(path: string, records: ServiceJournalRecord[]): void {
  if (records.length > MAX_RECORDS || !records.every(isV2)) throw new Error('SERVICE_JOURNAL_CAPACITY_OR_SCHEMA_ERROR');
  const directory = dirname(path);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  const payload = JSON.stringify({ schemaVersion: SERVICE_JOURNAL_V2, records } satisfies JournalEnvelopeV2, null, 2);
  if (Buffer.byteLength(payload, 'utf8') > MAX_JOURNAL_BYTES) throw new Error('SERVICE_JOURNAL_CAPACITY_REACHED');
  let descriptor: number | null = null;
  try {
    descriptor = openSync(temporary, 'wx', 0o600);
    writeFileSync(descriptor, payload, 'utf8');
    fsyncSync(descriptor);
    closeSync(descriptor);
    descriptor = null;
    renameSync(temporary, path);
    syncDirectory(directory);
  } catch (error) {
    if (descriptor !== null) { try { closeSync(descriptor); } catch { /* best effort */ } }
    try { if (existsSync(temporary)) unlinkSync(temporary); } catch { /* preserve original error */ }
    throw new Error(`SERVICE_JOURNAL_WRITE_FAILED: ${String(error)}`);
  }
}

function syncDirectory(directory: string): void {
  let descriptor: number | null = null;
  try {
    descriptor = openSync(directory, 'r');
    fsyncSync(descriptor);
  } catch (error: any) {
    // Windows does not expose directory fsync through Node's openSync API. The
    // file itself is still fsynced before the atomic rename; never hide other errors.
    if (!['EPERM', 'EISDIR', 'EINVAL', 'ENOTSUP'].includes(String(error?.code))) throw error;
  } finally {
    if (descriptor !== null) { try { closeSync(descriptor); } catch { /* best effort */ } }
  }
}

export class ServiceJournalStore {
  public constructor(
    public readonly path: string,
    private readonly isAllowed: (serviceName: string) => boolean
  ) {}

  public read(): { records: ServiceJournalRecord[]; migrated: boolean } {
    if (!existsSync(this.path)) return { records: [], migrated: false };
    let parsed: any;
    try {
      if (statSync(this.path).size > MAX_JOURNAL_BYTES) throw corrupt();
      parsed = JSON.parse(readFileSync(this.path, 'utf8'));
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('SERVICE_JOURNAL_CORRUPT')) throw error;
      throw corrupt();
    }
    let migrated = false;
    let records: ServiceJournalRecord[];
    if (Array.isArray(parsed)) {
      records = parsed.map(migrateV1Record);
      migrated = true;
    } else if (parsed?.schemaVersion === SERVICE_JOURNAL_V1 && Array.isArray(parsed.records)) {
      records = parsed.records.map(migrateV1Record);
      migrated = true;
    } else if (parsed?.schemaVersion === SERVICE_JOURNAL_V2 && Array.isArray(parsed.records)) {
      records = parsed.records;
    } else {
      throw corrupt();
    }
    return { records: validateCollection(records, this.isAllowed), migrated };
  }

  public write(records: ServiceJournalRecord[]): void {
    validateCollection(records, this.isAllowed);
    writeJournalAtomic(this.path, records);
  }

  /** Cross-process critical section. Stale locks are reclaimed only if their PID exited. */
  public async exclusive<T>(operation: () => Promise<T>): Promise<T> {
    const directory = dirname(this.path);
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const lockPath = `${this.path}.lock`;
    const owner = `${process.pid}:${randomUUID()}`;
    const deadline = Date.now() + 15_000;
    for (;;) {
      let descriptor: number | null = null;
      try {
        descriptor = openSync(lockPath, 'wx', 0o600);
        writeFileSync(descriptor, JSON.stringify({ owner, pid: process.pid, createdAtUtc: new Date().toISOString() }), 'utf8');
        fsyncSync(descriptor);
        closeSync(descriptor);
        descriptor = null;
        break;
      } catch (error: any) {
        if (descriptor !== null) { try { closeSync(descriptor); } catch { /* best effort */ } }
        if (error?.code !== 'EEXIST') throw new Error(`SERVICE_JOURNAL_LOCK_FAILED: ${String(error)}`);
        if (this.reclaimDeadLock(lockPath)) continue;
        if (Date.now() >= deadline) throw new Error('SERVICE_JOURNAL_LOCKED: otro proceso del agente mantiene una operación en curso.');
        await new Promise(resolve => setTimeout(resolve, 25));
      }
    }
    try {
      return await operation();
    } finally {
      try {
        if (existsSync(lockPath)) {
          const current = JSON.parse(readFileSync(lockPath, 'utf8'));
          if (current?.owner === owner) { unlinkSync(lockPath); syncDirectory(directory); }
        }
      } catch { /* stale recovery handles an interrupted release on the next operation */ }
    }
  }

  private reclaimDeadLock(lockPath: string): boolean {
    try {
      const raw = readFileSync(lockPath, 'utf8');
      const parsed = JSON.parse(raw);
      const pid = Number(parsed?.pid);
      if (!Number.isSafeInteger(pid) || pid <= 0) return false;
      try { process.kill(pid, 0); return false; }
      catch (error: any) { if (error?.code === 'EPERM') return false; }
      // Avoid deleting a lock replaced between read and unlink.
      if (readFileSync(lockPath, 'utf8') !== raw) return false;
      unlinkSync(lockPath);
      return true;
    } catch { return false; }
  }
}
