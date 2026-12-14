import type { Machine } from '../components/evoLabCore/types';
import { MachineAdapter } from '../components/evoLabCore/services/machineAdapter';
import { hasAgentPhysicalIdentity } from './physicalIdentity';
import {
  EVO_OPERATING_SCHEMA_VERSION,
  type ImmutableMachineOrigin,
  type MachineWorkspaceRecord,
  type OperationalMachineRef,
} from './contracts';

export const MACHINE_WORKSPACE_STORAGE_KEY = 'evo_unified_machine_workspace_v1';
export const LEGACY_SAVED_MACHINES_KEY = 'evo_lab_core_saved_machines_v1';
export const LEGACY_WORKSPACE_MIGRATION_KEY = 'evo_unified_legacy_migration_v1';
const MAX_WORKSPACE_RECORDS = 32;
let fallbackIdCounter = 0;

export function cloneData<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

export function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (!value || typeof value !== 'object' || seen.has(value as object)) return value;
  seen.add(value as object);
  for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child, seen);
  return Object.freeze(value);
}

/** Canonical JSON makes hashes independent of object insertion order. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) return 'null';
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, child]) => child !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${stableStringify(child)}`).join(',')}}`;
}

/** Non-cryptographic tamper/identity hash; explicitly not an authenticity signature. */
export function hashCanonicalValue(value: unknown): string {
  const bytes = new TextEncoder().encode(stableStringify(value));
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * prime);
  }
  return `fnv1a64:${hash.toString(16).padStart(16, '0')}`;
}

export function hashMachine(machine: Machine): string {
  return hashCanonicalValue(machine);
}

export function createWorkspaceId(prefix: string, now: () => number = Date.now): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `${prefix}-${uuid}`;
  fallbackIdCounter += 1;
  return `${prefix}-${now().toString(36)}-${fallbackIdCounter.toString(36)}`;
}

function machineRef(machine: Machine, kind: OperationalMachineRef['kind'], origin: ImmutableMachineOrigin | null): OperationalMachineRef {
  return {
    machineId: machine.id,
    kind,
    displayName: machine.alias || machine.name || machine.id,
    originMachineId: origin?.sourceMachineId ?? null,
    originSnapshotId: origin?.snapshotId ?? null,
    originSnapshotHash: origin?.contentHash ?? null,
    originCapturedAtUtc: origin?.capturedAtUtc ?? null,
  };
}

function snapshotOrigin(machine: Machine, now: () => number, createId: () => string): ImmutableMachineOrigin {
  const immutableMachine = deepFreeze(cloneData(machine));
  const capturedAtUtc = new Date(now()).toISOString();
  const contentHash = hashMachine(immutableMachine as Machine);
  return deepFreeze({
    snapshotId: createId(),
    sourceMachineId: machine.id,
    capturedAtUtc,
    contentHash,
    machine: immutableMachine,
  });
}

export function createPhysicalWorkspaceRecord(
  machine: Machine,
  now: () => number = Date.now,
): MachineWorkspaceRecord {
  if (!hasAgentPhysicalIdentity(machine)) throw new Error('PHYSICAL_MACHINE_REQUIRES_STRONG_AGENT_IDENTITY');
  const copy = cloneData(machine);
  const stamp = new Date(now()).toISOString();
  return {
    ref: machineRef(copy, 'PHYSICAL', null),
    draft: copy,
    baseline: cloneData(copy),
    origin: null,
    createdAtUtc: machine.createdAt || stamp,
    updatedAtUtc: stamp,
    revision: 1,
  };
}

