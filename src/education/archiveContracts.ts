export interface ArchiveReserveEntryView {
  originalPath: string;
  archivedPath: string;
  sha256: string;
  bytes: number;
  classification: string;
  reason: string;
  replacement: string;
  integrity: 'VERIFIED' | 'HASH_MISMATCH' | 'MISSING_ARCHIVE' | 'UNEXPECTED_ACTIVE_COPY';
}

export interface ArchiveReserveInspection {
  schemaVersion: string;
  manifestUpdatedAtUtc: string;
  inspectedAtUtc: string;
  policy: string;
  status: 'VERIFIED' | 'INTEGRITY_ERROR';
  entryCount: number;
  verifiedCount: number;
  browserMutationsEnabled: false;
  batches: Array<{
    batchId: string;
    title: string;
    archivedAtUtc: string;
    sourceHead: string;
    note: string;
    entryCount: number;
    verifiedCount: number;
    recoveryDryRun: string;
    entries: ArchiveReserveEntryView[];
  }>;
}
