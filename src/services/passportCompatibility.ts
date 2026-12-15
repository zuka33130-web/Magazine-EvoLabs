import type { SpecFieldEvidence, UserPcEvidenceMap, UserPcSpec } from '../types';
import type { PassportFieldData, ProvenanceType, Sector00Passport } from '../data/tomo02Sector00Data';
import { saveChapterSpecs, sanitizeChapterSpecs, type HardwareRecordStorage } from './hardwareRecordStorage';
import {
  loadTechnicalPassportV2, mergeTechnicalPassportV2, passportV2ToChapterSpecs, saveTechnicalPassportV2,
  type PassportCandidate, type PassportFieldEvidence, type PassportProvenance, type TechnicalPassportV2,
} from './technicalPassportV2';

/** Read adapter for all classic Tomo 01 consumers. V2 is active; legacy keys are only migration inputs. */
export function loadUnifiedChapterSpecs(storage?: HardwareRecordStorage | null): UserPcSpec {
  return passportV2ToChapterSpecs(loadTechnicalPassportV2(storage));
}

const userEvidence = (path: string, value: unknown, nowUtc: string): PassportCandidate => ({
  path, value,
  evidence: { provenance: hasValue(value) ? 'USER_ENTERED' : 'UNKNOWN', source: 'classic:Chapter01View', observedAtUtc: nowUtc, validity: hasValue(value) ? 'VALID' : 'UNKNOWN', unknownReason: null },
});
const hasValue = (value: unknown) => value !== null && value !== undefined && String(value).trim() !== '';
const unknownCandidate = (path: string, nowUtc: string, source = 'classic:Chapter01View:field_changed'): PassportCandidate => ({
  path, value: null, evidence: { provenance: 'UNKNOWN', source, observedAtUtc: nowUtc, validity: 'UNKNOWN', unknownReason: 'El campo cambió en la ficha clásica y requiere nueva observación o justificación.' },
});

/**
 * Writes the historical C01 keys for backward readers and merges only actually changed fields into V2.
 * AGENT_REPORTED values win by authority and produce visible discrepancies instead of silent overwrites.
 */
export function saveUnifiedChapterSpecs(input: UserPcSpec, storage?: HardwareRecordStorage | null): UserPcSpec {
  const specs = saveChapterSpecs(input, storage);
  const current = loadTechnicalPassportV2(storage);
  const before = passportV2ToChapterSpecs(current);
  const nowUtc = new Date().toISOString();
  const candidates: PassportCandidate[] = [];
  const changed = (key: keyof UserPcSpec) => clean(specs[key]) !== clean(before[key]);
  if (changed('cpu')) candidates.push(userEvidence('inventory.cpu.model', clean(specs.cpu), nowUtc));
  if (changed('ram')) {
    candidates.push(userEvidence('inventory.memory.declared', clean(specs.ram), nowUtc));
    if (current.evidenceMap['inventory.memory.totalBytes']?.provenance === 'USER_ENTERED') candidates.push(unknownCandidate('inventory.memory.totalBytes', nowUtc));
  }
  if (changed('gpu')) candidates.push(userEvidence('inventory.gpus', clean(specs.gpu) ? clean(specs.gpu).split(/[\n;/]+/).map(item => item.trim()).filter(Boolean).map(name => ({ name, driverVersion: null, dedicatedVramBytes: null, isDedicated: null })) : [], nowUtc));
  if (changed('storage')) candidates.push(userEvidence('inventory.storage', clean(specs.storage) ? [{ model: clean(specs.storage), mediaType: null, busType: null, sizeBytes: null }] : [], nowUtc));
  if (changed('motherboard')) candidates.push(userEvidence('inventory.motherboard.model', clean(specs.motherboard), nowUtc));
  if (changed('os')) {
    candidates.push(userEvidence('inventory.os.caption', clean(specs.os), nowUtc));
    if (current.evidenceMap['inventory.os.buildNumber']?.provenance === 'USER_ENTERED') candidates.push(unknownCandidate('inventory.os.buildNumber', nowUtc));
  }
  if (changed('monitor')) candidates.push(userEvidence('inventory.peripherals.monitor', clean(specs.monitor), nowUtc));
  if (changed('peripherals')) candidates.push(userEvidence('inventory.peripherals.inputAndOther', clean(specs.peripherals), nowUtc));
  if (candidates.length) {
    const merged = mergeTechnicalPassportV2(current, candidates, { source: 'CLASSIC_C01_SPECS', nowUtc, summary: `${candidates.length} campo(s) proyectados desde ficha clásica como USER_ENTERED.` });
    saveTechnicalPassportV2(merged, storage, 'CLASSIC_C01_SPECS', 'Sincronización desde Capítulo 01 clásico.');
  }
  return specs;
}
function clean(value: unknown): string { return typeof value === 'string' ? value.trim() : ''; }

