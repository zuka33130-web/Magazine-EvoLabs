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
