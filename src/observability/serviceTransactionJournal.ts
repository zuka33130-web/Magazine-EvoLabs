import type {
  AgentServiceExperimentLease,
  AgentServiceExperimentOptions,
  AgentServiceExperimentResponse,
} from '../components/evoLabCore/services/evoAgentClient';
import type { NormalizedWindowsService, ServicesCategorySnapshot } from '../evoDataCore/types/process.types';

export const SERVICE_TRANSACTION_STORAGE_KEY = 'evo.serviceTransactions.v1';
export const SERVICE_TRANSACTION_SCHEMA = 'EVO_BROWSER_SERVICE_TX_V1' as const;
const OWNER_STORAGE_KEY = 'evo.serviceTransactionOwner.v1';
const MAX_RECORDS = 12;
const TERMINAL_RETENTION_MS = 24 * 60 * 60_000;
const LIVE_HEARTBEAT_MS = 20_000;
const ALLOWED_SERVICES = new Set(['sysmain', 'wsearch', 'spooler', 'diagtrack']);

export type ServiceTransactionPhase = 'PREPARED' | 'APPLIED' | 'OBSERVING' | 'RESTORING' | 'RESTORED' | 'UNVERIFIED';
export type ServiceTransactionOwner = 'EVIDENCE_AB' | 'MATRIX_SERVICES' | 'WINDOWS_XRAY' | 'AGENT_RECOVERY';

export interface ServiceTransactionRecord {
  schemaVersion: typeof SERVICE_TRANSACTION_SCHEMA;
  clientTransactionId: string;
  ownerInstanceId: string;
  owner: ServiceTransactionOwner;
  serviceName: string;
  action: 'STOP' | 'START';
  restoreAction: 'STOP' | 'START';
  initialState: string;
  initialStartMode: string;
  experimentId: string | null;
  autoRollbackAtUtc: string | null;
  phase: ServiceTransactionPhase;
  createdAtUtc: string;
  updatedAtUtc: string;
  heartbeatAtMs: number;
  lastError: string | null;
  terminalVerification: 'AGENT_LEASE_AND_CIM' | 'AGENT_JOURNAL_AND_CIM' | 'CIM_STATE_AND_START_MODE' | null;
  /** Set only when adopting an old agent lease that predates clientTransactionId. */
  syntheticClientTransactionId?: boolean;
}

export interface ServiceTransactionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ServiceTransactionAdapter {
  getServices: () => Promise<ServicesCategorySnapshot>;
  apply: (serviceName: string, action: 'STOP' | 'START', options?: AgentServiceExperimentOptions) => Promise<AgentServiceExperimentResponse | null>;
}

export interface StartedServiceTransaction {
  record: ServiceTransactionRecord;
  snapshot: ServicesCategorySnapshot;
  service: NormalizedWindowsService;
  response: AgentServiceExperimentResponse | null;
  /** True when the HTTP response was lost but the agent journal proved the same lease exists. */
  adoptedAfterUncertainApply: boolean;
}

export interface RestoredServiceTransaction {
  record: ServiceTransactionRecord;
  response: AgentServiceExperimentResponse | null;
  snapshot: ServicesCategorySnapshot;
}

export interface ServiceReconciliationResult {
  restored: ServiceTransactionRecord[];
  deferred: ServiceTransactionRecord[];
  unverified: ServiceTransactionRecord[];
  snapshot: ServicesCategorySnapshot;
}

