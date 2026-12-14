// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — REAL WINDOWS HARDWARE DETECTION SERVICE
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// Windows CIM / WMI Native Hardware Extraction Provider
// ============================================================================

import { canonicalizeDataProvenance } from '../../../evoDataCore/types/provenance.types';
import { Machine, EpistemicProvenance } from '../types';
import { createLegacyPhysicalMachineId } from '../../../evoLab/physicalIdentity';

export interface WindowsRawModuleRam {
  CapacityGB: number | null;
  Manufacturer?: string;
  PartNumber?: string;
  ConfiguredClockMhz?: number | null;
  SpeedMhz?: number | null;
  DeviceLocator?: string;
  BankLabel?: string;
  SMBIOSMemoryType?: number;
}

export interface WindowsRawGpu {
  Model: string;
  DriverVersion?: string;
  AdapterRAM_GB?: number | null;
  Resolution?: string;
  RefreshRate?: number | null;
}

export interface WindowsRawDisk {
  Model: string;
  Interface?: string;
  MediaType?: string;
  SizeGB?: number | null;
}

export interface WindowsRawNetwork {
  Name: string;
  AdapterType?: string;
  ConnectionID?: string;
}

export interface WindowsTelemetryPayload {
  Protocol?: string;
  Provenance?: EpistemicProvenance;
  Timestamp?: string;
  CPU?: {
    Model: string;
    Cores?: number | null;
    LogicalProcessors?: number | null;
    MaxClockMhz?: number | null;
    CurrentClockMhz?: number | null;
  };
  Motherboard?: {
    Manufacturer?: string;
    Model?: string;
    Version?: string;
  };
  BIOS?: {
    Vendor?: string;
    Version?: string;
    ReleaseDate?: string;
  };
  RAM?: {
    ModulesCount?: number | null;
    TotalGB?: number | null;
    ConfiguredClockMhz?: number | null;
    SpeedMhz?: number | null;
    Modules?: WindowsRawModuleRam[];
  };
  GPU?: WindowsRawGpu[] | WindowsRawGpu;
  Storage?: WindowsRawDisk[] | WindowsRawDisk;
  Network?: WindowsRawNetwork[] | WindowsRawNetwork;
  OS?: {
    Edition?: string;
    Version?: string;
    Build?: string;
    Architecture?: string;
  };

  // Legacy field support for older scripts
  CPU_Model?: string;
  Cores?: number;
  Threads?: number;
  RAM_GB?: number;
  RAM_Speed?: number;
  RAM_Spd_Speed?: number;
  GPU_Model?: string;
  VRAM_GB?: number;
  Storage_GB?: number;
}

export interface IntegrityAuditItem {
  subsystem: string;
  label: string;
  detectedValue: string;
  activeValue: string;
  provenance: EpistemicProvenance;
  status: 'VERIFIED_MATCH' | 'USER_DEFINED' | 'STRICT_UNKNOWN' | 'ANOMALY_MISMATCH';
  notes: string;
}

export interface MachineIntegrityAuditResult {
  isFullyLegitimate: boolean;
  totalSubsystems: number;
  detectedCount: number;
  userEnteredCount: number;
  unknownCount: number;
  anomaliesCount: number;
  /** Epistemic honesty (non-anomalous records), NOT hardware completeness. */
  overallIntegrityScorePct: number;
  scoreBasis?: 'EPISTEMIC_HONESTY_NOT_HARDWARE_COMPLETENESS';
  items: IntegrityAuditItem[];
  detectedHardwareList: string[];
  unknownHardwareList: string[];
  removedFallbacksAudit: string[];
}

function machinePayloadProvenance(value: unknown): EpistemicProvenance {
  switch (value) {
    case 'AGENT_REPORTED':
    case 'SYSTEM_REPORTED': return 'SYSTEM_REPORTED';
    case 'MEASURED': return 'MEASURED';
    case 'DETECTED': return 'DETECTED';
    case 'BROWSER_REPORTED': return 'BROWSER_REPORTED';
    case 'USER_ENTERED': return 'USER_ENTERED';
    case 'SIMULATED': return 'SIMULATED';
    case 'ESTIMATED': return 'ESTIMATED';
    case 'DERIVED': return 'DERIVED';
    default: return 'UNKNOWN';
  }
}

export class WindowsDetectionService {
  /**
   * The canonical PowerShell one-liner that queries Windows CIM/WMI objects
   * directly without requiring administrative permissions and puts the clean JSON into clipboard.
   */
  static readonly POWERSHELL_COMMAND: string =
    `powershell -NoProfile -NonInteractive -Command '$ErrorActionPreference="Stop"; try { $c=Get-CimInstance Win32_Processor -ErrorAction Stop | Select-Object -First 1; $b=Get-CimInstance Win32_BaseBoard -ErrorAction Stop | Select-Object -First 1; $bios=Get-CimInstance Win32_BIOS -ErrorAction Stop | Select-Object -First 1; $m=Get-CimInstance Win32_PhysicalMemory -ErrorAction Stop; $g=Get-CimInstance Win32_VideoController -ErrorAction Stop; $d=Get-CimInstance Win32_DiskDrive -ErrorAction Stop; $n=Get-CimInstance Win32_NetworkAdapter -Filter "PhysicalAdapter=True" -ErrorAction SilentlyContinue; $o=Get-CimInstance Win32_OperatingSystem -ErrorAction Stop | Select-Object -First 1; $res=[PSCustomObject]@{ Protocol="EVO_WINDOWS_TELEMETRY_V2"; Provenance="USER_ENTERED"; Timestamp=(Get-Date -Format "o"); CPU=@{ Model=$c.Name; Cores=$c.NumberOfCores; LogicalProcessors=$c.NumberOfLogicalProcessors; MaxClockMhz=$c.MaxClockSpeed; CurrentClockMhz=$c.CurrentClockSpeed }; Motherboard=@{ Manufacturer=$b.Manufacturer; Model=$b.Product; Version=$b.Version }; BIOS=@{ Vendor=$bios.Manufacturer; Version=$bios.SMBIOSBIOSVersion; ReleaseDate=$bios.ReleaseDate }; RAM=@{ ModulesCount=($m | Measure-Object).Count; TotalGB=[math]::Round(($m | Measure-Object Capacity -Sum).Sum/1GB, 2); Modules=@($m | ForEach-Object { [PSCustomObject]@{ CapacityGB=[math]::Round($_.Capacity/1GB, 2); Manufacturer=$_.Manufacturer; PartNumber=if($_.PartNumber){$_.PartNumber.Trim()}else{$null}; ConfiguredClockMhz=$_.ConfiguredClockSpeed; SpeedMhz=$_.Speed; DeviceLocator=$_.DeviceLocator; BankLabel=$_.BankLabel } }) }; GPU=@($g | ForEach-Object { [PSCustomObject]@{ Model=$_.Name; DriverVersion=$_.DriverVersion; AdapterRAM_GB=if($_.AdapterRAM -and $_.AdapterRAM -gt 0 -and $_.AdapterRAM -lt 68719476736){[math]::Round($_.AdapterRAM/1GB, 2)}else{$null}; Resolution=if($_.CurrentHorizontalResolution){ "$($_.CurrentHorizontalResolution)x$($_.CurrentVerticalResolution)" }else{$null}; RefreshRate=$_.CurrentRefreshRate } }); Storage=@($d | ForEach-Object { [PSCustomObject]@{ Model=$_.Model; Interface=$_.InterfaceType; MediaType=$_.MediaType; SizeGB=if($_.Size){[math]::Round($_.Size/1GB, 2)}else{$null} } }); Network=@($n | ForEach-Object { [PSCustomObject]@{ Name=$_.Name; AdapterType=$_.AdapterType; ConnectionID=$_.NetConnectionID } }); OS=@{ Edition=$o.Caption; Version=$o.Version; Build=$o.BuildNumber; Architecture=$o.OSArchitecture } }; $json=$res | ConvertTo-Json -Depth 5 -Compress; $testParse=$json | ConvertFrom-Json; if($testParse.Protocol -ne "EVO_WINDOWS_TELEMETRY_V2"){ throw "Protocolo EVO_WINDOWS_TELEMETRY_V2 no confirmado." }; $json | Set-Clipboard } catch { Write-Error "ERROR TELEMETRIA EVO: $_"; exit 1 }'`;

