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
    /** Required only for a standalone capture; shared bundles allocate category sequences atomically. */
    sequence?: number;
    expectedIntervalMs?: number;
    nowMs?: number;
    health?: AgentHealth | null;
    sharedBundlePromise?: Promise<TelemetryBundleResult>;
  }): Promise<{ snapshot: ProcessCategorySnapshot; bundle: TelemetryBundleResult }> {
    if (!params.sharedBundlePromise && typeof params.sequence !== 'number') {
      throw new Error('CATEGORY_SEQUENCE_REQUIRED_FOR_STANDALONE_CAPTURE');
    }
    const bundle = params.sharedBundlePromise
      ? await params.sharedBundlePromise
      : await this.telemetryCollector.collectBundle({ ...params, sequence: params.sequence! });

    return {
      snapshot: bundle.processes,
      bundle,
    };
  }
}
