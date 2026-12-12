// ============================================================================
// EVO DATA CORE V1 — SYSTEM SNAPSHOT STORE
// Bounded temporal storage of unified SystemSnapshot records
// ============================================================================

import type { SystemSnapshot } from '../types/system.types';

export class SnapshotStore {
  private snapshots: SystemSnapshot[] = [];
  private maxSnapshots: number;

  constructor(maxSnapshots = 40) {
    this.maxSnapshots = Math.max(5, maxSnapshots);
  }

  public setMaxSnapshots(maxSnapshots: number): void {
    this.maxSnapshots = Math.max(5, maxSnapshots);
    while (this.snapshots.length > this.maxSnapshots) {
      this.snapshots.shift();
    }
  }

  public save(snapshot: SystemSnapshot): SystemSnapshot {
    this.snapshots.push(snapshot);
    while (this.snapshots.length > this.maxSnapshots) {
      this.snapshots.shift();
    }
    return snapshot;
  }

  public getLatest(): SystemSnapshot | null {
    return this.snapshots.length > 0 ? this.snapshots[this.snapshots.length - 1] : null;
  }

  public getHistory(): SystemSnapshot[] {
    return [...this.snapshots];
  }

  public getById(snapshotId: string): SystemSnapshot | null {
    return this.snapshots.find((s) => s.snapshotId === snapshotId) ?? null;
  }

  public count(): number {
    return this.snapshots.length;
  }

  public clear(): void {
    this.snapshots = [];
  }
}
