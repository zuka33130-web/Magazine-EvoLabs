// ============================================================================
// EVO LOCAL AGENT — WINDOWS SERVICES EXPERIMENT MANAGER
// Fixed-command, allowlisted, single-lease reversible service experiments.
// NO arbitrary shell execution. NO startup-type mutation. NO critical services.
// ============================================================================

import { execFile } from 'child_process';
import { randomUUID } from 'crypto';
import { join } from 'path';
import { promisify } from 'util';
import {
  SERVICE_JOURNAL_V2,
  ServiceJournalStore,
  appendRecordEvent,
  type ServiceJournalEvent,
  type ServiceJournalPhase,
  type ServiceJournalProtocol,
  type ServiceJournalRecord,
} from './serviceJournalStore.js';

const execFileAsync = promisify(execFile);

export type { ServiceJournalPhase } from './serviceJournalStore.js';
export type ServiceExperimentAction = 'STOP' | 'START';

export interface WindowsServiceSnapshot {
  name: string;
  displayName: string;
  state: string;
  startMode: string;
  processId: number | null;
  startName: string;
  workingSetMb: number | null;
  experimentAllowed: boolean;
}

export interface ServiceExperimentResult {
  success: boolean;
  action: ServiceExperimentAction;
  serviceName: string;
  before: WindowsServiceSnapshot | null;
  after: WindowsServiceSnapshot | null;
  timestamp: string;
  message: string;
  provenance?: 'AGENT_REPORTED' | 'SYSTEM_REPORTED';
  experimentId?: string;
  clientTransactionId?: string;
  autoRollbackAtUtc?: string | null;
  restoredBy?: 'USER' | 'AUTO_TIMER' | 'AGENT_SHUTDOWN' | 'AGENT_RECOVERY';
}

export interface ServiceExperimentOptions {
  /** Mandatory for a new mutation: bounded lease from 5 to 180 seconds. */
  autoRollbackMs?: number;
  rollbackExperimentId?: string;
  /** Durable correlation key written by the caller before issuing the mutation. */
  clientTransactionId?: string;
  /** Optional optimistic concurrency check against the browser's last CIM snapshot. */
  expectedInitialState?: string;
  expectedInitialStartMode?: string;
  /** Populated by the HTTP router from the validated request header, never by the body. */
  requestOrigin?: string;
}

export interface ServiceExperimentLeaseDescriptor {
  experimentId: string;
  clientTransactionId: string | null;
  serviceName: string;
  action: ServiceExperimentAction;
  restoreAction: ServiceExperimentAction;
  initialState: string;
  initialStartMode: string;
  journalPhase: ServiceJournalPhase;
  autoRollbackAtUtc: string;
  changeTimestamp: string | null;
  rollbackResult: ServiceExperimentResult | null;
  requestedState?: 'Running' | 'Stopped';
  requestedStartMode?: string;
  observedState?: string | null;
  observedStartMode?: string | null;
  restoredState?: string | null;
  restoredStartMode?: string | null;
  requestedAtUtc?: string;
  preparedAtUtc?: string | null;
  appliedAtUtc?: string | null;
  verifiedAtUtc?: string | null;
  restoreRequestedAtUtc?: string | null;
  restoredAtUtc?: string | null;
  rollbackVerifiedAtUtc?: string | null;
  completedAtUtc?: string | null;
  originalSnapshot?: WindowsServiceSnapshot | null;
  appliedSnapshot?: WindowsServiceSnapshot | null;
  restoredSnapshot?: WindowsServiceSnapshot | null;
  changeAttempts?: number;
  rollbackAttempts?: number;
  lastError?: string | null;
  history?: ServiceJournalEvent[];
}

interface ActiveLease {
  experimentId: string;
  timer: ReturnType<typeof setTimeout> | null;
}

export interface ServiceExperimentRuntime {
  platform?: NodeJS.Platform;
  now?: () => number;
  execute?: (script: string) => Promise<void>;
  schedule?: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
  cancel?: (timer: ReturnType<typeof setTimeout>) => void;
  createId?: () => string;
  /** Stable path; the envelope inside declares V1 or V2 so active V1 leases are found. */
  journalPath?: string | null;
}

const EXPERIMENT_ALLOWLIST: Record<string, { canonical: string; reason: string }> = {
  sysmain: { canonical: 'SysMain', reason: 'Experimento reversible de precarga. Detener no modifica el tipo de inicio.' },
  wsearch: { canonical: 'WSearch', reason: 'Experimento reversible del indexador. Detener no modifica el tipo de inicio.' },
  spooler: { canonical: 'Spooler', reason: 'Experimento reversible de impresión. La impresión queda interrumpida mientras dure.' },
  diagtrack: { canonical: 'DiagTrack', reason: 'Experimento reversible de telemetría de experiencias de usuario.' },
};

