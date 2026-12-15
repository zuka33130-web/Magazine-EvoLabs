import type { UserHardwarePassport, UserPcSpec } from '../types';
import type { HardwareCategorySnapshot } from '../evoDataCore/types/hardware.types';
import type { UniversalDataField } from '../evoDataCore/types/provenance.types';
import { canonicalizeDataProvenance } from '../evoDataCore/types/provenance.types';
import type { SystemSnapshot } from '../evoDataCore/types/system.types';
import { AGENT_PHYSICAL_MACHINE_ID_PATTERN } from '../evoLab/physicalIdentity';
import { hashReportPayload } from './reportIntegrity';
import {
  CHAPTER_SPECS_FALLBACK_KEY, CHAPTER_SPECS_STORAGE_KEY, IMPORTED_HARDWARE_STORAGE_KEY,
  PHYSICAL_PASSPORT_MAX_AGE_MS, PHYSICAL_PASSPORT_STORAGE_KEY, sanitizeChapterSpecs,
  type HardwareRecordStorage,
} from './hardwareRecordStorage';

export const TECHNICAL_PASSPORT_V2_KEY = 'evo_technical_passport_v2';
export const EVO_TECHNICAL_PASSPORT_V2_EVENT = 'evo_technical_passport_v2_updated';
export type PassportProvenance = 'AGENT_REPORTED' | 'BROWSER_REPORTED' | 'USER_ENTERED' | 'IMPORTED_RECORD' | 'SIMULATED' | 'DERIVED' | 'UNKNOWN';
export type PassportEvidenceValidity = 'VALID' | 'UNKNOWN' | 'STALE' | 'CONFLICT';

export interface PassportFieldEvidence {
  provenance: PassportProvenance;
  source: string;
  observedAtUtc: string | null;
  validity: PassportEvidenceValidity;
  unknownReason: string | null;
}
export interface PassportRevision {
  revision: number;
  savedAtUtc: string;
  source: string;
  contentHash: string;
  summary: string;
}
export interface PassportDiscrepancy {
  path: string;
  retainedValue: unknown;
  candidateValue: unknown;
  retainedProvenance: PassportProvenance;
  candidateProvenance: PassportProvenance;
  observedAtUtc: string;
}

export interface TechnicalPassportV2 {
  schemaVersion: 'EVO_TECHNICAL_PASSPORT_V2';
  passportId: string;
  revision: number;
  createdAtUtc: string;
  updatedAtUtc: string;
  contentHash: string;
  identity: {
    machineId: string | null;
    displayName: string;
    kind: 'PHYSICAL' | 'MANUAL' | 'IMPORTED' | 'BROWSER';
    agentSessionId: string | null;
  };
  inventory: {
    cpu: { model: string | null; cores: number | null; threads: number | null; socket: string | null; architecture: string | null };
    motherboard: { manufacturer: string | null; model: string | null; version: string | null };
    firmware: { vendor: string | null; version: string | null; releaseDate: string | null };
    memory: {
      totalBytes: number | null; declared: string | null; channelsEffective: number | null; type: string | null;
      modules: Array<{ locator: string | null; capacityBytes: number | null; configuredMTs: number | null; spdMTs: number | null; manufacturer: string | null; partNumber: string | null; memoryType: string | null }>;
    };
    gpus: Array<{ name: string | null; driverVersion: string | null; dedicatedVramBytes: number | null; isDedicated: boolean | null }>;
    storage: Array<{ model: string | null; mediaType: string | null; busType: string | null; sizeBytes: number | null }>;
    os: { caption: string | null; version: string | null; buildNumber: string | null; architecture: string | null; lastBootUpTime: string | null };
    peripherals: { monitor: string | null; inputAndOther: string | null };
  };
  configuration: {
    bootMode: 'UEFI' | 'LEGACY_CSM' | 'UNKNOWN';
    secureBootCapable: boolean | null;
    secureBootEnabled: boolean | null;
    memoryProfile: string | null;
    notes: string | null;
  };
  evidenceMap: Record<string, PassportFieldEvidence>;
  discrepancies: PassportDiscrepancy[];
  revisions: PassportRevision[];
  migration: { legacyChapterSpecsRead: boolean; legacyPhysicalV1Recovered: boolean; legacyImportedV1Read: boolean; notes: string[] };
}

const cleanText = (value: unknown, max = 300): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text && text.toUpperCase() !== 'UNKNOWN' ? text.slice(0, max) : null;
};
const positive = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
const booleanOrNull = (value: unknown): boolean | null => typeof value === 'boolean' ? value : null;
const isoOrNull = (value: unknown): string | null => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const unknownEvidence = (source = 'UNOBSERVED'): PassportFieldEvidence => ({ provenance: 'UNKNOWN', source, observedAtUtc: null, validity: 'UNKNOWN', unknownReason: null });
const REQUIRED_HANDOFF_PATHS = [
  'inventory.cpu.model', 'inventory.memory.totalBytes', 'inventory.gpus', 'inventory.storage',
  'inventory.motherboard.model', 'inventory.os.caption', 'inventory.os.buildNumber', 'configuration.bootMode',
] as const;

