// ============================================================================
// EVO DATA CORE V1 — HARDWARE NORMALIZER
// Normalizes raw EVO Local Agent /v1/machine responses into UniversalDataField
// contracts and canonical Machine entities without inventing missing fields.
// ============================================================================

import { MachineAdapter } from '../../components/evoLabCore/services/machineAdapter';
import type {
  DataProvenance,
  DataValidity,
  UniversalDataField,
} from '../types/provenance.types';
import { canonicalizeDataProvenance, createDataField, createDerivedDataField, createUnknownField, downgradeFieldToUserEntered } from '../types/provenance.types';
import type {
  HardwareCategorySnapshot,
  HardwareGpuAdapter,
  HardwareRamModule,
  HardwareStorageDrive,
} from '../types/hardware.types';

export interface HardwareNormalizationContext {
  sessionId: string;
  sequence: number;
  nowMs?: number;
  /** USER_RECORD is clipboard/manual evidence, never an authenticated host capture. */
  origin?: 'LOCAL_AGENT' | 'USER_RECORD';
  /** Inventory captures older than five minutes remain visible but become STALE. */
  maxAgeMs?: number;
}

function mapProvenance(raw: unknown): DataProvenance {
  switch (raw) {
    case 'AGENT_REPORTED':
      return 'AGENT_REPORTED';
    case 'DERIVED':
      return 'DERIVED';
    case 'MEASURED':
      return 'MEASURED';
    case 'SYSTEM_REPORTED':
    case 'DETECTED':
      return 'SYSTEM_REPORTED';
    case 'BROWSER_REPORTED':
      return 'BROWSER_REPORTED';
    case 'USER_ENTERED':
      return 'USER_ENTERED';
    case 'CALCULATED':
      return 'DERIVED';
    case 'ESTIMATED':
      return 'ESTIMATED';
    case 'SIMULATED':
      return 'SIMULATED';
    default:
      return 'UNKNOWN';
  }
}

function finitePositiveNumber(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : null;
}

function finiteNonNegativeInteger(val: unknown): number | null {
  return typeof val === 'number' && Number.isSafeInteger(val) && val >= 0 ? val : null;
}

function finiteNonNegativeNumber(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : null;
}

function validText(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.toUpperCase() === 'UNKNOWN' || trimmed === 'Default string') {
    return null;
  }
  return trimmed;
}

export function createUnavailableHardwareSnapshot(
  error: string,
  ctx: HardwareNormalizationContext,
  validity: DataValidity = 'UNAVAILABLE'
): HardwareCategorySnapshot {
  const capturedAtUtc = new Date(ctx.nowMs ?? Date.now()).toISOString();
  const baseOpts = {
    source: 'evo-agent:/v1/machine',
    capturedAtUtc,
    validity,
    category: 'hardware' as const,
    sequence: ctx.sequence,
    sessionId: ctx.sessionId,
  };

  const cpu = {
    model: createUnknownField<string>('hardware.cpu.model', 'text', error, baseOpts),
    cores: createUnknownField<number>('hardware.cpu.cores', 'cores', error, baseOpts),
    threads: createUnknownField<number>('hardware.cpu.threads', 'threads', error, baseOpts),
    maxClockMhz: createUnknownField<number>('hardware.cpu.maxClockMhz', 'MHz', error, baseOpts),
    currentClockMhz: createUnknownField<number>('hardware.cpu.currentClockMhz', 'MHz', error, baseOpts),
    socket: createUnknownField<string>('hardware.cpu.socket', 'text', error, baseOpts),
    architecture: createUnknownField<string>('hardware.cpu.architecture', 'text', error, baseOpts),
  };

  const gpu = {
    primaryModel: createUnknownField<string>('hardware.gpu.primaryModel', 'text', error, baseOpts),
    vramGb: createUnknownField<number>('hardware.gpu.vramGb', 'GB', error, baseOpts),
    isDedicated: createUnknownField<boolean>('hardware.gpu.isDedicated', 'boolean', error, baseOpts),
    driverVersion: createUnknownField<string>('hardware.gpu.driverVersion', 'text', error, baseOpts),
    adapters: [] as HardwareGpuAdapter[],
  };

  const ram = {
    totalGb: createUnknownField<number>('hardware.ram.totalGb', 'GB', error, baseOpts),
    totalBytes: createUnknownField<number>('hardware.ram.totalBytes', 'bytes', error, baseOpts),
    modulesCount: createUnknownField<number>('hardware.ram.modulesCount', 'count', error, baseOpts),
    configuredSpeedMts: createUnknownField<number>('hardware.ram.configuredSpeedMts', 'MT/s', error, baseOpts),
    spdSpeedMts: createUnknownField<number>('hardware.ram.spdSpeedMts', 'MT/s', error, baseOpts),
    type: createUnknownField<string>('hardware.ram.type', 'text', error, baseOpts),
    channels: createUnknownField<number>('hardware.ram.channels', 'channels', error, baseOpts),
    modules: [] as HardwareRamModule[],
  };

  const storage = {
    primaryModel: createUnknownField<string>('hardware.storage.primaryModel', 'text', error, baseOpts),
    primaryCapacityGb: createUnknownField<number>('hardware.storage.primaryCapacityGb', 'GB', error, baseOpts),
    primaryType: createUnknownField<string>('hardware.storage.primaryType', 'text', error, baseOpts),
    totalCapacityGb: createUnknownField<number>('hardware.storage.totalCapacityGb', 'GB', error, baseOpts),
    drives: [] as HardwareStorageDrive[],
  };

  const motherboard = {
    manufacturer: createUnknownField<string>('hardware.motherboard.manufacturer', 'text', error, baseOpts),
    model: createUnknownField<string>('hardware.motherboard.model', 'text', error, baseOpts),
    version: createUnknownField<string>('hardware.motherboard.version', 'text', error, baseOpts),
  };

  const bios = {
    vendor: createUnknownField<string>('hardware.bios.vendor', 'text', error, baseOpts),
    version: createUnknownField<string>('hardware.bios.version', 'text', error, baseOpts),
    releaseDate: createUnknownField<string>('hardware.bios.releaseDate', 'text', error, baseOpts),
  };

  const os = {
    caption: createUnknownField<string>('hardware.os.caption', 'text', error, baseOpts),
    version: createUnknownField<string>('hardware.os.version', 'text', error, baseOpts),
    buildNumber: createUnknownField<string>('hardware.os.buildNumber', 'text', error, baseOpts),
    architecture: createUnknownField<string>('hardware.os.architecture', 'text', error, baseOpts),
    lastBootUpTime: createUnknownField<string>('hardware.os.lastBootUpTime', 'text', error, baseOpts),
  };

  const network = {
    adaptersCount: createUnknownField<number>('hardware.network.adaptersCount', 'count', error, baseOpts),
    adapters: [] as HardwareCategorySnapshot['network']['adapters'],
  };

  const temperatures = {
    cpuPackageCelsius: createUnknownField<number>('hardware.temperatures.cpuPackageCelsius', '°C', error, baseOpts),
    gpuCoreCelsius: createUnknownField<number>('hardware.temperatures.gpuCoreCelsius', '°C', error, baseOpts),
    systemAmbientCelsius: createUnknownField<number>('hardware.temperatures.systemAmbientCelsius', '°C', error, baseOpts),
  };

  const fields = collectFieldsMap(cpu, gpu, ram, storage, motherboard, bios, os, network, temperatures);

  return {
    category: 'hardware',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.sequence,
    agentConnected: false,
    error,
    cpu,
    gpu,
    ram,
    storage,
    motherboard,
    bios,
    os,
    network,
    temperatures,
    canonicalMachine: null,
    fields,
  };
}