const MIN_LEASE_MS = 5_000;
const MAX_LEASE_MS = 180_000;
const CLIENT_TRANSACTION_ID_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;
const EXPERIMENT_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/;

export class WindowsServicesExperimentManager {
  private static readonly MAX_BUFFER = 4 * 1024 * 1024;
  private readonly platform: NodeJS.Platform;
  private readonly now: () => number;
  private readonly execute: (script: string) => Promise<void>;
  private readonly schedule: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
  private readonly cancel: (timer: ReturnType<typeof setTimeout>) => void;
  private readonly createId: () => string;
  private readonly journalPath: string | null;
  private readonly store: ServiceJournalStore | null;
  private records: ServiceJournalRecord[] = [];
  private loaded = false;
  private activeLease: ActiveLease | null = null;
  private recoveryFault: string | null = null;
  private operationQueue: Promise<unknown> = Promise.resolve();

  public constructor(runtime: ServiceExperimentRuntime = {}) {
    this.platform = runtime.platform ?? process.platform;
    this.now = runtime.now ?? Date.now;
    this.schedule = runtime.schedule ?? ((callback, delayMs) => setTimeout(callback, delayMs));
    this.cancel = runtime.cancel ?? ((timer) => clearTimeout(timer));
    this.createId = runtime.createId ?? randomUUID;
    // Keep the established filename: an upgrade must discover an in-flight V1
    // lease. The V2 envelope, not the filename, is the schema authority.
    this.journalPath = runtime.journalPath !== undefined
      ? runtime.journalPath
      : join(process.env.LOCALAPPDATA || process.cwd(), 'EvoLabs', 'agent', 'service-journal-v1.json');
    this.store = this.journalPath
      ? new ServiceJournalStore(this.journalPath, name => WindowsServicesExperimentManager.isExperimentAllowed(name))
      : null;
    this.execute = runtime.execute ?? (async (script: string) => {
      await execFileAsync(
        'powershell.exe',
        ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
        { windowsHide: true, timeout: 10_000, maxBuffer: WindowsServicesExperimentManager.MAX_BUFFER }
      );
    });
  }

  public static getAllowedExperimentServices(): string[] {
    return Object.values(EXPERIMENT_ALLOWLIST).map(item => item.canonical);
  }

  public static isExperimentAllowed(serviceName: string): boolean {
    return Boolean(EXPERIMENT_ALLOWLIST[String(serviceName || '').trim().toLowerCase()]);
  }

  public getJournalStatus(): { protocol: ServiceJournalProtocol; error: string | null } {
    return this.recoveryFault
      ? { protocol: 'UNVERIFIED', error: this.recoveryFault }
      : { protocol: SERVICE_JOURNAL_V2, error: null };
  }

  public getActiveExperiment(): ServiceExperimentLeaseDescriptor | null {
    const record = this.activeRecord();
    return record ? this.describeRecord(record) : null;
  }

  /** Complete durable history, newest first; terminal idempotency never silently expires. */
  public getExperimentJournal(): ServiceExperimentLeaseDescriptor[] {
    return [...this.records]
      .sort((a, b) => Date.parse(b.updatedAtUtc) - Date.parse(a.updatedAtUtc))
      .map(record => this.describeRecord(record));
  }

  private describeRecord(record: ServiceJournalRecord): ServiceExperimentLeaseDescriptor {
    return {
      experimentId: record.experimentId,
      clientTransactionId: record.clientTransactionId,
      serviceName: record.serviceName,
      action: record.action,
      restoreAction: record.restoreAction,
      initialState: record.initialState,
      initialStartMode: record.initialStartMode,
      journalPhase: record.phase,
      autoRollbackAtUtc: record.expiresAtUtc,
      changeTimestamp: record.appliedAtUtc,
      rollbackResult: record.phase === 'RESTORED' ? record.rollbackResult : null,
      requestedState: record.requestedState,
      requestedStartMode: record.requestedStartMode,
      observedState: record.observedState,
      observedStartMode: record.observedStartMode,
      restoredState: record.restoredState,
      restoredStartMode: record.restoredStartMode,
      requestedAtUtc: record.requestedAtUtc,
      preparedAtUtc: record.preparedAtUtc,
      appliedAtUtc: record.appliedAtUtc,
      verifiedAtUtc: record.verifiedAtUtc,
      restoreRequestedAtUtc: record.restoreRequestedAtUtc,
      restoredAtUtc: record.restoredAtUtc,
      rollbackVerifiedAtUtc: record.rollbackVerifiedAtUtc,
      completedAtUtc: record.completedAtUtc,
      originalSnapshot: record.originalSnapshot,
      appliedSnapshot: record.appliedSnapshot,
      restoredSnapshot: record.restoredSnapshot,
      changeAttempts: record.changeAttempts,
      rollbackAttempts: record.rollbackAttempts,
      lastError: record.lastError,
      history: record.history.map(event => ({ ...event })),
    };
  }