export function createEmptyTechnicalPassportV2(nowUtc = new Date().toISOString(), displayName = 'Mi PC'): TechnicalPassportV2 {
  const base = {
    schemaVersion: 'EVO_TECHNICAL_PASSPORT_V2' as const,
    passportId: `TP2-${hashReportPayload({ displayName, nowUtc }).slice(0, 16)}`,
    revision: 0, createdAtUtc: nowUtc, updatedAtUtc: nowUtc, contentHash: '',
    identity: { machineId: null, displayName: cleanText(displayName, 100) || 'Mi PC', kind: 'MANUAL' as const, agentSessionId: null },
    inventory: {
      cpu: { model: null, cores: null, threads: null, socket: null, architecture: null },
      motherboard: { manufacturer: null, model: null, version: null },
      firmware: { vendor: null, version: null, releaseDate: null },
      memory: { totalBytes: null, declared: null, channelsEffective: null, type: null, modules: [] },
      gpus: [], storage: [],
      os: { caption: null, version: null, buildNumber: null, architecture: null, lastBootUpTime: null },
      peripherals: { monitor: null, inputAndOther: null },
    },
    configuration: { bootMode: 'UNKNOWN' as const, secureBootCapable: null, secureBootEnabled: null, memoryProfile: null, notes: null },
    evidenceMap: Object.fromEntries(REQUIRED_HANDOFF_PATHS.map(path => [path, unknownEvidence()])),
    discrepancies: [], revisions: [],
    migration: { legacyChapterSpecsRead: false, legacyPhysicalV1Recovered: false, legacyImportedV1Read: false, notes: [] },
  };
  return { ...base, contentHash: passportContentHash(base) };
}

export function passportContentHash(passport: Omit<TechnicalPassportV2, 'contentHash'> | TechnicalPassportV2): string {
  const { contentHash: _ignored, revisions: _history, ...stable } = passport as TechnicalPassportV2;
  return hashReportPayload(stable);
}

export function sanitizeTechnicalPassportV2(input: unknown, nowMs = Date.now()): TechnicalPassportV2 | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const raw = input as any;
  if (raw.schemaVersion !== 'EVO_TECHNICAL_PASSPORT_V2') return null;
  const empty = createEmptyTechnicalPassportV2(isoOrNull(raw.createdAtUtc) || new Date(nowMs).toISOString(), cleanText(raw.identity?.displayName, 100) || 'Mi PC');
  const evidenceMap: Record<string, PassportFieldEvidence> = {};
  for (const [path, item] of Object.entries(raw.evidenceMap || {}).slice(0, 300)) {
    if (!/^[a-zA-Z0-9_.[\]-]+$/.test(path) || !item || typeof item !== 'object') continue;
    const e = item as any;
    const provenance = ['AGENT_REPORTED', 'BROWSER_REPORTED', 'USER_ENTERED', 'IMPORTED_RECORD', 'SIMULATED', 'DERIVED', 'UNKNOWN'].includes(e.provenance) ? e.provenance : 'UNKNOWN';
    const observedAtUtc = isoOrNull(e.observedAtUtc);
    let validity: PassportEvidenceValidity = ['VALID', 'UNKNOWN', 'STALE', 'CONFLICT'].includes(e.validity) ? e.validity : 'UNKNOWN';
    if (validity === 'VALID' && observedAtUtc && (provenance === 'AGENT_REPORTED' || provenance === 'BROWSER_REPORTED')) {
      const age = nowMs - Date.parse(observedAtUtc);
      if (age > PHYSICAL_PASSPORT_MAX_AGE_MS) validity = 'STALE';
    }
    evidenceMap[path] = { provenance, source: cleanText(e.source, 200) || 'UNKNOWN', observedAtUtc, validity, unknownReason: cleanText(e.unknownReason, 400) };
  }
  const machineId = typeof raw.identity?.machineId === 'string' && AGENT_PHYSICAL_MACHINE_ID_PATTERN.test(raw.identity.machineId) ? raw.identity.machineId : null;
  const kind = machineId ? 'PHYSICAL' : ['MANUAL', 'IMPORTED', 'BROWSER'].includes(raw.identity?.kind) ? raw.identity.kind : 'MANUAL';
  const next: TechnicalPassportV2 = {
    ...empty,
    passportId: cleanText(raw.passportId, 80) || empty.passportId,
    revision: Math.max(0, Math.floor(positive(raw.revision) || 0)),
    createdAtUtc: isoOrNull(raw.createdAtUtc) || empty.createdAtUtc,
    updatedAtUtc: isoOrNull(raw.updatedAtUtc) || new Date(nowMs).toISOString(),
    identity: { machineId, displayName: cleanText(raw.identity?.displayName, 100) || 'Mi PC', kind, agentSessionId: machineId ? cleanText(raw.identity?.agentSessionId, 120) : null },
    inventory: {
      cpu: {
        model: cleanText(raw.inventory?.cpu?.model, 300), cores: positive(raw.inventory?.cpu?.cores), threads: positive(raw.inventory?.cpu?.threads),
        socket: cleanText(raw.inventory?.cpu?.socket, 100), architecture: cleanText(raw.inventory?.cpu?.architecture, 80),
      },
      motherboard: { manufacturer: cleanText(raw.inventory?.motherboard?.manufacturer, 160), model: cleanText(raw.inventory?.motherboard?.model, 200), version: cleanText(raw.inventory?.motherboard?.version, 100) },
      firmware: { vendor: cleanText(raw.inventory?.firmware?.vendor, 160), version: cleanText(raw.inventory?.firmware?.version, 160), releaseDate: cleanText(raw.inventory?.firmware?.releaseDate, 80) },
      memory: {
        totalBytes: positive(raw.inventory?.memory?.totalBytes), declared: cleanText(raw.inventory?.memory?.declared, 300),
        channelsEffective: positive(raw.inventory?.memory?.channelsEffective), type: cleanText(raw.inventory?.memory?.type, 60),
        modules: (Array.isArray(raw.inventory?.memory?.modules) ? raw.inventory.memory.modules : []).slice(0, 32).map((m: any) => ({
          locator: cleanText(m?.locator, 100), capacityBytes: positive(m?.capacityBytes),
          // WMI documents ConfiguredClockSpeed=0 as unknown; positive() deliberately maps it to null.
          configuredMTs: positive(m?.configuredMTs), spdMTs: positive(m?.spdMTs), manufacturer: cleanText(m?.manufacturer, 160),
          partNumber: cleanText(m?.partNumber, 160), memoryType: cleanText(m?.memoryType, 60),
        })),
      },
      gpus: (Array.isArray(raw.inventory?.gpus) ? raw.inventory.gpus : []).slice(0, 16).map((g: any) => ({
        name: cleanText(g?.name, 300), driverVersion: cleanText(g?.driverVersion, 100), dedicatedVramBytes: positive(g?.dedicatedVramBytes), isDedicated: booleanOrNull(g?.isDedicated),
      })).filter((g: any) => g.name),
      storage: (Array.isArray(raw.inventory?.storage) ? raw.inventory.storage : []).slice(0, 32).map((d: any) => ({
        model: cleanText(d?.model, 300), mediaType: cleanText(d?.mediaType, 80), busType: cleanText(d?.busType, 80), sizeBytes: positive(d?.sizeBytes),
      })).filter((d: any) => d.model),
      os: { caption: cleanText(raw.inventory?.os?.caption, 200), version: cleanText(raw.inventory?.os?.version, 100), buildNumber: cleanText(raw.inventory?.os?.buildNumber, 80), architecture: cleanText(raw.inventory?.os?.architecture, 80), lastBootUpTime: isoOrNull(raw.inventory?.os?.lastBootUpTime) },
      peripherals: { monitor: cleanText(raw.inventory?.peripherals?.monitor, 300), inputAndOther: cleanText(raw.inventory?.peripherals?.inputAndOther, 1000) },
    },
    configuration: {
      bootMode: ['UEFI', 'LEGACY_CSM', 'UNKNOWN'].includes(raw.configuration?.bootMode) ? raw.configuration.bootMode : 'UNKNOWN',
      secureBootCapable: booleanOrNull(raw.configuration?.secureBootCapable), secureBootEnabled: booleanOrNull(raw.configuration?.secureBootEnabled),
      memoryProfile: cleanText(raw.configuration?.memoryProfile, 120), notes: cleanText(raw.configuration?.notes, 2000),
    },
    evidenceMap,
    discrepancies: (Array.isArray(raw.discrepancies) ? raw.discrepancies : []).slice(-40).filter((d: any) => d && typeof d.path === 'string'),
    revisions: (Array.isArray(raw.revisions) ? raw.revisions : []).slice(-20).filter((r: any) => r && Number.isFinite(Date.parse(r.savedAtUtc))),
    migration: {
      legacyChapterSpecsRead: Boolean(raw.migration?.legacyChapterSpecsRead), legacyPhysicalV1Recovered: Boolean(raw.migration?.legacyPhysicalV1Recovered),
      legacyImportedV1Read: Boolean(raw.migration?.legacyImportedV1Read), notes: (Array.isArray(raw.migration?.notes) ? raw.migration.notes : []).slice(0, 20).map((n: unknown) => cleanText(n, 300)).filter(Boolean) as string[],
    },
  };
  // An empty physical shell is never enough to claim a physical record.
  if (kind === 'PHYSICAL' && !next.inventory.cpu.model && !next.inventory.memory.totalBytes && !next.inventory.gpus.length) next.identity.kind = 'MANUAL';
  next.contentHash = passportContentHash(next);
  return next;
}