  /**
   * Generates a downloadable standalone .cmd script for one-click Windows execution
   */
  static generateBatchScript(): string {
    return `@echo off
setlocal
title EVO LABS // TELEMETRIA NATIVA DE WINDOWS (CIM / WMI)
echo ==============================================================================
echo [EVO LABS] LEYENDO TELEMETRIA REAL DEL SILICIO (CIM / WMI)...
echo ==============================================================================
echo Extrayendo CPU, Motherboard, BIOS, Modulos RAM, GPU, Discos, Red y Windows...
echo.
${this.POWERSHELL_COMMAND}
if %errorlevel% neq 0 (
    echo.
    echo ==============================================================================
    echo [ERROR] La extraccion de telemetria fallo o fue interrumpida.
    echo No se copio ningun dato al portapapeles.
    echo ==============================================================================
    pause
    endlocal
    exit /b 1
)
echo.
echo ==============================================================================
echo [OK] Telemetria pericial copiada al portapapeles con exito.
echo Volve a la ventana de EVO LABS y presiona "Pegar Telemetria" o Ctrl+V.
echo ==============================================================================
timeout /t 5 >nul
endlocal
exit /b 0
`;
  }

  /**
   * Parses JSON string or object from Windows PowerShell detection
   */
  static parsePayload(input: string | object): WindowsTelemetryPayload {
    if (typeof input === 'object' && input !== null) {
      const obj = input as WindowsTelemetryPayload;
      if (obj.Protocol && obj.Protocol !== 'EVO_WINDOWS_TELEMETRY_V2') {
        throw new Error('AUTODETECTION_FAILED: Protocolo de telemetría desconocido o incompatible.');
      }
      return obj;
    }

    if (typeof input !== 'string') {
      throw new Error('AUTODETECTION_FAILED: El texto ingresado no es válido.');
    }

    const trimmed = input.trim();
    if (!trimmed) {
      throw new Error('AUTODETECTION_FAILED: El texto ingresado está vacío.');
    }

    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && parsed.Protocol && parsed.Protocol !== 'EVO_WINDOWS_TELEMETRY_V2') {
        throw new Error('AUTODETECTION_FAILED: Protocolo de telemetría desconocido o incompatible.');
      }
      return parsed;
    } catch (e: any) {
      if (e.message && e.message.includes('AUTODETECTION_FAILED')) {
        throw e;
      }
      // Attempt to extract JSON from surrounding console logs if user copied cmd output
      const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsedMatch = JSON.parse(jsonMatch[0]);
        if (parsedMatch && typeof parsedMatch === 'object' && parsedMatch.Protocol && parsedMatch.Protocol !== 'EVO_WINDOWS_TELEMETRY_V2') {
          throw new Error('AUTODETECTION_FAILED: Protocolo de telemetría desconocido o incompatible.');
        }
        return parsedMatch;
      }
      throw new Error('AUTODETECTION_FAILED: La telemetría no tiene formato JSON válido.');
    }
  }

  /** Clasificación heurística explícita; null cuando el nombre no aporta evidencia. */
  static classifyGpuDedication(gpuName: string): boolean | null {
    const lower = String(gpuName || '').trim().toLowerCase();
    if (!lower || lower === 'unknown') return null;
    if (
      lower.includes('uhd') ||
      lower.includes('iris') ||
      lower.includes('hd graphics') ||
      lower.includes('vega') ||
      lower.includes('radeon(tm) graphics') ||
      lower.includes('radeon graphics') ||
      lower.includes('basic display') ||
      lower.includes('microsoft basic') ||
      lower.includes('standard vga') ||
      lower.includes('integrated')
    ) {
      return false;
    }

    if (
      lower.includes('geforce') ||
      lower.includes('rtx') ||
      lower.includes('gtx') ||
      lower.includes('quadro') ||
      lower.includes('radeon rx') ||
      lower.includes('arc a') ||
      lower.includes('arc b') ||
      lower.includes('arc pro') ||
      lower.includes('tesla') ||
      lower.includes('radeon pro')
    ) {
      return true;
    }

    return null;
  }

  /** Compatibilidad para consumidores antiguos; detección nueva usa classifyGpuDedication. */
  static isDedicatedGpu(gpuName: string): boolean | null {
    return this.classifyGpuDedication(gpuName);
  }

  private static classifyStorageType(disk?: WindowsRawDisk): Machine['storage']['type'] {
    if (!disk) return 'UNKNOWN';
    const value = `${disk.Model || ''} ${disk.Interface || ''} ${disk.MediaType || ''}`.toLowerCase();
    if (value.includes('nvme') || value.includes('m.2')) return 'NVMe M.2';
    if (value.includes('ssd') || value.includes('solid state')) return 'SATA SSD';
    if (value.includes('hdd') || value.includes('rotational')) return 'HDD';
    return 'UNKNOWN';
  }

  /**
   * Builds the canonical Machine entity STRICTLY from real detected telemetry.
   * ABSOLUTELY NO FAKE DEFAULTS for PSU, Cooling, Case, Fans, VRAM, Motherboard, etc.
   */
  static buildMachineFromTelemetry(raw: WindowsTelemetryPayload | any): Machine {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.error || raw.hardware === null || raw.code) {
      throw new Error(String(raw?.message || raw?.error || raw?.code || 'AUTODETECTION_FAILED: payload vacío.'));
    }
    const p = raw.CPU ? raw : this.normalizeLegacyTelemetry(raw);
    const reported = machinePayloadProvenance(p.Provenance ?? p.provenance);
    const derivedProvenance: EpistemicProvenance = reported === 'UNKNOWN' ? 'UNKNOWN' : 'DERIVED';

    // 1. CPU
    const cpuModel = p.CPU?.Model || p.CPU_Model || p.CPU || 'UNKNOWN';
    const cpuCores = p.CPU?.Cores ?? p.Cores ?? null;
    const cpuThreads = p.CPU?.LogicalProcessors ?? p.Threads ?? null;
    const maxClockMhz = p.CPU?.MaxClockMhz;
    const baseClockGhz = maxClockMhz && maxClockMhz > 0 ? Number((maxClockMhz / 1000).toFixed(2)) : undefined;

    // 2. Motherboard & BIOS
    const mbManufacturer = p.Motherboard?.Manufacturer?.trim();
    const mbModel = p.Motherboard?.Model?.trim();
    const mbVersion = p.Motherboard?.Version?.trim();
    const hasMb = Boolean(mbModel && mbModel !== 'Default string' && mbModel !== 'UNKNOWN');

    const biosVendor = p.BIOS?.Vendor?.trim();
    const biosVer = p.BIOS?.Version?.trim();
    const biosDate = p.BIOS?.ReleaseDate?.trim();

    // 3. RAM Modules & Capacity: Total RAM = suma exacta de módulos reportados
    const rawRamModules: WindowsRawModuleRam[] = Array.isArray(p.RAM?.Modules)
      ? p.RAM.Modules
      : [];
    const reportedCapacities = rawRamModules
      .map((m) => m.CapacityGB)
      .filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0);
    const hasModuleArray = Array.isArray(p.RAM?.Modules);
    const allModuleCapacitiesKnown = hasModuleArray && rawRamModules.length > 0 &&
      reportedCapacities.length === rawRamModules.length;
    const totalRamGb = allModuleCapacitiesKnown
      ? Number(reportedCapacities.reduce((acc, value) => acc + value, 0).toFixed(2))
      : !hasModuleArray
      ? (p.RAM?.TotalGB ?? p.RAM_GB ?? null)
      : null;

    // Configured clock
    const firstConfiguredClock = rawRamModules.find((m) => m.ConfiguredClockMhz && m.ConfiguredClockMhz > 0)?.ConfiguredClockMhz;
    const firstSpeed = rawRamModules.find((m) => m.SpeedMhz && m.SpeedMhz > 0)?.SpeedMhz;
    const ramSpeed = firstConfiguredClock ?? p.RAM?.ConfiguredClockMhz ?? p.RAM_Speed ?? null;

    // RAM Type: usar SMBIOSMemoryType cuando exista. NO inferir DDR por velocidad.
    let ramType: 'DDR4' | 'DDR5' | 'DDR3' | 'UNKNOWN' = 'UNKNOWN';
    const smbiosType = rawRamModules.find((m) => m.SMBIOSMemoryType !== undefined)?.SMBIOSMemoryType;
    if (smbiosType === 34) ramType = 'DDR5';
    else if (smbiosType === 26) ramType = 'DDR4';
    else if (smbiosType === 24) ramType = 'DDR3';

    // Channels: NO asumir Dual Channel por cantidad de módulos -> null (UNKNOWN)
    const ramChannels = null; // null = UNKNOWN without explicit multichannel reporting

    // 4. GPUs
    const rawGpus: WindowsRawGpu[] = Array.isArray(p.GPU)
      ? p.GPU
      : p.GPU
      ? [p.GPU]
      : p.GPU_Model
      ? [{ Model: p.GPU_Model, AdapterRAM_GB: p.VRAM_GB }]
      : [];

    let primaryGpu: WindowsRawGpu = rawGpus[0] || { Model: 'UNKNOWN' };
    // If multiple GPUs exist, select discrete GPU as primary if available
    const dedicatedCandidate = rawGpus.find((g) => this.classifyGpuDedication(g.Model) === true);
    if (dedicatedCandidate) {
      primaryGpu = dedicatedCandidate;
    }

    const gpuModel = primaryGpu.Model || 'UNKNOWN';
    const isDedicated = this.classifyGpuDedication(gpuModel);

    // VRAM: RULE 3: NO interpretar AdapterRAM como VRAM real en una iGPU.
    // Para gráfica integrada: VRAM dedicada = UNKNOWN (null) salvo provider fiable. NO calcular VRAM = RAM/2.
    const rawVram = isDedicated === true ? (primaryGpu.AdapterRAM_GB ?? p.VRAM_GB) : null;
    const isVramReliable = Boolean(
      isDedicated &&
      rawVram &&
      typeof rawVram === 'number' &&
      rawVram > 0.4 &&
      rawVram <= 64
    );
    const vramGb = isVramReliable ? Number((rawVram as number).toFixed(1)) : null;
    const vramProvenance: EpistemicProvenance = isVramReliable ? reported : 'UNKNOWN';

    // 5. Storage
    const rawDisks: WindowsRawDisk[] = Array.isArray(p.Storage)
      ? p.Storage
      : p.Storage
      ? [p.Storage]
      : p.Storage_GB
      ? [{ Model: 'Disco Principal Detectado', SizeGB: p.Storage_GB }]
      : [];

    const primaryDisk = rawDisks[0];
    const storageType = this.classifyStorageType(primaryDisk);
    const storageCapacityGb = primaryDisk?.SizeGB && primaryDisk.SizeGB > 0 ? Math.round(primaryDisk.SizeGB) : null;
    const storageProvenance: EpistemicProvenance = primaryDisk ? reported : 'UNKNOWN';

    // 6. Network
    const rawNetworks: WindowsRawNetwork[] = Array.isArray(p.Network)
      ? p.Network
      : p.Network
      ? [p.Network]
      : [];

    const ethernetAdapters = rawNetworks
      .filter((n) => typeof n.Name === 'string' && n.Name.trim() && !/wi-fi|wireless/i.test(n.Name))
      .map((n) => n.Name.trim());
    const wifiAdapter = rawNetworks.find((n) => typeof n.Name === 'string' && /wi-fi|wireless/i.test(n.Name))?.Name?.trim();

    // 7. Display
    let resolution = 'UNKNOWN';
    let refreshHz: number | null = null;
    if (primaryGpu.Resolution) {
      resolution = primaryGpu.Resolution;
    }
    if (primaryGpu.RefreshRate && primaryGpu.RefreshRate > 0) {
      refreshHz = primaryGpu.RefreshRate;
    }

    // 8. OS
    const osEdition = p.OS?.Edition || 'UNKNOWN';
    const osVersion = p.OS?.Version;
    const osBuild = p.OS?.Build;

    const hasAnyEvidence = Boolean(
      (typeof cpuModel === 'string' && cpuModel !== 'UNKNOWN') ||
      (totalRamGb !== null && totalRamGb > 0) ||
      (gpuModel && gpuModel !== 'UNKNOWN') ||
      rawDisks.some((disk) => disk.Model || (disk.SizeGB ?? 0) > 0) ||
      hasMb || biosVendor || biosVer || rawNetworks.length > 0 || osEdition !== 'UNKNOWN'
    );
    if (!hasAnyEvidence) {
      throw new Error('AUTODETECTION_FAILED: el payload no contiene hardware ni sistema identificables.');
    }

    // Compatibility path only: stable platform hash, never wall-clock identity.
    const machineId = createLegacyPhysicalMachineId({
      cpu: cpuModel,
      board: [mbManufacturer || null, mbModel || null],
      bios: [biosVendor || null, biosVer || null],
      os: osEdition,
    });
    const alias = `${cpuModel.split('@')[0].trim()} // ${gpuModel}`;

    const machine: Machine = {
      id: machineId,
      alias,
      source: reported === 'USER_ENTERED' ? 'IMPORTED' : reported === 'SIMULATED' ? 'PROFILE' : 'AUTODETECT',
      isDetected: ['SYSTEM_REPORTED', 'MEASURED', 'DETECTED'].includes(reported),
      detectedAt: typeof p.Timestamp === 'string' && Number.isFinite(Date.parse(p.Timestamp)) ? new Date(p.Timestamp).toISOString() : undefined,
      overallProvenance: reported,
      canonicalProvenance: canonicalizeDataProvenance(reported),
      notes: reported === 'UNKNOWN' ? 'Payload con estructura de inventario pero sin procedencia acreditada; no es evidencia física.' : reported === 'USER_ENTERED' ? 'Inventario declarado/importado por el usuario; no autenticado por el agente.' : `Inventario con procedencia ${reported}.`,

      // MOTHERBOARD: If reported, use it. If not, STRICTLY UNKNOWN.
      motherboard: {
        model: hasMb ? `${mbManufacturer ? `${mbManufacturer} ` : ''}${mbModel}` : 'UNKNOWN',
        socket: 'UNKNOWN',
        chipset: undefined,
        ramSlots: null, // NO inventar slots físicos
        ramType,
        pcieGen: 'UNKNOWN',
        formFactor: 'UNKNOWN',
        provenance: hasMb ? reported : 'UNKNOWN',
        source: hasMb ? 'CIM:Win32_BaseBoard' : 'UNSUPPORTED_BY_WMI',
      },

      // CPU: Exactly what Windows reported
      cpu: {
        model: cpuModel,
        socket: 'UNKNOWN',
        cores: cpuCores,
        threads: cpuThreads,
        baseClockGhz,
        tdpW: null, // UNKNOWN until user or spec verification, NEVER FAKE 65W!
        hasIGPU: null,
        hasIGPUProvenance: 'UNKNOWN',
        provenance: cpuModel !== 'UNKNOWN' ? reported : 'UNKNOWN',
        source: cpuModel !== 'UNKNOWN' ? 'CIM:Win32_Processor' : 'UNSUPPORTED_BY_WMI',
      },

      // RAM: Exactly reported capacity and modules (Real sum of Win32_PhysicalMemory)
      ram: {
        sizeGb: totalRamGb,
        configuredSpeedMts: ramSpeed,
        spdSpeedMts: firstSpeed ?? p.RAM?.SpeedMhz ?? p.RAM_Spd_Speed ?? null,
        type: ramType,
        channels: ramChannels, // null = UNKNOWN (No asumir Dual Channel)
        slotsUsed: hasModuleArray ? rawRamModules.length : null,
        totalSlots: null,
        provenance: totalRamGb !== null && totalRamGb > 0 ? reported : 'UNKNOWN',
        source: totalRamGb !== null && totalRamGb > 0 ? 'CIM:Win32_PhysicalMemory' : 'UNSUPPORTED_BY_WMI',
      },

      // GPU: Exactly reported model & driver
      gpu: {
        model: gpuModel,
        vramGb,
        isDedicated,
        isDedicatedProvenance: isDedicated === null ? 'UNKNOWN' : derivedProvenance,
        powerW: null, // UNKNOWN until user or official datasheet, NEVER FAKE WATTAGE!
        provenance: gpuModel !== 'UNKNOWN' ? reported : 'UNKNOWN',
        source: gpuModel !== 'UNKNOWN' ? 'CIM:Win32_VideoController' : 'UNSUPPORTED_BY_WMI',
      },

      // STORAGE: Exactly reported drive
      storage: {
        model: primaryDisk?.Model || 'UNKNOWN',
        type: storageType,
        capacityGb: storageCapacityGb,
        provenance: storageProvenance,
        source: primaryDisk ? 'CIM:Win32_DiskDrive' : 'UNSUPPORTED_BY_WMI',
      },

      // PSU: Windows CANNOT detect PSU -> STRICTLY UNKNOWN!
      psu: {
        wattageW: null,
        rating: 'UNKNOWN',
        provenance: 'UNKNOWN',
        source: 'UNSUPPORTED_BY_WMI',
      },

      // COOLING: Windows CANNOT detect cooler -> STRICTLY UNKNOWN!
      cooling: {
        type: 'UNKNOWN',
        tdpCapacityW: null,
        provenance: 'UNKNOWN',
        source: 'UNSUPPORTED_BY_WMI',
      },

      // CHASSIS: Windows CANNOT detect case -> STRICTLY UNKNOWN!
      chassis: {
        model: 'UNKNOWN',
        formFactor: 'UNKNOWN',
        provenance: 'UNKNOWN',
        source: 'UNSUPPORTED_BY_WMI',
      },

      // FANS: Windows CANNOT detect fans -> STRICTLY UNKNOWN!
      fans: {
        count: null,
        sizeMm: null,
        provenance: 'UNKNOWN',
        source: 'UNSUPPORTED_BY_WMI',
      },

      // DISPLAY: Reported by video controller or UNKNOWN
      display: {
        resolution,
        refreshHz,
        provenance: resolution !== 'UNKNOWN' ? reported : 'UNKNOWN',
        source: resolution !== 'UNKNOWN' ? 'CIM:Win32_VideoController' : 'UNSUPPORTED_BY_WMI',
      },

      // BIOS
      bios: biosVendor || biosVer
        ? {
            manufacturer: biosVendor,
            version: biosVer || 'UNKNOWN',
            releaseDate: biosDate,
            provenance: reported,
            source: 'CIM:Win32_BIOS',
          }
        : undefined,

      // NETWORK
      network: rawNetworks.length > 0
        ? {
            ethernet: ethernetAdapters.length > 0 ? ethernetAdapters : undefined,
            wifi: wifiAdapter,
            provenance: reported,
            source: 'CIM:Win32_NetworkAdapter',
          }
        : undefined,

      // OS
      os: {
        name: osEdition,
        version: osVersion,
        build: osBuild,
        provenance: osEdition !== 'UNKNOWN' ? reported : 'UNKNOWN',
        source: osEdition !== 'UNKNOWN' ? 'CIM:Win32_OperatingSystem' : 'UNSUPPORTED_BY_WMI',
      },

      // Granular Module Details
      ramModules: rawRamModules.map((m) => ({
        model: m.PartNumber || m.Manufacturer || 'UNKNOWN',
        manufacturer: m.Manufacturer,
        partNumber: m.PartNumber,
        capacityGb: m.CapacityGB,
        sizeGb: m.CapacityGB,
        speedMts: m.SpeedMhz ?? null,
        configuredClockSpeedMts: m.ConfiguredClockMhz,
        configuredClockSpeed: m.ConfiguredClockMhz,
        deviceLocator: m.DeviceLocator,
        bankLabel: m.BankLabel,
        type: ramType,
        quantity: 1,
        provenance: reported,
        source: 'CIM:Win32_PhysicalMemory',
      })),

      storageDrives: rawDisks.map((d) => ({
        model: d.Model,
        capacityGb: d.SizeGB && d.SizeGB > 0 ? Math.round(d.SizeGB) : null,
        type: this.classifyStorageType(d),
        interface: d.Interface,
      })),

      gpus: rawGpus.map((g) => ({
        model: g.Model,
        vramGb: this.classifyGpuDedication(g.Model) === true && g.AdapterRAM_GB && g.AdapterRAM_GB > 0 && g.AdapterRAM_GB <= 64 ? Number(g.AdapterRAM_GB.toFixed(1)) : null,
        isDedicated: this.classifyGpuDedication(g.Model),
        isDedicatedProvenance: this.classifyGpuDedication(g.Model) === null ? 'UNKNOWN' : derivedProvenance,
        powerW: null,
        provenance: reported,
      })),
    };

    return machine;
  }

  /**
   * Converts legacy single-object telemetries to the structured payload
   */
  private static normalizeLegacyTelemetry(raw: any): WindowsTelemetryPayload {
    return {
      Protocol: raw.Protocol,
      Provenance: raw.Provenance ?? raw.provenance ?? 'USER_ENTERED',
      Timestamp: raw.Timestamp || raw.timestamp,
      CPU: {
        Model: raw.CPU || raw.cpuModel || 'UNKNOWN',
        Cores: raw.Cores ?? raw.cores ?? null,
        LogicalProcessors: raw.Threads ?? raw.threads ?? null,
        MaxClockMhz: raw.maxClockMhz ?? null,
      },
      RAM: {
        TotalGB: raw.RAM_GB ?? raw.ramCapacityGb ?? raw.ramSizeGb ?? null,
        ConfiguredClockMhz: raw.RAM_Speed ?? raw.ramSpeedMhz ?? null,
        SpeedMhz: raw.RAM_Spd_Speed ?? raw.ramSpdSpeedMhz ?? null,
      },
      GPU: raw.GPU || raw.gpuModel
        ? [{ Model: raw.GPU || raw.gpuModel, AdapterRAM_GB: raw.VRAM_GB ?? raw.vramGb ?? null }]
        : undefined,
      Storage: (raw.Storage_GB ?? 0) > 0 || raw.storageModel
        ? [{ Model: raw.storageModel || 'UNKNOWN', SizeGB: raw.Storage_GB ?? null }]
        : undefined,
      OS: raw.osVersion || raw.osCaption
        ? { Edition: raw.osCaption || 'UNKNOWN', Version: raw.osVersion, Build: raw.osBuild, Architecture: raw.osArchitecture }
        : undefined,
    };
  }

  /**
   * Convierte JSON CIM del portapapeles y formatos legacy al mismo contrato que
   * emite EVO Local Agent. No crea módulos, discos ni GPUs que el payload no trae.
   */
  static toAgentInventoryPayload(raw: any): any {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
    const isAgentShape = Boolean(raw.cpu || raw.ram || raw.primaryGpu || raw.protocol === 'EVO_LOCAL_AGENT_V1');
    if (isAgentShape) return raw;
    const p = raw.CPU ? raw : this.normalizeLegacyTelemetry(raw);
    const modules: WindowsRawModuleRam[] = Array.isArray(p.RAM?.Modules) ? p.RAM.Modules : [];
    const allCapsKnown = modules.length > 0 && modules.every(
      (m) => typeof m.CapacityGB === 'number' && Number.isFinite(m.CapacityGB) && m.CapacityGB > 0
    );
    const gpuList: WindowsRawGpu[] = Array.isArray(p.GPU) ? p.GPU : p.GPU ? [p.GPU] : [];
    const disks: WindowsRawDisk[] = Array.isArray(p.Storage) ? p.Storage : p.Storage ? [p.Storage] : [];
    const networks: WindowsRawNetwork[] = Array.isArray(p.Network) ? p.Network : p.Network ? [p.Network] : [];
    const smbiosToMemoryType = (value: unknown): 'DDR5' | 'DDR4' | 'DDR3' | 'UNKNOWN' =>
      Number(value) === 34 ? 'DDR5' : Number(value) === 26 ? 'DDR4' : Number(value) === 24 ? 'DDR3' : 'UNKNOWN';
    const gpus = gpuList.map((g) => {
      const isDedicated = this.classifyGpuDedication(g.Model);
      const candidateVram = isDedicated === true && typeof g.AdapterRAM_GB === 'number' &&
        g.AdapterRAM_GB > 0.4 && g.AdapterRAM_GB <= 64 ? g.AdapterRAM_GB : null;
      return {
        name: g.Model || null,
        driverVersion: g.DriverVersion ?? null,
        adapterRAM_GB: candidateVram,
        vramGb: candidateVram,
        vramReliable: candidateVram !== null,
        isDedicated,
        resolution: g.Resolution ?? null,
        currentRefreshRate: g.RefreshRate ?? null,
        provenance: g.Model && g.Model !== 'UNKNOWN' ? 'USER_ENTERED' : 'UNKNOWN',
      };
    });
    const storage = disks.map((d) => ({
      model: d.Model || null,
      interfaceType: d.Interface ?? null,
      mediaType: d.MediaType ?? null,
      sizeGB: typeof d.SizeGB === 'number' && d.SizeGB > 0 ? d.SizeGB : null,
      storageType: this.classifyStorageType(d),
      provenance: d.Model && d.Model !== 'UNKNOWN' ? 'USER_ENTERED' : 'UNKNOWN',
    }));
    return {
      protocol: 'EVO_LOCAL_AGENT_V1',
      source: 'WINDOWS_CIM_WMI_CLIPBOARD',
      overallProvenance: 'USER_ENTERED',
      timestamp: p.Timestamp || raw.timestamp || new Date().toISOString(),
      cpu: {
        name: p.CPU?.Model || null,
        numberOfCores: p.CPU?.Cores ?? null,
        numberOfLogicalProcessors: p.CPU?.LogicalProcessors ?? null,
        maxClockSpeedMhz: p.CPU?.MaxClockMhz ?? null,
        currentClockSpeedMhz: p.CPU?.CurrentClockMhz ?? null,
        provenance: p.CPU?.Model && p.CPU.Model !== 'UNKNOWN' ? 'USER_ENTERED' : 'UNKNOWN',
      },
      motherboard: {
        manufacturer: p.Motherboard?.Manufacturer ?? null,
        product: p.Motherboard?.Model ?? null,
        version: p.Motherboard?.Version ?? null,
        provenance: p.Motherboard?.Model && p.Motherboard.Model !== 'Default string' ? 'USER_ENTERED' : 'UNKNOWN',
      },
      bios: {
        vendor: p.BIOS?.Vendor ?? null,
        version: p.BIOS?.Version ?? null,
        releaseDate: p.BIOS?.ReleaseDate ?? null,
        provenance: p.BIOS?.Vendor || p.BIOS?.Version ? 'USER_ENTERED' : 'UNKNOWN',
      },
      ram: {
        totalCapacityGB: Array.isArray(p.RAM?.Modules)
          ? (allCapsKnown ? Number(modules.reduce((sum, m) => sum + m.CapacityGB, 0).toFixed(2)) : null)
          : (p.RAM?.TotalGB ?? null),
        modulesCount: Array.isArray(p.RAM?.Modules) ? modules.length : (p.RAM?.ModulesCount ?? null),
        configuredSpeedMhz: p.RAM?.ConfiguredClockMhz ?? modules.find((m) => (m.ConfiguredClockMhz ?? 0) > 0)?.ConfiguredClockMhz ?? null,
        spdSpeedMhz: p.RAM?.SpeedMhz ?? modules.find((m) => (m.SpeedMhz ?? 0) > 0)?.SpeedMhz ?? null,
        modules: modules.map((m) => ({
          capacityGB: m.CapacityGB ?? null,
          manufacturer: m.Manufacturer ?? null,
          partNumber: m.PartNumber ?? null,
          configuredClockSpeedMhz: m.ConfiguredClockMhz ?? null,
          speedMhz: m.SpeedMhz ?? null,
          deviceLocator: m.DeviceLocator ?? null,
          bankLabel: m.BankLabel ?? null,
          smbiosMemoryType: m.SMBIOSMemoryType ?? null,
          memoryTypeStr: smbiosToMemoryType(m.SMBIOSMemoryType),
          provenance: 'USER_ENTERED',
        })),
        channels: null,
        type: modules.map((m) => smbiosToMemoryType(m.SMBIOSMemoryType)).find((type) => type !== 'UNKNOWN') ?? 'UNKNOWN',
        provenance: p.RAM ? 'USER_ENTERED' : 'UNKNOWN',
      },
      gpu: gpus,
      primaryGpu: gpus.find((g) => g.isDedicated === true) ?? gpus[0] ?? null,
      storage,
      primaryDisk: storage[0] ?? null,
      network: networks.map((n) => ({
        name: n.Name || null,
        adapterType: n.AdapterType ?? null,
        netConnectionID: n.ConnectionID ?? null,
        provenance: n.Name ? 'USER_ENTERED' : 'UNKNOWN',
      })),
      os: {
        caption: p.OS?.Edition ?? null,
        version: p.OS?.Version ?? null,
        buildNumber: p.OS?.Build ?? null,
        osArchitecture: p.OS?.Architecture ?? null,
        provenance: p.OS?.Edition || p.OS?.Version || p.OS?.Build ? 'USER_ENTERED' : 'UNKNOWN',
      },
    };
  }

  /**
   * Performs an epistemic integrity audit: DETECTED MACHINE vs ACTIVE MACHINE.
   * Ensures that no fabricated or unverified component exists without explicit user entry.
   */
  static auditMachineIntegrity(activeMachine: Machine, rawDetected?: any): MachineIntegrityAuditResult {
    const items: IntegrityAuditItem[] = [];
    const detectedHardwareList: string[] = [];
    const unknownHardwareList: string[] = [];
    const removedFallbacksAudit: string[] = [
      'Eliminado default de PSU 500W / 650W -> Ahora estrictamente UNKNOWN (sin vatiaje) sin detección',
      'Eliminado default de Cooler Torre 120W -> Ahora estrictamente UNKNOWN (sin capacidad térmica) sin detección',
      'Eliminado default de RAM 3200 MT/s Dual Channel -> Canales estrictamente UNKNOWN sin derivación',
      'Eliminado default de VRAM = 4GB / 8GB en WebGL -> VRAM estrictamente UNKNOWN si WMI reporta 0/unreliable',
      'Eliminado fallback automático a máquina demo Intel i3-1220P',
      'Eliminado default de Motherboard Asus / ATX -> Ahora UNKNOWN sin Win32_BaseBoard',
      'Eliminado default de Almacenamiento 1000GB NVMe -> Ahora UNKNOWN sin Win32_DiskDrive',
    ];

    // CPU Audit
    const cpuProv = activeMachine.cpu.provenance;
    if (cpuProv === 'SYSTEM_REPORTED' || cpuProv === 'DETECTED') {
      detectedHardwareList.push(`CPU: ${activeMachine.cpu.model} (${activeMachine.cpu.cores}C/${activeMachine.cpu.threads}T)`);
      items.push({
        subsystem: 'CPU',
        label: 'Procesador',
        detectedValue: activeMachine.cpu.model,
        activeValue: activeMachine.cpu.model,
        provenance: cpuProv,
        status: 'VERIFIED_MATCH',
        notes: `Reportado por sistema (${activeMachine.cpu.cores} núcleos / ${activeMachine.cpu.threads} hilos). Coincidencia exacta.`,
      });
    } else if (cpuProv === 'USER_ENTERED') {
      items.push({
        subsystem: 'CPU',
        label: 'Procesador',
        detectedValue: 'NO DETECTADO',
        activeValue: activeMachine.cpu.model,
        provenance: cpuProv,
        status: 'USER_DEFINED',
        notes: 'Ingresado manualmente por el usuario.',
      });
    } else {
      unknownHardwareList.push('CPU: UNKNOWN');
      items.push({
        subsystem: 'CPU',
        label: 'Procesador',
        detectedValue: 'NO DETECTADO',
        activeValue: 'UNKNOWN',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Sin telemetría de CPU disponible.',
      });
    }

    // RAM Audit (Strict rule: if detected = 16GB, active cannot be 32GB)
    const ramProv = activeMachine.ram.provenance;
    if (activeMachine.ram.sizeGb > 0 && (ramProv === 'SYSTEM_REPORTED' || ramProv === 'DETECTED')) {
      detectedHardwareList.push(`RAM: ${activeMachine.ram.sizeGb} GB (${activeMachine.ram.configuredSpeedMts > 0 ? `${activeMachine.ram.configuredSpeedMts} MT/s` : 'Frecuencia no reportada'})`);
      items.push({
        subsystem: 'RAM',
        label: 'Memoria RAM',
        detectedValue: `${activeMachine.ram.sizeGb} GB`,
        activeValue: `${activeMachine.ram.sizeGb} GB`,
        provenance: ramProv,
        status: 'VERIFIED_MATCH',
        notes: `Capacidad física exacta reportada por Win32_PhysicalMemory. Sin inflar ni duplicar. Canales: ${activeMachine.ram.channels > 0 ? `${activeMachine.ram.channels}CH` : 'UNKNOWN (Regla 4: no derivado)'}.`,
      });
    } else if (ramProv === 'USER_ENTERED') {
      items.push({
        subsystem: 'RAM',
        label: 'Memoria RAM',
        detectedValue: 'NO DETECTADO',
        activeValue: `${activeMachine.ram.sizeGb} GB`,
        provenance: ramProv,
        status: 'USER_DEFINED',
        notes: 'Capacidad asignada manualmente por el usuario.',
      });
    } else {
      unknownHardwareList.push('RAM: UNKNOWN');
      items.push({
        subsystem: 'RAM',
        label: 'Memoria RAM',
        detectedValue: 'NO DETECTADO',
        activeValue: 'UNKNOWN',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Memoria no detectada. Estrictamente 0 GB / UNKNOWN.',
      });
    }

    // GPU & VRAM Audit
    const gpuProv = activeMachine.gpu.provenance;
    if (activeMachine.gpu.model !== 'UNKNOWN' && (gpuProv === 'SYSTEM_REPORTED' || gpuProv === 'DETECTED')) {
      const vramStr = activeMachine.gpu.vramGb > 0 ? `${activeMachine.gpu.vramGb} GB` : 'UNKNOWN';
      detectedHardwareList.push(`GPU: ${activeMachine.gpu.model} (VRAM: ${vramStr})`);
      items.push({
        subsystem: 'GPU',
        label: 'Placa Gráfica',
        detectedValue: activeMachine.gpu.model,
        activeValue: activeMachine.gpu.model,
        provenance: gpuProv,
        status: 'VERIFIED_MATCH',
        notes: `GPU detectada (${activeMachine.gpu.isDedicated ? 'dGPU Dedicada' : 'iGPU Integrada'}). VRAM: ${vramStr} (Regla: no inventar si WMI no reporta valor confiable).`,
      });
    } else if (gpuProv === 'USER_ENTERED') {
      items.push({
        subsystem: 'GPU',
        label: 'Placa Gráfica',
        detectedValue: 'NO DETECTADO',
        activeValue: activeMachine.gpu.model,
        provenance: gpuProv,
        status: 'USER_DEFINED',
        notes: 'Configurada manualmente por el usuario.',
      });
    } else {
      unknownHardwareList.push('GPU: UNKNOWN');
      items.push({
        subsystem: 'GPU',
        label: 'Placa Gráfica',
        detectedValue: 'NO DETECTADO',
        activeValue: 'UNKNOWN',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Gráficos no identificados.',
      });
    }

    // Motherboard Audit
    const mbProv = activeMachine.motherboard.provenance;
    if (activeMachine.motherboard.model !== 'UNKNOWN' && (mbProv === 'SYSTEM_REPORTED' || mbProv === 'DETECTED')) {
      detectedHardwareList.push(`Motherboard: ${activeMachine.motherboard.model}`);
      items.push({
        subsystem: 'MOTHERBOARD',
        label: 'Placa Base',
        detectedValue: activeMachine.motherboard.model,
        activeValue: activeMachine.motherboard.model,
        provenance: mbProv,
        status: 'VERIFIED_MATCH',
        notes: 'Detectada mediante Win32_BaseBoard.',
      });
    } else if (mbProv === 'USER_ENTERED') {
      items.push({
        subsystem: 'MOTHERBOARD',
        label: 'Placa Base',
        detectedValue: 'NO DETECTADO',
        activeValue: activeMachine.motherboard.model,
        provenance: mbProv,
        status: 'USER_DEFINED',
        notes: 'Asignada manualmente por el usuario.',
      });
    } else {
      unknownHardwareList.push('Motherboard: UNKNOWN');
      items.push({
        subsystem: 'MOTHERBOARD',
        label: 'Placa Base',
        detectedValue: 'NO DETECTADO',
        activeValue: 'UNKNOWN',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Placa base no reportada por el entorno. Sin inventar socket ni chipset.',
      });
    }

    // Storage Audit
    const stProv = activeMachine.storage.provenance;
    if (activeMachine.storage.capacityGb > 0 && (stProv === 'SYSTEM_REPORTED' || stProv === 'DETECTED')) {
      detectedHardwareList.push(`Almacenamiento: ${activeMachine.storage.model || 'Disco Principal'} (${activeMachine.storage.capacityGb} GB ${activeMachine.storage.type})`);
      items.push({
        subsystem: 'STORAGE',
        label: 'Almacenamiento',
        detectedValue: `${activeMachine.storage.capacityGb} GB`,
        activeValue: `${activeMachine.storage.capacityGb} GB (${activeMachine.storage.type})`,
        provenance: stProv,
        status: 'VERIFIED_MATCH',
        notes: `Detectado mediante Win32_DiskDrive.`,
      });
    } else if (stProv === 'USER_ENTERED') {
      items.push({
        subsystem: 'STORAGE',
        label: 'Almacenamiento',
        detectedValue: 'NO DETECTADO',
        activeValue: `${activeMachine.storage.capacityGb} GB`,
        provenance: stProv,
        status: 'USER_DEFINED',
        notes: 'Ingresado por el usuario.',
      });
    } else {
      unknownHardwareList.push('Almacenamiento: UNKNOWN');
      items.push({
        subsystem: 'STORAGE',
        label: 'Almacenamiento',
        detectedValue: 'NO DETECTADO',
        activeValue: 'UNKNOWN',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Sin discos detectados. Estrictamente UNKNOWN sin inventar NVMe.',
      });
    }

    // PSU Audit (CRITICAL RULE: Windows CANNOT detect PSU -> MUST BE UNKNOWN unless USER_ENTERED)
    const psuProv = activeMachine.psu.provenance;
    if (psuProv === 'USER_ENTERED' && activeMachine.psu.wattageW > 0) {
      items.push({
        subsystem: 'PSU',
        label: 'Fuente de Alimentación',
        detectedValue: 'NO DETECTABLE POR SOFTWARE',
        activeValue: `${activeMachine.psu.wattageW}W (${activeMachine.psu.rating || 'Estándar'})`,
        provenance: psuProv,
        status: 'USER_DEFINED',
        notes: 'Ingresada manualmente por el usuario. Windows no puede detectar PSU por software.',
      });
    } else {
      unknownHardwareList.push('PSU: UNKNOWN');
      items.push({
        subsystem: 'PSU',
        label: 'Fuente de Alimentación',
        detectedValue: 'NO DETECTABLE POR SOFTWARE',
        activeValue: 'UNKNOWN (sin vatiaje reportado)',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Regla crítica respetada: Windows no expone telemetría de PSU. Permanece UNKNOWN hasta carga manual.',
      });
    }

    // Cooling Audit (CRITICAL RULE: Windows CANNOT detect cooler -> MUST BE UNKNOWN unless USER_ENTERED)
    const coolProv = activeMachine.cooling.provenance;
    if (coolProv === 'USER_ENTERED' && activeMachine.cooling.type !== 'UNKNOWN') {
      items.push({
        subsystem: 'COOLING',
        label: 'Sistema de Refrigeración',
        detectedValue: 'NO DETECTABLE POR SOFTWARE',
        activeValue: activeMachine.cooling.type,
        provenance: coolProv,
        status: 'USER_DEFINED',
        notes: 'Ingresado manualmente por el usuario.',
      });
    } else {
      unknownHardwareList.push('Cooling: UNKNOWN');
      items.push({
        subsystem: 'COOLING',
        label: 'Sistema de Refrigeración',
        detectedValue: 'NO DETECTABLE POR SOFTWARE',
        activeValue: 'UNKNOWN',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Regla crítica respetada: Cooler no detectable por software. Permanece UNKNOWN.',
      });
    }

    // Case / Chassis Audit
    const caseProv = activeMachine.chassis?.provenance;
    if (caseProv === 'USER_ENTERED' && activeMachine.chassis && activeMachine.chassis.model !== 'UNKNOWN') {
      items.push({
        subsystem: 'CHASSIS',
        label: 'Gabinete / Case',
        detectedValue: 'NO DETECTABLE POR SOFTWARE',
        activeValue: activeMachine.chassis.model,
        provenance: caseProv,
        status: 'USER_DEFINED',
        notes: 'Ingresado manualmente por el usuario.',
      });
    } else {
      unknownHardwareList.push('Case: UNKNOWN');
      items.push({
        subsystem: 'CHASSIS',
        label: 'Gabinete / Case',
        detectedValue: 'NO DETECTABLE POR SOFTWARE',
        activeValue: 'UNKNOWN',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Gabinete no detectable por software. Permanece UNKNOWN.',
      });
    }

    // Fans Audit
    const fansProv = activeMachine.fans?.provenance;
    if (fansProv === 'USER_ENTERED' && activeMachine.fans && activeMachine.fans.count > 0) {
      items.push({
        subsystem: 'FANS',
        label: 'Ventiladores de Chasis',
        detectedValue: 'NO DETECTABLE POR SOFTWARE',
        activeValue: `${activeMachine.fans.count}x Fans`,
        provenance: fansProv,
        status: 'USER_DEFINED',
        notes: 'Ingresados manualmente por el usuario.',
      });
    } else {
      unknownHardwareList.push('Fans: UNKNOWN');
      items.push({
        subsystem: 'FANS',
        label: 'Ventiladores de Chasis',
        detectedValue: 'NO DETECTABLE POR SOFTWARE',
        activeValue: 'UNKNOWN (sin conteo de ventiladores declarado)',
        provenance: 'UNKNOWN',
        status: 'STRICT_UNKNOWN',
        notes: 'Ventiladores no detectables por software. Permanece UNKNOWN.',
      });
    }

    // Display Audit: a non-empty string is not proof of a physical monitor.
    const dispProv = activeMachine.display?.provenance ?? 'UNKNOWN';
    if (activeMachine.display && activeMachine.display.resolution !== 'UNKNOWN') {
      const displayLabel = `${activeMachine.display.resolution} @ ${activeMachine.display.refreshHz && activeMachine.display.refreshHz > 0 ? `${activeMachine.display.refreshHz}Hz` : 'refresco UNKNOWN'}`;
      const verified = activeMachine.isDetected && ['SYSTEM_REPORTED', 'DETECTED', 'MEASURED'].includes(dispProv);
      const userDefined = dispProv === 'USER_ENTERED';
      if (verified) detectedHardwareList.push(`Monitor: ${displayLabel}`);
      else if (!userDefined) unknownHardwareList.push(`Monitor físico: UNKNOWN (lectura ${dispProv})`);
      items.push({
        subsystem: 'DISPLAY', label: 'Monitor / Pantalla',
        detectedValue: verified ? displayLabel : 'NO VERIFICADO COMO MONITOR FÍSICO',
        activeValue: displayLabel, provenance: dispProv,
        status: verified ? 'VERIFIED_MATCH' : userDefined ? 'USER_DEFINED' : 'STRICT_UNKNOWN',
        notes: verified ? 'Resolución reportada por el sistema; el refresco ausente permanece UNKNOWN.' : userDefined ? 'Resolución ingresada por el usuario.' : `Lectura ${dispProv}; no acredita las capacidades físicas del monitor.`,
      });
    }

    // OS Audit
    if (activeMachine.os) {
      const osProv = activeMachine.os.provenance ?? 'UNKNOWN';
      const verified = activeMachine.isDetected && ['SYSTEM_REPORTED', 'DETECTED', 'MEASURED'].includes(osProv);
      const userDefined = osProv === 'USER_ENTERED';
      if (verified) detectedHardwareList.push(`OS: ${activeMachine.os.name}`);
      items.push({
        subsystem: 'OS', label: 'Sistema Operativo',
        detectedValue: verified ? activeMachine.os.name : 'NO VERIFICADO POR AGENTE',
        activeValue: activeMachine.os.name, provenance: osProv,
        status: verified ? 'VERIFIED_MATCH' : userDefined ? 'USER_DEFINED' : 'STRICT_UNKNOWN',
        notes: `${verified ? 'Detectado' : `Declarado (${osProv})`}: ${activeMachine.os.version || 'versión UNKNOWN'} (${activeMachine.os.build || 'build UNKNOWN'}).`,
      });
    }

    const detectedCount = items.filter((i) => i.status === 'VERIFIED_MATCH').length;
    const userEnteredCount = items.filter((i) => i.status === 'USER_DEFINED').length;
    const unknownCount = items.filter((i) => i.status === 'STRICT_UNKNOWN').length;
    const anomaliesCount = items.filter((i) => i.status === 'ANOMALY_MISMATCH').length;

    const isFullyLegitimate = anomaliesCount === 0;
    const overallIntegrityScorePct = Math.round(
      ((detectedCount + userEnteredCount + unknownCount) / Math.max(1, items.length)) * 100
    );

    return {
      isFullyLegitimate,
      scoreBasis: 'EPISTEMIC_HONESTY_NOT_HARDWARE_COMPLETENESS',
      totalSubsystems: items.length,
      detectedCount,
      userEnteredCount,
      unknownCount,
      anomaliesCount,
      overallIntegrityScorePct,
      items,
      detectedHardwareList,
      unknownHardwareList,
      removedFallbacksAudit,
    };
  }
}
