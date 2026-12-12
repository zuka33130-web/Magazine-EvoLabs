// ============================================================================
// EVO LOCAL AGENT — WINDOWS SERVICES EXPERIMENT MANAGER
// Fixed-command, allowlisted, single-lease reversible service experiments.
// NO arbitrary shell execution. NO startup-type mutation. NO critical services.
// ============================================================================

import { execFile } from 'child_process';
import { randomUUID } from 'crypto';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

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
  experimentId?: string;
  autoRollbackAtUtc?: string | null;
  restoredBy?: 'USER' | 'AUTO_TIMER' | 'AGENT_SHUTDOWN';
}

export interface ServiceExperimentOptions {
  autoRollbackMs?: number;
  rollbackExperimentId?: string;
}

interface ActiveLease {
  experimentId: string;
  serviceName: string;
  restoreAction: ServiceExperimentAction;
  initialState: string;
  initialStartMode: string;
  expiresAtMs: number;
  timer: ReturnType<typeof setTimeout>;
}

interface CompletedLease {
  serviceName: string;
  result: ServiceExperimentResult;
  expiresAtMs: number;
}

export interface ServiceExperimentRuntime {
  platform?: NodeJS.Platform;
  now?: () => number;
  execute?: (script: string) => Promise<void>;
  schedule?: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
  cancel?: (timer: ReturnType<typeof setTimeout>) => void;
  createId?: () => string;
}

const EXPERIMENT_ALLOWLIST: Record<string, { canonical: string; reason: string }> = {
  sysmain: { canonical: 'SysMain', reason: 'Experimento reversible de precarga. Detener no modifica el tipo de inicio.' },
  wsearch: { canonical: 'WSearch', reason: 'Experimento reversible del indexador. Detener no modifica el tipo de inicio.' },
  spooler: { canonical: 'Spooler', reason: 'Experimento reversible de impresión. La impresión queda interrumpida mientras dure.' },
  diagtrack: { canonical: 'DiagTrack', reason: 'Experimento reversible de telemetría de experiencias de usuario.' },
};

const MIN_LEASE_MS = 5_000;
const MAX_LEASE_MS = 180_000;
const COMPLETED_LEASE_RETENTION_MS = 15 * 60_000;

export class WindowsServicesExperimentManager {
  private static readonly MAX_BUFFER = 4 * 1024 * 1024;
  private readonly platform: NodeJS.Platform;
  private readonly now: () => number;
  private readonly execute: (script: string) => Promise<void>;
  private readonly schedule: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
  private readonly cancel: (timer: ReturnType<typeof setTimeout>) => void;
  private readonly createId: () => string;
  private activeLease: ActiveLease | null = null;
  private readonly completedLeases = new Map<string, CompletedLease>();
  private operationQueue: Promise<unknown> = Promise.resolve();

  public constructor(runtime: ServiceExperimentRuntime = {}) {
    this.platform = runtime.platform ?? process.platform;
    this.now = runtime.now ?? Date.now;
    this.schedule = runtime.schedule ?? ((callback, delayMs) => setTimeout(callback, delayMs));
    this.cancel = runtime.cancel ?? ((timer) => clearTimeout(timer));
    this.createId = runtime.createId ?? randomUUID;
    this.execute = runtime.execute ?? (async (script: string) => {
      await execFileAsync(
        'powershell.exe',
        ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
        { windowsHide: true, timeout: 10_000, maxBuffer: WindowsServicesExperimentManager.MAX_BUFFER }
      );
    });
  }

  public static getAllowedExperimentServices(): string[] {
    return Object.values(EXPERIMENT_ALLOWLIST).map((item) => item.canonical);
  }

  public static isExperimentAllowed(serviceName: string): boolean {
    return Boolean(EXPERIMENT_ALLOWLIST[String(serviceName || '').trim().toLowerCase()]);
  }

  public getActiveExperiment() {
    if (!this.activeLease) return null;
    return {
      experimentId: this.activeLease.experimentId,
      serviceName: this.activeLease.serviceName,
      restoreAction: this.activeLease.restoreAction,
      initialState: this.activeLease.initialState,
      initialStartMode: this.activeLease.initialStartMode,
      autoRollbackAtUtc: new Date(this.activeLease.expiresAtMs).toISOString(),
    };
  }

