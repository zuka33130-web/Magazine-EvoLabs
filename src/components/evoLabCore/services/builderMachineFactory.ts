import type { BuildComponentItem, EpistemicProvenance, Machine } from '../types';
import { MachineAdapter } from './machineAdapter';

export interface BuilderMonitorInput {
  model: string;
  resolution: string;
  refreshHz: number | null;
  adaptiveSync: string;
}

export interface BuilderMachineAssemblyInput {
  initialMachine?: Machine;
  machineId: string;
  alias: string;
  changed: Record<string, boolean>;
  motherboard?: BuildComponentItem;
  cpu?: BuildComponentItem;
  gpus: BuildComponentItem[];
  ramModules: Array<{ item: BuildComponentItem; quantity: number }>;
  storageDrives: BuildComponentItem[];
  psu?: BuildComponentItem;
  cooling?: BuildComponentItem;
  caseItem?: BuildComponentItem;
  fanItem?: BuildComponentItem;
  fanQuantity: number | null;
  bios: { version: string; releaseDate: string; uefiMode: boolean | null };
  ethernetModel: string;
  wifiModel: string;
  audioModel: string;
  monitors: BuilderMonitorInput[];
  peripherals: Record<string, BuildComponentItem>;
  now?: () => Date;
}

export function isKnownModelText(value: unknown): value is string {
  return typeof value === 'string' && Boolean(value.trim())
    && !/^(UNKNOWN|null|undefined)$/i.test(value.trim())
    && !/no especificad|gen[eé]ric|sin especificar/i.test(value);
}

export function positiveSpecNumber(item: BuildComponentItem | undefined, keys: string[], pattern?: RegExp): number | null {
  for (const key of keys) {
    const raw = item?.specifications?.[key];
    const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
    if (Number.isFinite(value) && value > 0) return value;
  }
  const match = pattern ? item?.specsSummary.match(pattern) : null;
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function textSpec(item: BuildComponentItem | undefined, keys: string[], pattern?: RegExp): string | null {
  for (const key of keys) {
    const raw = item?.specifications?.[key];
    if (isKnownModelText(raw)) return raw.trim();
  }
  const match = pattern ? item?.specsSummary.match(pattern) : null;
  return match?.[1] && isKnownModelText(match[1]) ? match[1].trim() : null;
}

export function storageCapacityGb(item: BuildComponentItem | undefined): number | null {
  const direct = positiveSpecNumber(item, ['capacityGb', 'sizeGb', 'capacityGB']);
  if (direct !== null) return direct;
  const summary = item?.specsSummary || '';
  const tb = summary.match(/(\d+(?:\.\d+)?)\s*TB\b/i);
  if (tb) return Math.round(Number(tb[1]) * 1000);
  const gb = summary.match(/(\d+(?:\.\d+)?)\s*GB\b/i);
  return gb && Number(gb[1]) > 0 ? Number(gb[1]) : null;
}

export function ramModuleCapacityGb(item: BuildComponentItem): number | null {
  const direct = positiveSpecNumber(item, ['capacityPerModuleGb', 'moduleCapacityGb']);
  if (direct !== null) return direct;
  const kitTotal = positiveSpecNumber(item, ['capacityGb', 'sizeGb']);
  const kitModules = positiveSpecNumber(item, ['modules', 'moduleCount']);
  if (kitTotal !== null && kitModules !== null) return kitTotal / kitModules;
  const perStick = item.specsSummary.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*GB\b/i);
  if (perStick) return Number(perStick[2]);
  if (kitTotal !== null) return kitTotal;
  const gb = item.specsSummary.match(/(\d+(?:\.\d+)?)\s*GB\b/i);
  return gb && Number(gb[1]) > 0 ? Number(gb[1]) : null;
}

export function declaredRamModuleQuantity(item: BuildComponentItem): number {
  const explicit = positiveSpecNumber(item, ['modules', 'moduleCount']);
  if (explicit !== null) return Math.trunc(explicit);
  const kit = item.specsSummary.match(/(\d+)\s*[x×]\s*\d+(?:\.\d+)?\s*GB\b/i);
  return kit ? Math.max(1, Number(kit[1])) : 1;
}

