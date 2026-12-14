// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — REAL MACHINE ADAPTER
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// Rules: Zero fabricated hardware defaults. No fallback to mock machines.
// ============================================================================

import { Machine, EpistemicProvenance } from '../types';
import { UserHardwarePassport } from '../../../types';
import { WindowsDetectionService } from './windowsDetectionService';
import { canonicalizeDataProvenance } from '../../../evoDataCore/types/provenance.types';
import { createLegacyPhysicalMachineId, hasAgentPhysicalIdentity } from '../../../evoLab/physicalIdentity';
import { EVO_PHYSICAL_MACHINE_UPDATED_EVENT, isUsablePhysicalHardwarePassport, savePhysicalHardwarePassport } from '../../../services/hardwareRecordStorage';

function downgradeProvenanceToUserRecord<T>(value: T): T {
  if (Array.isArray(value)) {
    for (const item of value) downgradeProvenanceToUserRecord(item);
    return value;
  }
  if (!value || typeof value !== 'object') return value;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (key === 'provenance' && ['AGENT_REPORTED', 'SYSTEM_REPORTED', 'MEASURED', 'DETECTED', 'BROWSER_REPORTED'].includes(String(nested))) {
      (value as Record<string, unknown>)[key] = 'USER_ENTERED';
    } else if (key === 'canonicalProvenance' && nested !== 'UNKNOWN') {
      (value as Record<string, unknown>)[key] = 'USER_ENTERED';
    } else if (nested && typeof nested === 'object') {
      downgradeProvenanceToUserRecord(nested);
    }
  }
  return value;
}

function clipboardImportForIdentity(raw: any): boolean {
  return raw?.source === 'WINDOWS_CIM_WMI_CLIPBOARD' || raw?.overallProvenance === 'USER_ENTERED' || raw?.provenance === 'USER_ENTERED';
}