  private serialize<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.operationQueue.then(operation, operation);
    this.operationQueue = next.catch(() => undefined);
    return next;
  }

  public async listServices(): Promise<WindowsServiceSnapshot[]> {
    if (this.platform !== 'win32') {
      throw new Error('PLATFORM_NOT_SUPPORTED: La auditoría de servicios requiere Windows nativo.');
    }
    const script = [
      "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8",
      "$ErrorActionPreference='Stop'",
      "$items = @(Get-CimInstance Win32_Service | ForEach-Object {",
      "  $proc = $null",
      "  if ($_.ProcessId -gt 0) { $proc = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }",
      "  [PSCustomObject]@{ Name=$_.Name; DisplayName=$_.DisplayName; State=$_.State; StartMode=$_.StartMode; ProcessId=if($null -eq $_.ProcessId){$null}else{[int]$_.ProcessId}; StartName=$_.StartName; WorkingSetMb=if($proc){[math]::Round($proc.WorkingSet64/1MB,1)}elseif($_.State -eq 'Stopped'){0}else{$null} }",
      "})",
      "ConvertTo-Json -InputObject $items -Depth 3 -Compress",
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
    return items.filter(item => item && typeof item.Name === 'string' && item.Name).map((item) => ({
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
    return this.serialize(() => this.applySerialized(serviceName, action, options));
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

    if (options.rollbackExperimentId !== undefined) {
      if (this.activeLease) {
        const lease = this.activeLease;
        if (lease.experimentId !== options.rollbackExperimentId || lease.serviceName !== canonical || lease.restoreAction !== action) {
          throw new Error('EXPERIMENT_LEASE_MISMATCH');
        }
        this.cancel(lease.timer);
        try {
          const result = await this.changeAndVerify(canonical, action, 'USER', lease.experimentId);
          this.activeLease = null;
          this.rememberCompleted(lease.experimentId, canonical, result);
          return result;
        } catch (error) {
          const remaining = Math.max(MIN_LEASE_MS, lease.expiresAtMs - this.now());
          lease.timer = this.schedule(() => { void this.autoRollback(lease.experimentId); }, remaining);
          throw error;
        }
      }
      const completed = this.completedLeases.get(options.rollbackExperimentId);
      if (completed && completed.expiresAtMs >= this.now() && completed.serviceName === canonical && completed.result.action === action) {
        return { ...completed.result, message: `${canonical} ya había sido restaurado automáticamente; estado verificado por CIM.` };
      }
      throw new Error('EXPERIMENT_LEASE_NOT_FOUND');
    }

    if (this.activeLease) throw new Error('EXPERIMENT_ALREADY_ACTIVE: restaurá el experimento vigente antes de iniciar otro.');
    if (options.autoRollbackMs !== undefined && (!Number.isFinite(options.autoRollbackMs) || options.autoRollbackMs < MIN_LEASE_MS || options.autoRollbackMs > MAX_LEASE_MS)) {
      throw new Error(`INVALID_ROLLBACK_WINDOW: autoRollbackMs debe estar entre ${MIN_LEASE_MS} y ${MAX_LEASE_MS}.`);
    }

    const before = await this.findService(canonical);
    if (!before) throw new Error('SERVICE_NOT_FOUND');
    if (!/^(running|stopped)$/i.test(before.state)) throw new Error(`SERVICE_TRANSITIONAL_STATE: ${before.state}`);
    const expectedInitial = action === 'STOP' ? 'running' : 'stopped';
    if (before.state.toLowerCase() !== expectedInitial) throw new Error('SERVICE_ALREADY_IN_TARGET_STATE');

    const experimentId = this.createId();
    let changed: ServiceExperimentResult;
    try {
      changed = await this.changeAndVerify(canonical, action, undefined, experimentId, before);
    } catch (error) {
      // The fixed command may have succeeded even if the follow-up CIM read failed.
      // Best-effort immediate restoration happens before any error reaches the browser.
      try {
        await this.changeAndVerify(canonical, action === 'STOP' ? 'START' : 'STOP', 'AUTO_TIMER', experimentId);
      } catch (rollbackError) {
        throw new Error(`${String(error)} | IMMEDIATE_ROLLBACK_FAILED: ${String(rollbackError)}`);
      }
      throw error;
    }
    if (options.autoRollbackMs !== undefined) {
      const restoreAction: ServiceExperimentAction = action === 'STOP' ? 'START' : 'STOP';
      const expiresAtMs = this.now() + Math.round(options.autoRollbackMs);
      const lease = { experimentId, serviceName: canonical, restoreAction, initialState: before.state, initialStartMode: before.startMode, expiresAtMs } as ActiveLease;
      lease.timer = this.schedule(() => { void this.autoRollback(experimentId); }, expiresAtMs - this.now());
      this.activeLease = lease;
      return { ...changed, autoRollbackAtUtc: new Date(expiresAtMs).toISOString() };
    }
    return changed;
  }

  private async autoRollback(experimentId: string): Promise<void> {
    await this.serialize(async () => {
      const lease = this.activeLease;
      if (!lease || lease.experimentId !== experimentId) return;
      try {
        const result = await this.changeAndVerify(lease.serviceName, lease.restoreAction, 'AUTO_TIMER', experimentId);
        this.activeLease = null;
        this.rememberCompleted(experimentId, lease.serviceName, result);
      } catch {
        const retryMs = Math.min(10_000, MAX_LEASE_MS);
        lease.timer = this.schedule(() => { void this.autoRollback(experimentId); }, retryMs);
      }
    });
  }

  public async restoreActiveExperiment(reason: 'AGENT_SHUTDOWN' = 'AGENT_SHUTDOWN'): Promise<ServiceExperimentResult | null> {
    return this.serialize(async () => {
      const lease = this.activeLease;
      if (!lease) return null;
      this.cancel(lease.timer);
      const result = await this.changeAndVerify(lease.serviceName, lease.restoreAction, reason, lease.experimentId);
      this.activeLease = null;
      this.rememberCompleted(lease.experimentId, lease.serviceName, result);
      return result;
    });
  }

  private async findService(canonical: string): Promise<WindowsServiceSnapshot | null> {
    return (await this.listServices()).find(service => service.name.toLowerCase() === canonical.toLowerCase()) ?? null;
  }

  private async changeAndVerify(
    canonical: string,
    action: ServiceExperimentAction,
    restoredBy?: ServiceExperimentResult['restoredBy'],
    experimentId?: string,
    knownBefore?: WindowsServiceSnapshot
  ): Promise<ServiceExperimentResult> {
    const before = knownBefore ?? await this.findService(canonical);
    if (!before) throw new Error('SERVICE_NOT_FOUND');
    const expected = action === 'STOP' ? 'stopped' : 'running';
    if (before.state.toLowerCase() === expected && restoredBy) {
      return { success: true, action, serviceName: canonical, before, after: before, timestamp: new Date(this.now()).toISOString(), experimentId, autoRollbackAtUtc: null, restoredBy, message: `${canonical} ya se encontraba en su estado inicial (${before.state}).` };
    }
    const command = action === 'STOP' ? `Stop-Service -Name '${canonical}' -ErrorAction Stop` : `Start-Service -Name '${canonical}' -ErrorAction Stop`;
    await this.execute(`[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; $ErrorActionPreference='Stop'; ${command}; Start-Sleep -Milliseconds 350`);
    const after = await this.findService(canonical);
    if (!after || after.state.toLowerCase() !== expected) {
      throw new Error(`SERVICE_STATE_VERIFICATION_FAILED: se esperaba ${expected}, CIM reportó ${after?.state || 'UNKNOWN'}.`);
    }
    if (before.startMode !== 'UNKNOWN' && after.startMode !== before.startMode) {
      throw new Error('SERVICE_START_MODE_CHANGED_UNEXPECTEDLY');
    }
    return {
      success: true, action, serviceName: canonical, before, after,
      timestamp: new Date(this.now()).toISOString(), experimentId, autoRollbackAtUtc: null, restoredBy,
      message: restoredBy
        ? `${canonical} restaurado a ${after.state}; tipo de inicio sin cambios (${restoredBy}).`
        : `${canonical} cambiado temporalmente a ${after.state}; StartupType no fue modificado.`,
    };
  }

  private rememberCompleted(id: string, serviceName: string, result: ServiceExperimentResult): void {
    const expiresAtMs = this.now() + COMPLETED_LEASE_RETENTION_MS;
    this.completedLeases.set(id, { serviceName, result, expiresAtMs });
    for (const [key, value] of this.completedLeases) if (value.expiresAtMs < this.now()) this.completedLeases.delete(key);
  }
}
