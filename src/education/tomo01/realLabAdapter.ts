import { canonicalizeDataProvenance, type UniversalDataField } from '../../evoDataCore/types/provenance.types';
import type { SystemSnapshot } from '../../evoDataCore/types/system.types';
import { hasAgentPhysicalIdentity } from '../../evoLab/physicalIdentity';
import type { Tomo01LabDefinition, Tomo01LabScenario } from './labDefinitions';

export const TOMO01_REAL_INVENTORY_MAX_AGE_MS = 300_000;

function trustedField(field: UniversalDataField | undefined, nowMs: number): boolean {
  if (!field || field.value === null || field.validity !== 'VALID' || field.physicallyEligible === false || field.timingStatus === 'STALE') return false;
  if (!/^(?:cim:|node:|evo-agent:|derived:(?:cim:|node:|evo-agent:))/.test(field.source)) return false;
  if (field.expiresAtUtc && (!Number.isFinite(Date.parse(field.expiresAtUtc)) || Date.parse(field.expiresAtUtc) <= nowMs)) return false;
  const provenance = canonicalizeDataProvenance(field.provenance);
  if (provenance === 'AGENT_REPORTED' || provenance === 'MEASURED') return true;
  if (provenance !== 'DERIVED') return false;
  return Boolean(field.derivedFrom?.length && field.derivationMethod && field.lineageProvenances?.length
    && field.lineageProvenances.every(item => item === 'AGENT_REPORTED' || item === 'MEASURED' || item === 'DERIVED'));
}
const numberField = (field: UniversalDataField<number> | undefined, nowMs: number): number | null => trustedField(field, nowMs) && Number.isFinite(field!.value) ? Number(field!.value) : null;
const stringField = (field: UniversalDataField<string> | undefined, nowMs: number): string | null => trustedField(field, nowMs) && String(field!.value).trim() ? String(field!.value).trim() : null;

export interface RealLabContext {
  snapshot: SystemSnapshot | null;
  activeMachineId: string;
  workspaceSessionId: string;
  nowUtc?: string;
}
export interface RealLabEligibility {
  eligible: boolean;
  reasons: string[];
  scenario: Tomo01LabScenario | null;
}