export function passportV2ToLegacyEvidenceMap(passport: TechnicalPassportV2, fallback?: UserPcEvidenceMap): UserPcEvidenceMap {
  const specs = passportV2ToChapterSpecs(passport);
  const field = (key: keyof UserPcSpec, paths: string[]): SpecFieldEvidence => {
    const evidence = paths.map(path => passport.evidenceMap[path]).find(Boolean);
    if (!evidence && fallback?.[key]) return fallback[key]!;
    return {
      value: specs[key] || '', source: legacySource(evidence?.provenance),
      state: !specs[key] ? 'NO DISPONIBLE' : evidence?.provenance === 'AGENT_REPORTED' ? 'DETECTADO' : evidence?.provenance === 'BROWSER_REPORTED' ? 'OBSERVADO' : 'DECLARADO',
      details: {
        provenance: evidence?.provenance || 'UNKNOWN', validity: evidence?.validity || 'UNKNOWN', passportRevision: passport.revision, sourceDetail: evidence?.source || 'UNOBSERVED',
        ...(key === 'ram' && passport.inventory.memory.declared ? {
          declaredRam: passport.inventory.memory.declared,
          measuredRam: passport.inventory.memory.totalBytes ? `${Number((passport.inventory.memory.totalBytes / (1024 ** 3)).toFixed(2))} GiB` : undefined,
          declaredProvenance: passport.evidenceMap['inventory.memory.declared']?.provenance || 'UNKNOWN',
        } : {}),
      },
    };
  };
  return {
    cpu: field('cpu', ['inventory.cpu.model']), ram: field('ram', ['inventory.memory.totalBytes', 'inventory.memory.declared']),
    gpu: field('gpu', ['inventory.gpus']), storage: field('storage', ['inventory.storage']),
    motherboard: field('motherboard', ['inventory.motherboard.model']), os: field('os', ['inventory.os.caption']),
    monitor: field('monitor', ['inventory.peripherals.monitor']), peripherals: field('peripherals', ['inventory.peripherals.inputAndOther']),
  };
}
function legacySource(provenance?: PassportProvenance): SpecFieldEvidence['source'] {
  return provenance === 'AGENT_REPORTED' ? 'WINDOWS / CIM' : provenance === 'BROWSER_REPORTED' ? 'OBSERVACIÓN' : provenance === 'IMPORTED_RECORD' ? 'MANUAL' : 'USUARIO';
}

function toSectorProvenance(evidence?: PassportFieldEvidence): ProvenanceType {
  if (!evidence || evidence.validity === 'UNKNOWN') return 'UNKNOWN';
  if (evidence.provenance === 'AGENT_REPORTED') return 'SYSTEM_REPORTED';
  if (evidence.provenance === 'BROWSER_REPORTED') return 'OBSERVED';
  if (evidence.provenance === 'DERIVED') return 'DERIVED';
  if (evidence.provenance === 'USER_ENTERED' || evidence.provenance === 'IMPORTED_RECORD') return 'USER_DECLARED';
  return 'UNKNOWN';
}
function sectorField(fieldKey: string, label: string, value: string | null, evidence: PassportFieldEvidence | undefined, base: PassportFieldData): PassportFieldData {
  if ((base.value.trim() && base.provenance !== 'SYSTEM_REPORTED' && base.provenance !== 'UNKNOWN') || !value) return base;
  return {
    fieldKey, label, value, source: evidence?.source || 'Pasaporte Técnico V2', provenance: toSectorProvenance(evidence),
    confidence: evidence?.validity === 'STALE' ? 'LOW' : evidence?.provenance === 'AGENT_REPORTED' || evidence?.provenance === 'DERIVED' ? 'MEDIUM' : 'DECLARED_ONLY',
    timestamp: evidence?.observedAtUtc || '',
  };
}