function storageOrNull(): HardwareRecordStorage | null { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } }
function readPath(passport: TechnicalPassportV2, path: string): unknown {
  return path.split('.').reduce<any>((value, key) => value?.[key], passport);
}
function writePath(passport: TechnicalPassportV2, path: string, value: unknown, evidence: PassportFieldEvidence): void {
  const keys = path.split('.');
  let target: any = passport;
  keys.slice(0, -1).forEach(key => { target[key] ||= {}; target = target[key]; });
  target[keys[keys.length - 1]] = value;
  passport.evidenceMap[path] = evidence;
}
const authority = (provenance: PassportProvenance) => provenance === 'AGENT_REPORTED' ? 50 : provenance === 'DERIVED' ? 40 : provenance === 'BROWSER_REPORTED' ? 30 : provenance === 'IMPORTED_RECORD' ? 20 : provenance === 'USER_ENTERED' ? 10 : provenance === 'SIMULATED' ? 5 : 0;
const valuesDiffer = (a: unknown, b: unknown) => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null);

export interface PassportCandidate { path: string; value: unknown; evidence: PassportFieldEvidence }
/** Field-level merge: weaker/newer text never silently overwrites stronger evidence. */
export function mergeTechnicalPassportV2(
  current: TechnicalPassportV2,
  candidates: PassportCandidate[],
  context: { source: string; nowUtc?: string; summary: string },
): TechnicalPassportV2 {
  const nowUtc = context.nowUtc || new Date().toISOString();
  const next = sanitizeTechnicalPassportV2(current, Date.parse(nowUtc)) || createEmptyTechnicalPassportV2(nowUtc);
  for (const candidate of candidates) {
    if (!candidate.path.startsWith('inventory.') && !candidate.path.startsWith('configuration.') && !candidate.path.startsWith('identity.')) continue;
    const existingValue = readPath(next, candidate.path);
    const existingEvidence = next.evidenceMap[candidate.path] || unknownEvidence();
    const candidateHasValue = candidate.value !== null && candidate.value !== undefined && candidate.value !== '' && !(Array.isArray(candidate.value) && !candidate.value.length && candidate.evidence.validity === 'VALID');
    if (!candidateHasValue && candidate.evidence.validity === 'VALID') continue;
    const differs = valuesDiffer(existingValue, candidate.value);
    const newer = !existingEvidence.observedAtUtc || !candidate.evidence.observedAtUtc || Date.parse(candidate.evidence.observedAtUtc) >= Date.parse(existingEvidence.observedAtUtc);
    const stronger = authority(candidate.evidence.provenance) > authority(existingEvidence.provenance);
    const replacesUnknown = existingValue === null || existingValue === undefined || existingValue === '' || existingEvidence.validity === 'UNKNOWN';
    if (differs && existingValue !== null && existingValue !== '' && existingValue !== undefined && candidateHasValue) {
      next.discrepancies.push({ path: candidate.path, retainedValue: existingValue, candidateValue: candidate.value, retainedProvenance: existingEvidence.provenance, candidateProvenance: candidate.evidence.provenance, observedAtUtc: nowUtc });
    }
    const candidateFreshness = candidate.evidence.validity === 'VALID' ? 2 : candidate.evidence.validity === 'CONFLICT' ? 1 : 0;
    const existingFreshness = existingEvidence.validity === 'VALID' ? 2 : existingEvidence.validity === 'CONFLICT' ? 1 : 0;
    // Authority precedes freshness: an old physical observation remains historical physical evidence,
    // while weaker user/imported text is preserved as a discrepancy instead of silently promoted.
    if (replacesUnknown || (stronger && candidateHasValue) || (newer && authority(candidate.evidence.provenance) === authority(existingEvidence.provenance) && candidateFreshness >= existingFreshness)) {
      writePath(next, candidate.path, candidate.value, candidate.evidence);
    }
  }
  // This is a derived projection of the two current fields, never historical evidence:
  // drop the previous projection even when the declaration was removed or reconciled.
  next.discrepancies = next.discrepancies.filter(item => item.path !== 'inventory.memory.declared_vs_totalBytes');
  const declaredMatch = next.inventory.memory.declared?.match(/(\d+(?:[.,]\d+)?)\s*(TiB|GiB|MiB|TB|GB|MB)\b/i);
  if (declaredMatch && next.inventory.memory.totalBytes && next.evidenceMap['inventory.memory.declared']) {
    const amount = Number(declaredMatch[1].replace(',', '.'));
    const unit = declaredMatch[2].toUpperCase();
    const scale = unit === 'GIB' ? 1024 ** 3 : unit === 'GB' ? 1000 ** 3 : unit === 'TIB' ? 1024 ** 4 : unit === 'TB' ? 1000 ** 4 : unit === 'MIB' ? 1024 ** 2 : 1000 ** 2;
    const declaredBytes = amount * scale;
    const totalBytes = next.inventory.memory.totalBytes;
    // 10% absorbs GB/GiB colloquial notation; larger gaps are material and remain auditable.
    if (Number.isFinite(declaredBytes) && Math.abs(declaredBytes - totalBytes) / totalBytes > 0.10) {
      next.discrepancies.push({
        path: 'inventory.memory.declared_vs_totalBytes', retainedValue: totalBytes, candidateValue: next.inventory.memory.declared,
        retainedProvenance: next.evidenceMap['inventory.memory.totalBytes']?.provenance || 'UNKNOWN',
        candidateProvenance: next.evidenceMap['inventory.memory.declared'].provenance, observedAtUtc: nowUtc,
      });
    }
  }
  if (candidates.some(item => item.path === 'identity.machineId' && typeof item.value === 'string')) {
    next.identity.kind = 'PHYSICAL';
    const session = candidates.find(item => item.path === 'identity.agentSessionId');
    next.identity.agentSessionId = typeof session?.value === 'string' ? session.value : next.identity.agentSessionId;
  }
  next.discrepancies = next.discrepancies.slice(-40);
  next.revision += 1;
  next.updatedAtUtc = nowUtc;
  next.contentHash = passportContentHash(next);
  next.revisions = [...next.revisions, { revision: next.revision, savedAtUtc: nowUtc, source: context.source.slice(0, 160), contentHash: next.contentHash, summary: context.summary.slice(0, 240) }].slice(-20);
  return next;
}

