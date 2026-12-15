// ============================================================================
// EVO DATA CORE V1 — PROCESSES, NETWORK & WINDOWS SERVICES TYPES
// ============================================================================

import type { UniversalDataField } from './provenance.types';
import type { AgentServiceExperimentLease } from '../../components/evoLabCore/services/evoAgentClient';

export interface NormalizedProcessEntry {
  pid: number;
  name: string;
  cpuPercent: UniversalDataField<number>;
  workingSetBytes: UniversalDataField<number>;
}

export interface ProcessCategorySnapshot {
  category: 'processes';
  capturedAtUtc: string;
  sessionId: string;
  sequence: number;
  error: string | null;
  /** Bounded selection size (union of top CPU/RAM), not total active processes. */
  count: UniversalDataField<number>;
  selectedCount: UniversalDataField<number>;
  totalCount: UniversalDataField<number>;
  selection: 'TOP_CPU_RAM_UNION';
  items: NormalizedProcessEntry[];
  fields: Record<string, UniversalDataField>;
}

export interface NormalizedNetworkAdapter {
  name: UniversalDataField<string>;
  adapterType: UniversalDataField<string>;
  connectionId: UniversalDataField<string>;
  linkSpeedBps: UniversalDataField<number>;
}

export interface NetworkCategorySnapshot {
  category: 'network';
  capturedAtUtc: string;
  sessionId: string;
  sequence: number;
  error: string | null;
  receiveBytesPerSec: UniversalDataField<number>;
  sendBytesPerSec: UniversalDataField<number>;
  adaptersCount: UniversalDataField<number>;
  adapters: NormalizedNetworkAdapter[];
  fields: Record<string, UniversalDataField>;
}

export interface NormalizedWindowsService {
  name: string;
  displayName: string;
  state: UniversalDataField<string>;
  startMode: UniversalDataField<string>;
  processId: UniversalDataField<number>;
  startName: UniversalDataField<string>;
  workingSetMb: UniversalDataField<number>;
  experimentAllowed: boolean;
}

export interface ServicesCategorySnapshot {
  category: 'services';
  capturedAtUtc: string;
  sessionId: string;
  sequence: number;
  error: string | null;
  count: UniversalDataField<number>;
  experimentAllowlist: string[];
  activeExperiment: AgentServiceExperimentLease | null;
  experimentJournal: AgentServiceExperimentLease[];
  serviceJournal: 'EVO_AGENT_SERVICE_JOURNAL_V1' | 'EVO_AGENT_SERVICE_JOURNAL_V2' | 'UNVERIFIED' | null;
  serviceJournalError: string | null;
  items: NormalizedWindowsService[];
  fields: Record<string, UniversalDataField>;
}