export function resolveRealLabScenario(
  lab: Tomo01LabDefinition,
  context: RealLabContext,
): RealLabEligibility {
  const reasons: string[] = [];
  if (!lab.supportsRealSnapshot) reasons.push('Este laboratorio evalúa un protocolo de escenario; el agente actual no captura todos los instrumentos exigidos (p. ej. PresentMon/wattímetro).');
  const snapshot = context.snapshot;
  const nowMs = Date.parse(context.nowUtc || new Date().toISOString());
  const capturedMs = snapshot ? Date.parse(snapshot.capturedAtUtc) : NaN;
  const hardware = snapshot?.hardware || null;
  const physicalId = hardware?.canonicalMachine?.id || null;
  if (!snapshot || !hardware) reasons.push('No hay snapshot DataCore de hardware.');
  if (snapshot?.agentStatus !== 'CONNECTED_PAIRED' || snapshot.agentHealth?.isWindows === false) reasons.push('Se requiere EVO Local Agent Windows emparejado.');
  if (!Number.isFinite(capturedMs) || nowMs - capturedMs < -30_000 || nowMs - capturedMs > TOMO01_REAL_INVENTORY_MAX_AGE_MS) reasons.push('La captura de inventario está fuera de la ventana viva de 5 minutos.');
  if (!physicalId || !hasAgentPhysicalIdentity(hardware?.canonicalMachine) || physicalId !== context.activeMachineId) reasons.push('La identidad física SHA-256 del snapshot no coincide con la máquina activa.');

  const ramTotalBytes = hardware ? numberField(hardware.ram.totalBytes, nowMs) : null;
  const cpuThreads = hardware ? numberField(hardware.cpu.threads, nowMs) : null;
  const cpuCores = hardware ? numberField(hardware.cpu.cores, nowMs) : null;
  const cpuModel = hardware ? stringField(hardware.cpu.model, nowMs) : null;
  const build = hardware ? stringField(hardware.os.buildNumber, nowMs) : null;
  const caption = hardware ? stringField(hardware.os.caption, nowMs) : null;
  const gpuModel = hardware ? stringField(hardware.gpu.primaryModel, nowMs) : null;
  const gpuDriver = hardware ? stringField(hardware.gpu.driverVersion, nowMs) : null;
  const drives = hardware?.storage.drives.filter(drive => stringField(drive.model, nowMs)) || [];
  if (!(ramTotalBytes && ramTotalBytes > 0)) reasons.push('RAM totalBytes no tiene una lectura física válida.');
  if (!(cpuThreads && cpuThreads > 0 && cpuCores && cpuCores > 0 && cpuModel)) reasons.push('CPU modelo/cores/threads incompletos o sin procedencia elegible.');
  if (!build || !caption) reasons.push('Caption/BuildNumber de Windows ausentes o inválidos.');
  if (!gpuModel) reasons.push('Modelo primario de GPU ausente o inelegible.');
  if (!drives.length) reasons.push('No hay unidades físicas con modelo válido.');
  if (reasons.length) return { eligible: false, reasons, scenario: null };

  const driveRows = drives.map(drive => [
    stringField(drive.model, nowMs) || 'UNKNOWN',
    stringField(drive.mediaType, nowMs) || 'UNKNOWN',
    stringField(drive.interfaceType, nowMs) || 'UNKNOWN',
    numberField(drive.sizeGb, nowMs) ?? null,
  ]);
  const moduleRows = hardware!.ram.modules.map(module => [
    stringField(module.deviceLocator, nowMs) || 'UNKNOWN',
    numberField(module.capacityGb, nowMs),
    numberField(module.configuredClockMhz, nowMs) ?? 'UNKNOWN',
  ]);
  const scenario: Tomo01LabScenario = {
    scenarioId: `${lab.scenario.scenarioId}:real:${snapshot!.snapshotId}`,
    title: 'Snapshot CIM/DataCore de esta PC Windows',
    context: 'Lectura de sólo inventario normalizada por EVO Local Agent. Cada valor conserva límites del proveedor; no equivale a inspección eléctrica directa.',
    mode: 'REAL', provenance: 'AGENT_REPORTED', source: `EVO_DATACORE:${snapshot!.snapshotId}`,
    capturedAtUtc: snapshot!.capturedAtUtc, machineId: physicalId, sessionId: snapshot!.sessionId, snapshotId: snapshot!.snapshotId,
    values: { ramTotalBytes, cpuThreads, cpuCores, windowsBuild: build, gpuAdapterRamRaw: null },
    facts: [
      { label: 'Machine ID', value: physicalId!, provenance: 'AGENT_REPORTED' },
      { label: 'Snapshot', value: `${snapshot!.snapshotId} · seq ${snapshot!.sequence}`, provenance: 'AGENT_REPORTED' },
      { label: 'Captura', value: snapshot!.capturedAtUtc, provenance: 'AGENT_REPORTED' },
    ],
    tables: [
      { title: 'CPU y Windows reportados', columns: ['Campo', 'Valor', 'Procedencia'], rows: [['CPU', `${cpuModel} · ${cpuCores} cores / ${cpuThreads} threads`, 'AGENT_REPORTED'], ['Windows', `${caption} · build ${build}`, 'AGENT_REPORTED'], ['GPU', `${gpuModel} · driver ${gpuDriver || 'UNKNOWN'} · VRAM sin AdapterRAM clásico`, 'AGENT_REPORTED / UNKNOWN por campo']] },
      { title: 'Módulos RAM', columns: ['Locator', 'Capacidad GiB reportada', 'Clock configurado'], rows: moduleRows.length ? moduleRows : [['Módulos agregados', ramTotalBytes! / (1024 ** 3), 'Consultar módulos individualmente']] },
      { title: 'Unidades físicas', columns: ['Modelo', 'MediaType', 'BusType', 'Size GiB reportado'], rows: driveRows },
    ],
    command: lab.scenario.command,
    limits: ['AGENT_REPORTED depende del proveedor/fabricante.', 'La VRAM no se infiere de Win32_VideoController.AdapterRAM.', 'El inventario puede quedar STALE después; esta evidencia conserva el snapshot original.'],
  };
  return { eligible: true, reasons: [], scenario };
}