function evidenceFromField(field: UniversalDataField | undefined, nowMs: number, fallbackPath: string): PassportFieldEvidence {
  const canonical = canonicalizeDataProvenance(field?.provenance);
  const provenance: PassportProvenance = canonical === 'MEASURED' || canonical === 'AGENT_REPORTED' ? 'AGENT_REPORTED' : canonical === 'DERIVED' ? 'DERIVED' : 'UNKNOWN';
  const observedAtUtc = isoOrNull(field?.capturedAtUtc);
  const rawValid = field?.value !== null && field?.value !== undefined && field?.validity === 'VALID' && field?.physicallyEligible !== false && provenance !== 'UNKNOWN';
  const stale = Boolean(rawValid && observedAtUtc && nowMs - Date.parse(observedAtUtc) > PHYSICAL_PASSPORT_MAX_AGE_MS);
  return {
    provenance, source: cleanText(field?.source, 200) || fallbackPath, observedAtUtc,
    validity: rawValid ? (stale ? 'STALE' : 'VALID') : 'UNKNOWN',
    unknownReason: rawValid ? null : cleanText(field?.errorMessage, 240) || 'El proveedor no entregó un valor válido.',
  };
}

export function candidatesFromDataCore(snapshot: SystemSnapshot, nowMs = Date.now()): PassportCandidate[] {
  const hardware: HardwareCategorySnapshot | null = snapshot.hardware;
  if (!hardware) return [];
  const candidates: PassportCandidate[] = [];
  const add = (path: string, value: unknown, field: UniversalDataField | undefined) => candidates.push({ path, value, evidence: evidenceFromField(field, nowMs, path) });
  const machineId = hardware.canonicalMachine?.id;
  if (machineId && AGENT_PHYSICAL_MACHINE_ID_PATTERN.test(machineId)) {
    candidates.push({ path: 'identity.machineId', value: machineId, evidence: { provenance: 'AGENT_REPORTED', source: 'evo-agent:CIM_PLATFORM_IDENTITY', observedAtUtc: snapshot.capturedAtUtc, validity: 'VALID', unknownReason: null } });
    if (snapshot.telemetry?.agentSessionId) candidates.push({ path: 'identity.agentSessionId', value: snapshot.telemetry.agentSessionId, evidence: { provenance: 'AGENT_REPORTED', source: 'evo-agent:session', observedAtUtc: snapshot.capturedAtUtc, validity: 'VALID', unknownReason: null } });
  }
  add('inventory.cpu.model', cleanText(hardware.cpu.model.value), hardware.cpu.model);
  add('inventory.cpu.cores', positive(hardware.cpu.cores.value), hardware.cpu.cores);
  add('inventory.cpu.threads', positive(hardware.cpu.threads.value), hardware.cpu.threads);
  add('inventory.cpu.socket', cleanText(hardware.cpu.socket.value), hardware.cpu.socket);
  add('inventory.cpu.architecture', cleanText(hardware.cpu.architecture.value), hardware.cpu.architecture);
  add('inventory.motherboard.manufacturer', cleanText(hardware.motherboard.manufacturer.value), hardware.motherboard.manufacturer);
  add('inventory.motherboard.model', cleanText(hardware.motherboard.model.value), hardware.motherboard.model);
  add('inventory.motherboard.version', cleanText(hardware.motherboard.version.value), hardware.motherboard.version);
  add('inventory.firmware.vendor', cleanText(hardware.bios.vendor.value), hardware.bios.vendor);
  add('inventory.firmware.version', cleanText(hardware.bios.version.value), hardware.bios.version);
  add('inventory.firmware.releaseDate', cleanText(hardware.bios.releaseDate.value), hardware.bios.releaseDate);
  add('inventory.memory.totalBytes', positive(hardware.ram.totalBytes.value), hardware.ram.totalBytes);
  add('inventory.memory.channelsEffective', positive(hardware.ram.channels.value), hardware.ram.channels);
  add('inventory.memory.type', cleanText(hardware.ram.type.value), hardware.ram.type);
  const modules = hardware.ram.modules.map(module => ({
    locator: cleanText(module.deviceLocator.value),
    capacityBytes: positive(module.capacityGb.value) ? Math.round(module.capacityGb.value * (1024 ** 3)) : null,
    configuredMTs: positive(module.configuredClockMhz.value), spdMTs: positive(module.speedMhz.value),
    manufacturer: cleanText(module.manufacturer.value), partNumber: cleanText(module.partNumber.value), memoryType: cleanText(module.memoryType.value),
  }));
  candidates.push({ path: 'inventory.memory.modules', value: modules, evidence: { provenance: 'AGENT_REPORTED', source: 'cim:Win32_PhysicalMemory', observedAtUtc: hardware.capturedAtUtc, validity: modules.length ? 'VALID' : 'UNKNOWN', unknownReason: modules.length ? null : 'Sin módulos CIM válidos.' } });
  const gpus = hardware.gpu.adapters.map(gpu => {
    const vramFieldTrusted = gpu.vramGb.validity === 'VALID' && gpu.vramGb.physicallyEligible !== false
      && !/AdapterRAM/i.test(gpu.vramGb.source || '');
    return {
      name: cleanText(gpu.name.value), driverVersion: cleanText(gpu.driverVersion.value),
      // uint32 AdapterRAM saturates/wraps and is never promoted to local VRAM in Passport V2.
      dedicatedVramBytes: vramFieldTrusted && positive(gpu.vramGb.value) ? Math.round(gpu.vramGb.value * (1024 ** 3)) : null,
      isDedicated: booleanOrNull(gpu.isDedicated.value),
    };
  }).filter(gpu => gpu.name);
  candidates.push({ path: 'inventory.gpus', value: gpus, evidence: { provenance: 'AGENT_REPORTED', source: 'cim:Win32_VideoController+normalized-driver-fields', observedAtUtc: hardware.capturedAtUtc, validity: gpus.length ? 'VALID' : 'UNKNOWN', unknownReason: gpus.length ? null : 'Sin adaptador GPU válido; VRAM nunca se infiere de AdapterRAM uint32.' } });
  const drives = hardware.storage.drives.map(drive => ({
    model: cleanText(drive.model.value), mediaType: cleanText(drive.mediaType.value), busType: cleanText(drive.interfaceType.value),
    sizeBytes: positive(drive.sizeGb.value) ? Math.round(drive.sizeGb.value * (1024 ** 3)) : null,
  })).filter(drive => drive.model);
  candidates.push({ path: 'inventory.storage', value: drives, evidence: { provenance: 'AGENT_REPORTED', source: 'cim:Win32_DiskDrive+MSFT_PhysicalDisk', observedAtUtc: hardware.capturedAtUtc, validity: drives.length ? 'VALID' : 'UNKNOWN', unknownReason: drives.length ? null : 'Sin unidades físicas válidas.' } });
  add('inventory.os.caption', cleanText(hardware.os.caption.value), hardware.os.caption);
  add('inventory.os.version', cleanText(hardware.os.version.value), hardware.os.version);
  add('inventory.os.buildNumber', cleanText(hardware.os.buildNumber.value), hardware.os.buildNumber);
  add('inventory.os.architecture', cleanText(hardware.os.architecture.value), hardware.os.architecture);
  add('inventory.os.lastBootUpTime', isoOrNull(hardware.os.lastBootUpTime.value), hardware.os.lastBootUpTime);
  return candidates;
}

