#!/usr/bin/env node
/**
 * EVO Archive & Reserve — integrity verification and non-destructive recovery.
 * Usage:
 *   node scripts/evo-archive-reserve.mjs verify
 *   node scripts/evo-archive-reserve.mjs restore <batchId> [--execute]
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(root, 'archive/manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const [, , command = 'verify', batchId, ...flags] = process.argv;
const execute = flags.includes('--execute');

function verify() {
  let checked = 0;
  const errors = [];
  for (const batch of manifest.batches) {
    for (const entry of batch.entries) {
      const archived = path.join(root, entry.archivedPath);
      const active = path.join(root, entry.originalPath);
      if (!existsSync(archived)) errors.push(`MISSING_ARCHIVE ${entry.archivedPath}`);
      else if (digest(archived) !== entry.sha256) errors.push(`HASH_MISMATCH ${entry.archivedPath}`);
      if (entry.activeDisposition === 'RETIRED_FROM_ACTIVE' && existsSync(active)) errors.push(`UNEXPECTED_ACTIVE_COPY ${entry.originalPath}`);
      checked += 1;
    }
  }
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  console.log(`ARCHIVE_VERIFY_OK schema=${manifest.schemaVersion} batches=${manifest.batches.length} entries=${checked}`);
}

function restore(id) {
  const batch = manifest.batches.find(item => item.batchId === id);
  if (!batch) {
    console.error(`ARCHIVE_BATCH_NOT_FOUND ${id}. Available: ${manifest.batches.map(item => item.batchId).join(', ')}`);
    process.exit(1);
  }
  const plan = [];
  for (const entry of batch.entries) {
    const archived = path.join(root, entry.archivedPath);
    const active = path.join(root, entry.originalPath);
    if (!existsSync(archived) || digest(archived) !== entry.sha256) {
      console.error(`ARCHIVE_SOURCE_INVALID ${entry.archivedPath}`);
      process.exit(1);
    }
    if (existsSync(active) && digest(active) !== entry.sha256) {
      console.error(`RESTORE_REFUSED_ACTIVE_DIFFERS ${entry.originalPath}`);
      process.exit(1);
    }
    plan.push({ archived, active, skipped: existsSync(active) });
  }
  for (const item of plan) {
    if (execute && !item.skipped) {
      mkdirSync(path.dirname(item.active), { recursive: true });
      copyFileSync(item.archived, item.active);
    }
    console.log(`${item.skipped ? 'UNCHANGED' : execute ? 'RESTORED' : 'WOULD_RESTORE'} ${path.relative(root, item.active)}`);
  }
  if (!execute) console.log('DRY_RUN_ONLY — append --execute after reviewing the plan. Run evo:inventory and tests after restoration.');
}

if (command === 'verify') verify();
else if (command === 'restore' && batchId) restore(batchId);
else {
  console.error('Usage: node scripts/evo-archive-reserve.mjs verify | restore <batchId> [--execute]');
  process.exit(1);
}