  /** Reconciles V1/V2 before the HTTP layer permits mutations. */
  public async recoverFromJournal(): Promise<void> {
    return this.serialize(() => this.exclusive(async () => {
      if (this.recoveryFault) return;
      try {
        this.loadFromDisk();
      } catch (error) {
        this.recoveryFault = String(error instanceof Error ? error.message : error);
        return;
      }
      const pending = this.records.find(record => record.phase !== 'RESTORED');
      if (!pending) return;
      if (!pending.clientTransactionId) {
        pending.phase = 'UNVERIFIED';
        pending.lastError = `JOURNAL_WITHOUT_CLIENT_TRANSACTION_ID (${pending.serviceName}/${pending.experimentId}): reconciliación automática rechazada; revisión manual requerida.`;
        appendRecordEvent(pending, 'RECOVERY_BLOCKED_ORPHAN', this.timestamp(), pending.lastError);
        this.recoveryFault = pending.lastError;
        try { this.persist(); }
        catch (error) { this.recoveryFault = `${pending.lastError} | ${String(error)}`; }
        return;
      }
      this.activeLease = { experimentId: pending.experimentId, timer: null };
      appendRecordEvent(pending, 'AGENT_RECOVERY_STARTED', this.timestamp(), 'Lease pendiente adoptado tras reinicio; se exige verificación CIM.');
      try { this.persist(); } catch { /* restore still has priority; disk already holds a recoverable phase */ }
      try {
        await this.restoreLease(pending.experimentId, 'AGENT_RECOVERY');
      } catch (error) {
        this.markActiveUnverified(String(error));
        this.scheduleRetry(pending.experimentId, 10_000);
      }
    }));
  }

  private activeRecord(): ServiceJournalRecord | null {
    if (!this.activeLease) return null;
    return this.records.find(record => record.experimentId === this.activeLease?.experimentId) ?? null;
  }

  private timestamp(): string {
    return new Date(this.now()).toISOString();
  }

  private loadFromDisk(): void {
    if (!this.store) { this.loaded = true; return; }
    const loaded = this.store.read();
    this.records = loaded.records;
    this.loaded = true;
    if (loaded.migrated) this.store.write(this.records);
  }

  private async exclusive<T>(operation: () => Promise<T>): Promise<T> {
    if (!this.store) return operation();
    return this.store.exclusive(operation);
  }