function historicalV1Candidates(passport: any, imported: boolean): PassportCandidate[] {
  const observedAtUtc = isoOrNull(passport?.capturedAt);
  if (!observedAtUtc) return [];
  const provenance: PassportProvenance = imported ? 'IMPORTED_RECORD' : 'AGENT_REPORTED';
  const validity: PassportEvidenceValidity = imported ? 'VALID' : 'STALE';
  const evidence = (source: string): PassportFieldEvidence => ({ provenance, source, observedAtUtc, validity, unknownReason: null });
  const result: PassportCandidate[] = [];
  const add = (path: string, value: unknown, source: string) => { if (value !== null && value !== undefined && value !== '') result.push({ path, value, evidence: evidence(source) }); };
  if (!imported && AGENT_PHYSICAL_MACHINE_ID_PATTERN.test(passport.machineId || '')) add('identity.machineId', passport.machineId, 'legacy:EVO_HARDWARE_PASSPORT_V1');
  add('inventory.cpu.model', cleanText(passport.cpuModel), 'legacy:cpuModel');
  add('inventory.cpu.cores', positive(passport.cores), 'legacy:cores');
  add('inventory.cpu.threads', positive(passport.threads ?? passport.logicalProcessors), 'legacy:threads');
  const totalBytes = positive(passport.ramTotalGB ?? passport.ramCapacityGb ?? passport.ramSizeGb);
  add('inventory.memory.totalBytes', totalBytes ? Math.round(totalBytes * (1024 ** 3)) : null, 'legacy:ramTotalGB_binary_assumption_recorded');
  add('inventory.memory.channelsEffective', positive(passport.ramChannels), 'legacy:ramChannels');
  add('inventory.memory.type', cleanText(passport.ramType), 'legacy:ramType');
  const speed = positive(passport.ramConfiguredClockMhz ?? passport.ramSpeedMhz);
  if (speed) add('inventory.memory.modules', [{ locator: null, capacityBytes: totalBytes ? Math.round(totalBytes * (1024 ** 3)) : null, configuredMTs: speed, spdMTs: positive(passport.ramSpdSpeedMhz), manufacturer: null, partNumber: null, memoryType: cleanText(passport.ramType) }], 'legacy:aggregate_ram_not_individual_dimm');
  const gpu = cleanText(passport.gpuModel);
  if (gpu) add('inventory.gpus', [{ name: gpu, driverVersion: null, dedicatedVramBytes: positive(passport.vramGb ?? passport.gpuVramGB) ? Math.round(positive(passport.vramGb ?? passport.gpuVramGB)! * (1024 ** 3)) : null, isDedicated: null }], 'legacy:gpu');
  const storage = cleanText(passport.storageModel);
  if (storage) add('inventory.storage', [{ model: storage, mediaType: cleanText(passport.storageType), busType: null, sizeBytes: null }], 'legacy:storage');
  add('inventory.os.caption', cleanText(passport.osCaption), 'legacy:osCaption');
  add('inventory.os.buildNumber', cleanText(passport.osBuild), 'legacy:osBuild');
  add('inventory.os.version', cleanText(passport.osVersion), 'legacy:osVersion');
  return result;
}

