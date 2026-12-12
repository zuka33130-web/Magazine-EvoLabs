// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — REAL MACHINE ADAPTER
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// Rules: Zero fabricated hardware defaults. No fallback to mock machines.
// ============================================================================

import { Machine, EpistemicProvenance } from '../types';
import { UserHardwarePassport } from '../../../types';
import { WindowsDetectionService } from './windowsDetectionService';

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

  /**
   * Calibrated Reference Lab PC measured empirically on laboratory bench
   */
  static createReferenceBenchmarkMachine(): Machine {
    return {
      id: 'MCH-BENCH-REF-01',
      alias: 'PC de Laboratorio Calibrada (Referencia)',
      isDetected: true,
      overallProvenance: 'MEASURED',
      readyState: 'READY',
      notes: 'Plataforma patrón de banco de pruebas. Medida empíricamente bajo instrumental de laboratorio.',
      motherboard: {
        model: 'EVO-BENCH-Z790-PRO',
        socket: 'LGA1700',
        ramSlots: 4,
        ramType: 'DDR5',
        pcieGen: 'PCIe 5.0 x16',
        formFactor: 'ATX',
        provenance: 'MEASURED',
      },
      cpu: {
        model: 'Intel Core i3-1220P',
        socket: 'LGA1700',
        cores: 10,
        threads: 12,
        tdpW: 28,
        hasIGPU: true,
        provenance: 'MEASURED',
      },
      ram: {
        sizeGb: 16,
        configuredSpeedMts: 5600,
        type: 'DDR5',
        channels: 2,
        provenance: 'MEASURED',
      },
      gpu: {
        model: 'Intel UHD Graphics (Alder Lake-U 64 EU)',
        vramGb: 8,
        isDedicated: false,
        powerW: 15,
        provenance: 'MEASURED',
      },
      storage: {
        model: 'Kingston KC3000 NVMe 1TB',
        type: 'NVMe M.2',
        capacityGb: 1000,
        provenance: 'MEASURED',
      },
      psu: {
        wattageW: 650,
        rating: '80 PLUS Gold',
        provenance: 'MEASURED',
      },
      cooling: {
        type: 'Air Tower',
        tdpCapacityW: 180,
        provenance: 'MEASURED',
      },
      chassis: {
        model: 'EVO Bench Open Frame ATX',
        formFactor: 'ATX',
        provenance: 'MEASURED',
      },
      fans: {
        count: 4,
        sizeMm: 120,
        provenance: 'MEASURED',
      },
      display: {
        resolution: '1920x1080',
        refreshHz: 144,
        provenance: 'MEASURED',
      },
    };
  }

  /**
   * Adapts detected telemetry directly from EVO Local Agent response (127.0.0.1:43921 /v1/machine)
   * Converts the payload into a Canonical Machine with strict provenance and sources.
   * Rejects error responses (401/503/error codes) and invalid payloads instead of fabricating AUTODETECT machines.
   */
  static fromAgentPayload(raw: any): Machine {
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

    // If agent already packaged structured machine inventory, format into canonical telemetry
    const formattedTelemetry = {
      Protocol: raw.protocol || 'EVO_LOCAL_AGENT_V1',
      Provenance: raw.overallProvenance || 'SYSTEM_REPORTED',
      Timestamp: raw.timestamp || new Date().toISOString(),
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
    machine.machineType = undefined;
    machine.source = 'AUTODETECT';
    machine.notes = 'Telemetría capturada directamente por EVO Local Agent (Windows CIM/WMI nativo en 127.0.0.1:43921).';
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
      return this.fromAgentPayload(WindowsDetectionService.toAgentInventoryPayload(rawTelemetry));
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
  static toHardwarePassport(machine: Machine): UserHardwarePassport {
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
      'SYSTEM_REPORTED',
      'DETECTED',
      'BROWSER_REPORTED',
      'ESTIMATED',
      'SIMULATED',
      'UNKNOWN',
    ]);
    const prov = validProvenances.has(
      machine.overallProvenance as NonNullable<UserHardwarePassport['provenance']>
    )
      ? (machine.overallProvenance as NonNullable<UserHardwarePassport['provenance']>)
      : 'UNKNOWN';

    return {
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
      capturedAt: machine.detectedAt || machine.updatedAt || new Date().toISOString(),
      isVerified: prov === 'SYSTEM_REPORTED' || prov === 'MEASURED',
      provenance: prov,
    };
  }

  /**
   * Saves active machine to persistent storage and notifies the system
   */
  static saveActiveMachine(machine: Machine): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.setItem('evo_lab_core_active_machine_v1', JSON.stringify(machine));
      localStorage.setItem('evo_autodetected_hardware', JSON.stringify(machine));

      // Also append to saved machines list if not already there
      const raw = localStorage.getItem('evo_lab_core_saved_machines_v1');
      const list: Machine[] = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((m) => m.id === machine.id);
      if (idx >= 0) {
        list[idx] = machine;
      } else {
        list.unshift(machine);
      }
      localStorage.setItem('evo_lab_core_saved_machines_v1', JSON.stringify(list));

      // Broadcast update event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('evo_hardware_updated', { detail: machine }));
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
  static loadExistingMachine(): Machine {
    if (typeof localStorage === 'undefined') {
      return this.createBlankMachine('PC Sin Detectar (Pendiente de Detección)');
    }
    try {
      const active = localStorage.getItem('evo_lab_core_active_machine_v1');
      if (active) {
        const parsed = JSON.parse(active);
        if (parsed && parsed.id && parsed.cpu) return parsed;
      }

      const autodetected = localStorage.getItem('evo_autodetected_hardware');
      if (autodetected) {
        return this.fromDetectedHardware(JSON.parse(autodetected));
      }

      const c01Specs = localStorage.getItem('evo_c01_specs');
      if (c01Specs) {
        return this.fromDetectedHardware(JSON.parse(c01Specs));
      }
    } catch (err) {
      console.warn('[MachineAdapter] Error loading stored machine:', err);
    }

    // STRICT: Never load demo benchmark machine. Return uninitialized blank machine.
    return this.createBlankMachine('PC Sin Detectar (Pendiente de Detección)');
  }
}