export function createVirtualWorkspaceRecord(
  alias = 'Nueva PC virtual',
  now: () => number = Date.now,
  createId: () => string = () => createWorkspaceId('EVO-VIRTUAL', now),
): MachineWorkspaceRecord {
  const machine = MachineAdapter.createBlankMachine(alias);
  machine.id = createId();
  machine.source = 'MANUAL_BUILD';
  machine.createdAt = new Date(now()).toISOString();
  machine.updatedAt = machine.createdAt;
  machine.notes = 'Máquina virtual nueva. Cada campo sin seleccionar permanece UNKNOWN.';
  const stamp = machine.createdAt;
  return {
    ref: machineRef(machine, 'VIRTUAL', null),
    draft: machine,
    baseline: cloneData(machine),
    origin: null,
    createdAtUtc: stamp,
    updatedAtUtc: stamp,
    revision: 1,
  };
}

export function cloneMachineWorkspaceRecord(
  source: Machine,
  now: () => number = Date.now,
  createIds: () => { machineId: string; snapshotId: string } = () => ({
    machineId: createWorkspaceId('EVO-CLONE', now),
    snapshotId: createWorkspaceId('EVO-SNAPSHOT', now),
  }),
): MachineWorkspaceRecord {
  if (!source?.id) throw new Error('CLONE_SOURCE_ID_REQUIRED');
  const ids = createIds();
  if (!ids.machineId || ids.machineId === source.id) throw new Error('CLONE_REQUIRES_DISTINCT_IDENTITY');
  const origin = snapshotOrigin(source, now, () => ids.snapshotId);
  const draft = cloneData(source);
  draft.id = ids.machineId;
  draft.alias = `${source.alias || source.name || 'PC'} · Clon virtual`;
  draft.isDetected = false;
  draft.detectedAt = undefined;
  draft.serial = undefined;
  draft.source = 'IMPORTED';
  draft.overallProvenance = 'SIMULATED';
  draft.createdAt = new Date(now()).toISOString();
  draft.updatedAt = draft.createdAt;
  draft.notes = `Clon SIMULATED aislado de ${source.id}. Origen ${origin.snapshotId} (${origin.contentHash}); sus campos conservan su procedencia y UNKNOWN.`;
  return {
    ref: machineRef(draft, 'CLONE', origin),
    draft,
    baseline: cloneData(draft),
    origin,
    createdAtUtc: draft.createdAt,
    updatedAtUtc: draft.updatedAt,
    revision: 1,
  };
}

export function verifyOriginImmutability(record: MachineWorkspaceRecord): boolean {
  if (!record.origin) return record.ref.kind !== 'CLONE';
  return record.ref.kind === 'CLONE'
    && record.ref.originMachineId === record.origin.sourceMachineId
    && record.ref.originSnapshotHash === record.origin.contentHash
    && hashMachine(record.origin.machine as Machine) === record.origin.contentHash;
}

export function updateWorkspaceDraft(
  record: MachineWorkspaceRecord,
  incoming: Machine,
  now: () => number = Date.now,
): MachineWorkspaceRecord {
  if (record.ref.kind === 'PHYSICAL') throw new Error('PHYSICAL_MACHINE_READ_ONLY_CLONE_REQUIRED');
  if (!verifyOriginImmutability(record)) throw new Error('ORIGIN_SNAPSHOT_INTEGRITY_VIOLATION');
  if (!incoming?.id || incoming.id !== record.ref.machineId) throw new Error('WORKSPACE_MACHINE_ID_MISMATCH');
  if (record.origin && incoming.id === record.origin.sourceMachineId) throw new Error('CLONE_CANNOT_OVERWRITE_PHYSICAL_ORIGIN');
  const draft = cloneData(incoming);
  draft.isDetected = false;
  draft.detectedAt = undefined;
  draft.serial = undefined;
  draft.source = record.ref.kind === 'CLONE' ? 'IMPORTED' : 'MANUAL_BUILD';
  draft.createdAt = record.draft.createdAt || draft.createdAt;
  draft.overallProvenance = 'SIMULATED';
  draft.updatedAt = new Date(now()).toISOString();
  return {
    ...record,
    ref: { ...record.ref, displayName: draft.alias || draft.name || draft.id },
    draft,
    updatedAtUtc: draft.updatedAt,
    revision: record.revision + 1,
  };
}