function legacySpecsCandidates(specs: UserPcSpec, observedAtUtc: string): PassportCandidate[] {
  const evidence: PassportFieldEvidence = { provenance: 'USER_ENTERED', source: 'legacy:evo_c01_specs', observedAtUtc, validity: 'VALID', unknownReason: null };
  const list: PassportCandidate[] = [];
  const add = (path: string, value: string) => { if (cleanText(value)) list.push({ path, value: cleanText(value), evidence }); };
  add('inventory.cpu.model', specs.cpu); add('inventory.memory.declared', specs.ram); add('inventory.motherboard.model', specs.motherboard);
  add('inventory.os.caption', specs.os); add('inventory.peripherals.monitor', specs.monitor); add('inventory.peripherals.inputAndOther', specs.peripherals);
  if (cleanText(specs.gpu)) list.push({ path: 'inventory.gpus', value: specs.gpu.split(/[\n;/]+/).map(item => cleanText(item)).filter(Boolean).map(name => ({ name, driverVersion: null, dedicatedVramBytes: null, isDedicated: null })), evidence });
  if (cleanText(specs.storage)) list.push({ path: 'inventory.storage', value: [{ model: cleanText(specs.storage), mediaType: null, busType: null, sizeBytes: null }], evidence });
  return list;
}

function readRawEnvelope(storage: HardwareRecordStorage | null, key: string): any | null {
  try { const raw = storage?.getItem(key); const value = raw ? JSON.parse(raw) : null; return value?.schemaVersion === 'EVO_HARDWARE_RECORD_V1' ? value.passport : null; } catch { return null; }
}