  private serialize<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.operationQueue.then(operation, operation);
    this.operationQueue = next.catch(() => undefined);
    return next;
  }

  private persist(): void {
    if (this.store) this.store.write(this.records);
  }

  private event(
    record: ServiceJournalRecord,
    type: string,
    detail: string,
    observed?: Pick<WindowsServiceSnapshot, 'state' | 'startMode'> | null,
    durable = true
  ): void {
    appendRecordEvent(record, type, this.timestamp(), detail, observed);
    if (durable) this.persist();
  }

  private markActiveUnverified(error: string): void {
    const record = this.activeRecord();
    if (!record) return;
    record.phase = 'UNVERIFIED';
    record.lastError = error;
    try { this.event(record, 'LEASE_UNVERIFIED', error); }
    catch { /* in-memory UNVERIFIED and retry remain even if disk is temporarily unavailable */ }
  }

  private scheduleRetry(experimentId: string, delayMs: number): void {
    const active = this.activeLease;
    if (!active || active.experimentId !== experimentId) return;
    if (active.timer) this.cancel(active.timer);
    active.timer = this.schedule(() => { void this.autoRollback(experimentId); }, Math.max(0, delayMs));
  }

  public async listServices(): Promise<WindowsServiceSnapshot[]> {
    if (this.platform !== 'win32') {
      throw new Error('PLATFORM_NOT_SUPPORTED: La auditoría de servicios requiere Windows nativo.');
    }
    const script = [
      '[Console]::OutputEncoding=[System.Text.Encoding]::UTF8',
      "$ErrorActionPreference='Stop'",
      '$items = @(Get-CimInstance Win32_Service | ForEach-Object {',
      '  $proc = $null',
      '  if ($_.ProcessId -gt 0) { $proc = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }',
      "  [PSCustomObject]@{ Name=$_.Name; DisplayName=$_.DisplayName; State=$_.State; StartMode=$_.StartMode; ProcessId=if($null -eq $_.ProcessId){$null}else{[int]$_.ProcessId}; StartName=$_.StartName; WorkingSetMb=if($proc){[math]::Round($proc.WorkingSet64/1MB,1)}else{$null} }",
      '})',
      'ConvertTo-Json -InputObject $items -Depth 3 -Compress',
    ].join('\n');
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
      { windowsHide: true, timeout: 10_000, maxBuffer: WindowsServicesExperimentManager.MAX_BUFFER }
    );
    const trimmed = String(stdout || '').trim();
    if (!trimmed) throw new Error('SERVICES_EMPTY_RESPONSE');
    const parsed = JSON.parse(trimmed.replace(/^\uFEFF/, ''));
    const items: any[] = Array.isArray(parsed) ? parsed : [parsed];
    return items.filter(item => item && typeof item.Name === 'string' && item.Name).map(item => ({
      name: String(item.Name).slice(0, 128),
      displayName: String(item.DisplayName || item.Name).slice(0, 256),
      state: String(item.State || 'UNKNOWN'),
      startMode: String(item.StartMode || 'UNKNOWN'),
      processId: Number.isInteger(item.ProcessId) && item.ProcessId >= 0 ? item.ProcessId : null,
      startName: String(item.StartName || 'UNKNOWN'),
      workingSetMb: typeof item.WorkingSetMb === 'number' && Number.isFinite(item.WorkingSetMb) && item.WorkingSetMb >= 0 ? item.WorkingSetMb : null,
      experimentAllowed: WindowsServicesExperimentManager.isExperimentAllowed(String(item.Name)),
    }));
  }

  public async applyExperiment(
    serviceName: string,
    action: ServiceExperimentAction,
    options: ServiceExperimentOptions = {}
  ): Promise<ServiceExperimentResult> {
    return this.serialize(() => this.exclusive(async () => {
      if (this.recoveryFault) throw new Error(`SERVICE_JOURNAL_RECOVERY_BLOCKED: ${this.recoveryFault}`);
      if (!this.loaded || this.store) {
        try { this.loadFromDisk(); }
        catch (error) {
          this.recoveryFault = String(error instanceof Error ? error.message : error);
          throw new Error(`SERVICE_JOURNAL_RECOVERY_BLOCKED: ${this.recoveryFault}`);
        }
      }
      return this.applySerialized(serviceName, action, options);
    }));
  }

  private async applySerialized(
    serviceName: string,
    action: ServiceExperimentAction,
    options: ServiceExperimentOptions
  ): Promise<ServiceExperimentResult> {
    if (this.platform !== 'win32') throw new Error('PLATFORM_NOT_SUPPORTED: Los experimentos reales requieren Windows nativo.');
    if (action !== 'STOP' && action !== 'START') throw new Error('INVALID_ACTION: Sólo se admite STOP o START.');
    const allowed = EXPERIMENT_ALLOWLIST[String(serviceName || '').trim().toLowerCase()];
    if (!allowed) throw new Error('SERVICE_NOT_ALLOWLISTED: EVO bloqueó el cambio; el servicio no está en la allowlist.');
    const canonical = allowed.canonical;
    const clientTransactionId = options.clientTransactionId?.trim();
    if (clientTransactionId && !CLIENT_TRANSACTION_ID_PATTERN.test(clientTransactionId)) {
      throw new Error('INVALID_CLIENT_TRANSACTION_ID');
    }
    if (options.rollbackExperimentId !== undefined && !EXPERIMENT_ID_PATTERN.test(options.rollbackExperimentId)) {
      throw new Error('INVALID_EXPERIMENT_ID');
    }
    this.synchronizeDiskLease(options);

    if (options.rollbackExperimentId !== undefined) {
      const record = this.records.find(item => item.experimentId === options.rollbackExperimentId);
      if (!record) throw new Error('EXPERIMENT_LEASE_NOT_FOUND');
      if (
        record.serviceName !== canonical || record.restoreAction !== action
        || (clientTransactionId && record.clientTransactionId !== clientTransactionId)
      ) throw new Error('EXPERIMENT_LEASE_MISMATCH');
      if (record.phase === 'RESTORED' && record.rollbackResult?.success) {
        return { ...record.rollbackResult, message: `${canonical} ya había sido restaurado; State y StartMode verificados previamente por CIM.` };
      }
      if (this.activeLease?.experimentId !== record.experimentId) throw new Error('EXPERIMENT_LEASE_NOT_FOUND');
      return this.restoreLease(record.experimentId, 'USER');
    }

    if (!clientTransactionId) throw new Error('CLIENT_TRANSACTION_ID_REQUIRED: registrá la intención antes de mutar un servicio.');
    if (options.autoRollbackMs === undefined || !Number.isFinite(options.autoRollbackMs)
      || options.autoRollbackMs < MIN_LEASE_MS || options.autoRollbackMs > MAX_LEASE_MS) {
      throw new Error(`INVALID_ROLLBACK_WINDOW: autoRollbackMs obligatorio entre ${MIN_LEASE_MS} y ${MAX_LEASE_MS}.`);
    }

    const previousByTransaction = this.records.find(item => item.clientTransactionId === clientTransactionId);
    if (previousByTransaction) {
      if (previousByTransaction.serviceName !== canonical || previousByTransaction.action !== action) {
        throw new Error('EXPERIMENT_TRANSACTION_ID_REUSED');
      }
      if (previousByTransaction.phase === 'RESTORED') {
        throw new Error('EXPERIMENT_ALREADY_RESTORED: la transacción ya terminó; generá un clientTransactionId nuevo.');
      }
      if (this.activeLease?.experimentId === previousByTransaction.experimentId
        && previousByTransaction.phase === 'ACTIVE' && previousByTransaction.changeResult?.success) {
        return {
          ...previousByTransaction.changeResult,
          clientTransactionId,
          autoRollbackAtUtc: previousByTransaction.expiresAtUtc,
        };
      }
      throw new Error('EXPERIMENT_TRANSACTION_UNVERIFIED: reconciliá/restaurá el lease antes de reintentar.');
    }
    if (this.activeLease) throw new Error('EXPERIMENT_ALREADY_ACTIVE: restaurá el experimento vigente antes de iniciar otro.');

    const before = await this.findService(canonical);
    if (!before) throw new Error('SERVICE_NOT_FOUND');
    if (!/^(running|stopped)$/i.test(before.state)) throw new Error(`SERVICE_TRANSITIONAL_STATE: ${before.state}`);
    if (!/^(Auto|Manual|Disabled)$/i.test(before.startMode)) {
      throw new Error(`SERVICE_START_MODE_UNKNOWN: no se muta sin baseline CIM verificable (${before.startMode}).`);
    }
    if (action === 'START' && /^disabled$/i.test(before.startMode)) {
      throw new Error('SERVICE_START_MODE_DISABLED: EVO no modifica StartupType; habilitalo manualmente fuera del experimento si corresponde.');
    }
    const expectedInitial = action === 'STOP' ? 'running' : 'stopped';
    if (before.state.toLowerCase() !== expectedInitial) throw new Error('SERVICE_ALREADY_IN_TARGET_STATE');
    if (options.expectedInitialState && options.expectedInitialState.toLowerCase() !== before.state.toLowerCase()) {
      throw new Error(`SERVICE_INITIAL_STATE_CHANGED: UI=${options.expectedInitialState}; CIM=${before.state}.`);
    }
    if (options.expectedInitialStartMode && options.expectedInitialStartMode.toLowerCase() !== before.startMode.toLowerCase()) {
      throw new Error(`SERVICE_INITIAL_START_MODE_CHANGED: UI=${options.expectedInitialStartMode}; CIM=${before.startMode}.`);
    }

    const experimentId = this.createId();
    if (!EXPERIMENT_ID_PATTERN.test(experimentId) || this.records.some(item => item.experimentId === experimentId)) {
      throw new Error('EXPERIMENT_ID_COLLISION');
    }
    const requestedAtMs = this.now();
    const expiresAtMs = requestedAtMs + Math.round(options.autoRollbackMs);
    const requestedAtUtc = new Date(requestedAtMs).toISOString();
    const restoreAction: ServiceExperimentAction = action === 'STOP' ? 'START' : 'STOP';
    const record: ServiceJournalRecord = {
      schemaVersion: SERVICE_JOURNAL_V2,
      experimentId,
      clientTransactionId,
      serviceName: canonical,
      action,
      restoreAction,
      requestedState: action === 'STOP' ? 'Stopped' : 'Running',
      requestedStartMode: before.startMode,
      initialState: before.state,
      initialStartMode: before.startMode,
      originalSnapshot: { ...before },
      appliedSnapshot: null,
      restoredSnapshot: null,
      observedState: before.state,
      observedStartMode: before.startMode,
      restoredState: null,
      restoredStartMode: null,
      requestedAtUtc,
      preparedAtUtc: requestedAtUtc,
      appliedAtUtc: null,
      verifiedAtUtc: null,
      expiresAtUtc: new Date(expiresAtMs).toISOString(),
      restoreRequestedAtUtc: null,
      restoredAtUtc: null,
      rollbackVerifiedAtUtc: null,
      completedAtUtc: null,
      changeAttempts: 0,
      rollbackAttempts: 0,
      expiresAtMs,
      phase: 'PREPARED',
      changeResult: null,
      rollbackResult: null,
      lastError: null,
      updatedAtUtc: requestedAtUtc,
      history: [],
    };
    appendRecordEvent(record, 'EXPERIMENT_REQUESTED', requestedAtUtc, `${canonical}: ${action} solicitado; lease ${options.autoRollbackMs} ms; origen ${options.requestOrigin || 'LOCAL_CLI'}.`, before);
    appendRecordEvent(record, 'PREPARED_DURABLE_BASELINE', requestedAtUtc, 'Snapshot original State/StartMode capturado por CIM antes de PowerShell.', before);
    this.records.unshift(record);
    this.activeLease = { experimentId, timer: null };
    try {
      // Durable intent + original snapshot MUST reach disk before PowerShell.
      this.persist();
    } catch (error) {
      this.activeLease = null;
      this.recoveryFault = String(error instanceof Error ? error.message : error);
      throw error;
    }
    this.scheduleRetry(experimentId, expiresAtMs - this.now());

    try {
      const changed = await this.changeAndVerify(record, before);
      return { ...changed, clientTransactionId, autoRollbackAtUtc: record.expiresAtUtc };
    } catch (error) {
      this.markActiveUnverified(String(error));
      try {
        await this.restoreLease(experimentId, 'AUTO_TIMER');
      } catch (rollbackError) {
        throw new Error(`${String(error)} | IMMEDIATE_ROLLBACK_FAILED: ${String(rollbackError)}`);
      }
      throw error;
    }
  }

  /** Reconciles the in-memory owner with the authoritative record read under lock. */
  private synchronizeDiskLease(options: ServiceExperimentOptions): void {
    const pending = this.records.find(record => record.phase !== 'RESTORED');
    if (this.activeLease && (!pending || pending.experimentId !== this.activeLease.experimentId)) {
      if (this.activeLease.timer) this.cancel(this.activeLease.timer);
      this.activeLease = null;
    }
    if (!pending || this.activeLease?.experimentId === pending.experimentId) return;
    if (!pending.clientTransactionId) {
      throw new Error(`SERVICE_JOURNAL_RECOVERY_BLOCKED: JOURNAL_WITHOUT_CLIENT_TRANSACTION_ID (${pending.experimentId})`);
    }
    const ownsRequest = options.rollbackExperimentId === pending.experimentId
      || (Boolean(options.clientTransactionId) && options.clientTransactionId === pending.clientTransactionId);
    if (!ownsRequest) {
      throw new Error(`EXPERIMENT_ALREADY_ACTIVE: lease ${pending.experimentId} (${pending.serviceName}) registrado en disco.`);
    }
    this.activeLease = { experimentId: pending.experimentId, timer: null };
    this.scheduleRetry(pending.experimentId, Math.max(0, pending.expiresAtMs - this.now()));
  }

  private async restoreLease(
    experimentId: string,
    restoredBy: NonNullable<ServiceExperimentResult['restoredBy']>
  ): Promise<ServiceExperimentResult> {
    const record = this.activeRecord();
    if (!record) throw new Error('EXPERIMENT_LEASE_NOT_FOUND');
    if (record.phase === 'RESTORED' && record.rollbackResult?.success) {
      if (this.activeLease?.timer) this.cancel(this.activeLease.timer);
      this.activeLease = null;
      return record.rollbackResult;
    }
    if (this.activeLease?.timer) this.cancel(this.activeLease.timer);
    if (this.activeLease) this.activeLease.timer = null;
    record.phase = 'ROLLBACK_REQUESTED';
    record.restoreRequestedAtUtc ??= this.timestamp();
    try { this.event(record, 'RESTORE_REQUESTED', `Restauración solicitada por ${restoredBy}.`); }
    catch { /* PREPARED/ACTIVE/UNVERIFIED on disk is equally recoverable */ }

    try {
      const before = await this.findService(record.serviceName);
      if (!before) throw new Error('SERVICE_NOT_FOUND');
      record.observedState = before.state;
      record.observedStartMode = before.startMode;
      this.event(record, 'RESTORE_BASELINE_OBSERVED', 'Lectura CIM previa a restaurar.', before);
      if (before.startMode.toLowerCase() !== record.initialStartMode.toLowerCase()) {
        throw new Error(`SERVICE_START_MODE_CHANGED_UNEXPECTEDLY: inicial=${record.initialStartMode}; actual=${before.startMode}.`);
      }
      let result: ServiceExperimentResult;
      if (before.state.toLowerCase() === record.initialState.toLowerCase()) {
        const atUtc = this.timestamp();
        result = {
          success: true,
          action: record.restoreAction,
          serviceName: record.serviceName,
          before,
          after: before,
          timestamp: atUtc,
          provenance: 'AGENT_REPORTED',
          experimentId,
          clientTransactionId: record.clientTransactionId || undefined,
          autoRollbackAtUtc: null,
          restoredBy,
          message: `${record.serviceName} ya se encontraba en ${before.state}; State y StartMode originales verificados por CIM (${restoredBy}).`,
        };
        this.event(record, 'RESTORE_COMMAND_SKIPPED_IDEMPOTENT', 'CIM ya confirmó el estado original; no se ejecutó otro comando.', before);
      } else {
        if (!/^(running|stopped)$/i.test(before.state)) throw new Error(`SERVICE_TRANSITIONAL_STATE: ${before.state}`);
        record.rollbackAttempts += 1;
        this.event(record, 'RESTORE_COMMAND_STARTED', `${record.restoreAction} allowlisted; intento ${record.rollbackAttempts}.`, before);
        await this.execute(this.commandScript(record.serviceName, record.restoreAction));
        this.event(record, 'RESTORE_COMMAND_RETURNED', 'PowerShell terminó; todavía no implica restauración verificada.');
        const after = await this.findService(record.serviceName);
        record.observedState = after?.state ?? null;
        record.observedStartMode = after?.startMode ?? null;
        this.event(record, 'RESTORE_CIM_OBSERVED', 'Resultado CIM posterior al comando.', after, false);
        if (!after || after.state.toLowerCase() !== record.initialState.toLowerCase()) {
          throw new Error(`SERVICE_STATE_VERIFICATION_FAILED: se esperaba ${record.initialState}, CIM reportó ${after?.state || 'UNKNOWN'}.`);
        }
        if (after.startMode.toLowerCase() !== record.initialStartMode.toLowerCase()) {
          throw new Error('SERVICE_START_MODE_CHANGED_UNEXPECTEDLY');
        }
        result = {
          success: true,
          action: record.restoreAction,
          serviceName: record.serviceName,
          before,
          after,
          timestamp: this.timestamp(),
          provenance: 'AGENT_REPORTED',
          experimentId,
          clientTransactionId: record.clientTransactionId || undefined,
          autoRollbackAtUtc: null,
          restoredBy,
          message: `${record.serviceName} restaurado a ${after.state}; State y StartMode originales verificados por CIM (${restoredBy}).`,
        };
      }
      const verifiedAtUtc = this.timestamp();
      record.restoredSnapshot = result.after ? { ...result.after } : null;
      record.restoredState = result.after?.state ?? null;
      record.restoredStartMode = result.after?.startMode ?? null;
      record.restoredAtUtc = verifiedAtUtc;
      record.rollbackVerifiedAtUtc = verifiedAtUtc;
      record.completedAtUtc = verifiedAtUtc;
      record.rollbackResult = result;
      record.phase = 'RESTORED';
      record.lastError = null;
      // Terminal evidence is durable before releasing the in-memory lease.
      this.event(record, 'RESTORE_VERIFIED', result.message, result.after);
      this.activeLease = null;
      return result;
    } catch (error) {
      this.markActiveUnverified(String(error));
      this.scheduleRetry(experimentId, Math.min(10_000, Math.max(MIN_LEASE_MS, record.expiresAtMs - this.now())));
      throw error;
    }
  }

  private async changeAndVerify(
    record: ServiceJournalRecord,
    before: WindowsServiceSnapshot
  ): Promise<ServiceExperimentResult> {
    record.changeAttempts += 1;
    this.event(record, 'CHANGE_COMMAND_STARTED', `${record.action} allowlisted; intento ${record.changeAttempts}.`, before);
    await this.execute(this.commandScript(record.serviceName, record.action));
    this.event(record, 'CHANGE_COMMAND_RETURNED', 'PowerShell terminó; todavía no implica cambio verificado.');
    const after = await this.findService(record.serviceName);
    record.observedState = after?.state ?? null;
    record.observedStartMode = after?.startMode ?? null;
    this.event(record, 'CHANGE_CIM_OBSERVED', 'Lectura CIM posterior al comando.', after, false);
    const expected = record.requestedState.toLowerCase();
    if (!after || after.state.toLowerCase() !== expected) {
      record.appliedSnapshot = after ? { ...after } : null;
      record.changeResult = this.failedResult(record, before, after, `CIM reportó ${after?.state || 'UNKNOWN'}; se esperaba ${record.requestedState}.`);
      throw new Error(`SERVICE_STATE_VERIFICATION_FAILED: se esperaba ${record.requestedState}, CIM reportó ${after?.state || 'UNKNOWN'}.`);
    }
    if (after.startMode.toLowerCase() !== record.initialStartMode.toLowerCase()) {
      record.appliedSnapshot = { ...after };
      record.changeResult = this.failedResult(record, before, after, 'StartMode cambió inesperadamente.');
      throw new Error('SERVICE_START_MODE_CHANGED_UNEXPECTEDLY');
    }
    const verifiedAtUtc = this.timestamp();
    const result: ServiceExperimentResult = {
      success: true,
      action: record.action,
      serviceName: record.serviceName,
      before,
      after,
      timestamp: verifiedAtUtc,
      provenance: 'AGENT_REPORTED',
      experimentId: record.experimentId,
      clientTransactionId: record.clientTransactionId || undefined,
      autoRollbackAtUtc: null,
      message: `${record.serviceName} cambiado temporalmente a ${after.state}; State y StartMode verificados por CIM; StartupType no fue modificado.`,
    };
    record.appliedSnapshot = { ...after };
    record.appliedAtUtc = verifiedAtUtc;
    record.verifiedAtUtc = verifiedAtUtc;
    record.changeResult = result;
    record.phase = 'ACTIVE';
    this.event(record, 'CHANGE_VERIFIED', result.message, after);
    return result;
  }

  private failedResult(
    record: ServiceJournalRecord,
    before: WindowsServiceSnapshot | null,
    after: WindowsServiceSnapshot | null,
    message: string
  ): ServiceExperimentResult {
    return {
      success: false,
      action: record.action,
      serviceName: record.serviceName,
      before,
      after,
      timestamp: this.timestamp(),
      provenance: 'AGENT_REPORTED',
      experimentId: record.experimentId,
      clientTransactionId: record.clientTransactionId || undefined,
      autoRollbackAtUtc: record.expiresAtUtc,
      message,
    };
  }

  private commandScript(canonical: string, action: ServiceExperimentAction): string {
    // canonical comes exclusively from EXPERIMENT_ALLOWLIST, never from request text.
    const command = action === 'STOP'
      ? `Stop-Service -Name '${canonical}' -ErrorAction Stop`
      : `Start-Service -Name '${canonical}' -ErrorAction Stop`;
    return `[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; $ErrorActionPreference='Stop'; ${command}; Start-Sleep -Milliseconds 350`;
  }

  private async autoRollback(experimentId: string): Promise<void> {
    await this.serialize(() => this.exclusive(async () => {
      if (this.store) {
        try {
          const disk = this.store.read();
          this.records = disk.records;
          if (disk.migrated) this.persist();
        } catch (error) {
          this.recoveryFault = String(error instanceof Error ? error.message : error);
          return;
        }
      }
      if (this.activeLease?.experimentId !== experimentId) return;
      try { await this.restoreLease(experimentId, 'AUTO_TIMER'); }
      catch { /* restoreLease persisted UNVERIFIED and scheduled a bounded retry */ }
    }));
  }

  public async restoreActiveExperiment(reason: 'AGENT_SHUTDOWN' = 'AGENT_SHUTDOWN'): Promise<ServiceExperimentResult | null> {
    return this.serialize(() => this.exclusive(async () => {
      if (this.store) {
        const disk = this.store.read();
        this.records = disk.records;
        if (disk.migrated) this.persist();
      }
      if (this.activeLease && this.activeRecord()?.phase === 'RESTORED') {
        if (this.activeLease.timer) this.cancel(this.activeLease.timer);
        this.activeLease = null;
      }
      if (!this.activeLease) {
        const stranded = this.records.find(record => record.phase !== 'RESTORED' && record.clientTransactionId);
        if (stranded) this.activeLease = { experimentId: stranded.experimentId, timer: null };
      }
      if (!this.activeLease) return null;
      return this.restoreLease(this.activeLease.experimentId, reason);
    }));
  }

  private async findService(canonical: string): Promise<WindowsServiceSnapshot | null> {
    return (await this.listServices()).find(service => service.name.toLowerCase() === canonical.toLowerCase()) ?? null;
  }
}
