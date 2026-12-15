// ============================================================================
// EVO LOCAL AGENT — WINDOWS NATIVE HARDWARE INVENTORY (CIM / WMI)
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// Windows inventory executed strictly via execFile and pre-defined CIM queries.
// PROHIBITED: shell endpoints, arbitrary command execution, eval.
// ============================================================================

import { execFile } from 'child_process';
import { createHash } from 'node:crypto';
import {
  AgentMachineInventoryResponse,
  WindowsProcessorInventory,
  WindowsBaseBoardInventory,
  WindowsBiosInventory,
  WindowsMemoryInventory,
  WindowsPhysicalMemoryModule,
  WindowsVideoControllerItem,
  WindowsDiskDriveItem,
  WindowsNetworkAdapterItem,
  WindowsOperatingSystemInventory,
} from './types.js';

export class WindowsInventoryCollector {
  /**
   * Pre-defined, immutable PowerShell CIM query script.
   * Hardcoded internally. No user input or dynamic string interpolation is EVER used.
   */
  private static readonly CIM_QUERY_SCRIPT = `
$ErrorActionPreference = 'Stop'
$proc = Get-CimInstance Win32_Processor | Select-Object -First 1
$board = Get-CimInstance Win32_BaseBoard | Select-Object -First 1
$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1
$csProduct = Get-CimInstance Win32_ComputerSystemProduct | Select-Object -First 1
$memModules = Get-CimInstance Win32_PhysicalMemory
$gpus = Get-CimInstance Win32_VideoController
$disks = Get-CimInstance Win32_DiskDrive
$nets = Get-CimInstance Win32_NetworkAdapter -Filter 'PhysicalAdapter=True'
$os = Get-CimInstance Win32_OperatingSystem | Select-Object -First 1

[PSCustomObject]@{
  Processor = if ($proc) {
    [PSCustomObject]@{
      Name = $proc.Name
      NumberOfCores = $proc.NumberOfCores
      NumberOfLogicalProcessors = $proc.NumberOfLogicalProcessors
      MaxClockSpeed = $proc.MaxClockSpeed
      CurrentClockSpeed = $proc.CurrentClockSpeed
      SocketDesignation = $proc.SocketDesignation
      Architecture = $proc.Architecture
    }
  } else { $null }

  BaseBoard = if ($board) {
    [PSCustomObject]@{
      Manufacturer = $board.Manufacturer
      Product = $board.Product
      Version = $board.Version
      SerialNumber = $board.SerialNumber
    }
  } else { $null }

  BIOS = if ($bios) {
    [PSCustomObject]@{
      Manufacturer = $bios.Manufacturer
      SMBIOSBIOSVersion = $bios.SMBIOSBIOSVersion
      ReleaseDate = $bios.ReleaseDate
      SerialNumber = $bios.SerialNumber
    }
  } else { $null }

  ComputerSystemProduct = if ($csProduct) {
    [PSCustomObject]@{ UUID = $csProduct.UUID }
  } else { $null }

  PhysicalMemory = @($memModules | ForEach-Object {
    [PSCustomObject]@{
      Capacity = $_.Capacity
      Manufacturer = $_.Manufacturer
      PartNumber = if ($_.PartNumber) { $_.PartNumber.Trim() } else { $null }
      ConfiguredClockSpeed = $_.ConfiguredClockSpeed
      Speed = $_.Speed
      DeviceLocator = $_.DeviceLocator
      BankLabel = $_.BankLabel
      SMBIOSMemoryType = $_.SMBIOSMemoryType
    }
  })

  VideoControllers = @($gpus | ForEach-Object {
    [PSCustomObject]@{
      Name = $_.Name
      DriverVersion = $_.DriverVersion
      AdapterRAM = $_.AdapterRAM
      CurrentHorizontalResolution = $_.CurrentHorizontalResolution
      CurrentVerticalResolution = $_.CurrentVerticalResolution
      CurrentRefreshRate = $_.CurrentRefreshRate
    }
  })

  DiskDrives = @($disks | ForEach-Object {
    [PSCustomObject]@{
      Model = $_.Model
      InterfaceType = $_.InterfaceType
      MediaType = $_.MediaType
      Size = $_.Size
    }
  })

  NetworkAdapters = @($nets | ForEach-Object {
    [PSCustomObject]@{
      Name = $_.Name
      AdapterType = $_.AdapterType
      NetConnectionID = $_.NetConnectionID
      Speed = $_.Speed
    }
  })

  OperatingSystem = if ($os) {
    [PSCustomObject]@{
      Caption = $os.Caption
      Version = $os.Version
      BuildNumber = $os.BuildNumber
      OSArchitecture = $os.OSArchitecture
      LastBootUpTime = $os.LastBootUpTime
      TotalVisibleMemorySize = $os.TotalVisibleMemorySize
      FreePhysicalMemory = $os.FreePhysicalMemory
      CSName = $os.CSName
    }
  } else { $null }
} | ConvertTo-Json -Depth 5 -Compress
`.trim();