export function migrateLegacyPassportV2(storage: HardwareRecordStorage | null = storageOrNull(), nowMs = Date.now()): TechnicalPassportV2 {
  let passport = createEmptyTechnicalPassportV2(new Date(nowMs).toISOString());
  if (!storage) return passport;
  let specs: UserPcSpec | null = null;
  for (const key of [CHAPTER_SPECS_STORAGE_KEY, CHAPTER_SPECS_FALLBACK_KEY]) {
    try { const raw = storage.getItem(key); if (raw) { specs = sanitizeChapterSpecs(JSON.parse(raw)); break; } } catch { /* preserve corrupt source untouched */ }
  }
  if (specs && Object.values(specs).some(value => Boolean(String(value).trim()))) {
    passport = mergeTechnicalPassportV2(passport, legacySpecsCandidates(specs, new Date(nowMs).toISOString()), { source: 'MIGRATE_CHAPTER_SPECS', nowUtc: new Date(nowMs).toISOString(), summary: 'Texto C01 conservado como USER_ENTERED; no se interpretó como medición.' });
    passport.migration.legacyChapterSpecsRead = true;
  }
  const imported = readRawEnvelope(storage, IMPORTED_HARDWARE_STORAGE_KEY);
  if (imported) {
    passport = mergeTechnicalPassportV2(passport, historicalV1Candidates(imported, true), { source: 'MIGRATE_IMPORTED_V1', nowUtc: new Date(nowMs).toISOString(), summary: 'Registro importado conservado con procedencia IMPORTED_RECORD.' });
    passport.migration.legacyImportedV1Read = true;
  }
  const physical = readRawEnvelope(storage, PHYSICAL_PASSPORT_STORAGE_KEY);
  if (physical?.schemaVersion === 'EVO_HARDWARE_PASSPORT_V1' && physical.recordOrigin === 'PHYSICAL_AGENT') {
    passport = mergeTechnicalPassportV2(passport, historicalV1Candidates(physical, false), { source: 'RECOVER_HISTORICAL_PHYSICAL_V1', nowUtc: new Date(nowMs).toISOString(), summary: 'Inventario físico histórico recuperado como STALE; no habilita telemetría viva.' });
    passport.migration.legacyPhysicalV1Recovered = true;
  }
  passport.contentHash = passportContentHash(passport);
  return passport;
}

export function saveTechnicalPassportV2(passport: TechnicalPassportV2, storage: HardwareRecordStorage | null = storageOrNull(), source = 'PASSPORT_EDITOR', summary = 'Actualización manual de Pasaporte Técnico V2.'): TechnicalPassportV2 {
  const nowUtc = new Date().toISOString();
  const sanitized = sanitizeTechnicalPassportV2(passport, Date.parse(nowUtc));
  if (!sanitized) throw new Error('TECHNICAL_PASSPORT_V2_INVALID');
  let previous: TechnicalPassportV2 | null = null;
  try { const raw = storage?.getItem(TECHNICAL_PASSPORT_V2_KEY); if (raw) previous = sanitizeTechnicalPassportV2(JSON.parse(raw), Date.parse(nowUtc)); } catch { previous = null; }
  if (previous?.contentHash === sanitized.contentHash) return previous;
  const mergeAlreadyCommitted = sanitized.revision > (previous?.revision || 0) && sanitized.revisions.at(-1)?.contentHash === sanitized.contentHash;
  if (!mergeAlreadyCommitted) {
    sanitized.revision = Math.max(previous?.revision || 0, sanitized.revision) + 1;
    sanitized.updatedAtUtc = nowUtc;
    sanitized.contentHash = passportContentHash(sanitized);
    sanitized.revisions = [...(previous?.revisions || sanitized.revisions), {
      revision: sanitized.revision, savedAtUtc: nowUtc, source: source.slice(0, 160), contentHash: sanitized.contentHash, summary: summary.slice(0, 240),
    }].slice(-20);
  }
  storage?.setItem(TECHNICAL_PASSPORT_V2_KEY, JSON.stringify(sanitized));
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVO_TECHNICAL_PASSPORT_V2_EVENT, { detail: { passportId: sanitized.passportId, revision: sanitized.revision } }));
  return sanitized;
}
export function loadTechnicalPassportV2(storage: HardwareRecordStorage | null = storageOrNull()): TechnicalPassportV2 {
  try {
    const raw = storage?.getItem(TECHNICAL_PASSPORT_V2_KEY);
    if (raw) {
      const value = JSON.parse(raw);
      if (typeof value?.contentHash === 'string' && value.contentHash !== passportContentHash(value)) throw new Error('TECHNICAL_PASSPORT_V2_HASH_MISMATCH');
      const parsed = sanitizeTechnicalPassportV2(value);
      if (parsed) return parsed;
    }
  } catch {
    try { const raw = storage?.getItem(TECHNICAL_PASSPORT_V2_KEY); if (raw) storage?.setItem(`${TECHNICAL_PASSPORT_V2_KEY}:quarantine`, raw); } catch { /* storage unavailable */ }
  }
  const migrated = migrateLegacyPassportV2(storage);
  try {
    if (storage) {
      storage.setItem(TECHNICAL_PASSPORT_V2_KEY, JSON.stringify(migrated));
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVO_TECHNICAL_PASSPORT_V2_EVENT, { detail: { passportId: migrated.passportId, revision: migrated.revision } }));
    }
  } catch { /* read-only storage still returns in-memory passport */ }
  return migrated;
}

