// ============================================================================
// EVO DATA CORE V1 — PROCESS COLLECTOR
// Independent category collector for active OS processes (reuses telemetry frame)
// ============================================================================

import type { AgentHealth } from '../../components/evoLabCore/services/evoAgentClient';
import type { ProcessCategorySnapshot } from '../types/process.types';
import { TelemetryCollector, type TelemetryBundleResult } from './telemetryCollector';

export class ProcessCollector {
  private readonly telemetryCollector: TelemetryCollector;

  constructor(telemetryCollector: TelemetryCollector) {
    this.telemetryCollector = telemetryCollector;
  }

  public async collect(params: {
    sessionId: string;
    sequence: number;
    expectedIntervalMs?: number;
    nowMs?: number;
    health?: AgentHealth | null;
    sharedBundlePromise?: Promise<TelemetryBundleResult>;
  }): Promise<{ snapshot: ProcessCategorySnapshot; bundle: TelemetryBundleResult }> {
    const bundle = params.sharedBundlePromise
      ? await params.sharedBundlePromise
      : await this.telemetryCollector.collectBundle(params);

    return {
      snapshot: bundle.processes,
      bundle,
    };
  }
}