export function resetWorkspaceDraft(record: MachineWorkspaceRecord, now: () => number = Date.now): MachineWorkspaceRecord {
  if (!verifyOriginImmutability(record)) throw new Error('ORIGIN_SNAPSHOT_INTEGRITY_VIOLATION');
  const draft = cloneData(record.baseline);
  draft.updatedAt = new Date(now()).toISOString();
  return { ...record, draft, updatedAtUtc: draft.updatedAt, revision: record.revision + 1 };
}

function isMachineLike(value: unknown): value is Machine {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<Machine>;
  return typeof item.id === 'string' && Boolean(item.id) && Boolean(item.cpu) && Boolean(item.ram) && Boolean(item.motherboard);
}

export function hydrateWorkspaceRecord(raw: MachineWorkspaceRecord): MachineWorkspaceRecord {
  if (!raw || !isMachineLike(raw.draft) || !isMachineLike(raw.baseline) || !raw.ref) throw new Error('INVALID_WORKSPACE_RECORD');
  if (!['PHYSICAL', 'VIRTUAL', 'CLONE'].includes(raw.ref.kind)) throw new Error('INVALID_WORKSPACE_MACHINE_KIND');
  if (raw.draft.id !== raw.ref.machineId || raw.baseline.id !== raw.ref.machineId) throw new Error('WORKSPACE_MACHINE_ID_MISMATCH');
  const hydrated: MachineWorkspaceRecord = {
    ...raw,
    draft: cloneData(raw.draft),
    baseline: cloneData(raw.baseline),
    origin: raw.origin ? deepFreeze(cloneData(raw.origin)) : null,
  };
  if (!verifyOriginImmutability(hydrated)) throw new Error('ORIGIN_SNAPSHOT_INTEGRITY_VIOLATION');
  if (hydrated.ref.kind === 'PHYSICAL') {
    if (!hasAgentPhysicalIdentity(hydrated.draft) || !hasAgentPhysicalIdentity(hydrated.baseline) || hydrated.origin) {
      throw new Error('PHYSICAL_RECORD_CONTAMINATED');
    }
  } else if (hydrated.draft.isDetected || hydrated.baseline.isDetected || hydrated.draft.source === 'AUTODETECT') {
    throw new Error('VIRTUAL_RECORD_CONTAMINATED');
  }
  return hydrated;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Durable virtual workspace + physical inventory boundary.
 * Legacy saved machines are imported once, but a virtual draft can never replace
 * an existing physical ID in either store.
 */
export function loadActiveOperationalMachine(storage: KeyValueStorage | null = browserStorage()): Machine | null {
  if (!storage) return null;
  try {
    const parsed = JSON.parse(storage.getItem('evo_unified_operating_workspace_v1') || 'null');
    if (parsed?.schemaVersion !== 'EVO_OPERATING_CONTEXT_V1' || !Array.isArray(parsed.records)) return null;
    const raw = parsed.records.find((item: MachineWorkspaceRecord) => item?.ref?.machineId === parsed.activeMachineId);
    return raw ? hydrateWorkspaceRecord(raw).draft : null;
  } catch {
    return null;
  }
}

export class MachineWorkspaceRepository {
  public constructor(private readonly storage: KeyValueStorage | null = browserStorage()) {}

  public load(): MachineWorkspaceRecord[] {
    if (!this.storage) return [];
    const records = new Map<string, MachineWorkspaceRecord>();
    const readRecords = (rawList: unknown) => {
      if (!Array.isArray(rawList)) return;
      for (const raw of rawList.slice(0, MAX_WORKSPACE_RECORDS)) {
        try {
          const record = hydrateWorkspaceRecord(raw);
          if (!records.has(record.ref.machineId)) records.set(record.ref.machineId, record);
        } catch {
          // Fail closed per record; never repair an invalid snapshot with defaults.
        }
      }
    };
    try {
      const operating = JSON.parse(this.storage.getItem('evo_unified_operating_workspace_v1') || 'null');
      if (operating?.schemaVersion === EVO_OPERATING_SCHEMA_VERSION) readRecords(operating.records);
    } catch { /* fall through to the record store */ }
    try {
      readRecords(JSON.parse(this.storage.getItem(MACHINE_WORKSPACE_STORAGE_KEY) || 'null'));
    } catch { /* corrupt JSON is ignored */ }

    try {
      const legacyRaw = this.storage.getItem(LEGACY_SAVED_MACHINES_KEY) || '[]';
      const legacyHash = hashCanonicalValue(legacyRaw);
      if (this.storage.getItem(LEGACY_WORKSPACE_MIGRATION_KEY) !== legacyHash) {
        let importedCount = 0;
        const legacy = JSON.parse(legacyRaw);
        if (Array.isArray(legacy)) {
          for (const machine of legacy) {
            // Physical authority comes only from a current paired agent ingestion.
            if (!isMachineLike(machine) || machine.isDetected || machine.source === 'AUTODETECT') continue;
            const fresh = createVirtualWorkspaceRecord(machine.alias || 'PC virtual migrada');
            const draft: Machine = {
              ...cloneData(machine), id: fresh.ref.machineId, isDetected: false, detectedAt: undefined,
              serial: undefined, source: 'IMPORTED', overallProvenance: 'SIMULATED',
            };
            records.set(fresh.ref.machineId, { ...fresh, draft, baseline: cloneData(draft) });
            importedCount += 1;
          }
        }
        if (importedCount > 0) {
          this.storage.setItem(MACHINE_WORKSPACE_STORAGE_KEY, JSON.stringify([...records.values()].slice(0, MAX_WORKSPACE_RECORDS)));
        }
        this.storage.setItem(LEGACY_WORKSPACE_MIGRATION_KEY, legacyHash);
      }
    } catch {
      // Optional one-time legacy migration; invalid drafts are rejected.
    }
    return [...records.values()].slice(0, MAX_WORKSPACE_RECORDS);
  }

  public save(records: MachineWorkspaceRecord[]): void {
    if (!this.storage) return;
    const hydrated = records.slice(0, MAX_WORKSPACE_RECORDS).map(hydrateWorkspaceRecord);
    const physicalIds = new Set(hydrated.filter(item => item.ref.kind === 'PHYSICAL').map(item => item.ref.machineId));
    for (const record of hydrated) {
      if (record.ref.kind !== 'PHYSICAL' && physicalIds.has(record.ref.machineId)) {
        throw new Error('CLONE_CANNOT_OVERWRITE_PHYSICAL_ORIGIN');
      }
      if (record.origin && physicalIds.has(record.ref.machineId)) throw new Error('CLONE_CANNOT_OVERWRITE_PHYSICAL_ORIGIN');
    }
    this.storage.setItem(MACHINE_WORKSPACE_STORAGE_KEY, JSON.stringify(hydrated));
  }

  public upsert(records: MachineWorkspaceRecord[], next: MachineWorkspaceRecord): MachineWorkspaceRecord[] {
    hydrateWorkspaceRecord(next);
    const index = records.findIndex(item => item.ref.machineId === next.ref.machineId);
    if (index < 0) return [next, ...records].slice(0, MAX_WORKSPACE_RECORDS);
    const existing = records[index];
    if (existing.ref.kind === 'PHYSICAL' && next.ref.kind !== 'PHYSICAL') throw new Error('CLONE_CANNOT_OVERWRITE_PHYSICAL_ORIGIN');
    if (existing.ref.kind === 'PHYSICAL' && next.ref.kind === 'PHYSICAL') {
      // A detected refresh is the sole permitted physical write path.
      if (!hasAgentPhysicalIdentity(next.draft)) throw new Error('PHYSICAL_MACHINE_REQUIRES_STRONG_AGENT_IDENTITY');
    }
    const copy = [...records];
    copy[index] = next;
    return copy;
  }
}
