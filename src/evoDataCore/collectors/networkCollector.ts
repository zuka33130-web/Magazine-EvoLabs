// ============================================================================
// EVO DATA CORE V1 — NETWORK COLLECTOR
// Independent category collector for network rates & adapter metadata
// ============================================================================

import type { AgentHealth } from '../../components/evoLabCore/services/evoAgentClient';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type { NetworkCategorySnapshot } from '../types/process.types';
import { TelemetryCollector, type TelemetryBundleResult } from './telemetryCollector';

export class NetworkCollector {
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
    hardwareSnapshot?: HardwareCategorySnapshot | null;
    sharedBundlePromise?: Promise<TelemetryBundleResult>;
  }): Promise<{ snapshot: NetworkCategorySnapshot; bundle: TelemetryBundleResult }> {
    if (!params.sharedBundlePromise && typeof params.sequence !== 'number') {
      throw new Error('CATEGORY_SEQUENCE_REQUIRED_FOR_STANDALONE_CAPTURE');
    }
    const bundle = params.sharedBundlePromise
      ? await params.sharedBundlePromise
      : await this.telemetryCollector.collectBundle({ ...params, sequence: params.sequence! });

    return {
      snapshot: bundle.network,
      bundle,
    };
  }
}