function ddrType(summary?: string): Machine['ram']['type'] {
  if (/\bDDR5\b/i.test(summary || '')) return 'DDR5';
  if (/\bDDR4\b/i.test(summary || '')) return 'DDR4';
  if (/\bDDR3\b/i.test(summary || '')) return 'DDR3';
  return 'UNKNOWN';
}
function formFactor(summary?: string, allowEAtx = false): Machine['motherboard']['formFactor'] | 'E-ATX' {
  if (/Mini-ITX/i.test(summary || '')) return 'Mini-ITX';
  if (/Micro-ATX|mATX/i.test(summary || '')) return 'Micro-ATX';
  if (/\bE-ATX\b/i.test(summary || '')) return allowEAtx ? 'E-ATX' : 'UNKNOWN';
  if (/\bATX\b/i.test(summary || '')) return 'ATX';
  return 'UNKNOWN';
}
function storageType(item?: BuildComponentItem): Machine['storage']['type'] {
  const explicit = item?.specifications?.storageType || item?.specifications?.type;
  const summary = `${explicit || ''} ${item?.model || ''} ${item?.specsSummary || ''}`;
  if (/NVMe/i.test(summary)) return 'NVMe M.2';
  if (/\bHDD\b|hard\s*disk/i.test(summary)) return 'HDD';
  if (/SATA.*SSD|\bSSD\b/i.test(summary)) return 'SATA SSD';
  return 'UNKNOWN';
}
function clone<T>(value: T): T {
  return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
}
function itemProvenance(item?: BuildComponentItem): EpistemicProvenance {
  return item ? 'USER_ENTERED' : 'UNKNOWN';
}
function knownOrUnknown(value: string | null | undefined): string {
  return isKnownModelText(value) ? value.trim() : 'UNKNOWN';
}