import { hashReportPayload } from '../../services/reportIntegrity';
import type { LabParameterValue } from './labExperimentDefinitions';
import type { Tomo01RealInventoryBinding } from './labExperimentEngine';

export interface RealInventoryExperimentProjection {
  eligible: boolean;
  reasons: string[];
  binding: Tomo01RealInventoryBinding | null;
  parameters: Record<string, LabParameterValue> | null;
}

/**
 * Projects an eligible DataCore capture into the fixed two-DIMM/one-disk G bank.
 * It never truncates extra DIMMs/disks and never invents AdapterRAM: DataCore does
 * not retain that raw uint32, so -1 is an explicit RAW_UNAVAILABLE sentinel.
 */
export function projectRealInventoryExperiment(
  lab: Tomo01LabDefinition,
  context: RealLabContext,
): RealInventoryExperimentProjection {
  const eligibility = resolveRealLabScenario(lab, context);
  const reject = (reasons: string[]): RealInventoryExperimentProjection => ({ eligible: false, reasons, binding: null, parameters: null });
  if (!eligibility.eligible || !eligibility.scenario || !context.snapshot?.hardware) return reject(eligibility.reasons);
  if (lab.moduleCode !== 'G') return reject(['REAL_INVENTORY sólo está implementado para normalización G; los demás bancos ejecutan modelos SIMULATED.']);
  const nowMs = Date.parse(context.nowUtc || new Date().toISOString());
  const hardware = context.snapshot.hardware;
  if (hardware.ram.modules.length !== 2) return reject([`El banco G actual exige exactamente 2 DIMM reportados; recibidos ${hardware.ram.modules.length}. No se trunca inventario.`]);
  if (hardware.storage.drives.length !== 1) return reject([`El banco G actual exige exactamente 1 unidad física; recibidas ${hardware.storage.drives.length}.`]);
  const [dimm1, dimm2] = hardware.ram.modules; const drive = hardware.storage.drives[0];
  const dimm1Gb = numberField(dimm1.capacityGb, nowMs); const dimm2Gb = numberField(dimm2.capacityGb, nowMs);
  const diskGb = numberField(drive.sizeGb, nowMs); const cores = numberField(hardware.cpu.cores, nowMs); const threads = numberField(hardware.cpu.threads, nowMs);
  if (!(dimm1Gb && dimm2Gb && diskGb && cores && threads)) return reject(['Capacidades DIMM/disco o cores/threads carecen de campos físicos válidos.']);
  const dimm1Bytes = Math.round(dimm1Gb * 1024 ** 3); const dimm2Bytes = Math.round(dimm2Gb * 1024 ** 3);
  if (dimm1Bytes + dimm2Bytes !== Number(eligibility.scenario.values.ramTotalBytes)) return reject(['La suma de DIMM no coincide con RAM total del snapshot; se rechaza la proyección.']);
  const rawMedia = stringField(drive.mediaType, nowMs); const rawBus = stringField(drive.interfaceType, nowMs);
  const clockField = numberField(dimm2.configuredClockMhz, nowMs);
  const parameters: Record<string, LabParameterValue> = {
    dimm1Bytes, dimm2Bytes, dimm2Clock: clockField && clockField > 0 ? Math.round(clockField) : 0,
    adapterRamRaw: -1, cpuCores: Math.round(cores), cpuThreads: Math.round(threads), diskBytes: Math.round(diskGb * 1e9),
    mediaType: rawMedia === 'SSD' || rawMedia === 'HDD' ? rawMedia : 'UNSPECIFIED',
    busType: rawBus === 'NVMe' || rawBus === 'SATA' ? rawBus : 'UNKNOWN',
  };
  const snapshotHash = hashReportPayload({ snapshotId: context.snapshot.snapshotId, sequence: context.snapshot.sequence, capturedAtUtc: context.snapshot.capturedAtUtc, hardware });
  const binding: Tomo01RealInventoryBinding = {
    machineId: eligibility.scenario.machineId!, snapshotId: context.snapshot.snapshotId,
    sessionId: context.snapshot.sessionId, capturedAtUtc: context.snapshot.capturedAtUtc, snapshotHash, parameters,
  };
  return { eligible: true, reasons: [], binding, parameters };
}
