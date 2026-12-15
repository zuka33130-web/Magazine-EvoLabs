import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';

import type { ArchiveReserveEntryView } from '../education/archiveContracts.ts';

function insideRoot(root: string, relativePath: unknown): string | null {
  if (typeof relativePath !== 'string' || !relativePath || path.isAbsolute(relativePath)) return null;
  const resolved = path.resolve(root, relativePath);
  return resolved.startsWith(`${path.resolve(root)}${path.sep}`) ? resolved : null;
}

export function inspectArchiveReserve(root = process.cwd()) {
  const manifestFile = path.join(root, 'archive', 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as {
    schemaVersion: string; updatedAtUtc: string; policy: string;
    batches: Array<{ batchId: string; title: string; archivedAtUtc: string; sourceHead: string; note: string; recovery?: string; entries: Array<Record<string, unknown>> }>;
  };
  if (manifest.schemaVersion !== 'EVO_ARCHIVE_RESERVE_V1' || !Array.isArray(manifest.batches)) throw new Error('ARCHIVE_MANIFEST_SCHEMA_INVALID');
  const batches = manifest.batches.map(batch => {
    const entries: ArchiveReserveEntryView[] = batch.entries.map(raw => {
      const archivedPath = String(raw.archivedPath || '');
      const originalPath = String(raw.originalPath || '');
      const archived = insideRoot(root, archivedPath);
      const active = insideRoot(root, originalPath);
      if (!archived || !active) throw new Error('ARCHIVE_PATH_OUTSIDE_REPOSITORY');
      let integrity: ArchiveReserveEntryView['integrity'] = 'VERIFIED';
      if (!existsSync(archived)) integrity = 'MISSING_ARCHIVE';
      else {
        const digest = createHash('sha256').update(readFileSync(archived)).digest('hex');
        if (digest !== raw.sha256) integrity = 'HASH_MISMATCH';
        else if (raw.activeDisposition === 'RETIRED_FROM_ACTIVE' && existsSync(active)) integrity = 'UNEXPECTED_ACTIVE_COPY';
      }
      return {
        originalPath, archivedPath, sha256: String(raw.sha256 || ''), bytes: Number(raw.bytes) || 0,
        classification: String(raw.classification || 'UNKNOWN'), reason: String(raw.reason || ''),
        replacement: String(raw.replacement || 'Sin reemplazo directo'), integrity,
      };
    });
    return {
      batchId: batch.batchId, title: batch.title, archivedAtUtc: batch.archivedAtUtc,
      sourceHead: batch.sourceHead, note: batch.note, entryCount: entries.length,
      verifiedCount: entries.filter(item => item.integrity === 'VERIFIED').length,
      recoveryDryRun: `node scripts/evo-archive-reserve.mjs restore ${batch.batchId}`,
      entries,
    };
  });
  const entries = batches.flatMap(batch => batch.entries);
  return {
    schemaVersion: manifest.schemaVersion, manifestUpdatedAtUtc: manifest.updatedAtUtc,
    inspectedAtUtc: new Date().toISOString(), policy: manifest.policy,
    status: entries.every(item => item.integrity === 'VERIFIED') ? 'VERIFIED' : 'INTEGRITY_ERROR',
    entryCount: entries.length, verifiedCount: entries.filter(item => item.integrity === 'VERIFIED').length,
    batches, browserMutationsEnabled: false,
  };
}

export function handleArchiveReserveRequest(_req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    res.status(200).json(inspectArchiveReserve());
  } catch {
    res.status(503).json({ error: 'ARCHIVE_RESERVE_INSPECTION_UNAVAILABLE', status: 'UNKNOWN' });
  }
}