export function justifyUnknownPassportFields(passport: TechnicalPassportV2, reason: string, nowUtc = new Date().toISOString()): TechnicalPassportV2 {
  const cleanReason = cleanText(reason, 400);
  if (!cleanReason || cleanReason.length < 12) throw new Error('UNKNOWN_REASON_REQUIRES_12_CHARS');
  const candidates: PassportCandidate[] = REQUIRED_HANDOFF_PATHS.map((path): PassportCandidate => ({
    path, value: readPath(passport, path) ?? (path === 'configuration.bootMode' ? 'UNKNOWN' : path === 'inventory.gpus' || path === 'inventory.storage' ? [] : null),
    evidence: { provenance: 'UNKNOWN', source: 'LEARNER_DECLARED_UNKNOWN', observedAtUtc: nowUtc, validity: 'UNKNOWN', unknownReason: cleanReason },
  })).filter(candidate => {
    const value = readPath(passport, candidate.path);
    return value === null || value === undefined || value === '' || value === 'UNKNOWN' || (Array.isArray(value) && value.length === 0);
  });
  return mergeTechnicalPassportV2(passport, candidates, { source: 'DECLARE_UNKNOWN_HANDOFF_FIELDS', nowUtc, summary: 'Campos ausentes declarados UNKNOWN con motivo auditable.' });
}

export interface PassportReadiness {
  readyForSimulatedHandoff: boolean;
  physicalLiveEligible: boolean;
  missing: Array<{ path: string; reason: string }>;
  staleFields: string[];
  scope: 'PHYSICAL' | 'USER_OR_HISTORICAL' | 'INCOMPLETE';
}
export function evaluateTechnicalPassportReadiness(passport: TechnicalPassportV2, nowMs = Date.now()): PassportReadiness {
  const missing: PassportReadiness['missing'] = [];
  const staleFields: string[] = [];
  if (!passport.identity.displayName.trim()) missing.push({ path: 'identity.displayName', reason: 'Asigná un alias a la máquina.' });
  for (const path of REQUIRED_HANDOFF_PATHS) {
    const value = readPath(passport, path);
    const evidence = passport.evidenceMap[path] || unknownEvidence();
    const hasValue = value !== null && value !== undefined && value !== '' && value !== 'UNKNOWN' && (!Array.isArray(value) || value.length > 0);
    if (!hasValue && (!evidence.unknownReason || evidence.unknownReason.trim().length < 12)) missing.push({ path, reason: 'Completá el dato o declará UNKNOWN con un motivo de al menos 12 caracteres.' });
    if (evidence.validity === 'STALE' || (evidence.observedAtUtc && evidence.provenance === 'AGENT_REPORTED' && nowMs - Date.parse(evidence.observedAtUtc) > PHYSICAL_PASSPORT_MAX_AGE_MS)) staleFields.push(path);
  }
  const physicalEvidenceFresh = Boolean(passport.identity.machineId && passport.identity.agentSessionId
    && AGENT_PHYSICAL_MACHINE_ID_PATTERN.test(passport.identity.machineId)
    && passport.inventory.cpu.model && passport.inventory.memory.totalBytes && passport.inventory.os.buildNumber
    && ['inventory.cpu.model', 'inventory.memory.totalBytes', 'inventory.os.caption', 'inventory.os.buildNumber'].every(path => {
      const e = passport.evidenceMap[path];
      return e?.provenance === 'AGENT_REPORTED' && e.validity === 'VALID' && e.observedAtUtc && nowMs - Date.parse(e.observedAtUtc) >= -120_000 && nowMs - Date.parse(e.observedAtUtc) <= PHYSICAL_PASSPORT_MAX_AGE_MS;
    }));
  return {
    readyForSimulatedHandoff: missing.length === 0,
    physicalLiveEligible: physicalEvidenceFresh,
    missing, staleFields: [...new Set(staleFields)],
    scope: physicalEvidenceFresh ? 'PHYSICAL' : missing.length === 0 ? 'USER_OR_HISTORICAL' : 'INCOMPLETE',
  };
}

/** Read adapter for classic Chapter 01/02 and Tomo 02; never writes or upgrades legacy evidence. */
export function passportV2ToChapterSpecs(passport: TechnicalPassportV2): UserPcSpec {
  const memoryGiB = passport.inventory.memory.totalBytes ? `${Number((passport.inventory.memory.totalBytes / (1024 ** 3)).toFixed(2))} GiB` : '';
  const moduleSpeeds = [...new Set(passport.inventory.memory.modules.map(module => module.configuredMTs).filter(Boolean))];
  const measuredEvidence = passport.evidenceMap['inventory.memory.totalBytes'];
  const declaredEvidence = passport.evidenceMap['inventory.memory.declared'];
  const declaredIsPreferred = Boolean(passport.inventory.memory.declared && (!memoryGiB
    || (authority(declaredEvidence?.provenance || 'UNKNOWN') >= authority(measuredEvidence?.provenance || 'UNKNOWN')
      && Date.parse(declaredEvidence?.observedAtUtc || '') > Date.parse(measuredEvidence?.observedAtUtc || ''))));
  return {
    cpu: passport.inventory.cpu.model || '',
    ram: declaredIsPreferred ? passport.inventory.memory.declared || '' : memoryGiB ? `${memoryGiB}${passport.inventory.memory.type ? ` ${passport.inventory.memory.type}` : ''}${moduleSpeeds.length ? ` · ${moduleSpeeds.join('/')} MT/s reportados` : ''}` : passport.inventory.memory.declared || '',
    gpu: passport.inventory.gpus.map(gpu => gpu.name).filter(Boolean).join(' / '),
    storage: passport.inventory.storage.map(drive => [drive.model, drive.mediaType, drive.busType].filter(Boolean).join(' · ')).join('\n'),
    motherboard: [passport.inventory.motherboard.manufacturer, passport.inventory.motherboard.model].filter(Boolean).join(' '),
    os: [passport.inventory.os.caption, passport.inventory.os.buildNumber ? `build ${passport.inventory.os.buildNumber}` : null].filter(Boolean).join(' · '),
    monitor: passport.inventory.peripherals.monitor || '', peripherals: passport.inventory.peripherals.inputAndOther || '',
  };
}