export function normalizeHardwarePayload(
  raw: any,
  ctx: HardwareNormalizationContext
): HardwareCategorySnapshot {
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    raw.error ||
    raw.status === 'ERROR' ||
    raw.status === 401 ||
    raw.status === 403 ||
    raw.status === 503 ||
    ['PLATFORM_NOT_SUPPORTED', 'PLATFORM_UNSUPPORTED', 'AGENT_NOT_CONNECTED', 'PAIRING_REQUIRED', 'CAPTURE_FAILED'].includes(raw.code) ||
    raw.code === 'UNAUTHORIZED_TOKEN' ||
    raw.hardware === null
  ) {
    const rawCode = typeof raw?.code === 'string' ? raw.code : '';
    const rawMessage = String(raw?.message || raw?.error || rawCode || 'HARDWARE_PAYLOAD_UNAVAILABLE');
    const err = rawCode && !rawMessage.toUpperCase().includes(rawCode.toUpperCase())
      ? `${rawCode}: ${rawMessage}`
      : rawMessage;
    return createUnavailableHardwareSnapshot(err, ctx, 'UNAVAILABLE');
  }

  let isUserRecord = ctx.origin === 'USER_RECORD' || raw?.source === 'WINDOWS_CIM_WMI_CLIPBOARD' || raw?.overallProvenance === 'USER_ENTERED';
  if (isUserRecord) {
    raw = {
      ...raw,
      source: 'WINDOWS_CIM_WMI_CLIPBOARD',
      overallProvenance: 'USER_ENTERED',
      machineId: undefined,
      machineIdentity: undefined,
    };
  }
  raw = MachineAdapter.normalizeAgentPayload(raw);
  isUserRecord = isUserRecord || raw?.source === 'WINDOWS_CIM_WMI_CLIPBOARD' || raw?.overallProvenance === 'USER_ENTERED';
  if (isUserRecord) {
    raw = { ...raw, source: 'WINDOWS_CIM_WMI_CLIPBOARD', overallProvenance: 'USER_ENTERED', machineId: undefined, machineIdentity: undefined };
  }
  const hasIdentifiableHardware = Boolean(
    validText(raw?.cpu?.name ?? raw?.cpu?.model) ||
    finitePositiveNumber(raw?.ram?.totalCapacityGB ?? raw?.ram?.sizeGb) !== null ||
    (Array.isArray(raw?.ram?.modules) && raw.ram.modules.some((m: any) => finitePositiveNumber(m?.capacityGB ?? m?.capacityGb) !== null)) ||
    (Array.isArray(raw?.gpu) && raw.gpu.some((g: any) => validText(g?.name ?? g?.model))) ||
    validText(raw?.primaryGpu?.name ?? raw?.primaryGpu?.model)
  );
  if (!hasIdentifiableHardware) {
    return createUnavailableHardwareSnapshot(
      'CAPTURE_FAILED: el payload no contiene CPU, RAM ni GPU identificables.',
      ctx,
      'ERROR'
    );
  }

  const nowMs = ctx.nowMs ?? Date.now();
  const hasSourceTimestamp = typeof raw.timestamp === 'string' && Number.isFinite(Date.parse(raw.timestamp));
  if (!isUserRecord && !hasSourceTimestamp) {
    return createUnavailableHardwareSnapshot('INVALID_HARDWARE_TIMESTAMP: no se sustituye por la hora de recepción.', ctx, 'ERROR');
  }
  const capturedMs = hasSourceTimestamp ? Date.parse(raw.timestamp) : nowMs;
  if (!isUserRecord && capturedMs - nowMs > 120_000) {
    return createUnavailableHardwareSnapshot('INVALID_HARDWARE_TIMESTAMP_CLOCK_SKEW', ctx, 'ERROR');
  }
  const capturedAtUtc = new Date(capturedMs).toISOString();
  const stale = !isUserRecord && nowMs - capturedMs > (ctx.maxAgeMs ?? 300_000);
  const timestampKind = !hasSourceTimestamp ? 'IMPORTED_AT' as const : 'SOURCE_CAPTURE' as const;
  const meta = {
    capturedAtUtc,
    timestampKind,
    expiresAtUtc: new Date(capturedMs + (ctx.maxAgeMs ?? 300_000)).toISOString(),
    timingStatus: stale ? 'STALE' as const : 'ON_TIME' as const,
    validity: stale ? 'STALE' as const : 'VALID' as const,
    errorMessage: stale ? 'STALE_CAPTURE' : null,
    category: 'hardware' as const,
    sequence: ctx.sequence,
    sessionId: ctx.sessionId,
  };

  const hasEnvelopeDeclaration = raw.provenance !== undefined || raw.overallProvenance !== undefined;
  const payloadProv: DataProvenance = isUserRecord ? 'USER_ENTERED' : mapProvenance(raw.provenance ?? raw.overallProvenance);
  const envelopeExplicitlyUnknown = !isUserRecord && hasEnvelopeDeclaration && canonicalizeDataProvenance(payloadProv) === 'UNKNOWN';
  const defaultReportedProv: DataProvenance = isUserRecord ? 'USER_ENTERED'
    : ['AGENT_REPORTED', 'SYSTEM_REPORTED', 'MEASURED', 'DETECTED', 'BROWSER_REPORTED', 'SIMULATED', 'ESTIMATED'].includes(payloadProv)
      ? payloadProv : 'UNKNOWN';
  const provenanceError = !isUserRecord && defaultReportedProv === 'UNKNOWN'
    ? 'PROVENANCE_UNKNOWN: el payload identificable no acredita origen AGENT_REPORTED; valores no elegibles como evidencia física.'
    : null;
  const reportedProvenance = (value: unknown): DataProvenance => {
    const mapped = value === undefined || value === null ? defaultReportedProv : mapProvenance(value);
    if (isUserRecord) return value !== undefined && value !== null && canonicalizeDataProvenance(mapped) === 'UNKNOWN' ? 'UNKNOWN' : 'USER_ENTERED';
    // A nested claim can retain or reduce envelope trust, never elevate it.
    if (envelopeExplicitlyUnknown) return 'UNKNOWN';
    const physicalClaims: DataProvenance[] = ['AGENT_REPORTED', 'SYSTEM_REPORTED', 'DETECTED', 'MEASURED', 'DERIVED', 'CALCULATED'];
    if (defaultReportedProv === 'SIMULATED' && physicalClaims.includes(mapped)) return 'SIMULATED';
    if (defaultReportedProv === 'BROWSER_REPORTED' && physicalClaims.includes(mapped)) return 'BROWSER_REPORTED';
    return mapped;
  };

  const classificationMeta = (provenance: DataProvenance, derivedFrom: string[], derivationMethod: string) => ({
    derivedFrom,
    derivationMethod,
    lineageProvenances: [canonicalizeDataProvenance(provenance)],
  });

  // 1. CPU
  const rawCpu = raw.cpu || {};
  const cpuProv = reportedProvenance(rawCpu.provenance);
  const cpuModelStr = validText(rawCpu.name || rawCpu.model);
  const cpuCoresNum = finitePositiveNumber(rawCpu.numberOfCores ?? rawCpu.cores);
  const cpuThreadsNum = finitePositiveNumber(rawCpu.numberOfLogicalProcessors ?? rawCpu.threads);
  const cpuMaxClk = finitePositiveNumber(rawCpu.maxClockSpeedMhz ?? rawCpu.maxClockMhz);
  const cpuCurClk = finitePositiveNumber(rawCpu.currentClockSpeedMhz ?? rawCpu.currentClockMhz);
  const cpuSocketStr = validText(rawCpu.socketDesignation ?? rawCpu.socket);
  const cpuArchStr = validText(rawCpu.architecture);

  const cpu = {
    model: cpuModelStr
      ? createDataField({ id: 'hardware.cpu.model', value: cpuModelStr, unit: 'text', source: 'cim:Win32_Processor.Name', provenance: cpuProv, ...meta })
      : createUnknownField<string>('hardware.cpu.model', 'text', 'CPU_MODEL_NOT_REPORTED', { source: 'cim:Win32_Processor', ...meta }),
    cores: cpuCoresNum !== null
      ? createDataField({ id: 'hardware.cpu.cores', value: cpuCoresNum, unit: 'cores', source: 'cim:Win32_Processor.NumberOfCores', provenance: cpuProv, ...meta })
      : createUnknownField<number>('hardware.cpu.cores', 'cores', 'CPU_CORES_NOT_REPORTED', { source: 'cim:Win32_Processor', ...meta }),
    threads: cpuThreadsNum !== null
      ? createDataField({ id: 'hardware.cpu.threads', value: cpuThreadsNum, unit: 'threads', source: 'cim:Win32_Processor.NumberOfLogicalProcessors', provenance: cpuProv, ...meta })
      : createUnknownField<number>('hardware.cpu.threads', 'threads', 'CPU_THREADS_NOT_REPORTED', { source: 'cim:Win32_Processor', ...meta }),
    maxClockMhz: cpuMaxClk !== null
      ? createDataField({ id: 'hardware.cpu.maxClockMhz', value: cpuMaxClk, unit: 'MHz', source: 'cim:Win32_Processor.MaxClockSpeed', provenance: cpuProv, ...meta })
      : createUnknownField<number>('hardware.cpu.maxClockMhz', 'MHz', 'CPU_MAX_CLOCK_UNAVAILABLE', { source: 'cim:Win32_Processor', ...meta }),
    currentClockMhz: cpuCurClk !== null
      ? createDataField({ id: 'hardware.cpu.currentClockMhz', value: cpuCurClk, unit: 'MHz', source: 'cim:Win32_Processor.CurrentClockSpeed', provenance: cpuProv, ...meta })
      : createUnknownField<number>('hardware.cpu.currentClockMhz', 'MHz', 'CPU_CURRENT_CLOCK_UNAVAILABLE', { source: 'cim:Win32_Processor', ...meta }),
    socket: cpuSocketStr
      ? createDataField({ id: 'hardware.cpu.socket', value: cpuSocketStr, unit: 'text', source: 'cim:Win32_Processor.SocketDesignation', provenance: cpuProv, ...meta })
      : createUnknownField<string>('hardware.cpu.socket', 'text', 'CPU_SOCKET_UNAVAILABLE', { source: 'cim:Win32_Processor', ...meta }),
    architecture: cpuArchStr
      ? createDataField({ id: 'hardware.cpu.architecture', value: cpuArchStr, unit: 'text', source: 'cim:Win32_Processor.Architecture', provenance: cpuProv, ...meta })
      : createUnknownField<string>('hardware.cpu.architecture', 'text', 'CPU_ARCH_UNAVAILABLE', { source: 'cim:Win32_Processor', ...meta }),
  };

  // 2. GPU
  const rawGpus: any[] = Array.isArray(raw.gpu)
    ? raw.gpu
    : raw.primaryGpu
    ? [raw.primaryGpu]
    : [];
  const primaryRawGpu = raw.primaryGpu || rawGpus.find((g) => g?.isDedicated) || rawGpus[0] || null;
  const primaryGpuProv = reportedProvenance(primaryRawGpu?.provenance);
  const primaryGpuModel = validText(primaryRawGpu?.name || primaryRawGpu?.model);
  const primaryVram = primaryRawGpu?.isDedicated === true && primaryRawGpu?.vramReliable !== false
    ? finitePositiveNumber(primaryRawGpu?.adapterRAM_GB ?? primaryRawGpu?.vramGb)
    : null;
  const primaryDedicated = typeof primaryRawGpu?.isDedicated === 'boolean' ? primaryRawGpu.isDedicated : null;
  const primaryDriver = validText(primaryRawGpu?.driverVersion);

  const adapters: HardwareGpuAdapter[] = rawGpus.map((g, idx) => {
    const gpuItemProv = reportedProvenance(g?.provenance);
    const gName = validText(g?.name || g?.model);
    const gDriver = validText(g?.driverVersion);
    const gVram = g?.isDedicated === true && g?.vramReliable !== false ? finitePositiveNumber(g?.adapterRAM_GB ?? g?.vramGb) : null;
    const gDedicated = typeof g?.isDedicated === 'boolean' ? g.isDedicated : null;
    const resStr =
      g?.currentHorizontalResolution && g?.currentVerticalResolution
        ? `${g.currentHorizontalResolution}x${g.currentVerticalResolution}`
        : validText(g?.resolution);
    const refresh = finitePositiveNumber(g?.currentRefreshRate ?? g?.refreshHz);

    return {
      name: gName
        ? createDataField({ id: `hardware.gpu.adapters.${idx}.name`, value: gName, unit: 'text', source: 'cim:Win32_VideoController.Name', provenance: gpuItemProv, ...meta })
        : createUnknownField(`hardware.gpu.adapters.${idx}.name`, 'text', 'GPU_NAME_UNAVAILABLE', { source: 'cim:Win32_VideoController', ...meta }),
      driverVersion: gDriver
        ? createDataField({ id: `hardware.gpu.adapters.${idx}.driverVersion`, value: gDriver, unit: 'text', source: 'cim:Win32_VideoController.DriverVersion', provenance: gpuItemProv, ...meta })
        : createUnknownField(`hardware.gpu.adapters.${idx}.driverVersion`, 'text', 'GPU_DRIVER_UNAVAILABLE', { source: 'cim:Win32_VideoController', ...meta }),
      vramGb: gVram !== null
        ? createDataField({ id: `hardware.gpu.adapters.${idx}.vramGb`, value: gVram, unit: 'GB', source: 'cim:Win32_VideoController.AdapterRAM', provenance: gpuItemProv, ...meta })
        : createUnknownField(`hardware.gpu.adapters.${idx}.vramGb`, 'GB', 'VRAM_UNAVAILABLE_OR_SHARED_IGPU', { source: 'cim:Win32_VideoController', ...meta }),
      isDedicated: gDedicated !== null
        ? createDataField({ id: `hardware.gpu.adapters.${idx}.isDedicated`, value: gDedicated, unit: 'boolean', source: 'cim:Win32_VideoController', provenance: 'CALCULATED', ...classificationMeta(gpuItemProv, [`hardware.gpu.adapters.${idx}.name`], 'AGENT_GPU_NAME_HEURISTIC_V1'), ...meta })
        : createUnknownField(`hardware.gpu.adapters.${idx}.isDedicated`, 'boolean', 'GPU_DEDICATION_UNKNOWN', { source: 'cim:Win32_VideoController', ...meta }),
      resolution: resStr
        ? createDataField({ id: `hardware.gpu.adapters.${idx}.resolution`, value: resStr, unit: 'px', source: 'cim:Win32_VideoController.Resolution', provenance: gpuItemProv, ...meta })
        : createUnknownField(`hardware.gpu.adapters.${idx}.resolution`, 'px', 'DISPLAY_RESOLUTION_UNAVAILABLE', { source: 'cim:Win32_VideoController', ...meta }),
      refreshRateHz: refresh !== null
        ? createDataField({ id: `hardware.gpu.adapters.${idx}.refreshRateHz`, value: refresh, unit: 'Hz', source: 'cim:Win32_VideoController.CurrentRefreshRate', provenance: gpuItemProv, ...meta })
        : createUnknownField(`hardware.gpu.adapters.${idx}.refreshRateHz`, 'Hz', 'DISPLAY_REFRESH_UNAVAILABLE', { source: 'cim:Win32_VideoController', ...meta }),
    };
  });

  const gpu = {
    primaryModel: primaryGpuModel
      ? createDataField({ id: 'hardware.gpu.primaryModel', value: primaryGpuModel, unit: 'text', source: 'cim:Win32_VideoController.Name', provenance: primaryGpuProv, ...meta })
      : createUnknownField<string>('hardware.gpu.primaryModel', 'text', 'GPU_NOT_REPORTED', { source: 'cim:Win32_VideoController', ...meta }),
    vramGb: primaryVram !== null
      ? createDataField({ id: 'hardware.gpu.vramGb', value: primaryVram, unit: 'GB', source: 'cim:Win32_VideoController.AdapterRAM', provenance: primaryGpuProv, ...meta })
      : createUnknownField<number>('hardware.gpu.vramGb', 'GB', 'VRAM_UNAVAILABLE_OR_IGPU', { source: 'cim:Win32_VideoController', ...meta }),
    isDedicated: primaryDedicated !== null
      ? createDataField({ id: 'hardware.gpu.isDedicated', value: primaryDedicated, unit: 'boolean', source: 'cim:Win32_VideoController', provenance: 'CALCULATED', ...classificationMeta(primaryGpuProv, ['hardware.gpu.primaryModel'], 'AGENT_GPU_NAME_HEURISTIC_V1'), ...meta })
      : createUnknownField<boolean>('hardware.gpu.isDedicated', 'boolean', 'GPU_TYPE_UNKNOWN', { source: 'cim:Win32_VideoController', ...meta }),
    driverVersion: primaryDriver
      ? createDataField({ id: 'hardware.gpu.driverVersion', value: primaryDriver, unit: 'text', source: 'cim:Win32_VideoController.DriverVersion', provenance: primaryGpuProv, ...meta })
      : createUnknownField<string>('hardware.gpu.driverVersion', 'text', 'GPU_DRIVER_UNAVAILABLE', { source: 'cim:Win32_VideoController', ...meta }),
    adapters,
  };

  // 3. RAM
  const rawRam = raw.ram || {};
  const ramProv = reportedProvenance(rawRam.provenance);
  const declaredRamTotalGb = finitePositiveNumber(rawRam.totalCapacityGB ?? rawRam.sizeGb);
  const declaredRamTotalBytes = finitePositiveNumber(rawRam.totalCapacityBytes);
  const ramModulesCount = finiteNonNegativeInteger(
    rawRam.modulesCount ?? (Array.isArray(rawRam.modules) ? rawRam.modules.length : null)
  );
  const ramCfgSpeed = finitePositiveNumber(rawRam.configuredSpeedMhz ?? rawRam.configuredSpeedMts);
  const ramSpdSpeed = finitePositiveNumber(rawRam.spdSpeedMhz ?? rawRam.spdSpeedMts);
  const ramTypeStr = validText(rawRam.type);
  const ramChannels = finitePositiveNumber(rawRam.channels); // 0 in agent = UNKNOWN

  const rawModules: any[] = Array.isArray(rawRam.modules) ? rawRam.modules : [];
  const modules: HardwareRamModule[] = rawModules.map((m, idx) => {
    const moduleProv = reportedProvenance(m?.provenance);
    const capGb = finitePositiveNumber(m?.capacityGB ?? m?.capacityGb);
    const mfr = validText(m?.manufacturer);
    const part = validText(m?.partNumber);
    const cfgMhz = finitePositiveNumber(m?.configuredClockSpeedMhz);
    const spdMhz = finitePositiveNumber(m?.speedMhz);
    const locator = validText(m?.deviceLocator);
    const bank = validText(m?.bankLabel);
    const mType = validText(m?.memoryTypeStr);

    return {
      capacityGb: capGb !== null
        ? createDataField({ id: `hardware.ram.modules.${idx}.capacityGb`, value: capGb, unit: 'GB', source: 'cim:Win32_PhysicalMemory.Capacity', provenance: moduleProv, ...meta })
        : createUnknownField(`hardware.ram.modules.${idx}.capacityGb`, 'GB', 'DIMM_CAPACITY_UNAVAILABLE', { source: 'cim:Win32_PhysicalMemory', ...meta }),
      manufacturer: mfr
        ? createDataField({ id: `hardware.ram.modules.${idx}.manufacturer`, value: mfr, unit: 'text', source: 'cim:Win32_PhysicalMemory.Manufacturer', provenance: moduleProv, ...meta })
        : createUnknownField(`hardware.ram.modules.${idx}.manufacturer`, 'text', 'DIMM_MANUFACTURER_UNAVAILABLE', { source: 'cim:Win32_PhysicalMemory', ...meta }),
      partNumber: part
        ? createDataField({ id: `hardware.ram.modules.${idx}.partNumber`, value: part, unit: 'text', source: 'cim:Win32_PhysicalMemory.PartNumber', provenance: moduleProv, ...meta })
        : createUnknownField(`hardware.ram.modules.${idx}.partNumber`, 'text', 'DIMM_PART_NUMBER_UNAVAILABLE', { source: 'cim:Win32_PhysicalMemory', ...meta }),
      configuredClockMhz: cfgMhz !== null
        ? createDataField({ id: `hardware.ram.modules.${idx}.configuredClockMhz`, value: cfgMhz, unit: 'MT/s', source: 'cim:Win32_PhysicalMemory.ConfiguredClockSpeed', provenance: moduleProv, ...meta })
        : createUnknownField(`hardware.ram.modules.${idx}.configuredClockMhz`, 'MT/s', 'DIMM_CLOCK_UNAVAILABLE', { source: 'cim:Win32_PhysicalMemory', ...meta }),
      speedMhz: spdMhz !== null
        ? createDataField({ id: `hardware.ram.modules.${idx}.speedMhz`, value: spdMhz, unit: 'MT/s', source: 'cim:Win32_PhysicalMemory.Speed', provenance: moduleProv, ...meta })
        : createUnknownField(`hardware.ram.modules.${idx}.speedMhz`, 'MT/s', 'DIMM_SPD_UNAVAILABLE', { source: 'cim:Win32_PhysicalMemory', ...meta }),
      deviceLocator: locator
        ? createDataField({ id: `hardware.ram.modules.${idx}.deviceLocator`, value: locator, unit: 'text', source: 'cim:Win32_PhysicalMemory.DeviceLocator', provenance: moduleProv, ...meta })
        : createUnknownField(`hardware.ram.modules.${idx}.deviceLocator`, 'text', 'DIMM_LOCATOR_UNAVAILABLE', { source: 'cim:Win32_PhysicalMemory', ...meta }),
      bankLabel: bank
        ? createDataField({ id: `hardware.ram.modules.${idx}.bankLabel`, value: bank, unit: 'text', source: 'cim:Win32_PhysicalMemory.BankLabel', provenance: moduleProv, ...meta })
        : createUnknownField(`hardware.ram.modules.${idx}.bankLabel`, 'text', 'DIMM_BANK_UNAVAILABLE', { source: 'cim:Win32_PhysicalMemory', ...meta }),
      memoryType: mType
        ? createDataField({ id: `hardware.ram.modules.${idx}.memoryType`, value: mType, unit: 'text', source: 'cim:Win32_PhysicalMemory.SMBIOSMemoryType', provenance: moduleProv, ...meta })
        : createUnknownField(`hardware.ram.modules.${idx}.memoryType`, 'text', 'SMBIOS_MEMORY_TYPE_UNKNOWN', { source: 'cim:Win32_PhysicalMemory', ...meta }),
    };
  });

  const hasRamModuleInventory = Array.isArray(rawRam.modules);
  const allRamModulesKnown = hasRamModuleInventory && rawModules.length > 0 && rawModules.every(
    (m) => finitePositiveNumber(m?.capacityGB ?? m?.capacityGb) !== null
  );
  const modulesRamGb = allRamModulesKnown
    ? rawModules.reduce((sum, m) => sum + finitePositiveNumber(m?.capacityGB ?? m?.capacityGb)!, 0)
    : null;
  const ramContradiction = modulesRamGb !== null && declaredRamTotalGb !== null && Math.abs(modulesRamGb - declaredRamTotalGb) > 0.01;
  const incompleteRamInventory = hasRamModuleInventory && !allRamModulesKnown;
  const ramTotalError = ramContradiction ? 'RAM_TOTAL_CONTRADICTS_MODULES' : incompleteRamInventory ? 'INCOMPLETE_RAM_MODULE_INVENTORY' : null;
  const ramCapacityInputs = modules.map(module => module.capacityGb);
  const ramTotalGbField: UniversalDataField<number> = ramTotalError
    ? createDataField<number>({ id: 'hardware.ram.totalGb', value: null, unit: 'GB', source: 'cim:Win32_PhysicalMemory', provenance: 'UNKNOWN', ...meta, validity: 'ERROR', errorMessage: ramTotalError })
    : modulesRamGb !== null && !stale
      ? createDerivedDataField<number>({ id: 'hardware.ram.totalGb', value: Number(modulesRamGb.toFixed(2)), unit: 'GB', source: 'cim:Win32_PhysicalMemory.Capacity', inputs: ramCapacityInputs, formula: 'round(sum(module.capacityBytes)/2^30, 2)', ...meta })
      : declaredRamTotalGb !== null
        ? createDataField<number>({ id: 'hardware.ram.totalGb', value: declaredRamTotalGb, unit: 'GB', source: 'cim:Win32_PhysicalMemory.Capacity', provenance: ramProv, ...meta })
        : modulesRamGb !== null
          ? createDerivedDataField<number>({ id: 'hardware.ram.totalGb', value: Number(modulesRamGb.toFixed(2)), unit: 'GB', source: 'cim:Win32_PhysicalMemory.Capacity', inputs: ramCapacityInputs, formula: 'round(sum(module.capacityBytes)/2^30, 2)', ...meta })
          : createUnknownField<number>('hardware.ram.totalGb', 'GB', 'RAM_CAPACITY_NOT_REPORTED', { source: 'cim:Win32_PhysicalMemory', ...meta });
  const ramTotalBytesField: UniversalDataField<number> = ramTotalError
    ? createDataField<number>({ id: 'hardware.ram.totalBytes', value: null, unit: 'bytes', source: 'cim:Win32_PhysicalMemory', provenance: 'UNKNOWN', ...meta, validity: 'ERROR', errorMessage: ramTotalError })
    : declaredRamTotalBytes !== null && ramTotalGbField.value !== null
      ? createDataField<number>({ id: 'hardware.ram.totalBytes', value: declaredRamTotalBytes, unit: 'bytes', source: 'cim:Win32_PhysicalMemory.Capacity', provenance: ramProv, ...meta })
      : ramTotalGbField.value !== null
        ? createDerivedDataField<number>({ id: 'hardware.ram.totalBytes', value: Math.round(ramTotalGbField.value * 1024 ** 3), unit: 'bytes', source: 'cim:Win32_PhysicalMemory.Capacity', inputs: [ramTotalGbField], formula: 'totalGb*2^30', ...meta })
        : createUnknownField<number>('hardware.ram.totalBytes', 'bytes', ramTotalGbField.errorMessage || 'RAM_BYTES_NOT_REPORTED', { source: 'cim:Win32_PhysicalMemory', ...meta });

  const ram = {
    totalGb: ramTotalGbField,
    totalBytes: ramTotalBytesField,
    modulesCount: ramModulesCount !== null
      ? createDataField({ id: 'hardware.ram.modulesCount', value: ramModulesCount, unit: 'count', source: 'cim:Win32_PhysicalMemory', provenance: ramProv, ...meta })
      : createUnknownField<number>('hardware.ram.modulesCount', 'count', 'RAM_MODULES_COUNT_UNAVAILABLE', { source: 'cim:Win32_PhysicalMemory', ...meta }),
    configuredSpeedMts: ramCfgSpeed !== null
      ? createDataField({ id: 'hardware.ram.configuredSpeedMts', value: ramCfgSpeed, unit: 'MT/s', source: 'cim:Win32_PhysicalMemory.ConfiguredClockSpeed', provenance: ramProv, ...meta })
      : createUnknownField<number>('hardware.ram.configuredSpeedMts', 'MT/s', 'RAM_SPEED_NOT_REPORTED', { source: 'cim:Win32_PhysicalMemory', ...meta }),
    spdSpeedMts: ramSpdSpeed !== null
      ? createDataField({ id: 'hardware.ram.spdSpeedMts', value: ramSpdSpeed, unit: 'MT/s', source: 'cim:Win32_PhysicalMemory.Speed', provenance: ramProv, ...meta })
      : createUnknownField<number>('hardware.ram.spdSpeedMts', 'MT/s', 'RAM_SPD_NOT_REPORTED', { source: 'cim:Win32_PhysicalMemory', ...meta }),
    type: ramTypeStr
      ? createDataField({ id: 'hardware.ram.type', value: ramTypeStr, unit: 'text', source: 'cim:Win32_PhysicalMemory.SMBIOSMemoryType', provenance: ramProv, ...meta })
      : createUnknownField<string>('hardware.ram.type', 'text', 'RAM_DDR_TYPE_NOT_REPORTED_BY_SMBIOS', { source: 'cim:Win32_PhysicalMemory', ...meta }),
    channels: ramChannels !== null
      ? createDataField({ id: 'hardware.ram.channels', value: ramChannels, unit: 'channels', source: 'cim:Win32_PhysicalMemory', provenance: ramProv, ...meta })
      : createUnknownField<number>('hardware.ram.channels', 'channels', 'RAM_CHANNELS_NOT_EXPOSED_BY_WMI', { source: 'cim:Win32_PhysicalMemory', ...meta }),
    modules,
  };

  // 4. Storage
  const rawDisks: any[] = Array.isArray(raw.storage) ? raw.storage : [];
  const primaryDisk = raw.primaryDisk || rawDisks[0] || null;
  const drives: HardwareStorageDrive[] = rawDisks.map((d, idx) => {
    const diskProv = reportedProvenance(d?.provenance);
    const dModel = validText(d?.model);
    const dIface = validText(d?.interfaceType);
    const dMedia = validText(d?.mediaType);
    const dType = validText(d?.storageType);
    const dSize = finitePositiveNumber(d?.sizeGB ?? d?.capacityGb);

    return {
      model: dModel
        ? createDataField({ id: `hardware.storage.drives.${idx}.model`, value: dModel, unit: 'text', source: 'cim:Win32_DiskDrive.Model', provenance: diskProv, ...meta })
        : createUnknownField(`hardware.storage.drives.${idx}.model`, 'text', 'DISK_MODEL_UNAVAILABLE', { source: 'cim:Win32_DiskDrive', ...meta }),
      interfaceType: dIface
        ? createDataField({ id: `hardware.storage.drives.${idx}.interfaceType`, value: dIface, unit: 'text', source: 'cim:Win32_DiskDrive.InterfaceType', provenance: diskProv, ...meta })
        : createUnknownField(`hardware.storage.drives.${idx}.interfaceType`, 'text', 'DISK_INTERFACE_UNAVAILABLE', { source: 'cim:Win32_DiskDrive', ...meta }),
      mediaType: dMedia
        ? createDataField({ id: `hardware.storage.drives.${idx}.mediaType`, value: dMedia, unit: 'text', source: 'cim:Win32_DiskDrive.MediaType', provenance: diskProv, ...meta })
        : createUnknownField(`hardware.storage.drives.${idx}.mediaType`, 'text', 'DISK_MEDIA_TYPE_UNAVAILABLE', { source: 'cim:Win32_DiskDrive', ...meta }),
      storageType: dType
        ? createDataField({ id: `hardware.storage.drives.${idx}.storageType`, value: dType, unit: 'text', source: 'cim:Win32_DiskDrive', provenance: 'CALCULATED', ...classificationMeta(diskProv, [`hardware.storage.drives.${idx}.model`, `hardware.storage.drives.${idx}.interfaceType`, `hardware.storage.drives.${idx}.mediaType`], 'AGENT_DISK_MEDIA_CLASSIFICATION_V1'), ...meta })
        : createUnknownField(`hardware.storage.drives.${idx}.storageType`, 'text', 'DISK_CLASSIFICATION_UNKNOWN', { source: 'cim:Win32_DiskDrive', ...meta }),
      sizeGb: dSize !== null
        ? createDataField({ id: `hardware.storage.drives.${idx}.sizeGb`, value: dSize, unit: 'GB', source: 'cim:Win32_DiskDrive.Size', provenance: diskProv, ...meta })
        : createUnknownField(`hardware.storage.drives.${idx}.sizeGb`, 'GB', 'DISK_SIZE_UNAVAILABLE', { source: 'cim:Win32_DiskDrive', ...meta }),
    };
  });

  const primaryDiskProv = reportedProvenance(primaryDisk?.provenance);
  const primaryDiskModel = validText(primaryDisk?.model);
  const primaryDiskSize = finitePositiveNumber(primaryDisk?.sizeGB ?? primaryDisk?.capacityGb);
  const primaryDiskType = validText(primaryDisk?.storageType);
  const allDiskSizesKnown = rawDisks.length > 0 && rawDisks.every(
    (d) => finitePositiveNumber(d?.sizeGB ?? d?.capacityGb) !== null
  );
  const declaredStorageGb = finitePositiveNumber(raw.totalStorageCapacityGB);
  const hasDiskInventory = Array.isArray(raw.storage);
  const diskSumGb = allDiskSizesKnown
    ? rawDisks.reduce((acc, d) => acc + finitePositiveNumber(d?.sizeGB ?? d?.capacityGb)!, 0)
    : null;
  const storageContradiction = diskSumGb !== null && declaredStorageGb !== null && Math.abs(diskSumGb - declaredStorageGb) > 0.1;
  const totalStorageSize = hasDiskInventory && !allDiskSizesKnown || storageContradiction ? null : (diskSumGb ?? declaredStorageGb);
  const totalStorageField: UniversalDataField<number> = storageContradiction
    ? createDataField<number>({ id: 'hardware.storage.totalCapacityGb', value: null, unit: 'GB', source: 'cim:Win32_DiskDrive', provenance: 'UNKNOWN', ...meta, validity: 'ERROR', errorMessage: 'STORAGE_TOTAL_CONTRADICTS_DRIVES' })
    : diskSumGb !== null
      ? createDerivedDataField<number>({ id: 'hardware.storage.totalCapacityGb', value: Number(diskSumGb.toFixed(1)), unit: 'GB', source: 'cim:Win32_DiskDrive.Size', inputs: drives.map(drive => drive.sizeGb), formula: 'round(sum(drive.sizeBytes)/2^30, 1)', ...meta })
      : declaredStorageGb !== null
        ? createDataField<number>({ id: 'hardware.storage.totalCapacityGb', value: declaredStorageGb, unit: 'GB', source: 'cim:Win32_DiskDrive.Size', provenance: primaryDiskProv, ...meta })
        : createUnknownField<number>('hardware.storage.totalCapacityGb', 'GB', hasDiskInventory && !allDiskSizesKnown ? 'INCOMPLETE_DISK_INVENTORY' : 'TOTAL_STORAGE_UNAVAILABLE', { source: 'cim:Win32_DiskDrive', ...meta });

  const storage = {
    primaryModel: primaryDiskModel
      ? createDataField({ id: 'hardware.storage.primaryModel', value: primaryDiskModel, unit: 'text', source: 'cim:Win32_DiskDrive.Model', provenance: primaryDiskProv, ...meta })
      : createUnknownField<string>('hardware.storage.primaryModel', 'text', 'PRIMARY_DISK_NOT_REPORTED', { source: 'cim:Win32_DiskDrive', ...meta }),
    primaryCapacityGb: primaryDiskSize !== null
      ? createDataField({ id: 'hardware.storage.primaryCapacityGb', value: primaryDiskSize, unit: 'GB', source: 'cim:Win32_DiskDrive.Size', provenance: primaryDiskProv, ...meta })
      : createUnknownField<number>('hardware.storage.primaryCapacityGb', 'GB', 'PRIMARY_DISK_SIZE_UNAVAILABLE', { source: 'cim:Win32_DiskDrive', ...meta }),
    primaryType: primaryDiskType
      ? createDataField({ id: 'hardware.storage.primaryType', value: primaryDiskType, unit: 'text', source: 'cim:Win32_DiskDrive', provenance: 'CALCULATED', ...classificationMeta(primaryDiskProv, ['cim:Win32_DiskDrive.Model', 'cim:Win32_DiskDrive.InterfaceType', 'cim:Win32_DiskDrive.MediaType'], 'AGENT_DISK_MEDIA_CLASSIFICATION_V1'), ...meta })
      : createUnknownField<string>('hardware.storage.primaryType', 'text', 'PRIMARY_DISK_TYPE_UNKNOWN', { source: 'cim:Win32_DiskDrive', ...meta }),
    totalCapacityGb: totalStorageField,
    drives,
  };

  // 5. Motherboard & BIOS
  const rawBoard = raw.motherboard || {};
  const boardProv = reportedProvenance(rawBoard.provenance);
  const mbMfr = validText(rawBoard.manufacturer);
  const mbModel = validText(rawBoard.product || rawBoard.model);
  const mbVer = validText(rawBoard.version);
  const motherboard = {
    manufacturer: mbMfr
      ? createDataField({ id: 'hardware.motherboard.manufacturer', value: mbMfr, unit: 'text', source: 'cim:Win32_BaseBoard.Manufacturer', provenance: boardProv, ...meta })
      : createUnknownField<string>('hardware.motherboard.manufacturer', 'text', 'MOTHERBOARD_MANUFACTURER_UNAVAILABLE', { source: 'cim:Win32_BaseBoard', ...meta }),
    model: mbModel
      ? createDataField({ id: 'hardware.motherboard.model', value: mbModel, unit: 'text', source: 'cim:Win32_BaseBoard.Product', provenance: boardProv, ...meta })
      : createUnknownField<string>('hardware.motherboard.model', 'text', 'MOTHERBOARD_MODEL_UNAVAILABLE', { source: 'cim:Win32_BaseBoard', ...meta }),
    version: mbVer
      ? createDataField({ id: 'hardware.motherboard.version', value: mbVer, unit: 'text', source: 'cim:Win32_BaseBoard.Version', provenance: boardProv, ...meta })
      : createUnknownField<string>('hardware.motherboard.version', 'text', 'MOTHERBOARD_VERSION_UNAVAILABLE', { source: 'cim:Win32_BaseBoard', ...meta }),
  };

  const rawBios = raw.bios || {};
  const biosProv = reportedProvenance(rawBios.provenance);
  const biosVendor = validText(rawBios.vendor || rawBios.manufacturer);
  const biosVer = validText(rawBios.version);
  const biosRel = validText(rawBios.releaseDate);
  const bios = {
    vendor: biosVendor
      ? createDataField({ id: 'hardware.bios.vendor', value: biosVendor, unit: 'text', source: 'cim:Win32_BIOS.Manufacturer', provenance: biosProv, ...meta })
      : createUnknownField<string>('hardware.bios.vendor', 'text', 'BIOS_VENDOR_UNAVAILABLE', { source: 'cim:Win32_BIOS', ...meta }),
    version: biosVer
      ? createDataField({ id: 'hardware.bios.version', value: biosVer, unit: 'text', source: 'cim:Win32_BIOS.SMBIOSBIOSVersion', provenance: biosProv, ...meta })
      : createUnknownField<string>('hardware.bios.version', 'text', 'BIOS_VERSION_UNAVAILABLE', { source: 'cim:Win32_BIOS', ...meta }),
    releaseDate: biosRel
      ? createDataField({ id: 'hardware.bios.releaseDate', value: biosRel, unit: 'text', source: 'cim:Win32_BIOS.ReleaseDate', provenance: biosProv, ...meta })
      : createUnknownField<string>('hardware.bios.releaseDate', 'text', 'BIOS_DATE_UNAVAILABLE', { source: 'cim:Win32_BIOS', ...meta }),
  };

  // 6. Operating System
  const rawOs = raw.os || {};
  const osProv = reportedProvenance(rawOs.provenance);
  const osCap = validText(rawOs.caption || rawOs.name);
  const osVer = validText(rawOs.version);
  const osBuild = validText(rawOs.buildNumber || rawOs.build);
  const osArch = validText(rawOs.osArchitecture || rawOs.architecture);
  const osBoot = validText(rawOs.lastBootUpTime);
  const os = {
    caption: osCap
      ? createDataField({ id: 'hardware.os.caption', value: osCap, unit: 'text', source: 'cim:Win32_OperatingSystem.Caption', provenance: osProv, ...meta })
      : createUnknownField<string>('hardware.os.caption', 'text', 'OS_CAPTION_UNAVAILABLE', { source: 'cim:Win32_OperatingSystem', ...meta }),
    version: osVer
      ? createDataField({ id: 'hardware.os.version', value: osVer, unit: 'text', source: 'cim:Win32_OperatingSystem.Version', provenance: osProv, ...meta })
      : createUnknownField<string>('hardware.os.version', 'text', 'OS_VERSION_UNAVAILABLE', { source: 'cim:Win32_OperatingSystem', ...meta }),
    buildNumber: osBuild
      ? createDataField({ id: 'hardware.os.buildNumber', value: osBuild, unit: 'text', source: 'cim:Win32_OperatingSystem.BuildNumber', provenance: osProv, ...meta })
      : createUnknownField<string>('hardware.os.buildNumber', 'text', 'OS_BUILD_UNAVAILABLE', { source: 'cim:Win32_OperatingSystem', ...meta }),
    architecture: osArch
      ? createDataField({ id: 'hardware.os.architecture', value: osArch, unit: 'text', source: 'cim:Win32_OperatingSystem.OSArchitecture', provenance: osProv, ...meta })
      : createUnknownField<string>('hardware.os.architecture', 'text', 'OS_ARCH_UNAVAILABLE', { source: 'cim:Win32_OperatingSystem', ...meta }),
    lastBootUpTime: osBoot
      ? createDataField({ id: 'hardware.os.lastBootUpTime', value: osBoot, unit: 'text', source: 'cim:Win32_OperatingSystem.LastBootUpTime', provenance: osProv, ...meta })
      : createUnknownField<string>('hardware.os.lastBootUpTime', 'text', 'OS_LAST_BOOT_UNAVAILABLE', { source: 'cim:Win32_OperatingSystem', ...meta }),
  };

  // 7. Network adapter inventory (CIM Win32_NetworkAdapter)
  const isSingleAdapter = Boolean(raw.network && !Array.isArray(raw.network) && (raw.network.name || raw.network.Name));
  const rawNetworks: any[] = Array.isArray(raw.network) ? raw.network : isSingleAdapter ? [raw.network] : [];
  const hasNetworkEnumeration = Array.isArray(raw.network) || isSingleAdapter;
  const networkAdapters: HardwareCategorySnapshot['network']['adapters'] = rawNetworks.map((n, idx) => {
    const itemProv = reportedProvenance(n?.provenance);
    const name = validText(n?.name ?? n?.Name);
    const type = validText(n?.adapterType ?? n?.AdapterType);
    const connection = validText(n?.netConnectionID ?? n?.ConnectionID);
    const speed = finitePositiveNumber(n?.speedBps ?? n?.SpeedBps);
    return {
      name: name
        ? createDataField({ id: `hardware.network.adapters.${idx}.name`, value: name, unit: 'text', source: 'cim:Win32_NetworkAdapter.Name', provenance: itemProv, ...meta })
        : createUnknownField(`hardware.network.adapters.${idx}.name`, 'text', 'NETWORK_NAME_UNAVAILABLE', { source: 'cim:Win32_NetworkAdapter', ...meta }),
      adapterType: type
        ? createDataField({ id: `hardware.network.adapters.${idx}.adapterType`, value: type, unit: 'text', source: 'cim:Win32_NetworkAdapter.AdapterType', provenance: itemProv, ...meta })
        : createUnknownField(`hardware.network.adapters.${idx}.adapterType`, 'text', 'NETWORK_TYPE_UNAVAILABLE', { source: 'cim:Win32_NetworkAdapter', ...meta }),
      connectionId: connection
        ? createDataField({ id: `hardware.network.adapters.${idx}.connectionId`, value: connection, unit: 'text', source: 'cim:Win32_NetworkAdapter.NetConnectionID', provenance: itemProv, ...meta })
        : createUnknownField(`hardware.network.adapters.${idx}.connectionId`, 'text', 'NETWORK_CONNECTION_ID_UNAVAILABLE', { source: 'cim:Win32_NetworkAdapter', ...meta }),
      linkSpeedBps: speed !== null
        ? createDataField({ id: `hardware.network.adapters.${idx}.linkSpeedBps`, value: speed, unit: 'bps', source: 'cim:Win32_NetworkAdapter.Speed', provenance: itemProv, ...meta })
        : createUnknownField(`hardware.network.adapters.${idx}.linkSpeedBps`, 'bps', 'NETWORK_LINK_SPEED_UNAVAILABLE', { source: 'cim:Win32_NetworkAdapter', ...meta }),
    };
  });
  const network = {
    adaptersCount: hasNetworkEnumeration
      ? createDataField({ id: 'hardware.network.adaptersCount', value: rawNetworks.length, unit: 'count', source: 'cim:Win32_NetworkAdapter', provenance: defaultReportedProv, ...meta })
      : createUnknownField<number>('hardware.network.adaptersCount', 'count', 'NETWORK_INVENTORY_NOT_REPORTED', { source: 'cim:Win32_NetworkAdapter', ...meta }),
    adapters: networkAdapters,
  };

  // Bare numbers are not sensor evidence. A structured sample must declare
  // value, unit, UTC, provider, VALID and MEASURED (or USER_ENTERED on import).
  let thermalRejected = false;
  const thermalField = (id: string, rawValue: unknown, missingError: string): UniversalDataField<number> => {
    if (rawValue === null || rawValue === undefined) {
      return createUnknownField<number>(id, '°C', missingError, { source: 'evo-agent:/v1/machine', ...meta });
    }
    const sample = rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue) ? rawValue as any : null;
    const value = typeof sample?.value === 'number' && Number.isFinite(sample.value) && sample.value >= -80 && sample.value <= 150 ? sample.value : null;
    const sampleMs = typeof sample?.timestampUtc === 'string' ? Date.parse(sample.timestampUtc) : Number.NaN;
    const source = validText(sample?.source);
    const expectedProvenance = isUserRecord ? 'USER_ENTERED' : 'MEASURED';
    if (envelopeExplicitlyUnknown) {
      thermalRejected = true;
      return createUnknownField<number>(id, '°C', 'PROVENANCE_UNKNOWN', { source: 'UNKNOWN', ...meta, validity: 'ERROR' });
    }
    const sampleStale = Number.isFinite(sampleMs) && !isUserRecord && nowMs - sampleMs > (ctx.maxAgeMs ?? 300_000);
    const acceptable = Boolean(sample && value !== null && sample.unit === '°C' && source
      && Number.isFinite(sampleMs) && sampleMs - nowMs <= 120_000
      && sample.validity === 'VALID' && sample.provenance === expectedProvenance);
    if (!acceptable) {
      thermalRejected = true;
      return createUnknownField<number>(id, '°C', 'THERMAL_PAYLOAD_REJECTED_WITHOUT_SENSOR_EVIDENCE', {
        source: 'UNKNOWN', ...meta, validity: 'ERROR',
      });
    }
    return createDataField<number>({
      id, value: value!, unit: '°C', source: isUserRecord ? `user-record:${source}` : source!,
      provenance: expectedProvenance, capturedAtUtc: new Date(sampleMs).toISOString(), timestampKind: 'SOURCE_CAPTURE',
      validity: sampleStale ? 'STALE' : 'VALID', errorMessage: sampleStale ? 'STALE_CAPTURE' : null,
      category: 'hardware', sequence: ctx.sequence, sessionId: ctx.sessionId, physicallyEligible: !isUserRecord,
      expiresAtUtc: new Date(sampleMs + (ctx.maxAgeMs ?? 300_000)).toISOString(), timingStatus: sampleStale ? 'STALE' : 'ON_TIME',
    });
  };
  const temperatures = {
    cpuPackageCelsius: thermalField('hardware.temperatures.cpuPackageCelsius', raw.temperatures?.cpuPackageCelsius, 'THERMAL_SENSOR_UNAVAILABLE_WITHOUT_RING0_DRIVER'),
    gpuCoreCelsius: thermalField('hardware.temperatures.gpuCoreCelsius', raw.temperatures?.gpuCoreCelsius, 'GPU_THERMAL_SENSOR_UNAVAILABLE'),
    systemAmbientCelsius: thermalField('hardware.temperatures.systemAmbientCelsius', raw.temperatures?.systemAmbientCelsius, 'SYSTEM_THERMAL_SENSOR_UNAVAILABLE'),
  };

  let canonicalMachine = null;
  let adaptationError: string | null = null;
  const canonicalOriginAllowed = isUserRecord || ['AGENT_REPORTED', 'SYSTEM_REPORTED', 'MEASURED', 'DETECTED'].includes(payloadProv);
  if (canonicalOriginAllowed) {
    try { canonicalMachine = MachineAdapter.fromAgentPayload(raw, { nowMs, maxAgeMs: ctx.maxAgeMs }); }
    catch (error) { adaptationError = `MACHINE_ADAPTER_FAILED: ${error instanceof Error ? error.message : String(error)}`; }
  }

  const fields = collectFieldsMap(cpu, gpu, ram, storage, motherboard, bios, os, network, temperatures);
  const envelopePhysicallyAccredited = !isUserRecord && ['AGENT_REPORTED', 'MEASURED'].includes(canonicalizeDataProvenance(payloadProv));
  if (!envelopePhysicallyAccredited) {
    for (const field of Object.values(fields)) field.physicallyEligible = false;
  }
  if (isUserRecord) {
    for (const field of Object.values(fields)) downgradeFieldToUserEntered(field);
  }

  return {
    category: 'hardware',
    capturedAtUtc,
    sessionId: ctx.sessionId,
    sequence: ctx.sequence,
    agentConnected: !isUserRecord && ['AGENT_REPORTED', 'SYSTEM_REPORTED', 'MEASURED', 'DETECTED'].includes(payloadProv),
    error: [provenanceError, stale ? 'STALE_CAPTURE' : null, adaptationError, thermalRejected ? 'THERMAL_PAYLOAD_REJECTED_WITHOUT_SENSOR_EVIDENCE' : null].filter(Boolean).join(' · ') || null,
    cpu,
    gpu,
    ram,
    storage,
    motherboard,
    bios,
    os,
    network,
    temperatures,
    canonicalMachine,
    fields,
  };
}

function collectFieldsMap(
  cpu: HardwareCategorySnapshot['cpu'],
  gpu: HardwareCategorySnapshot['gpu'],
  ram: HardwareCategorySnapshot['ram'],
  storage: HardwareCategorySnapshot['storage'],
  motherboard: HardwareCategorySnapshot['motherboard'],
  bios: HardwareCategorySnapshot['bios'],
  os: HardwareCategorySnapshot['os'],
  network: HardwareCategorySnapshot['network'],
  temperatures: HardwareCategorySnapshot['temperatures']
): Record<string, UniversalDataField> {
  const fields: Record<string, UniversalDataField> = {};
  const visit = (value: any) => {
    if (!value || typeof value !== 'object') return;
    if ('id' in value && 'provenance' in value) {
      fields[value.id] = value as UniversalDataField;
      return;
    }
    for (const nested of Object.values(value)) visit(nested);
  };
  const addGroup = (obj: Record<string, any>) => visit(obj);
  addGroup(cpu);
  addGroup(gpu);
  addGroup(ram);
  addGroup(storage);
  addGroup(motherboard);
  addGroup(bios);
  addGroup(os);
  addGroup(network);
  addGroup(temperatures);
  return fields;
}