export class MachineAdapter {
  private static numberOrNull(...values: unknown[]): number | null {
    for (const value of values) {
      if (value === null || value === undefined || value === '') continue;
      const parsed = typeof value === 'number' ? value : Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
    return null;
  }

  private static positiveOrNull(...values: unknown[]): number | null {
    const value = this.numberOrNull(...values);
    return value !== null && value > 0 ? value : null;
  }

  /**
   * Builds an empty machine where every unproven field is strictly UNKNOWN
   */
  static createBlankMachine(alias = 'PC Sin Detectar'): Machine {
    return {
      id: `MCH-${Date.now()}`,
      alias,
      isDetected: false,
      overallProvenance: 'UNKNOWN',
      readyState: 'INCOMPLETE',
      notes: 'Hardware no detectado todavía. Pendiente de autodetección o carga manual.',
      motherboard: {
        model: 'UNKNOWN',
        socket: 'UNKNOWN',
        ramSlots: null,
        ramType: 'UNKNOWN',
        pcieGen: 'UNKNOWN',
        formFactor: 'UNKNOWN',
        provenance: 'UNKNOWN',
      },
      cpu: {
        model: 'UNKNOWN',
        socket: 'UNKNOWN',
        cores: null,
        threads: null,
        tdpW: null,
        hasIGPU: null,
        provenance: 'UNKNOWN',
      },
      ram: {
        sizeGb: null,
        configuredSpeedMts: null,
        type: 'UNKNOWN',
        channels: null,
        provenance: 'UNKNOWN',
      },
      gpu: {
        model: 'UNKNOWN',
        vramGb: null,
        isDedicated: null,
        powerW: null,
        provenance: 'UNKNOWN',
      },
      storage: {
        model: 'UNKNOWN',
        type: 'UNKNOWN',
        capacityGb: null,
        provenance: 'UNKNOWN',
      },
      psu: {
        wattageW: null,
        rating: 'UNKNOWN',
        provenance: 'UNKNOWN',
      },
      cooling: {
        type: 'UNKNOWN',
        tdpCapacityW: null,
        provenance: 'UNKNOWN',
      },
      chassis: {
        model: 'UNKNOWN',
        formFactor: 'UNKNOWN',
        provenance: 'UNKNOWN',
      },
      fans: {
        count: null,
        sizeMm: null,
        provenance: 'UNKNOWN',
      },
      display: {
        resolution: 'UNKNOWN',
        refreshHz: null,
        provenance: 'UNKNOWN',
      },
    };
  }

  /** Coherent SIMULATED desktop profile for controlled didactic scenarios; never a host measurement. */
  static createReferenceBenchmarkMachine(): Machine {
    return {
      id: 'MCH-SIM-BENCH-REF-01',
      alias: 'PC virtual AM5 de referencia',
      source: 'PROFILE',
      isDetected: false,
      overallProvenance: 'SIMULATED',
      readyState: 'READY',
      notes: 'Perfil SIMULATED coherente para prácticas; cada especificación es una entrada de escenario, no una medición ni calibración del host.',
      motherboard: {
        model: 'Perfil virtual B650 ATX', socket: 'AM5', chipset: 'B650', ramSlots: 4,
        ramType: 'DDR5', pcieGen: 'PCIe 4.0 x16', formFactor: 'ATX', provenance: 'SIMULATED',
      },
      cpu: {
        model: 'AMD Ryzen 7 7700X (perfil virtual)', socket: 'AM5', cores: 8, threads: 16,
        baseClockGhz: 4.5, boostClockGhz: 5.4, tdpW: 105, hasIGPU: true,
        hasIGPUProvenance: 'SIMULATED', provenance: 'SIMULATED',
      },
      ram: {
        sizeGb: 32, configuredSpeedMts: 6000, spdSpeedMts: 4800, type: 'DDR5', channels: 2,
        slotsUsed: 2, totalSlots: 4, provenance: 'SIMULATED',
      },
      gpu: {
        model: 'GeForce RTX 4060 8GB (perfil virtual)', vramGb: 8, isDedicated: true,
        isDedicatedProvenance: 'SIMULATED', pcieGen: 'PCIe 4.0 x16', powerW: 115, provenance: 'SIMULATED',
      },
      storage: { model: 'NVMe PCIe 4.0 1TB (perfil virtual)', type: 'NVMe M.2', capacityGb: 1000, provenance: 'SIMULATED' },
      psu: { wattageW: 650, rating: '80 PLUS Gold (entrada de escenario)', provenance: 'SIMULATED' },
      cooling: { model: 'Torre de aire 120W (entrada de escenario)', type: 'Air Tower', tdpCapacityW: 120, provenance: 'SIMULATED' },
      chassis: { model: 'Gabinete ATX ventilado (perfil virtual)', formFactor: 'ATX', provenance: 'SIMULATED' },
      fans: { count: 4, sizeMm: 120, provenance: 'SIMULATED' },
      display: { resolution: '1920x1080', refreshHz: 144, provenance: 'SIMULATED' },
    };
  }

  /**
   * Adapts detected telemetry directly from EVO Local Agent response (127.0.0.1:43921 /v1/machine)
   * Converts the payload into a Canonical Machine with strict provenance and sources.
   * Rejects error responses (401/503/error codes) and invalid payloads instead of fabricating AUTODETECT machines.
   */
  static fromAgentPayload(raw: any, temporal: { nowMs: number; maxAgeMs?: number } = { nowMs: Date.now() }): Machine {
    const maxAgeMs = temporal.maxAgeMs ?? 300_000;
    if (!Number.isFinite(temporal.nowMs) || !Number.isFinite(maxAgeMs) || maxAgeMs <= 0 || maxAgeMs > 86_400_000) {
      throw new Error('INVALID_TEMPORAL_EVALUATION_CONTEXT');
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('AUTODETECTION_FAILED: El payload del agente está vacío o tiene formato inválido.');
    }

    if (
      raw.error ||
      raw.status === 'ERROR' ||
      raw.status === 401 ||
      raw.status === 403 ||
      raw.status === 503 ||
      raw.code === 'PLATFORM_NOT_SUPPORTED' ||
      raw.code === 'UNAUTHORIZED_TOKEN' ||
      ['PLATFORM_UNSUPPORTED', 'AGENT_NOT_CONNECTED', 'PAIRING_REQUIRED', 'CAPTURE_FAILED', 'AUTODETECTION_FAILED'].includes(raw.code) ||
      raw.hardware === null
    ) {
      throw new Error(String(raw.message || raw.error || raw.code || 'AUTODETECTION_FAILED'));
    }

    const cpuModelRaw = raw.cpu?.name ?? raw.cpu?.model ?? raw.CPU?.Model ?? raw.CPU;
    const hasCpu =
      typeof cpuModelRaw === 'string' &&
      cpuModelRaw.trim().length > 0 &&
      cpuModelRaw.trim().toUpperCase() !== 'UNKNOWN';
    const ramTotalNum = this.positiveOrNull(raw.ram?.totalCapacityGB, raw.ram?.sizeGb, raw.RAM?.TotalGB);
    const hasRamCapacity = ramTotalNum !== null;
    const hasRam = hasRamCapacity;
    const hasGpu = Array.isArray(raw.gpu)
      ? raw.gpu.some((g: any) => typeof (g?.name ?? g?.model) === 'string' && (g.name ?? g.model).trim() !== '' && (g.name ?? g.model).trim().toUpperCase() !== 'UNKNOWN')
      : Boolean(
          typeof (raw.primaryGpu?.name ?? raw.primaryGpu?.model) === 'string' &&
          (raw.primaryGpu.name ?? raw.primaryGpu.model).trim() !== '' &&
          (raw.primaryGpu.name ?? raw.primaryGpu.model).trim().toUpperCase() !== 'UNKNOWN'
        );

    if (!hasCpu && !hasRam && !hasGpu) {
      throw new Error('AUTODETECTION_FAILED: El payload del agente no contiene hardware identificable.');
    }

    const clipboardImport = clipboardImportForIdentity(raw);
    const claimedCanonical = clipboardImport ? 'USER_ENTERED' : canonicalizeDataProvenance(raw.provenance ?? raw.overallProvenance);
    const claimedPhysical = claimedCanonical === 'AGENT_REPORTED' || claimedCanonical === 'MEASURED';
    const rawTimestampMs = typeof raw.timestamp === 'string' ? Date.parse(raw.timestamp) : Number.NaN;
    const hasRawTimestamp = Number.isFinite(rawTimestampMs);
    if (claimedPhysical && !hasRawTimestamp) throw new Error('INVALID_HARDWARE_TIMESTAMP: la captura física no declara timestamp UTC; no se sustituye por recepción.');
    if (claimedPhysical && rawTimestampMs - temporal.nowMs > 120_000) throw new Error('INVALID_HARDWARE_TIMESTAMP_CLOCK_SKEW');
    if (claimedPhysical && temporal.nowMs - rawTimestampMs > maxAgeMs) throw new Error('STALE_CAPTURE: el inventario físico superó el tiempo de validez; se requiere una nueva captura.');
    const importedAtUtc = clipboardImport ? (hasRawTimestamp ? new Date(rawTimestampMs).toISOString() : new Date().toISOString()) : null;

    // If agent already packaged structured machine inventory, format into canonical telemetry
    const formattedTelemetry = {
      Protocol: raw.protocol || 'EVO_LOCAL_AGENT_V1',
      Provenance: raw.source === 'WINDOWS_CIM_WMI_CLIPBOARD' ? 'USER_ENTERED' : (raw.overallProvenance ?? raw.provenance ?? 'UNKNOWN'),
      Timestamp: importedAtUtc || (hasRawTimestamp ? new Date(rawTimestampMs).toISOString() : undefined),
      CPU: {
        Model: raw.cpu?.name || raw.cpu?.model || 'UNKNOWN',
        Cores: this.positiveOrNull(raw.cpu?.numberOfCores, raw.cpu?.cores),
        LogicalProcessors: this.positiveOrNull(raw.cpu?.numberOfLogicalProcessors, raw.cpu?.threads),
        MaxClockMhz: this.positiveOrNull(raw.cpu?.maxClockSpeedMhz, raw.cpu?.maxClockMhz),
        CurrentClockMhz: this.positiveOrNull(raw.cpu?.currentClockSpeedMhz, raw.cpu?.currentClockMhz),
      },
      Motherboard: {
        Manufacturer: raw.motherboard?.manufacturer,
        Model: raw.motherboard?.product || raw.motherboard?.model,
        Version: raw.motherboard?.version,
      },
      BIOS: {
        Vendor: raw.bios?.vendor || raw.bios?.manufacturer,
        Version: raw.bios?.version,
        ReleaseDate: raw.bios?.releaseDate,
      },
      RAM: {
        ConfiguredClockMhz: this.positiveOrNull(raw.ram?.configuredSpeedMhz, raw.ram?.configuredSpeedMts),
        SpeedMhz: this.positiveOrNull(raw.ram?.spdSpeedMhz, raw.ram?.spdSpeedMts),
        ModulesCount: this.numberOrNull(
          raw.ram?.modulesCount,
          Array.isArray(raw.ram?.modules) ? raw.ram.modules.length : null
        ),
        TotalGB: this.positiveOrNull(
          raw.ram?.totalCapacityGB,
          raw.ram?.sizeGb,
          Array.isArray(raw.ram?.modules) && raw.ram.modules.length > 0
            ? (() => {
                const capacities = raw.ram.modules.map((m: any) => this.positiveOrNull(m.capacityGB, m.capacityGb, m.sizeGb));
                return capacities.every((value: number | null): value is number => value !== null)
                  ? capacities.reduce((sum: number, value: number) => sum + value, 0)
                  : null;
              })()
            : null
        ),
        Modules: Array.isArray(raw.ram?.modules)
          ? raw.ram.modules.map((m: any) => ({
              CapacityGB: this.positiveOrNull(m.capacityGB, m.capacityGb, m.sizeGb),
              Manufacturer: m.manufacturer,
              PartNumber: m.partNumber,
              ConfiguredClockMhz: this.positiveOrNull(m.configuredClockSpeedMhz, m.configuredClockMhz),
              SpeedMhz: this.positiveOrNull(m.speedMhz),
              DeviceLocator: m.deviceLocator,
              BankLabel: m.bankLabel,
              SMBIOSMemoryType: m.smbiosMemoryType ?? m.SMBIOSMemoryType,
            }))
          : [],
      },
      GPU: Array.isArray(raw.gpu)
        ? raw.gpu.map((g: any) => {
            const isDedicated = g.isDedicated ?? WindowsDetectionService.classifyGpuDedication(g.name || g.model || '');
            return {
              Model: g.name || g.model,
              DriverVersion: g.driverVersion,
              AdapterRAM_GB: isDedicated === true && g.vramReliable !== false
                ? (g.adapterRAM_GB ?? g.vramGb ?? (g.adapterRAMBytes ? g.adapterRAMBytes / (1024 * 1024 * 1024) : null))
                : null,
              Resolution:
                g.currentHorizontalResolution && g.currentVerticalResolution
                  ? `${g.currentHorizontalResolution}x${g.currentVerticalResolution}`
                  : g.resolution,
              RefreshRate: this.positiveOrNull(g.currentRefreshRate, g.refreshHz),
            };
          })
        : raw.primaryGpu
        ? [
            {
              Model: raw.primaryGpu.name || raw.primaryGpu.model,
              DriverVersion: raw.primaryGpu.driverVersion,
              AdapterRAM_GB: (raw.primaryGpu.isDedicated ?? WindowsDetectionService.classifyGpuDedication(raw.primaryGpu.name || raw.primaryGpu.model || '')) === true && raw.primaryGpu.vramReliable !== false
                ? (raw.primaryGpu.adapterRAM_GB ?? raw.primaryGpu.vramGb)
                : null,
              Resolution:
                raw.primaryGpu.currentHorizontalResolution && raw.primaryGpu.currentVerticalResolution
                  ? `${raw.primaryGpu.currentHorizontalResolution}x${raw.primaryGpu.currentVerticalResolution}`
                  : raw.primaryGpu.resolution,
              RefreshRate: this.positiveOrNull(raw.primaryGpu.currentRefreshRate, raw.primaryGpu.refreshHz),
            },
          ]
        : [],
      Storage: Array.isArray(raw.storage)
        ? raw.storage.map((d: any) => ({
            Model: d.model,
            Interface: d.interfaceType || d.interface,
            MediaType: d.mediaType,
            SizeGB: this.positiveOrNull(d.sizeGB, d.capacityGb, d.sizeBytes ? d.sizeBytes / (1024 * 1024 * 1024) : null),
          }))
        : [],
      Network: (Array.isArray(raw.network) ? raw.network : raw.network ? [raw.network] : []).map((n: any) => ({
        Name: n.name ?? n.Name,
        AdapterType: n.adapterType ?? n.AdapterType,
        ConnectionID: n.netConnectionID ?? n.ConnectionID,
      })),
      OS: {
        Edition: raw.os?.caption || raw.os?.name,
        Version: raw.os?.version,
        Build: raw.os?.buildNumber || raw.os?.build,
        Architecture: raw.os?.osArchitecture || raw.os?.architecture,
      },
    };

    const machine = WindowsDetectionService.buildMachineFromTelemetry(formattedTelemetry);
    const stableAgentId = typeof raw.machineId === 'string' && /^MCH-WIN-[a-f0-9]{16}$/i.test(raw.machineId)
      ? raw.machineId : null;
    const payloadCanonical = claimedCanonical;
    const physicalOrigin = payloadCanonical === 'AGENT_REPORTED' || payloadCanonical === 'MEASURED';
    if (stableAgentId && physicalOrigin) {
      machine.id = stableAgentId;
    } else {
      machine.id = createLegacyPhysicalMachineId({
        cpu: formattedTelemetry.CPU.Model,
        board: [formattedTelemetry.Motherboard.Manufacturer, formattedTelemetry.Motherboard.Model],
        bios: [formattedTelemetry.BIOS.Vendor, formattedTelemetry.BIOS.Version],
        os: formattedTelemetry.OS.Edition,
      });
    }
    if (typeof raw.alias === 'string' && raw.alias.trim()) machine.alias = raw.alias.trim();
    machine.machineType = undefined;
    machine.canonicalProvenance = payloadCanonical;
    machine.source = physicalOrigin && !clipboardImport ? 'AUTODETECT' : payloadCanonical === 'SIMULATED' ? 'PROFILE' : 'IMPORTED';
    machine.isDetected = physicalOrigin && !clipboardImport && hasAgentPhysicalIdentity({ ...machine, source: 'AUTODETECT', isDetected: true });
    if (!machine.isDetected) {
      machine.id = `${clipboardImport ? 'MCH-IMPORT' : 'MCH-UNVERIFIED'}-${machine.id.replace(/^MCH-(?:WIN|IMPORT)-/, '')}`;
      machine.detectedAt = undefined;
      machine.updatedAt = importedAtUtc || (hasRawTimestamp ? new Date(rawTimestampMs).toISOString() : undefined);
    }
    if (clipboardImport) {
      machine.overallProvenance = 'USER_ENTERED';
      downgradeProvenanceToUserRecord(machine);
    }
    machine.notes = clipboardImport
      ? 'Inventario CIM/JSON importado por el usuario (USER_RECORD). No fue autenticado ni emparejado con EVO Local Agent; no acredita identidad física ni medición del host.'
      : !physicalOrigin
        ? `Payload estructurado con procedencia ${payloadCanonical}; no acredita identidad física ni medición del host y no se guarda como inventario PHYSICAL_AGENT.`
        : `Inventario recibido desde EVO Local Agent por loopback (Windows CIM/WMI). Identidad: ${raw.machineIdentity?.kind || (stableAgentId ? 'AGENT_STABLE_ID' : 'LEGACY_PLATFORM_HASH')}; estabilidad ${raw.machineIdentity?.stable === false ? 'NO garantizada ante cambios de plataforma' : 'declarada por CIM'}.`;
    return machine;
  }

  /**
   * Adapts detected telemetry from Windows CIM/WMI or browser detection
   * Strictly respects: no invented PSU, cooler, case, fans, channels, or VRAM.
   */
  static fromDetectedHardware(rawTelemetry: any): Machine {
    if (
      !rawTelemetry ||
      typeof rawTelemetry !== 'object' ||
      rawTelemetry.error ||
      rawTelemetry.hardware === null ||
      ['PLATFORM_NOT_SUPPORTED', 'PLATFORM_UNSUPPORTED', 'AGENT_NOT_CONNECTED', 'PAIRING_REQUIRED'].includes(rawTelemetry.code)
    ) {
      return this.createBlankMachine();
    }
    try {
      return this.fromAgentPayload(WindowsDetectionService.toAgentInventoryPayload(rawTelemetry), { nowMs: Date.now() });
    } catch {
      return this.createBlankMachine();
    }
  }

  static normalizeAgentPayload(rawTelemetry: any): any {
    return WindowsDetectionService.toAgentInventoryPayload(rawTelemetry);
  }

  /**
   * Maps a canonical Machine entity into UserHardwarePassport without inventing missing fields.
   */
  static toHardwarePassport(machine: Machine, nowMs: number = Date.now()): UserHardwarePassport {
    const cores = machine.cpu.cores > 0 ? machine.cpu.cores : undefined;
    const threads = machine.cpu.threads > 0 ? machine.cpu.threads : undefined;
    const ramTotalGB = machine.ram.sizeGb > 0 ? machine.ram.sizeGb : undefined;
    const ramClockMhz =
      machine.ram.configuredSpeedMts > 0 ? machine.ram.configuredSpeedMts : undefined;
    const ramSpdMhz =
      machine.ram.spdSpeedMts && machine.ram.spdSpeedMts > 0
        ? machine.ram.spdSpeedMts
        : undefined;
    const gpuVramGB = machine.gpu.vramGb > 0 ? machine.gpu.vramGb : undefined;
    const displayHz =
      machine.display?.refreshHz && machine.display.refreshHz > 0
        ? machine.display.refreshHz
        : undefined;

    const cpuCoresLabel =
      cores && threads
        ? `${cores}c / ${threads}t`
        : threads
        ? `UNKNOWN físicos / ${threads} lógicos`
        : cores
        ? `${cores}c`
        : undefined;

    const validProvenances = new Set<NonNullable<UserHardwarePassport['provenance']>>([
      'MEASURED',
      'AGENT_REPORTED',
      'DERIVED',
      'SYSTEM_REPORTED',
      'DETECTED',
      'BROWSER_REPORTED',
      'USER_ENTERED',
      'ESTIMATED',
      'SIMULATED',
      'UNKNOWN',
    ]);
    const prov = validProvenances.has(
      machine.overallProvenance as NonNullable<UserHardwarePassport['provenance']>
    )
      ? (machine.overallProvenance as NonNullable<UserHardwarePassport['provenance']>)
      : 'UNKNOWN';

    const physical = hasAgentPhysicalIdentity(machine);
    const canonicalProvenance = physical ? canonicalizeDataProvenance(machine.canonicalProvenance ?? prov)
      : machine.source === 'IMPORTED' && machine.overallProvenance === 'USER_ENTERED' ? 'USER_ENTERED' as const
      : canonicalizeDataProvenance(prov);
    const capturedAt = machine.detectedAt || machine.updatedAt;
    const captureMs = capturedAt ? Date.parse(capturedAt) : Number.NaN;
    const stale = physical && (!Number.isFinite(captureMs) || captureMs - nowMs > 120_000 || nowMs - captureMs > 300_000);
    const verifiedPhysical = physical && !stale && (canonicalProvenance === 'AGENT_REPORTED' || canonicalProvenance === 'MEASURED');
    return {
      schemaVersion: 'EVO_HARDWARE_PASSPORT_V1',
      recordOrigin: physical ? 'PHYSICAL_AGENT' : machine.source === 'IMPORTED' && machine.overallProvenance === 'USER_ENTERED' ? 'USER_RECORD' : 'VIRTUAL_DRAFT',
      machineId: physical ? machine.id : undefined,
      cpuModel: machine.cpu.model !== 'UNKNOWN' ? machine.cpu.model : undefined,
      cpuCores: cpuCoresLabel,
      cores,
      threads,
      logicalProcessors: threads,
      ramCapacityGb: ramTotalGB,
      ramSizeGb: ramTotalGB,
      ramTotalGB,
      ramSpeedMhz: ramClockMhz,
      ramConfiguredClockMhz: ramClockMhz,
      ramSpdSpeedMhz: ramSpdMhz,
      ramChannels: typeof machine.ram.channels === 'number' ? machine.ram.channels : null,
      ramSlotsUsed: typeof machine.ram.slotsUsed === 'number' ? machine.ram.slotsUsed : null,
      ramType: machine.ram.type !== 'UNKNOWN' ? machine.ram.type : 'UNKNOWN',
      gpuModel: machine.gpu.model !== 'UNKNOWN' ? machine.gpu.model : undefined,
      vramGb: gpuVramGB,
      gpuVramGB,
      storageType: machine.storage.type !== 'UNKNOWN' ? machine.storage.type : undefined,
      storageModel:
        machine.storage.model && machine.storage.model !== 'UNKNOWN'
          ? machine.storage.model
          : undefined,
      displayHz,
      osCaption:
        machine.os?.name && machine.os.name !== 'UNKNOWN' ? machine.os.name : undefined,
      osBuild:
        machine.os?.build && machine.os.build !== 'UNKNOWN' ? machine.os.build : undefined,
      osVersion:
        machine.os?.version && machine.os.version !== 'UNKNOWN'
          ? machine.os.version
          : undefined,
      capturedAt: Number.isFinite(captureMs) ? new Date(captureMs).toISOString() : undefined,
      expiresAtUtc: physical && Number.isFinite(captureMs) ? new Date(captureMs + 300_000).toISOString() : undefined,
      validity: physical ? (stale ? 'STALE' : 'VALID') : canonicalProvenance === 'UNKNOWN' ? 'UNKNOWN' : 'VALID',
      physicallyEligible: verifiedPhysical,
      canonicalProvenance,
      isVerified: verifiedPhysical,
      provenance: physical ? prov : machine.source === 'IMPORTED' && machine.overallProvenance === 'USER_ENTERED' ? 'USER_ENTERED' : prov,
    };
  }

  /**
   * Saves active machine to persistent storage and notifies the system
   */
  static saveActiveMachine(machine: Machine): void {
    if (!hasAgentPhysicalIdentity(machine)) {
      console.warn('[MachineAdapter] Borrador, referencia o ID físico débil rechazado en claves de inventario físico; use MachineWorkspaceRepository.');
      return;
    }
    const passport = this.toHardwarePassport(machine);
    if (passport.validity !== 'VALID' || !passport.physicallyEligible || !passport.isVerified) {
      console.warn('[MachineAdapter] Captura física STALE o no verificada; no se persiste como pasaporte activo.');
      return;
    }
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.setItem('evo_lab_core_active_machine_v1', JSON.stringify(machine));
      localStorage.setItem('evo_autodetected_hardware', JSON.stringify(machine));
      savePhysicalHardwarePassport(passport);

      // Broadcast only guarded PHYSICAL inventory updates.
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('evo_hardware_updated', { detail: machine }));
        window.dispatchEvent(new CustomEvent(EVO_PHYSICAL_MACHINE_UPDATED_EVENT, { detail: machine }));
      }
    } catch (err) {
      console.warn('[MachineAdapter] Error saving active machine (non-fatal):', err);
    }
  }

  /**
   * Attempts to load any already detected machine from localStorage.
   * RULE 8: If autodetection has not run, NEVER load a demo machine.
   * Returns a blank incomplete machine with status UNKNOWN.
   */
  static loadExistingMachine(nowMs: number = Date.now()): Machine {
    if (typeof localStorage === 'undefined') {
      return this.createBlankMachine('PC Sin Detectar (Pendiente de Detección)');
    }
    try {
      const active = localStorage.getItem('evo_lab_core_active_machine_v1');
      if (active) {
        const parsed = JSON.parse(active);
        if (hasAgentPhysicalIdentity(parsed) && isUsablePhysicalHardwarePassport(this.toHardwarePassport(parsed, nowMs), nowMs)) return parsed;
      }

      const autodetected = localStorage.getItem('evo_autodetected_hardware');
      if (autodetected) {
        const parsed = JSON.parse(autodetected);
        // Only canonical agent inventory is authoritative; pasted C01/CIM JSON is a user record.
        if (hasAgentPhysicalIdentity(parsed) && isUsablePhysicalHardwarePassport(this.toHardwarePassport(parsed, nowMs), nowMs)) return parsed;
      }
    } catch (err) {
      console.warn('[MachineAdapter] Error loading stored machine:', err);
    }

    // STRICT: Never load demo benchmark machine. Return uninitialized blank machine.
    return this.createBlankMachine('PC Sin Detectar (Pendiente de Detección)');
  }
}