/** Non-destructive hydration of Windows fields only. Motherboard model is never mislabeled as OEM system model. */
export function hydrateSector00FromPassportV2(base: Sector00Passport, passport: TechnicalPassportV2): Sector00Passport {
  const e = passport.evidenceMap;
  const secure = passport.configuration.secureBootEnabled === null ? null : passport.configuration.secureBootEnabled ? 'Activado (enabled)' : 'Deshabilitado (disabled)';
  return {
    ...base,
    edition: sectorField('edition', 'Edición del SO', passport.inventory.os.caption, e['inventory.os.caption'], base.edition),
    version: sectorField('version', 'Versión del Sistema', passport.inventory.os.version, e['inventory.os.version'], base.version),
    build: sectorField('build', 'Compilación del SO', passport.inventory.os.buildNumber, e['inventory.os.buildNumber'], base.build),
    architecture: sectorField('architecture', 'Arquitectura', passport.inventory.os.architecture, e['inventory.os.architecture'], base.architecture),
    bootMode: sectorField('bootMode', 'Modo de BIOS / Firmware', passport.configuration.bootMode === 'UNKNOWN' ? null : passport.configuration.bootMode, e['configuration.bootMode'], base.bootMode || { fieldKey: 'bootMode', label: 'Modo de BIOS / Firmware', value: '', source: 'No registrado', provenance: 'UNKNOWN', confidence: 'DECLARED_ONLY', timestamp: '' }),
    secureBoot: sectorField('secureBoot', 'Estado de Secure Boot', secure, e['configuration.secureBootEnabled'], base.secureBoot || { fieldKey: 'secureBoot', label: 'Estado de Secure Boot', value: '', source: 'No registrado', provenance: 'UNKNOWN', confidence: 'DECLARED_ONLY', timestamp: '' }),
  };
}


const sectorWindowsPaths = {
  edition: 'inventory.os.caption', version: 'inventory.os.version', build: 'inventory.os.buildNumber', architecture: 'inventory.os.architecture',
} as const;
type SectorWindowsKey = keyof typeof sectorWindowsPaths;

export interface Sector00V2SaveResult {
  passport: Sector00Passport;
  technicalPassport: TechnicalPassportV2;
  retainedByAuthority: SectorWindowsKey[];
}

/**
 * Differential Sector 00 bridge. Account/profile fields remain local to Sector 00; simulated practice
 * never enters V2; manual Windows edits become USER_ENTERED candidates without erasing agent evidence.
 */
export function saveSector00MissionToPassportV2(
  initial: Sector00Passport,
  edited: Sector00Passport,
  storage?: HardwareRecordStorage | null,
  nowUtc = new Date().toISOString(),
): Sector00V2SaveResult {
  const current = loadTechnicalPassportV2(storage);
  const candidates: PassportCandidate[] = [];
  const simulated = new Set<SectorWindowsKey>();
  for (const key of Object.keys(sectorWindowsPaths) as SectorWindowsKey[]) {
    const path = sectorWindowsPaths[key];
    if (edited[key].provenance === 'SIMULATED') { simulated.add(key); continue; }
    const currentValue = clean(readPassportPath(current, path));
    const nextValue = clean(edited[key].value);
    if (nextValue !== currentValue) {
      candidates.push({
        path, value: nextValue || null,
        evidence: {
          provenance: nextValue ? 'USER_ENTERED' : 'UNKNOWN', source: 'classic:Tomo02Sector00Mission', observedAtUtc: nowUtc,
          validity: nextValue ? 'VALID' : 'UNKNOWN', unknownReason: nextValue ? null : 'Campo Windows pendiente de nueva observación en Sector 00.',
        },
      });
    }
  }
  let next = current;
  if (candidates.length) {
    next = mergeTechnicalPassportV2(current, candidates, { source: 'CLASSIC_SECTOR00_MISSION', nowUtc, summary: `${candidates.length} campo(s) Windows propuestos desde Sector 00 como USER_ENTERED.` });
    next = saveTechnicalPassportV2(next, storage, 'CLASSIC_SECTOR00_MISSION', 'Sincronización diferencial desde Sector 00.');
  }
  const retainedByAuthority = (Object.keys(sectorWindowsPaths) as SectorWindowsKey[]).filter(key => {
    if (simulated.has(key)) return false;
    const expected = clean(readPassportPath(next, sectorWindowsPaths[key]));
    return clean(edited[key].value) !== expected && next.evidenceMap[sectorWindowsPaths[key]]?.provenance === 'AGENT_REPORTED';
  });
  // Blank the four projections so V2 supplies their authoritative values; restore explicit simulations.
  const blankWindows = { ...edited, baseline: initial.baseline } as Sector00Passport;
  for (const key of Object.keys(sectorWindowsPaths) as SectorWindowsKey[]) {
    if (!simulated.has(key)) blankWindows[key] = { ...edited[key], value: '', provenance: 'UNKNOWN' };
  }
  const projected = hydrateSector00FromPassportV2(blankWindows, next);
  return { passport: projected, technicalPassport: next, retainedByAuthority };
}

function readPassportPath(passport: TechnicalPassportV2, path: string): unknown {
  return path.split('.').reduce<any>((value, key) => value?.[key], passport);
}