  /**
   * Executes the predefined CIM script using execFile on Windows.
   * If process.platform !== 'win32', fails with PLATFORM_NOT_SUPPORTED and AUTODETECTION_FAILED.
   */
  public async collectInventory(): Promise<AgentMachineInventoryResponse> {
    const isWindows = process.platform === 'win32';

    if (!isWindows) {
      throw new Error(
        'PLATFORM_NOT_SUPPORTED: EVO Local Agent requiere Windows nativo con proveedores CIM/WMI (Win32_*). AUTODETECTION_FAILED.'
      );
    }

    return new Promise<AgentMachineInventoryResponse>((resolve, reject) => {
      // Execute powershell.exe via execFile with rigid array arguments (NO SHELL INTERPOLATION)
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-Command',
          WindowsInventoryCollector.CIM_QUERY_SCRIPT,
        ],
        {
          timeout: 10000,
          maxBuffer: 10 * 1024 * 1024,
        },
        (error, stdout, stderr) => {
          if (error) {
            console.error('[EvoAgent][Inventory] PowerShell CIM collection error:', error, stderr);
            return reject(
              new Error(`AUTODETECTION_FAILED: Error al consultar CIM/WMI de Windows: ${error.message}`)
            );
          }

          const rawOutput = stdout.trim();
          if (!rawOutput) {
            return reject(
              new Error('AUTODETECTION_FAILED: PowerShell no retornó telemetría de hardware.')
            );
          }

          let raw: any;
          try {
            raw = JSON.parse(rawOutput);
          } catch (parseError: any) {
            console.error('[EvoAgent][Inventory] Failed to parse CIM JSON output:', parseError);
            reject(new Error(`AUTODETECTION_FAILED: Salida CIM no es JSON válido: ${parseError.message}`));
            return;
          }
          try {
            resolve(this.transformRawWmiToMachine(raw));
          } catch (transformError: any) {
            reject(new Error(
              transformError?.message?.startsWith?.('AUTODETECTION_FAILED')
                ? transformError.message
                : `AUTODETECTION_FAILED: Inventario CIM incompleto o inválido: ${transformError?.message || transformError}`
            ));
          }
        }
      );
    });
  }

  /**
   * Transforms raw WMI/CIM objects into the strictly typed AgentMachineInventoryResponse.
   * Adheres to all EPISTEMIC INTEGRITY RULES:
   * - No PSU derivation (remains UNKNOWN (sin vatiaje))
   * - No Case derivation (remains UNKNOWN)
   * - No Cooler derivation (remains UNKNOWN)
   * - No Fans derivation (remains UNKNOWN)
   * - No RAM channel guessing (remains UNKNOWN / 0)
   * - No VRAM guessing if AdapterRAM is <=0 or >64GB (remains UNKNOWN)
   * - All real fields marked SYSTEM_REPORTED
   */
  private static positiveNumberOrNull(val: unknown): number | null {
    const num = typeof val === 'number' ? val : typeof val === 'string' && val.trim() ? Number(val) : NaN;
    return Number.isFinite(num) && num > 0 ? num : null;
  }

  private static nonNegativeNumberOrNull(val: unknown): number | null {
    const num = typeof val === 'number' ? val : typeof val === 'string' && val.trim() ? Number(val) : NaN;
    return Number.isFinite(num) && num >= 0 ? num : null;
  }

  private static textOrNull(val: unknown): string | null {
    if (typeof val !== 'string') return null;
    const clean = val.trim();
    return clean && clean !== 'Default string' && clean.toUpperCase() !== 'UNKNOWN' ? clean : null;
  }

  private static usableHostSecret(value: unknown): value is string {
    if (typeof value !== 'string') return false;
    const clean = value.trim();
    if (!clean) return false;
    const compact = clean.replace(/[^0-9a-z]/gi, '');
    return !/^(0+|f+)$/i.test(compact)
      && !/^03000200040005000006000700080009$/i.test(compact)
      && !/default|string|filled|oem|unknown|none|systemserial|chassis/i.test(clean);
  }

  private transformRawWmiToMachine(raw: any): AgentMachineInventoryResponse {
    const timestamp = new Date().toISOString();
    const uuid = raw.ComputerSystemProduct?.UUID;
    const biosSerial = raw.BIOS?.SerialNumber;
    const boardSerial = raw.BaseBoard?.SerialNumber;
    const identitySource = WindowsInventoryCollector.usableHostSecret(uuid)
      ? { kind: 'CIM_PRODUCT_UUID', value: String(uuid).trim().toUpperCase(), stable: true }
      : WindowsInventoryCollector.usableHostSecret(biosSerial)
      ? { kind: 'CIM_BIOS_SERIAL', value: String(biosSerial).trim().toUpperCase(), stable: true }
      : WindowsInventoryCollector.usableHostSecret(boardSerial)
      ? { kind: 'CIM_BASEBOARD_SERIAL', value: String(boardSerial).trim().toUpperCase(), stable: true }
      : {
          kind: 'CIM_PLATFORM_FALLBACK',
          value: [raw.BaseBoard?.Manufacturer, raw.BaseBoard?.Product, raw.Processor?.Name, raw.OperatingSystem?.CSName]
            .map(value => String(value || 'UNKNOWN').trim().toUpperCase()).join('|'),
          stable: false,
        };
    // Never expose UUID/serial in URLs, DOM IDs or persistence keys.
    const machineId = `MCH-WIN-${createHash('sha256').update(identitySource.value).digest('hex').slice(0, 16)}`;

    // 1. CPU (Win32_Processor)
    const rawCpu = raw.Processor || {};
    const cpuName = WindowsInventoryCollector.textOrNull(rawCpu.Name);
    const cpuCores = WindowsInventoryCollector.positiveNumberOrNull(rawCpu.NumberOfCores);
    const cpuThreads = WindowsInventoryCollector.positiveNumberOrNull(rawCpu.NumberOfLogicalProcessors);
    const maxClockSpeedMhz = WindowsInventoryCollector.positiveNumberOrNull(rawCpu.MaxClockSpeed);
    const currentClockSpeedMhz = WindowsInventoryCollector.positiveNumberOrNull(rawCpu.CurrentClockSpeed);

    const cpuInventory: WindowsProcessorInventory = {
      name: cpuName,
      numberOfCores: cpuCores,
      numberOfLogicalProcessors: cpuThreads,
      maxClockSpeedMhz,
      currentClockSpeedMhz,
      socketDesignation: rawCpu.SocketDesignation || undefined,
      architecture: rawCpu.Architecture !== undefined ? String(rawCpu.Architecture) : undefined,
      provenance: cpuName ? 'SYSTEM_REPORTED' : 'UNKNOWN',
    };

    // 2. Motherboard (Win32_BaseBoard)
    const rawBoard = raw.BaseBoard || {};
    const mbManufacturer = WindowsInventoryCollector.textOrNull(rawBoard.Manufacturer);
    const mbProduct = WindowsInventoryCollector.textOrNull(rawBoard.Product);
    const mbVersion = (rawBoard.Version || '').trim();
    const mbSerial = (rawBoard.SerialNumber || '').trim();
    const hasMb = mbProduct !== null;

    const motherboardInventory: WindowsBaseBoardInventory = {
      manufacturer: mbManufacturer ?? undefined,
      product: mbProduct,
      version: mbVersion || undefined,
      serialNumber: mbSerial || undefined,
      provenance: hasMb ? 'SYSTEM_REPORTED' : 'UNKNOWN',
    };

    // 3. BIOS (Win32_BIOS)
    const rawBios = raw.BIOS || {};
    const biosInventory: WindowsBiosInventory = {
      vendor: (rawBios.Manufacturer || '').trim() || undefined,
      version: (rawBios.SMBIOSBIOSVersion || '').trim() || undefined,
      releaseDate: (rawBios.ReleaseDate || '').trim() || undefined,
      provenance: rawBios.Manufacturer || rawBios.SMBIOSBIOSVersion ? 'SYSTEM_REPORTED' : 'UNKNOWN',
    };

    // 4. Physical Memory (Win32_PhysicalMemory)
    const rawMemList = Array.isArray(raw.PhysicalMemory)
      ? raw.PhysicalMemory
      : raw.PhysicalMemory
      ? [raw.PhysicalMemory]
      : [];

    const memoryModules: WindowsPhysicalMemoryModule[] = rawMemList.map((m: any) => {
      const capBytes = WindowsInventoryCollector.positiveNumberOrNull(m.Capacity);
      const capGB = capBytes !== null ? Number((capBytes / (1024 * 1024 * 1024)).toFixed(2)) : null;

      const rawSmbios = m.SMBIOSMemoryType !== undefined && m.SMBIOSMemoryType !== null ? m.SMBIOSMemoryType : undefined;
      const smbiosType = typeof rawSmbios === 'number' ? rawSmbios : (rawSmbios ? parseInt(rawSmbios, 10) : undefined);

      // Tipo DDR: usar SMBIOSMemoryType cuando exista. NO inferir DDR por velocidad.
      // Standard DMTF SMBIOS: 26=DDR4, 34=DDR5, 24=DDR3, 21/22=DDR2, 35=LPDDR5, 32=LPDDR4
      let moduleTypeStr: 'DDR5' | 'DDR4' | 'DDR3' | 'DDR2' | 'LPDDR5' | 'LPDDR4' | 'UNKNOWN' = 'UNKNOWN';
      if (smbiosType === 34) moduleTypeStr = 'DDR5';
      else if (smbiosType === 26) moduleTypeStr = 'DDR4';
      else if (smbiosType === 24) moduleTypeStr = 'DDR3';
      else if (smbiosType === 21 || smbiosType === 22) moduleTypeStr = 'DDR2';
      else if (smbiosType === 35) moduleTypeStr = 'LPDDR5';
      else if (smbiosType === 32) moduleTypeStr = 'LPDDR4';

      return {
        capacityBytes: capBytes,
        capacityGB: capGB,
        manufacturer: (m.Manufacturer || '').trim() || undefined,
        partNumber: (m.PartNumber || '').trim() || undefined,
        configuredClockSpeedMhz: WindowsInventoryCollector.positiveNumberOrNull(m.ConfiguredClockSpeed),
        speedMhz: WindowsInventoryCollector.positiveNumberOrNull(m.Speed),
        deviceLocator: (m.DeviceLocator || '').trim() || undefined,
        bankLabel: (m.BankLabel || '').trim() || undefined,
        smbiosMemoryType: smbiosType,
        memoryTypeStr: moduleTypeStr,
        provenance: capBytes !== null ? 'SYSTEM_REPORTED' : 'UNKNOWN',
      };
    });

    // Un total parcial no es la RAM total del equipo: todos los módulos deben tener capacidad.
    const allModuleCapacitiesKnown = memoryModules.length > 0 && memoryModules.every((m) => m.capacityBytes !== null);
    const totalCapacityBytes = allModuleCapacitiesKnown
      ? memoryModules.reduce((sum, m) => sum + m.capacityBytes!, 0)
      : 0;
    const hasReportedRam = allModuleCapacitiesKnown && totalCapacityBytes > 0;
    const totalCapacityGB = hasReportedRam ? Number((totalCapacityBytes / (1024 * 1024 * 1024)).toFixed(2)) : null;
    const firstModule = memoryModules[0];
    const configuredSpeedMhz = firstModule?.configuredClockSpeedMhz ?? null;
    const spdSpeedMhz = firstModule?.speedMhz ?? null;

    // Tipo DDR: usar SMBIOSMemoryType cuando exista. NO inferir DDR por velocidad.
    const detectedType = memoryModules.find((m) => m.memoryTypeStr && m.memoryTypeStr !== 'UNKNOWN')?.memoryTypeStr;
    const ramType: 'DDR5' | 'DDR4' | 'DDR3' | 'UNKNOWN' =
      detectedType === 'DDR5' ? 'DDR5' :
      detectedType === 'DDR4' ? 'DDR4' :
      detectedType === 'DDR3' ? 'DDR3' : 'UNKNOWN';

    const memoryInventory: WindowsMemoryInventory = {
      totalCapacityBytes: hasReportedRam ? totalCapacityBytes : null,
      totalCapacityGB,
      modulesCount: memoryModules.length,
      modules: memoryModules,
      configuredSpeedMhz,
      spdSpeedMhz,
      // NO asumir Dual Channel por cantidad de módulos: null (UNKNOWN)
      channels: null,
      type: ramType,
      provenance: hasReportedRam ? 'SYSTEM_REPORTED' : 'UNKNOWN',
    };

    // 5. Video Controllers (Win32_VideoController)
    const rawGpuList = Array.isArray(raw.VideoControllers)
      ? raw.VideoControllers
      : raw.VideoControllers
      ? [raw.VideoControllers]
      : [];

    const gpuItems: WindowsVideoControllerItem[] = rawGpuList.map((g: any) => {
      const name = WindowsInventoryCollector.textOrNull(g.Name);
      const isDedicated = this.isDedicatedGpu(name);
      const rawAdapterRam = typeof g.AdapterRAM === 'number' ? g.AdapterRAM : parseInt(g.AdapterRAM || '0', 10);

      // RULE 3: Identificar GPU reportada por Windows.
      // NO interpretar AdapterRAM como VRAM real en una iGPU.
      // Para gráfica integrada: VRAM dedicada = UNKNOWN (null) salvo provider fiable. NO calcular VRAM = RAM/2.
      const isVramReliable = isDedicated === true && rawAdapterRam > 0 && rawAdapterRam <= 68719476736;
      const vramGB = isVramReliable ? Number((rawAdapterRam / (1024 * 1024 * 1024)).toFixed(1)) : null;

      return {
        name,
        driverVersion: (g.DriverVersion || '').trim() || undefined,
        adapterRAMBytes: isVramReliable ? rawAdapterRam : null,
        adapterRAM_GB: vramGB,
        currentHorizontalResolution: g.CurrentHorizontalResolution || null,
        currentVerticalResolution: g.CurrentVerticalResolution || null,
        currentRefreshRate: g.CurrentRefreshRate || null,
        isDedicated,
        vramReliable: isVramReliable,
        provenance: name ? 'SYSTEM_REPORTED' : 'UNKNOWN',
      };
    });

    // Primary GPU selection: Prefer dedicated GPU if available
    const primaryGpu =
      gpuItems.find((g) => g.isDedicated === true) ||
      gpuItems[0] || null;

    // 6. Disk Drives (Win32_DiskDrive)
    const rawDiskList = Array.isArray(raw.DiskDrives)
      ? raw.DiskDrives
      : raw.DiskDrives
      ? [raw.DiskDrives]
      : [];

    const diskItems: WindowsDiskDriveItem[] = rawDiskList.map((d: any) => {
      const model = WindowsInventoryCollector.textOrNull(d.Model);
      const rawSize = typeof d.Size === 'number' ? d.Size : parseInt(d.Size || '0', 10);
      const sizeGB = rawSize > 0 ? Number((rawSize / (1024 * 1024 * 1024)).toFixed(1)) : null;

      let storageType: 'NVMe M.2' | 'SATA SSD' | 'HDD' | 'UNKNOWN' = 'UNKNOWN';
      const combined = `${model} ${d.InterfaceType || ''} ${d.MediaType || ''}`.toLowerCase();
      if (combined.includes('nvme') || combined.includes('m.2')) {
        storageType = 'NVMe M.2';
      } else if (combined.includes('ssd') || combined.includes('solid state')) {
        storageType = 'SATA SSD';
      } else if (combined.includes('hdd') || combined.includes('rotational')) {
        storageType = 'HDD';
      }

      return {
        model,
        interfaceType: (d.InterfaceType || '').trim() || undefined,
        mediaType: (d.MediaType || '').trim() || undefined,
        sizeBytes: rawSize > 0 ? rawSize : null,
        sizeGB,
        storageType,
        provenance: model ? 'SYSTEM_REPORTED' : 'UNKNOWN',
      };
    });

    // 7. Network Adapters (Win32_NetworkAdapter)
    const rawNetList = Array.isArray(raw.NetworkAdapters)
      ? raw.NetworkAdapters
      : raw.NetworkAdapters
      ? [raw.NetworkAdapters]
      : [];

    const netItems: WindowsNetworkAdapterItem[] = rawNetList.map((n: any) => ({
      name: WindowsInventoryCollector.textOrNull(n.Name),
      adapterType: (n.AdapterType || '').trim() || undefined,
      netConnectionID: (n.NetConnectionID || '').trim() || undefined,
      speedBps: WindowsInventoryCollector.positiveNumberOrNull(n.Speed),
      provenance: WindowsInventoryCollector.textOrNull(n.Name) ? 'SYSTEM_REPORTED' : 'UNKNOWN',
    }));

    // 8. Operating System (Win32_OperatingSystem)
    const rawOs = raw.OperatingSystem || {};
    const osCaption = WindowsInventoryCollector.textOrNull(rawOs.Caption);
    const osVersion = WindowsInventoryCollector.textOrNull(rawOs.Version);
    const osBuild = WindowsInventoryCollector.textOrNull(rawOs.BuildNumber);
    const osArchitecture = WindowsInventoryCollector.textOrNull(rawOs.OSArchitecture);
    const osInventory: WindowsOperatingSystemInventory = {
      caption: osCaption,
      version: osVersion,
      buildNumber: osBuild,
      osArchitecture,
      lastBootUpTime: WindowsInventoryCollector.textOrNull(rawOs.LastBootUpTime) ?? undefined,
      totalVisibleMemorySizeKB: WindowsInventoryCollector.nonNegativeNumberOrNull(rawOs.TotalVisibleMemorySize),
      freePhysicalMemoryKB: WindowsInventoryCollector.nonNegativeNumberOrNull(rawOs.FreePhysicalMemory),
      provenance: osCaption || osVersion || osBuild ? 'SYSTEM_REPORTED' : 'UNKNOWN',
    };

    const alias = `${cpuName?.split('@')[0].trim() || 'CPU UNKNOWN'} // ${primaryGpu?.name || 'GPU UNKNOWN'}`;

    if (!cpuName && !hasReportedRam && !gpuItems.some((gpu) => gpu.name)) {
      throw new Error('AUTODETECTION_FAILED: CIM/WMI no devolvió CPU, RAM ni GPU identificables.');
    }

    return {
      protocol: 'EVO_LOCAL_AGENT_V1',
      source: 'WINDOWS_CIM_WMI_DIRECT',
      overallProvenance: 'SYSTEM_REPORTED',
      provenance: 'AGENT_REPORTED',
      timestamp,
      machineId,
      machineIdentity: { kind: identitySource.kind, stable: identitySource.stable, provenance: 'SYSTEM_REPORTED' },
      alias,

      cpu: cpuInventory,
      motherboard: motherboardInventory,
      bios: biosInventory,
      ram: memoryInventory,
      gpu: gpuItems,
      primaryGpu,
      storage: diskItems,
      primaryDisk: diskItems[0] ?? null,
      network: netItems,
      os: osInventory,

      // Strictly UNKNOWN (null) for non-software-detectable hardware
      psu: {
        status: 'UNKNOWN',
        reason: 'La fuente de alimentación (PSU) no expone telemetría de software vía WMI.',
        wattageW: null,
        rating: 'UNKNOWN',
        provenance: 'UNKNOWN',
      },
      cooling: {
        status: 'UNKNOWN',
        reason: 'El disipador/cooler de CPU no expone especificaciones físicas por WMI.',
        type: 'UNKNOWN',
        tdpCapacityW: null,
        provenance: 'UNKNOWN',
      },
      chassis: {
        status: 'UNKNOWN',
        reason: 'El gabinete físico (case) no es detectable por software.',
        model: 'UNKNOWN',
        formFactor: 'UNKNOWN',
        provenance: 'UNKNOWN',
      },
      fans: {
        status: 'UNKNOWN',
        reason: 'Los ventiladores de chasis no están censados vía WMI sin controladores propietarios.',
        count: null,
        sizeMm: null,
        provenance: 'UNKNOWN',
      },

      epistemicAudit: {
        prohibitedInventionsEnforced: true,
        realDetectedSubsystems: [
          'Win32_Processor',
          'Win32_BaseBoard',
          'Win32_BIOS',
          'Win32_PhysicalMemory',
          'Win32_VideoController',
          'Win32_DiskDrive',
          'Win32_NetworkAdapter',
          'Win32_OperatingSystem',
        ],
        unknownSubsystems: ['PSU (null)', 'Cooling (UNKNOWN)', 'Chassis (UNKNOWN)', 'Fans (null)', 'RAM Channels (null)'],
        rulesSummary: [
          'NO se infieren fuentes de alimentación (PSU wattageW = null, UNKNOWN)',
          'NO se infieren sistemas de refrigeración (Cooler tdpCapacityW = null, UNKNOWN)',
          'NO se infiere gabinete / chassis (Case = UNKNOWN)',
          'NO se infieren ventiladores (Fans count/sizeMm = null, UNKNOWN)',
          'NO se infieren canales de memoria desde cantidad de módulos (Channels = null, UNKNOWN)',
          'NO se inventa VRAM si AdapterRAM es nula o no confiable (>64GB)',
          'NO se inventa chipset de placa base si no viene reportado',
        ],
      },
    };
  }

  private isDedicatedGpu(gpuName: string | null): boolean | null {
    if (!gpuName) return null;
    const lower = gpuName.toLowerCase();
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
}