/** UNKNOWN-safe machine composition. Untouched source categories retain provenance verbatim. */
export function assembleMachineFromBuilder(input: BuilderMachineAssemblyInput): Machine {
  const initial = input.initialMachine;
  const blank = MachineAdapter.createBlankMachine(input.alias);
  const base: Machine = initial ? clone(initial) : blank;
  const now = (input.now?.() || new Date()).toISOString();
  const changed = (key: string) => Boolean(input.changed[key]);

  if (changed('motherboard') || !initial) {
    const item = input.motherboard;
    const ramSlots = positiveSpecNumber(item, ['ramSlots', 'memorySlots'], /(\d+)\s*(?:slots|DIMM)/i);
    base.motherboard = {
      model: knownOrUnknown(item?.model),
      socket: knownOrUnknown(textSpec(item, ['socket'], /Socket\s*:\s*([\w\d-]+)/i)),
      chipset: textSpec(item, ['chipset'], /Chipset\s*:\s*([\w\d-]+)/i) || undefined,
      ramSlots,
      ramType: ddrType(`${item?.specifications?.ramType || ''} ${item?.specsSummary || ''}`),
      pcieGen: textSpec(item, ['pcieGen'], /(PCIe\s*[3-6](?:\.\d)?(?:\s*x\d+)?)/i) || 'UNKNOWN',
      formFactor: formFactor(`${item?.specifications?.formFactor || ''} ${item?.specsSummary || ''}`) as Machine['motherboard']['formFactor'],
      provenance: itemProvenance(item),
      source: item ? 'USER_BUILDER_SELECTION' : 'UNKNOWN',
    };
  }

  if (changed('cpu') || !initial) {
    const item = input.cpu;
    const summary = item?.specsSummary || '';
    const explicitIgpu = item?.specifications?.hasIGPU;
    const hasIGPU = typeof explicitIgpu === 'boolean' ? explicitIgpu
      : /sin\s*iGPU|no\s*iGPU/i.test(summary) || /(?:^|\s)i[3579]-\d{4,5}F(?:\s|$)/i.test(item?.model || '') ? false
      : /\biGPU\b|UHD\s*Graphics|Iris\s*Xe|Radeon\s*Graphics/i.test(summary) ? true : null;
    base.cpu = {
      model: knownOrUnknown(item?.model),
      socket: knownOrUnknown(textSpec(item, ['socket'], /Socket\s*:\s*([\w\d-]+)/i)),
      cores: positiveSpecNumber(item, ['cores', 'numberOfCores'], /(\d+)\s*Cores?\b/i),
      threads: positiveSpecNumber(item, ['threads', 'logicalProcessors'], /(\d+)\s*Threads?\b/i),
      baseClockGhz: positiveSpecNumber(item, ['baseClockGhz'], /(\d+(?:\.\d+)?)\s*GHz\s*Base/i) ?? undefined,
      boostClockGhz: positiveSpecNumber(item, ['boostClockGhz'], /(\d+(?:\.\d+)?)\s*GHz\s*Boost/i) ?? undefined,
      tdpW: positiveSpecNumber(item, ['tdpW', 'tdp'], /(\d+)\s*W\s*TDP\b/i),
      hasIGPU,
      hasIGPUProvenance: hasIGPU === null ? 'UNKNOWN' : 'USER_ENTERED',
      provenance: itemProvenance(item),
      source: item ? 'USER_BUILDER_SELECTION' : 'UNKNOWN',
    };
  }

  if (changed('ram') || !initial) {
    const quantities = input.ramModules.map(entry => Math.max(1, Math.trunc(entry.quantity)));
    const capacities = input.ramModules.map(entry => ramModuleCapacityGb(entry.item));
    const speeds = input.ramModules.map(entry => positiveSpecNumber(entry.item, ['configuredSpeedMts', 'speedMts'], /(\d+)\s*MT\/s/i));
    const types = input.ramModules.map(entry => ddrType(`${entry.item.specifications?.ramType || ''} ${entry.item.specsSummary}`));
    const explicitChannels = positiveSpecNumber(input.ramModules[0]?.item, ['installedChannels', 'electricalChannels']);
    const totalKnown = capacities.length > 0 && capacities.every(value => value !== null);
    const uniqueSpeeds = new Set(speeds.filter((value): value is number => value !== null));
    const uniqueTypes = new Set(types.filter(value => value !== 'UNKNOWN'));
    base.ram = {
      sizeGb: totalKnown ? capacities.reduce((sum, value, index) => sum + (value ?? 0) * quantities[index], 0) : null,
      configuredSpeedMts: speeds.length > 0 && speeds.every(value => value !== null) && uniqueSpeeds.size === 1 ? [...uniqueSpeeds][0] : null,
      type: types.length > 0 && types.every(value => value !== 'UNKNOWN') && uniqueTypes.size === 1 ? [...uniqueTypes][0] : 'UNKNOWN',
      // Stick count ≠ electrical channel mode. Only explicit specifications count.
      channels: explicitChannels,
      slotsUsed: input.ramModules.length ? quantities.reduce((sum, value) => sum + value, 0) : null,
      provenance: input.ramModules.length ? 'USER_ENTERED' : 'UNKNOWN',
      source: input.ramModules.length ? 'USER_BUILDER_SELECTION' : 'UNKNOWN',
    };
    base.ramModules = input.ramModules.map((entry, index) => ({
      model: entry.item.model,
      manufacturer: entry.item.manufacturer,
      partNumber: entry.item.partNumber,
      capacityGb: capacities[index], sizeGb: capacities[index], speedMts: speeds[index],
      configuredClockSpeedMts: speeds[index], type: types[index], quantity: quantities[index],
      provenance: 'USER_ENTERED', source: 'USER_BUILDER_SELECTION',
    }));
  }

  if (changed('gpu') || !initial) {
    const primary = input.gpus[0];
    const mapGpu = (item: BuildComponentItem): Machine['gpu'] => {
      const explicitDedicated = item.specifications?.isDedicated;
      const explicitIntegrated = item.specifications?.isIntegrated;
      const integratedEvidence = typeof explicitIntegrated === 'boolean' ? explicitIntegrated
        : /\bintegrated\b|\biGPU\b|UHD\s*Graphics|Iris\s*Xe/i.test(`${item.specifications?.gpuClass || ''} ${item.specsSummary}`) ? true : null;
      const isDedicated = typeof explicitDedicated === 'boolean' ? explicitDedicated
        : integratedEvidence === true ? false : null;
      return {
        model: item.model,
        vramGb: positiveSpecNumber(item, ['vramGb', 'vramGB'], /(\d+(?:\.\d+)?)\s*GB\s*(?:VRAM|GDDR)/i) ?? positiveSpecNumber(item, [], /(\d+(?:\.\d+)?)\s*GB\b/i),
        powerW: positiveSpecNumber(item, ['powerW', 'tdpW', 'tgpW'], /(\d+)\s*W\b/i),
        isDedicated,
        isDedicatedProvenance: isDedicated === null ? 'UNKNOWN' : 'USER_ENTERED',
        pcieGen: textSpec(item, [], /(PCIe\s*[3-6](?:\.\d)?\s*x\d+)/i)
          || textSpec(item, ['pcieGen'], /(PCIe\s*[3-6](?:\.\d)?\s*x\d+)/i) || undefined,
        provenance: 'USER_ENTERED', source: 'USER_BUILDER_SELECTION',
      };
    };
    if (primary) {
      base.gpu = mapGpu(primary);
      base.gpus = input.gpus.map(mapGpu);
    } else if (base.cpu.hasIGPU === true) {
      base.gpu = { model: 'UNKNOWN', vramGb: null, powerW: null, isDedicated: false, isDedicatedProvenance: 'USER_ENTERED', provenance: 'UNKNOWN', source: 'CPU_IGPU_PRESENCE_ONLY' };
      base.gpus = [];
    } else {
      base.gpu = clone(blank.gpu);
      base.gpus = [];
    }
  }

  if (changed('storage') || !initial) {
    const primary = input.storageDrives[0];
    base.storage = primary ? {
      model: primary.model, type: storageType(primary), capacityGb: storageCapacityGb(primary),
      provenance: 'USER_ENTERED', source: 'USER_BUILDER_SELECTION',
    } : clone(blank.storage);
    base.storageDrives = input.storageDrives.map(item => ({
      model: item.model, capacityGb: storageCapacityGb(item), type: storageType(item),
      interface: textSpec(item, [], /(PCIe\s*[3-6](?:\.\d)?\s*x\d+)/i)
        || textSpec(item, ['pcieGen'], /(PCIe\s*[3-6](?:\.\d)?\s*x\d+)/i)
        || textSpec(item, [], /(SATA\s*(?:III|6\s*Gb\/s)?)/i)
        || textSpec(item, ['interface', 'interfaceType']) || undefined,
      partNumber: item.partNumber,
    }));
  }

  if (changed('psu') || !initial) {
    base.psu = {
      wattageW: positiveSpecNumber(input.psu, ['wattageW', 'powerW'], /(\d+)\s*W\b/i),
      rating: input.psu?.specsSummary.match(/80\s*\+\s*(?:Bronze|Silver|Gold|Platinum|Titanium)/i)?.[0] || 'UNKNOWN',
      provenance: itemProvenance(input.psu), source: input.psu ? 'USER_BUILDER_SELECTION' : 'UNKNOWN',
    };
  }

  if (changed('cooling') || !initial) {
    const summary = input.cooling?.specsSummary || '';
    const type: Machine['cooling']['type'] = /360\s*mm/i.test(summary) ? 'AIO Liquid 360mm'
      : /240\s*mm/i.test(summary) ? 'AIO Liquid 240mm'
      : /stock/i.test(summary) ? 'Stock Fan'
      : /air|torre|tower|disipador/i.test(summary) ? 'Air Tower' : 'UNKNOWN';
    base.cooling = {
      model: input.cooling?.model, type,
      tdpCapacityW: positiveSpecNumber(input.cooling, ['tdpCapacityW', 'tdpW'], /(\d+)\s*W\s*TDP\b/i),
      provenance: itemProvenance(input.cooling), source: input.cooling ? 'USER_BUILDER_SELECTION' : 'UNKNOWN',
    };
  }

  if (changed('case') || !initial) {
    base.chassis = input.caseItem ? {
      model: input.caseItem.model, manufacturer: input.caseItem.manufacturer,
      formFactor: formFactor(input.caseItem.specsSummary, true) as NonNullable<Machine['chassis']>['formFactor'],
      gpuClearanceMm: positiveSpecNumber(input.caseItem, ['gpuClearanceMm'], /Max\s*GPU\s*:\s*(\d+)\s*mm/i) ?? undefined,
      coolerClearanceMm: positiveSpecNumber(input.caseItem, ['coolerClearanceMm'], /Max\s*Cooler\s*CPU\s*:\s*(\d+)\s*mm/i) ?? undefined,
      provenance: 'USER_ENTERED', source: 'USER_BUILDER_SELECTION',
    } : undefined;
  }

  if (changed('fans') || !initial) {
    base.fans = input.fanItem ? {
      model: input.fanItem.model,
      count: input.fanQuantity !== null && input.fanQuantity > 0 ? Math.trunc(input.fanQuantity) : null,
      sizeMm: positiveSpecNumber(input.fanItem, ['sizeMm'], /(\d+)\s*mm\b/i),
      provenance: 'USER_ENTERED', source: 'USER_BUILDER_SELECTION',
    } : undefined;
  }

  if (changed('bios')) {
    const hasEvidence = isKnownModelText(input.bios.version) || isKnownModelText(input.bios.releaseDate) || input.bios.uefiMode !== null;
    base.bios = hasEvidence ? {
      motherboardModel: base.motherboard.model,
      version: knownOrUnknown(input.bios.version),
      releaseDate: isKnownModelText(input.bios.releaseDate) ? input.bios.releaseDate : undefined,
      ...(input.bios.uefiMode !== null ? { uefiMode: input.bios.uefiMode } : {}),
      provenance: 'USER_ENTERED', source: 'USER_BUILDER_INPUT',
    } : undefined;
  }
  if (changed('network')) {
    const ethernet = input.ethernetModel.trim();
    const wifi = input.wifiModel.trim();
    base.network = ethernet || wifi ? {
      ...(ethernet ? { ethernet: [ethernet] } : {}), ...(wifi ? { wifi } : {}),
      bluetooth: base.network?.bluetooth,
      provenance: 'USER_ENTERED', source: 'USER_BUILDER_INPUT',
    } : undefined;
  }
  if (changed('audio')) {
    base.audio = input.audioModel.trim() ? {
      integrated: input.audioModel.trim(), dedicatedSoundCard: base.audio?.dedicatedSoundCard,
      usbDacInterface: base.audio?.usbDacInterface,
      provenance: 'USER_ENTERED', source: 'USER_BUILDER_INPUT',
    } : undefined;
  }
  if (changed('monitors')) {
    base.monitors = input.monitors.map(monitor => ({
      model: monitor.model || 'UNKNOWN', resolution: monitor.resolution || 'UNKNOWN',
      refreshHz: monitor.refreshHz !== null && monitor.refreshHz > 0 ? monitor.refreshHz : null,
      adaptiveSync: monitor.adaptiveSync || undefined,
    }));
    const first = base.monitors[0];
    base.display = first ? {
      resolution: first.resolution, refreshHz: first.refreshHz,
      provenance: 'USER_ENTERED', source: 'USER_BUILDER_INPUT',
    } : clone(blank.display);
    base.displayDetailed = undefined;
  }
  if (changed('peripherals')) {
    base.peripherals = Object.fromEntries(Object.values(input.peripherals).map(item => [item.subsystem, item.model]));
  }

  base.id = input.machineId;
  base.alias = input.alias.trim() || 'PC virtual sin nombre';
  base.isDetected = false;
  base.detectedAt = undefined;
  base.serial = undefined;
  base.source = initial ? 'IMPORTED' : 'MANUAL_BUILD';
  base.createdAt = initial?.createdAt || now;
  base.updatedAt = now;
  base.overallProvenance = 'SIMULATED';
  base.readyState = 'DRAFT';
  base.notes = initial
    ? `Borrador SIMULATED derivado de ${initial.id}; las categorías no editadas conservan su procedencia original y los campos ausentes permanecen UNKNOWN.`
    : 'Build virtual USER_ENTERED/SIMULATED. No representa inventario detectado ni medición física.';
  return base;
}