function defaultStorage(): ServiceTransactionStorage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function getServiceTransactionOwnerId(): string {
  try {
    const existing = sessionStorage.getItem(OWNER_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,128}$/.test(existing)) return existing;
    const id = `tab_${crypto.randomUUID()}`;
    sessionStorage.setItem(OWNER_STORAGE_KEY, id);
    return id;
  } catch {
    return `volatile_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
  }
}

export function createClientTransactionId(prefix = 'tx'): string {
  const uuid = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  return `${prefix}_${uuid}`.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 128);
}

function isRecord(value: any): value is ServiceTransactionRecord {
  return value?.schemaVersion === SERVICE_TRANSACTION_SCHEMA
    && typeof value.clientTransactionId === 'string'
    && /^[A-Za-z0-9_-]{8,128}$/.test(value.clientTransactionId)
    && typeof value.ownerInstanceId === 'string'
    && typeof value.serviceName === 'string'
    && ALLOWED_SERVICES.has(value.serviceName.toLowerCase())
    && (value.action === 'STOP' || value.action === 'START')
    && (value.restoreAction === 'STOP' || value.restoreAction === 'START')
    && typeof value.initialState === 'string'
    && typeof value.initialStartMode === 'string'
    && ['PREPARED', 'APPLIED', 'OBSERVING', 'RESTORING', 'RESTORED', 'UNVERIFIED'].includes(value.phase);
}

function isTerminal(record: ServiceTransactionRecord): boolean {
  return record.phase === 'RESTORED';
}

export function findNormalizedService(snapshot: ServicesCategorySnapshot, serviceName: string): NormalizedWindowsService | null {
  return snapshot.items.find(item => item.name.toLowerCase() === serviceName.toLowerCase()) ?? null;
}

function findLease(snapshot: ServicesCategorySnapshot, record: ServiceTransactionRecord): AgentServiceExperimentLease | null {
  const candidates = [
    ...(snapshot.activeExperiment ? [snapshot.activeExperiment] : []),
    ...snapshot.experimentJournal,
  ];
  return candidates.find(lease =>
    (record.experimentId && lease.experimentId === record.experimentId)
    || (lease.clientTransactionId && lease.clientTransactionId === record.clientTransactionId)
  ) ?? null;
}

function isLiveLease(lease: AgentServiceExperimentLease | null): boolean {
  return Boolean(lease && lease.journalPhase !== 'RESTORED');
}

/**
 * Durable browser-side write-ahead log for reversible REAL service mutations.
 * It is not the safety timer: the agent owns that independently. This journal
 * makes uncertain HTTP outcomes and page reloads reconcilable without guessing.
 */
let sharedJournal: ServiceTransactionJournal | null = null;
export function getSharedServiceTransactionJournal(): ServiceTransactionJournal {
  if (!sharedJournal) sharedJournal = new ServiceTransactionJournal();
  return sharedJournal;
}

export class ServiceTransactionJournal {
  private readonly storage: ServiceTransactionStorage | null;
  private readonly now: () => number;
  private readonly createId: () => string;
  readonly ownerInstanceId: string;
  private readonly volatile = new Map<string, ServiceTransactionRecord>();
  private onChange?: (record: ServiceTransactionRecord) => void;

  public constructor(options: {
    storage?: ServiceTransactionStorage | null;
    now?: () => number;
    createId?: () => string;
    ownerInstanceId?: string;
    onChange?: (record: ServiceTransactionRecord) => void;
  } = {}) {
    this.storage = options.storage !== undefined ? options.storage : defaultStorage();
    this.now = options.now ?? Date.now;
    this.createId = options.createId ?? (() => createClientTransactionId());
    this.ownerInstanceId = options.ownerInstanceId ?? getServiceTransactionOwnerId();
    this.onChange = options.onChange;
  }

  public list(): ServiceTransactionRecord[] {
    let persisted: ServiceTransactionRecord[] = [];
    const raw = this.storage?.getItem(SERVICE_TRANSACTION_STORAGE_KEY);
    if (raw) {
      let parsed: unknown;
      try { parsed = JSON.parse(raw); }
      catch { throw new Error('BROWSER_SERVICE_JOURNAL_CORRUPT: no se iniciará una mutación hasta reconciliar el almacenamiento local.'); }
      if (!Array.isArray(parsed) || parsed.some(item => !isRecord(item))) {
        throw new Error('BROWSER_SERVICE_JOURNAL_INVALID');
      }
      persisted = parsed;
    }
    const merged = new Map<string, ServiceTransactionRecord>();
    for (const item of persisted) merged.set(item.clientTransactionId, item);
    for (const item of this.volatile.values()) {
      const disk = merged.get(item.clientTransactionId);
      if (!disk || Date.parse(item.updatedAtUtc) >= Date.parse(disk.updatedAtUtc)) merged.set(item.clientTransactionId, item);
    }
    const cutoff = this.now() - TERMINAL_RETENTION_MS;
    return [...merged.values()]
      .filter(item => !isTerminal(item) || Date.parse(item.updatedAtUtc) >= cutoff)
      .sort((a, b) => Date.parse(b.updatedAtUtc) - Date.parse(a.updatedAtUtc));
  }

  public getPending(): ServiceTransactionRecord[] {
    return this.list().filter(item => !isTerminal(item));
  }

  public get(clientTransactionId: string): ServiceTransactionRecord | null {
    return this.list().find(item => item.clientTransactionId === clientTransactionId) ?? null;
  }

  public touch(clientTransactionId: string): void {
    const current = this.get(clientTransactionId);
    if (!current || isTerminal(current)) return;
    this.save({ ...current, heartbeatAtMs: this.now(), updatedAtUtc: current.updatedAtUtc }, false);
  }

  public markPhase(clientTransactionId: string, phase: ServiceTransactionPhase, lastError?: string | null): ServiceTransactionRecord {
    const current = this.get(clientTransactionId);
    if (!current) throw new Error('BROWSER_SERVICE_TRANSACTION_NOT_FOUND');
    if (isTerminal(current) && phase !== 'RESTORED') return current;
    return this.save({
      ...current,
      phase: isTerminal(current) ? 'RESTORED' : phase,
      lastError: lastError === undefined ? current.lastError : lastError,
      updatedAtUtc: new Date(this.now()).toISOString(),
      heartbeatAtMs: this.now(),
    }, false);
  }

  /** Restores stale/local transactions and adopts an orphaned agent lease before any new action. */
  public async reconcile(adapter: ServiceTransactionAdapter): Promise<ServiceReconciliationResult> {
    const snapshot = await adapter.getServices();
    const restored: ServiceTransactionRecord[] = [];
    const deferred: ServiceTransactionRecord[] = [];
    const unverified: ServiceTransactionRecord[] = [];
    if (snapshot.error) {
      const pending = this.getPending();
      if (pending.length) throw new Error(`SERVICE_RECONCILIATION_UNAVAILABLE: ${snapshot.error}`);
      return { restored, deferred, unverified, snapshot };
    }

    let pending = this.getPending();
    const active = snapshot.activeExperiment;
    if (active && isLiveLease(active) && !pending.some(item =>
      item.experimentId === active.experimentId || item.clientTransactionId === active.clientTransactionId
    )) {
      const orphan: ServiceTransactionRecord = {
        schemaVersion: SERVICE_TRANSACTION_SCHEMA,
        clientTransactionId: active.clientTransactionId || `agent_${active.experimentId}`,
        ownerInstanceId: this.ownerInstanceId,
        owner: 'AGENT_RECOVERY',
        serviceName: active.serviceName,
        action: active.action,
        restoreAction: active.restoreAction,
        initialState: active.initialState,
        initialStartMode: active.initialStartMode,
        experimentId: active.experimentId,
        autoRollbackAtUtc: active.autoRollbackAtUtc,
        phase: 'APPLIED',
        createdAtUtc: active.changeTimestamp || new Date(this.now()).toISOString(),
        updatedAtUtc: new Date(this.now()).toISOString(),
        heartbeatAtMs: this.now(),
        lastError: 'Lease recuperado desde el journal autoritativo del agente.',
        terminalVerification: null,
        syntheticClientTransactionId: !active.clientTransactionId,
      };
      // Even if browser storage is unavailable, restoration below still runs.
      try { this.save(orphan, false); } catch { /* volatile recovery */ }
      pending = [orphan, ...pending];
    }

    for (const item of pending) {
      const current = this.get(item.clientTransactionId) ?? item;
      const otherLiveOwner = current.ownerInstanceId !== this.ownerInstanceId
        && this.now() - current.heartbeatAtMs < LIVE_HEARTBEAT_MS;
      if (otherLiveOwner) { deferred.push(current); continue; }
      try {
        const result = await this.restore(current, adapter, snapshot);
        restored.push(result.record);
      } catch {
        const latest = this.get(current.clientTransactionId) ?? current;
        unverified.push(latest);
      }
    }
    const finalSnapshot = restored.length ? await adapter.getServices() : snapshot;
    return { restored, deferred, unverified, snapshot: finalSnapshot };
  }

  public async start(
    input: {
      serviceName: string;
      action: 'STOP' | 'START';
      owner: ServiceTransactionOwner;
      leaseMs: number;
      expectedInitialState?: string;
      expectedInitialStartMode?: string;
      clientTransactionId?: string;
    },
    adapter: ServiceTransactionAdapter
  ): Promise<StartedServiceTransaction> {
    const canonical = input.serviceName.trim();
    if (!ALLOWED_SERVICES.has(canonical.toLowerCase())) throw new Error('SERVICE_NOT_ALLOWLISTED');
    if (input.clientTransactionId && !/^[A-Za-z0-9_.:-]{8,128}$/.test(input.clientTransactionId)) throw new Error('INVALID_CLIENT_TRANSACTION_ID');
    if (!Number.isFinite(input.leaseMs) || input.leaseMs < 5_000 || input.leaseMs > 180_000) throw new Error('INVALID_ROLLBACK_WINDOW');
    const reconciliation = await this.reconcile(adapter);
    if (reconciliation.deferred.length) throw new Error('EXPERIMENT_ACTIVE_IN_OTHER_TAB');
    if (reconciliation.unverified.length) throw new Error('SERVICE_TRANSACTION_UNVERIFIED: restauración pendiente; no se inicia otra acción.');

    const snapshot = await adapter.getServices();
    if (snapshot.error) throw new Error(snapshot.error);
    if (snapshot.serviceJournal !== 'EVO_AGENT_SERVICE_JOURNAL_V1' && snapshot.serviceJournal !== 'EVO_AGENT_SERVICE_JOURNAL_V2') {
      throw new Error(`AGENT_UPDATE_REQUIRED_SERVICE_JOURNAL: actualizá EVO Local Agent a v1.2+ antes de mutar servicios. ${snapshot.serviceJournalError || 'Journal durable no anunciado por /v1/services.'}`);
    }
    if (snapshot.activeExperiment && isLiveLease(snapshot.activeExperiment)) throw new Error('EXPERIMENT_ALREADY_ACTIVE');
    const selected = findNormalizedService(snapshot, canonical);
    if (!selected || !selected.experimentAllowed) throw new Error('SERVICE_NOT_AVAILABLE_OR_ALLOWLISTED');
    const initialState = selected.state.validity === 'VALID' ? selected.state.value ?? 'UNKNOWN' : 'UNKNOWN';
    const initialStartMode = selected.startMode.validity === 'VALID' ? selected.startMode.value ?? 'UNKNOWN' : 'UNKNOWN';
    if (!/^(running|stopped)$/i.test(initialState)) throw new Error(`SERVICE_INITIAL_STATE_NOT_TESTABLE:${initialState}`);
    if (input.expectedInitialState && initialState.toLowerCase() !== input.expectedInitialState.toLowerCase()) {
      throw new Error('SERVICE_STATE_CHANGED_DURING_BEFORE: repetí la línea base con el estado actual.');
    }
    if (input.expectedInitialStartMode && input.expectedInitialStartMode !== 'UNKNOWN' && initialStartMode !== input.expectedInitialStartMode) {
      throw new Error('SERVICE_START_MODE_CHANGED_DURING_BEFORE');
    }
    const expectedInitial = input.action === 'STOP' ? 'running' : 'stopped';
    if (initialState.toLowerCase() !== expectedInitial) throw new Error('SERVICE_ALREADY_IN_TARGET_STATE');

    const timestamp = new Date(this.now()).toISOString();
    let record: ServiceTransactionRecord = {
      schemaVersion: SERVICE_TRANSACTION_SCHEMA,
      clientTransactionId: input.clientTransactionId ?? this.createId(),
      ownerInstanceId: this.ownerInstanceId,
      owner: input.owner,
      serviceName: selected.name,
      action: input.action,
      restoreAction: input.action === 'STOP' ? 'START' : 'STOP',
      initialState,
      initialStartMode,
      experimentId: null,
      autoRollbackAtUtc: null,
      phase: 'PREPARED',
      createdAtUtc: timestamp,
      updatedAtUtc: timestamp,
      heartbeatAtMs: this.now(),
      lastError: null,
      terminalVerification: null,
    };
    // Strict: no durable PREPARED means no POST and no PowerShell command.
    try { record = this.save(record, true); }
    catch (error) {
      this.volatile.delete(record.clientTransactionId);
      throw error;
    }

    try {
      const response = await adapter.apply(selected.name, input.action, {
        autoRollbackMs: Math.round(input.leaseMs),
        clientTransactionId: record.clientTransactionId,
        expectedInitialState: initialState,
        expectedInitialStartMode: initialStartMode,
      });
      if (!response?.success || !response.experimentId || !response.autoRollbackAtUtc) {
        throw new Error('SERVICE_CHANGE_OR_LEASE_NOT_CONFIRMED');
      }
      if (response.clientTransactionId && response.clientTransactionId !== record.clientTransactionId) {
        throw new Error('EXPERIMENT_LEASE_MISMATCH');
      }
      record = this.save({
        ...record,
        phase: 'APPLIED',
        experimentId: response.experimentId,
        autoRollbackAtUtc: response.autoRollbackAtUtc,
        updatedAtUtc: new Date(this.now()).toISOString(),
        heartbeatAtMs: this.now(),
      }, false);
      return { record, snapshot, service: selected, response, adoptedAfterUncertainApply: false };
    } catch (error) {
      return this.recoverUncertainApply(record, adapter, error);
    }
  }

  private async recoverUncertainApply(
    prepared: ServiceTransactionRecord,
    adapter: ServiceTransactionAdapter,
    primaryError: unknown
  ): Promise<StartedServiceTransaction> {
    let snapshot: ServicesCategorySnapshot;
    try { snapshot = await adapter.getServices(); }
    catch (verificationError) {
      this.save({ ...prepared, phase: 'UNVERIFIED', lastError: `${String(primaryError)} | ${String(verificationError)}` }, false);
      throw primaryError;
    }
    const lease = findLease(snapshot, prepared);
    const service = findNormalizedService(snapshot, prepared.serviceName);
    if (isLiveLease(lease) && lease && service) {
      const adopted = this.save({
        ...prepared,
        phase: 'APPLIED',
        experimentId: lease.experimentId,
        autoRollbackAtUtc: lease.autoRollbackAtUtc,
        initialState: lease.initialState || prepared.initialState,
        initialStartMode: lease.initialStartMode || prepared.initialStartMode,
        lastError: `Respuesta inicial incierta; lease adoptado desde agente: ${String(primaryError)}`,
        updatedAtUtc: new Date(this.now()).toISOString(),
      }, false);
      return { record: adopted, snapshot, service, response: null, adoptedAfterUncertainApply: true };
    }
    if (service && this.matchesBaseline(service, prepared) && !snapshot.activeExperiment) {
      this.save({
        ...prepared,
        phase: 'RESTORED',
        experimentId: lease?.experimentId ?? prepared.experimentId,
        autoRollbackAtUtc: lease?.autoRollbackAtUtc ?? prepared.autoRollbackAtUtc,
        terminalVerification: lease?.journalPhase === 'RESTORED' ? 'AGENT_JOURNAL_AND_CIM' : 'CIM_STATE_AND_START_MODE',
        lastError: String(primaryError),
        updatedAtUtc: new Date(this.now()).toISOString(),
      }, false);
      throw primaryError;
    }
    this.save({
      ...prepared,
      phase: 'UNVERIFIED',
      experimentId: lease?.experimentId ?? prepared.experimentId,
      autoRollbackAtUtc: lease?.autoRollbackAtUtc ?? prepared.autoRollbackAtUtc,
      lastError: `Resultado de APPLY y estado CIM no verificados: ${String(primaryError)}`,
      updatedAtUtc: new Date(this.now()).toISOString(),
    }, false);
    throw primaryError;
  }

  public async restore(
    target: ServiceTransactionRecord,
    adapter: ServiceTransactionAdapter,
    knownSnapshot?: ServicesCategorySnapshot
  ): Promise<RestoredServiceTransaction> {
    let record = this.get(target.clientTransactionId) ?? target;
    if (record.phase === 'RESTORED' && knownSnapshot) {
      const service = findNormalizedService(knownSnapshot, record.serviceName);
      if (service && this.matchesBaseline(service, record)) return { record, response: null, snapshot: knownSnapshot };
    }
    this.save({
      ...record,
      phase: 'RESTORING',
      updatedAtUtc: new Date(this.now()).toISOString(),
      heartbeatAtMs: this.now(),
    }, false);

    let response: AgentServiceExperimentResponse | null = null;
    let requestError: unknown = null;
    if (record.experimentId) {
      try {
        response = await adapter.apply(record.serviceName, record.restoreAction, {
          rollbackExperimentId: record.experimentId,
          clientTransactionId: record.syntheticClientTransactionId ? undefined : record.clientTransactionId,
        });
        if (!response?.success) requestError = new Error('ROLLBACK_NOT_CONFIRMED');
      } catch (error) { requestError = error; }
    } else {
      requestError = new Error('ROLLBACK_LEASE_ID_UNKNOWN: reconciliando journal del agente y CIM.');
    }

    let snapshot: ServicesCategorySnapshot;
    try { snapshot = await adapter.getServices(); }
    catch (error) {
      this.save({ ...record, phase: 'UNVERIFIED', lastError: `${String(requestError || '')} | ${String(error)}` }, false);
      throw requestError ?? error;
    }
    const service = findNormalizedService(snapshot, record.serviceName);
    const lease = findLease(snapshot, record);
    if (!record.experimentId && isLiveLease(lease) && lease) {
      record = this.save({
        ...record,
        phase: 'APPLIED',
        experimentId: lease.experimentId,
        autoRollbackAtUtc: lease.autoRollbackAtUtc,
        initialState: lease.initialState || record.initialState,
        initialStartMode: lease.initialStartMode || record.initialStartMode,
      }, false);
      return this.restore(record, adapter);
    }
    const activeForRecord = snapshot.activeExperiment && (
      snapshot.activeExperiment.experimentId === record.experimentId
      || snapshot.activeExperiment.clientTransactionId === record.clientTransactionId
    );
    if (service && this.matchesBaseline(service, record) && !activeForRecord) {
      const terminal = this.save({
        ...record,
        phase: 'RESTORED',
        experimentId: lease?.experimentId ?? record.experimentId,
        autoRollbackAtUtc: lease?.autoRollbackAtUtc ?? record.autoRollbackAtUtc,
        terminalVerification: response
          ? 'AGENT_LEASE_AND_CIM'
          : lease?.journalPhase === 'RESTORED'
            ? 'AGENT_JOURNAL_AND_CIM'
            : 'CIM_STATE_AND_START_MODE',
        lastError: requestError ? String(requestError) : record.lastError,
        updatedAtUtc: new Date(this.now()).toISOString(),
      }, false);
      return { record: terminal, response: response ?? lease?.rollbackResult ?? null, snapshot };
    }
    const error = new Error(`ROLLBACK_UNVERIFIED: ${String(requestError || 'CIM no confirma estado/StartMode inicial')}; el agente conserva/reintenta el lease.`);
    this.save({
      ...record,
      phase: 'UNVERIFIED',
      experimentId: lease?.experimentId ?? record.experimentId,
      autoRollbackAtUtc: lease?.autoRollbackAtUtc ?? record.autoRollbackAtUtc,
      lastError: error.message,
      updatedAtUtc: new Date(this.now()).toISOString(),
    }, false);
    throw error;
  }

  private matchesBaseline(service: NormalizedWindowsService, record: ServiceTransactionRecord): boolean {
    if (service.state.validity !== 'VALID' || !service.state.value) return false;
    const stateMatches = service.state.value.toLowerCase() === record.initialState.toLowerCase();
    const startModeMatches = record.initialStartMode === 'UNKNOWN'
      || (service.startMode.validity === 'VALID' && service.startMode.value === record.initialStartMode);
    return stateMatches && startModeMatches;
  }

  private save(record: ServiceTransactionRecord, strict: boolean): ServiceTransactionRecord {
    this.volatile.set(record.clientTransactionId, record);
    try {
      if (!this.storage) throw new Error('BROWSER_SERVICE_JOURNAL_UNAVAILABLE');
      const all = this.list();
      const next = [record, ...all.filter(item => item.clientTransactionId !== record.clientTransactionId)];
      const pending = next.filter(item => !isTerminal(item));
      const terminal = next.filter(item => isTerminal(item)).slice(0, Math.max(0, MAX_RECORDS - pending.length));
      this.storage.setItem(SERVICE_TRANSACTION_STORAGE_KEY, JSON.stringify([...pending, ...terminal]));
    } catch (error) {
      if (strict) throw new Error(`BROWSER_SERVICE_JOURNAL_WRITE_FAILED: ${String(error)}`);
      // The in-memory copy remains available to finish rollback during this page lifetime.
    }
    this.onChange?.(record);
    return record;
  }
}
