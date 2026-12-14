import { evaluateNominalCatalogPowerBudget } from '../../../utils/nominalPowerBudget';
import {
  BuildRequirements,
  BuildSessionData,
  BuildComponentItem,
  ComponentValueRating,
  CompatibilityReport,
  CompatibilityCheck,
  CompatibilityEngineProvider,
  SubsystemType,
} from '../types';

function positiveNumber(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function specNumber(item: BuildComponentItem | undefined, keys: string[], pattern?: RegExp): number | null {
  if (!item) return null;
  for (const key of keys) {
    const value = positiveNumber(item.specifications?.[key]);
    if (value !== null) return value;
  }
  const match = pattern ? item.specsSummary.match(pattern) : null;
  return match ? positiveNumber(match[1]) : null;
}

function explicitSocket(item?: BuildComponentItem): string | null {
  if (!item) return null;
  const spec = typeof item.specifications?.socket === 'string' ? item.specifications.socket : '';
  const match = `${spec} ${item.specsSummary}`.match(/\b(LGA1851|LGA1700|LGA1200|LGA1151|AM5|AM4|TR4|sTRX4)\b/i);
  return match ? match[1].toUpperCase() : null;
}

function explicitDdr(item?: BuildComponentItem): 'DDR4' | 'DDR5' | null {
  if (!item) return null;
  const text = `${item.specifications?.ramType || ''} ${item.specifications?.generation || ''} ${item.specsSummary}`;
  if (/\bDDR5\b/i.test(text)) return 'DDR5';
  if (/\bDDR4\b/i.test(text)) return 'DDR4';
  return null;
}

type PcFormFactor = 'E-ATX' | 'ATX' | 'Micro-ATX' | 'Mini-ITX';
function explicitFormFactor(item?: BuildComponentItem): PcFormFactor | null {
  if (!item) return null;
  const text = `${item.specifications?.formFactor || ''} ${item.specsSummary}`;
  if (/E-ATX/i.test(text)) return 'E-ATX';
  if (/Micro-ATX|MicroATX|M-ATX/i.test(text)) return 'Micro-ATX';
  if (/Mini-ITX|MiniITX/i.test(text)) return 'Mini-ITX';
  if (/\bATX\b/i.test(text)) return 'ATX';
  return null;
}

function caseSupportedFormFactors(item: BuildComponentItem): PcFormFactor[] | null {
  const explicit = item.specifications?.supportedFormFactors || item.specifications?.formFactors || item.specifications?.supportedMotherboardFormFactors;
  if (Array.isArray(explicit) && explicit.length > 0) return explicit as PcFormFactor[];
  const support = item.specsSummary.match(/Soporta\s+([^•]+)/i)?.[1];
  if (!support) return null;
  const found: PcFormFactor[] = [];
  if (/E-ATX/i.test(support)) found.push('E-ATX');
  if (/Micro-ATX|MicroATX|M-ATX/i.test(support)) found.push('Micro-ATX');
  if (/Mini-ITX|MiniITX/i.test(support)) found.push('Mini-ITX');
  if (/(?:^|[\/\s])ATX(?:$|[\/\s])/i.test(support.replace(/E-ATX|Micro-ATX|MicroATX|M-ATX/gi, ' '))) found.push('ATX');
  return found.length ? found : null;
}

function explicitEpsCount(text: string): number | null {
  let count = 0;
  const counted = /(\d+)\s*x\s*(?:(?:8-pin|4\+4-pin)\s*(?:EPS(?:\s*12V)?|CPU|\+?\s*12V)|EPS\s*(?:8-pin|4\+4-pin))/gi;
  for (const match of text.matchAll(counted)) count += Number(match[1]);
  if (count > 0) return count;
  return /(?:^|[,+•])\s*(?:8-pin|4\+4-pin)\s*(?:EPS|CPU|\+?\s*12V)/i.test(text) ? 1 : null;
}

export class DeterministicCompatibilityEngine implements CompatibilityEngineProvider {
  /**
   * Deterministic compatibility verification across all selected subsystems
   */
  evaluateCompatibility(components: BuildSessionData['selectedComponents']): CompatibilityReport {
    const checks: CompatibilityCheck[] = [];
    const { motherboard, cpu, ram, gpu, storage, psu, cooling } = components;
    const caseItem = (components as any).case as BuildComponentItem | undefined;

    // 1. CPU <-> Motherboard Socket Match & BIOS Version
    if (motherboard && cpu) {
      const mbSocket = explicitSocket(motherboard) || 'UNKNOWN';
      const cpuSocket = explicitSocket(cpu) || 'UNKNOWN';

      if (mbSocket !== 'UNKNOWN' && cpuSocket !== 'UNKNOWN') {
        const isMatch = mbSocket.toUpperCase() === cpuSocket.toUpperCase();
        if (!isMatch) {
          checks.push({
            id: 'chk-socket',
            title: 'Compatibilidad de Socket (CPU ↔ Placa Base)',
            subsystems: ['cpu', 'motherboard'],
            status: 'INCOMPATIBLE',
            detail: `INCOMPATIBLE: El procesador requiere socket ${cpuSocket} pero la placa base posee ${mbSocket}. No calzarán físicamente.`,
          });
        } else {
          checks.push({
            id: 'chk-socket', title: 'Compatibilidad de Socket Físico', subsystems: ['cpu', 'motherboard'],
            status: 'COMPATIBLE',
            detail: `COMPATIBLE MECÁNICO: CPU y placa declaran ${mbSocket}; soporte de CPU/BIOS se evalúa por separado.`,
          });
          const crossGeneration = /9800x3d|9950x|9900x|9700x|9600x/i.test(cpu.model) && /b650|x670|a620/i.test(motherboard.model)
            || /14900|14700|14600|14400/i.test(cpu.model) && /z690|b660|h670|h610/i.test(motherboard.model);
          checks.push({
            id: 'chk-bios-support', title: 'CPU Support List / BIOS instalada', subsystems: ['motherboard', 'cpu'],
            status: 'UNKNOWN',
            detail: crossGeneration
              ? 'VERIFICAR BIOS: combinación de generaciones que puede requerir actualización según revisión/lote. No se afirma que toda unidad necesite flasheo: consultar CPU Support List, BIOS mínima del SKU y soporte Flashback.'
              : 'UNKNOWN: coincidir el socket no acredita soporte de este SKU/stepping ni la BIOS instalada. Verificar CPU Support List y versión mínima del fabricante.',
          });
          if (/14900|14700|14600|13900|13700|13600/i.test(cpu.model)) {
            checks.push({
              id: 'chk-bios-microcode', title: 'Advisory de microcódigo Intel Core 13/14va Gen', subsystems: ['motherboard', 'cpu'],
              status: 'WARNING',
              detail: 'Verificar la BIOS vigente del fabricante y las recomendaciones oficiales de Intel para estabilidad/Vmin Shift; no fijar una versión histórica como suficiente para toda placa.',
            });
          }
        }
      } else {
        checks.push({
          id: 'chk-socket-unknown',
          title: 'Socket Físico de Procesador',
          subsystems: ['cpu', 'motherboard'],
          status: 'UNKNOWN',
          detail: 'No se dispone de la especificación explícita de socket para uno de los componentes.',
        });
      }
    }

    // 2. RAM <-> Motherboard Generation Match (DDR4 vs DDR5)
    if (motherboard && ram) {
      const mbDdr = explicitDdr(motherboard);
      const ramDdr = explicitDdr(ram);
      const mbIsDdr5 = mbDdr === 'DDR5';
      const mbIsDdr4 = mbDdr === 'DDR4';
      const ramIsDdr5 = ramDdr === 'DDR5';
      const ramIsDdr4 = ramDdr === 'DDR4';

      if ((mbIsDdr5 || mbIsDdr4) && (ramIsDdr5 || ramIsDdr4)) {
        const isDdrMatch = (mbIsDdr5 && ramIsDdr5) || (mbIsDdr4 && ramIsDdr4);
        checks.push({
          id: 'chk-ram-gen',
          title: 'Generación de Memoria RAM (DDR4 / DDR5)',
          subsystems: ['ram', 'motherboard'],
          status: isDdrMatch ? 'COMPATIBLE' : 'INCOMPATIBLE',
          detail: isDdrMatch
            ? `COMPATIBLE: Las ranuras de la placa base y los módulos de memoria coinciden en el estándar ${ramIsDdr5 ? 'DDR5' : 'DDR4'}.`
            : `INCOMPATIBLE: La placa base soporta ${mbIsDdr5 ? 'DDR5' : 'DDR4'} y has seleccionado módulos ${ramIsDdr5 ? 'DDR5' : 'DDR4'}. La muesca física difiere por norma JEDEC.`,
        });
      } else {
        checks.push({
          id: 'chk-ram-unknown',
          title: 'Tipo de Ranura de Memoria',
          subsystems: ['ram', 'motherboard'],
          status: 'UNKNOWN',
          detail: 'Falta información precisa del estándar DDR en la ficha técnica.',
        });
      }
    }

    // 3. Form Factor (Motherboard vs Case): only explicit support is green.
    if (motherboard && caseItem) {
      const mbForm = explicitFormFactor(motherboard);
      const supported = caseSupportedFormFactors(caseItem);
      checks.push({
        id: 'chk-ff-mb-case',
        title: 'Factor de Forma (Placa Base ↔ Gabinete)',
        subsystems: ['case', 'motherboard'],
        status: mbForm && supported ? (supported.includes(mbForm) ? 'COMPATIBLE' : 'INCOMPATIBLE') : 'UNKNOWN',
        detail: mbForm && supported
          ? supported.includes(mbForm)
            ? `COMPATIBLE: el gabinete declara soporte explícito para ${mbForm} (${supported.join(', ')}).`
            : `INCOMPATIBLE: placa ${mbForm}; el gabinete sólo declara ${supported.join(', ')}.`
          : `UNKNOWN: formato placa=${mbForm || 'UNKNOWN'}, soporte explícito del gabinete=${supported?.join(', ') || 'UNKNOWN'}. No se infiere soporte por el nombre “ATX”.`,
      });
    }

    // 4. GPU Clearance (GPU Length vs Case)
    if (gpu && caseItem) {
      const gpuLengthMm = specNumber(gpu, ['lengthMm'], /Largo\s*:\s*(\d+)\s*mm/i);
      const caseClearanceMm = specNumber(caseItem, ['gpuClearanceMm'], /Max\s*GPU\s*:\s*(\d+)\s*mm/i);

      if (gpuLengthMm !== null && caseClearanceMm !== null) {

        if (gpuLengthMm > caseClearanceMm) {
          checks.push({
            id: 'chk-gpu-clearance',
            title: 'Espacio Físico de GPU (Longitud vs Gabinete)',
            subsystems: ['gpu', 'case'],
            status: 'INCOMPATIBLE',
            detail: `INCOMPATIBLE: La placa de video mide ${gpuLengthMm}mm de largo pero el gabinete tiene un clearance máximo de ${caseClearanceMm}mm. Chocará con el frente o ventiladores.`,
          });
        } else {
          checks.push({
            id: 'chk-gpu-clearance',
            title: 'Espacio Físico de GPU (Longitud vs Gabinete)',
            subsystems: ['gpu', 'case'],
            status: 'COMPATIBLE',
            detail: `COMPATIBLE: La placa de video (${gpuLengthMm}mm) entra dentro del clearance declarado (${caseClearanceMm}mm); cables/radiadores frontales requieren revisión aparte.`,
          });
        }
      } else {
        checks.push({ id: 'chk-gpu-clearance', title: 'Espacio Físico de GPU (Longitud vs Gabinete)', subsystems: ['gpu', 'case'], status: 'UNKNOWN', detail: `Longitud GPU=${gpuLengthMm ?? 'UNKNOWN'} mm; clearance=${caseClearanceMm ?? 'UNKNOWN'} mm.` });
      }
    }

    // 5. Cooler Clearance (Cooler Height vs Case)
    if (cooling && caseItem) {
      const coolerHeightMm = specNumber(cooling, ['heightMm'], /Altura\s*:\s*(\d+)\s*mm/i);
      const caseClearanceMm = specNumber(caseItem, ['coolerClearanceMm'], /Max\s*Cooler\s*CPU\s*:\s*(\d+)\s*mm/i);

      if (coolerHeightMm !== null && caseClearanceMm !== null) {

        if (coolerHeightMm > caseClearanceMm) {
          checks.push({
            id: 'chk-cooler-clearance',
            title: 'Altura de Disipador de CPU (Clearance Gabinete)',
            subsystems: ['cooling', 'case'],
            status: 'INCOMPATIBLE',
            detail: `INCOMPATIBLE: El disipador mide ${coolerHeightMm}mm de alto y excede el límite del gabinete (${caseClearanceMm}mm). No cerrará el panel lateral.`,
          });
        } else {
          checks.push({
            id: 'chk-cooler-clearance',
            title: 'Altura de Disipador de CPU (Clearance Gabinete)',
            subsystems: ['cooling', 'case'],
            status: 'COMPATIBLE',
            detail: `COMPATIBLE: altura declarada ${coolerHeightMm}mm ≤ clearance ${caseClearanceMm}mm; memoria/cables se validan aparte.`,
          });
        }
      } else {
        checks.push({ id: 'chk-cooler-clearance', title: 'Altura de Disipador de CPU (Clearance Gabinete)', subsystems: ['cooling', 'case'], status: 'UNKNOWN', detail: `Altura cooler=${coolerHeightMm ?? 'UNKNOWN'} mm; clearance=${caseClearanceMm ?? 'UNKNOWN'} mm (AIO sin altura de torre no aplica).` });
      }
    }

    // 6. Nominal catalog power reference. TDP/TGP + convention never certifies DC/peak/PSU.
    const powerBudget = evaluateNominalCatalogPowerBudget({ cpu, gpu, psu });
    const cpuPowerW = powerBudget.cpuReferenceW;
    const totalPowerDrawW = powerBudget.nominalSumW;
    const psuWattageW = powerBudget.psuRatingW;
    const psuMarginW = powerBudget.nominalDifferenceW;
    const psuSufficient: false | 'UNKNOWN' = 'UNKNOWN';
    const powerBudgetNoteEs = powerBudget.noteEs;

    if (psu) {
      checks.push({
        id: 'chk-psu-capacity',
        title: 'Presupuesto nominal PSU · suficiencia física UNKNOWN',
        subsystems: ['psu', gpu ? 'gpu' : 'cpu'],
        status: psuMarginW !== null && psuMarginW < 0 ? 'WARNING' : 'UNKNOWN',
        detail: totalPowerDrawW === null || psuWattageW === null || psuMarginW === null
          ? `UNKNOWN: faltan ratings explícitos para calcular incluso la referencia nominal. ${powerBudgetNoteEs}`
          : psuMarginW < 0
            ? `ADVERTENCIA DE CATÁLOGO: suma nominal ${totalPowerDrawW}W > rating ${psuWattageW}W (${psuMarginW}W). Requiere redimensionar/verificar fabricante; no afirma disparo OCP/OPP ni apagado. ${powerBudgetNoteEs}`
            : `REFERENCIA NOMINAL: suma ${totalPowerDrawW}W vs rating ${psuWattageW}W; diferencia aritmética ${psuMarginW}W, NO headroom certificado. ${powerBudgetNoteEs}`,
      });
    }

    // 7. Explicit power connectors only; wattage does not imply 12V-2x6 vs 8-pin.
    if (psu && gpu) {
      const gpuConnectors = `${gpu.specifications?.connectors || ''} ${gpu.specsSummary}`;
      const psuConnectors = `${psu.specifications?.connectors || ''} ${psu.specsSummary}`;
      const gpuNeeds12V = /12V-2x6|12VHPWR|16-pin/i.test(gpuConnectors);
      const psuHas12V = /12V-2x6|12VHPWR/i.test(psuConnectors);
      const gpu8PinMatch = gpuConnectors.match(/(\d+)\s*x\s*(?:PCIe\s*)?8-pin/i);
      const psu8PinMatch = psuConnectors.match(/(\d+)\s*x\s*PCIe\s*8-pin/i);
      const hasConnectorEvidence = gpuNeeds12V || Boolean(gpu8PinMatch) || /sin conector|slot.only|alimentaci[oó]n por ranura/i.test(gpuConnectors);
      checks.push({
        id: 'chk-pwr-connectors',
        title: 'Conectores de Alimentación GPU · cableado específico',
        subsystems: ['psu', 'gpu'],
        status: !hasConnectorEvidence ? 'UNKNOWN'
          : gpuNeeds12V ? (psuHas12V ? 'COMPATIBLE' : 'WARNING')
          : gpu8PinMatch && psu8PinMatch ? (Number(psu8PinMatch[1]) >= Number(gpu8PinMatch[1]) ? 'COMPATIBLE' : 'WARNING')
          : 'UNKNOWN',
        detail: gpuNeeds12V
          ? psuHas12V
            ? 'CONECTOR DECLARADO: GPU 12V-2x6/12VHPWR y PSU con cable nativo. Verificar potencia del cable, inserción completa y guía del fabricante; suficiencia eléctrica total sigue UNKNOWN.'
            : 'REVALIDAR: GPU declara 12V-2x6/12VHPWR y la PSU no declara cable nativo. Un adaptador sólo es válido si GPU/PSU lo admiten con cables independientes correctos.'
          : hasConnectorEvidence
            ? `Conectores GPU declarados: ${gpu.specifications?.connectors || gpu.specsSummary}. Verificar cantidad/tipo contra la PSU; ≥250W no implica por sí solo 12V-2x6.`
            : 'UNKNOWN: la ficha no declara conectores suficientes; no se deduce por TGP ni por “ATX 3.0”.',
      });
    }

    if (psu && motherboard) {
      const boardPower = String(motherboard.specifications?.powerConnectors || motherboard.specsSummary);
      const psuPower = String(psu.specifications?.connectors || psu.specsSummary);
      const boardAtx24 = /24-pin/i.test(boardPower);
      const psuAtx24 = /24-pin/i.test(psuPower);
      const boardEps = explicitEpsCount(boardPower);
      const psuEps = explicitEpsCount(psuPower);
      const epsShort = boardEps !== null && psuEps !== null && psuEps < boardEps;
      const complete = boardAtx24 && psuAtx24 && boardEps !== null && psuEps !== null;
      checks.push({
        id: 'chk-mb-power-connectors', title: 'Alimentación Motherboard · ATX 24-pin + CPU/EPS',
        subsystems: ['psu', 'motherboard'],
        status: epsShort ? 'WARNING' : complete ? 'COMPATIBLE' : 'UNKNOWN',
        detail: epsShort
          ? `ADVERTENCIA: placa declara ${boardEps} EPS y PSU ${psuEps}. Verificar manual si el conector adicional es obligatorio u opcional para OC; no sustituir con PCIe 8-pin.`
          : complete
            ? `CONECTORES DECLARADOS: ATX 24-pin y CPU/EPS (${psuEps} PSU ≥ ${boardEps} placa). PCIe 8-pin y EPS/CPU 8-pin no son intercambiables; suficiencia eléctrica sigue UNKNOWN.`
            : `UNKNOWN: ATX24 placa/PSU=${boardAtx24 ? 'sí' : 'UNKNOWN'}/${psuAtx24 ? 'sí' : 'UNKNOWN'}; EPS placa=${boardEps ?? 'UNKNOWN'}, PSU=${psuEps ?? 'UNKNOWN'}. Watios/ATX 3.x no prueban cable EPS.`,
      });
    }

    // 8. Mechanical cooler mount is distinct from non-standardized marketing W ratings.
    let coolingSufficient: false | 'UNKNOWN' = 'UNKNOWN';
    if (cooling && cpu) {
      const cpuSocket = explicitSocket(cpu);
      const socketSupport: unknown = cooling.specifications?.socketSupport ?? cooling.specifications?.socketCompatibility;
      if (cpuSocket && Array.isArray(socketSupport) && socketSupport.length > 0) {
        const mountOk = socketSupport.some(value => String(value).toUpperCase() === cpuSocket);
        checks.push({
          id: 'chk-cooling-mount', title: 'Anclaje Mecánico Cooler ↔ Socket', subsystems: ['cooling', 'cpu'],
          status: mountOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
          detail: mountOk ? `COMPATIBLE: el cooler declara kit para ${cpuSocket}.` : `INCOMPATIBLE: ${cpuSocket} no figura entre los anclajes declarados (${socketSupport.join(', ')}).`,
        });
      } else {
        checks.push({ id: 'chk-cooling-mount', title: 'Anclaje Mecánico Cooler ↔ Socket', subsystems: ['cooling', 'cpu'], status: 'UNKNOWN', detail: 'Socket o lista explícita de anclajes UNKNOWN.' });
      }
      const coolerCapW = specNumber(cooling, ['tdpCapacityW'], /(\d+)\s*W/i);
      const nominalThermalWarning = coolerCapW !== null && cpuPowerW !== null && coolerCapW < cpuPowerW;
      checks.push({
        id: 'chk-cooling-tdp', title: 'Referencia nominal Cooler vs CPU · desempeño UNKNOWN', subsystems: ['cooling', 'cpu'],
        status: coolerCapW === null || cpuPowerW === null ? 'UNKNOWN' : nominalThermalWarning ? 'WARNING' : 'UNKNOWN',
        detail: coolerCapW === null || cpuPowerW === null
          ? 'UNKNOWN: faltan ratings declarados; montaje, curva de ventilador, mounting pressure, ambiente y límite real de potencia no fueron medidos.'
          : nominalThermalWarning
            ? `ADVERTENCIA NOMINAL: rating cooler ${coolerCapW}W < referencia CPU ${cpuPowerW}W. Riesgo de límite térmico a contrastar bajo carga; no se declara throttling seguro.`
            : `REFERENCIA DE CATÁLOGO: cooler ${coolerCapW}W vs CPU ${cpuPowerW}W. Las escalas “W TDP” no están normalizadas entre marcas; NO certifica temperatura, ausencia de throttling ni coolingSufficient.`,
      });
    }

    // 9. Storage interface + M.2 generation across declared slots.
    if (storage && motherboard) {
      const storageInterface = [storage.specifications?.interface, storage.specifications?.pcieGen, storage.specsSummary]
        .filter(value => typeof value === 'string' && value.trim()).join(' • ');
      const m2Slots = positiveNumber(motherboard.specifications?.m2Slots);
      const sataPorts = positiveNumber(motherboard.specifications?.sataPorts);
      const isNvme = /\bNVMe\b/i.test(storageInterface);
      const isM2 = /\bM\.2\b/i.test(storageInterface) || /M\.2/i.test(String(storage.specifications?.formFactor || ''));
      const isM2Sata = !isNvme && isM2 && /SATA/i.test(storageInterface);
      const isSata = !isNvme && !isM2 && /SATA/i.test(storageInterface);
      const boardM2Text = [motherboard.specifications?.m2Protocols, motherboard.specifications?.m2SlotSummary, motherboard.specsSummary]
        .filter(value => typeof value === 'string' && value.trim()).join(' • ');
      const hasM2Slot = m2Slots !== null || /M\.2/i.test(boardM2Text);
      const boardNvme = hasM2Slot && (/NVMe/i.test(boardM2Text) || /M\.2[^•]*(?:PCIe|Gen[3-6])|(?:PCIe|Gen[3-6])[^•]*M\.2/i.test(boardM2Text));
      const boardM2Sata = hasM2Slot && /M\.2[^•]*SATA|SATA[^•]*M\.2/i.test(boardM2Text);
      const boardSataPorts = sataPorts !== null || /SATA/i.test(motherboard.specsSummary);
      const supported = isNvme ? boardNvme : isM2Sata ? boardM2Sata : isSata ? boardSataPorts : false;
      const generationIn = (text: string): number | null => {
        const match = text.match(/(?:PCIe\s*|Gen)([1-6])(?:\.0)?/i);
        return match ? Number(match[1]) : null;
      };
      const storageGen = isNvme ? generationIn(storageInterface) : null;
      const m2Clauses = boardM2Text.split('•').filter(clause => /M\.2/i.test(clause));
      const slotGenerations = m2Clauses.flatMap(clause =>
        Array.from(clause.matchAll(/(?:PCIe\s*|Gen)([1-6])(?:\.0)?/gi), match => Number(match[1]))
      );
      const hasClauseWithoutGeneration = isNvme && m2Clauses.some(clause => !/(?:PCIe\s*|Gen)[1-6](?:\.0)?/i.test(clause));
      const hasPartialGenerationCount = m2Clauses.some(clause => /\d+\s*x\s*M\.2[^•]*\(\s*\d+\s*x/i.test(clause));
      const uniqueGenerations = new Set(slotGenerations);
      const mixedGenerations = uniqueGenerations.size > 1;
      // A lone “PCIe 5.0 M.2” on a 3-slot board describes one slot, not all three.
      let describedM2Count = 0;
      for (const clause of m2Clauses) {
        for (const segment of clause.split('+')) {
          const m2Mentions = (segment.match(/M\.2/gi) || []).length;
          if (!m2Mentions) continue;
          const count = segment.match(/(\d+)\s*x\s*(?:(?:PCIe|Gen)[^+•]*)?M\.2/i);
          describedM2Count += count ? Number(count[1]) : m2Mentions;
        }
      }
      const undescribedSlots = isNvme && m2Slots !== null && describedM2Count > 0 && describedM2Count < m2Slots;
      const minSlotGen = slotGenerations.length ? Math.min(...slotGenerations) : null;
      const maxSlotGen = slotGenerations.length ? Math.max(...slotGenerations) : null;
      const perSlotUnknown = isNvme && storageGen !== null && (
        slotGenerations.length === 0 || hasClauseWithoutGeneration || hasPartialGenerationCount || undescribedSlots
        || (mixedGenerations && minSlotGen !== null && minSlotGen < storageGen)
      );
      const allDeclaredSlotsLower = isNvme && storageGen !== null && !perSlotUnknown && maxSlotGen !== null && maxSlotGen < storageGen;
      const protocolLabel = isNvme ? 'M.2 NVMe/PCIe' : isM2Sata ? 'M.2 SATA' : isSata ? 'SATA' : 'UNKNOWN';
      checks.push({
        id: 'chk-storage-interface', title: 'Interfaz física de almacenamiento y ranura M.2', subsystems: ['storage', 'motherboard'],
        status: !supported || perSlotUnknown ? 'UNKNOWN' : allDeclaredSlotsLower ? 'WARNING' : 'COMPATIBLE',
        detail: !supported
          ? `UNKNOWN: protocolo ${protocolLabel} o soporte del slot/puerto no declarados en la placa. Un slot M.2 por sí solo no prueba NVMe ni SATA M.2; revisar keying y matriz de ranuras.`
          : perSlotUnknown
            ? `UNKNOWN POR RANURA: SSD ${storageGen ? `PCIe Gen${storageGen}` : 'generación UNKNOWN'}; la placa no declara una matriz M.2 homogénea/completa (${slotGenerations.length ? `Gen ${slotGenerations.join('/')}` : 'generación M.2 UNKNOWN'}). Elegí una ranura concreta en el manual: no se asigna automáticamente la más rápida.`
            : allDeclaredSlotsLower
              ? `ADVERTENCIA DE ENLACE: SSD PCIe Gen${storageGen} en ranuras M.2 declaradas hasta Gen${maxSlotGen}; PCIe puede negociar a la generación menor, pero keying/población/manual deben confirmarse y no se certifica velocidad Gen${storageGen}.`
              : `COMPATIBLE DE INTERFAZ: ${protocolLabel} declarado en ambas fichas${storageGen ? ` y generación cubierta por las ranuras descritas` : ''}. Carriles compartidos, SATA deshabilitados, lane switching y velocidad efectiva requieren manual/ensayo.`,
      });
    }

    // A compatible pair inside an incomplete build must not make the whole build green.
    const missingCore: string[] = [];
    if (!motherboard) missingCore.push('motherboard');
    if (!cpu) missingCore.push('CPU');
    if (!ram) missingCore.push('RAM');
    if (!storage) missingCore.push('almacenamiento');
    if (!psu) missingCore.push('PSU');
    if (!cooling) missingCore.push('cooling');
    if (!gpu && cpu?.specifications?.hasIGPU !== true) missingCore.push('salida de video (dGPU o hasIGPU=true explícito)');
    if (missingCore.length) {
      checks.push({
        id: 'chk-build-coverage', title: 'Cobertura mínima del build', subsystems: ['cpu', 'motherboard'],
        status: 'UNKNOWN',
        detail: `BUILD PARCIAL: faltan ${missingCore.join(', ')}. El estado global permanece UNKNOWN aunque las piezas seleccionadas no tengan conflicto entre sí.`,
      });
    }

    if (gpu && motherboard) {
      const gpuPcie = `${gpu.specifications?.pcieGen || ''} ${gpu.specsSummary}`;
      const boardHasX16 = Boolean(motherboard.specifications?.pcieSlots) || /PCIe[^•]*x16/i.test(motherboard.specsSummary);
      const gpuNeedsPcie = /PCIe/i.test(gpuPcie);
      checks.push({
        id: 'chk-gpu-pcie-slot', title: 'Interfaz física GPU ↔ ranura PCIe x16', subsystems: ['gpu', 'motherboard'],
        status: gpuNeedsPcie && boardHasX16 ? 'COMPATIBLE' : 'UNKNOWN',
        detail: gpuNeedsPcie && boardHasX16
          ? 'COMPATIBLE: GPU PCIe y ranura x16 declaradas; PCIe es retrocompatible a nivel de enlace. Generación, carriles eléctricos, bifurcación y lane sharing quedan sujetos al manual/negociación.'
          : 'UNKNOWN: la GPU o la placa no declara interfaz/ranura PCIe x16 suficiente; no se asume por el factor de forma.',
      });
    }

    const hasIncompatible = checks.some(c => c.status === 'INCOMPATIBLE');
    const hasUnresolved = checks.length === 0 || checks.some(c => c.status === 'UNKNOWN' || c.status === 'WARNING');
    const hasBiosUpdate = checks.some(c => c.status === 'COMPATIBLE_AFTER_BIOS_UPDATE');
    const overallStatus: CompatibilityReport['overallStatus'] = hasIncompatible
      ? 'INCOMPATIBLE'
      : hasUnresolved
      ? 'UNKNOWN'
      : hasBiosUpdate
      ? 'COMPATIBLE_AFTER_BIOS_UPDATE'
      : 'COMPATIBLE';

    return {
      overallStatus,
      checks,
      totalPowerDrawW,
      psuMarginW,
      psuSufficient,
      coolingSufficient,
      powerBudgetNoteEs,
    };
  }

  /**
   * Impact Analysis Engine (Impact Assessment)
   * Evaluates how changing a component will affect already selected subsystems.
   */
  static assessImpact(
    incoming: BuildComponentItem,
    targetSubsystem: SubsystemType,
    current: BuildSessionData['selectedComponents']
  ): import('../types').ComponentImpactAssessment {
    const engine = new DeterministicCompatibilityEngine();
    const before = engine.evaluateCompatibility(current);
    const candidate = { ...current, [targetSubsystem]: incoming } as BuildSessionData['selectedComponents'];
    const after = engine.evaluateCompatibility(candidate);
    const beforeById = new Map(before.checks.map(check => [check.id, check]));
    const affected: import('../types').ComponentImpactAssessment['affectedSubsystems'] = [];
    const labels: Partial<Record<SubsystemType, string>> = {
      motherboard: 'Placa Base (Motherboard)', cpu: 'Procesador (CPU)', ram: 'Memoria RAM',
      gpu: 'Placa de Video (GPU)', storage: 'Almacenamiento', psu: 'Fuente de Poder (PSU)',
      cooling: 'Sistema de Refrigeración', case: 'Gabinete (Chasis)',
    };

    for (const check of after.checks) {
      if (check.status === 'COMPATIBLE') continue;
      const previous = beforeById.get(check.id);
      const involvesIncoming = check.subsystems.includes(targetSubsystem);
      const newlyDegraded = previous?.status === 'COMPATIBLE';
      if (!involvesIncoming && !newlyDegraded) continue;
      const other = check.subsystems.find(subsystem => subsystem !== targetSubsystem) || targetSubsystem;
      const severity = check.status === 'INCOMPATIBLE' ? 'BREAKING_INCOMPATIBLE' : 'REQUIRES_REVALIDATION';
      const existing = affected.find(item => item.subsystem === other);
      if (existing) {
        existing.impactDescription = `${existing.impactDescription} ${check.detail}`;
        if (severity === 'BREAKING_INCOMPATIBLE') existing.severity = severity;
      } else {
        affected.push({
          subsystem: other,
          label: labels[other] || other.toUpperCase(),
          severity,
          impactDescription: check.detail,
        });
      }
    }

    const breakingCount = affected.filter(item => item.severity === 'BREAKING_INCOMPATIBLE').length;
    const revalidationCount = affected.length - breakingCount;
    const warningMessage = breakingCount > 0
      ? `Conflicto explícito: ${breakingCount} relación(es) incompatible(s) y ${revalidationCount} pendiente(s) de revalidación.`
      : revalidationCount > 0
      ? `${revalidationCount} relación(es) requieren revalidación: faltan datos, firmware o evidencia física; no se declara compatibilidad total.`
      : 'No se detectaron conflictos en las reglas explícitas evaluadas. Las relaciones no evaluadas permanecen UNKNOWN; esto no certifica encendido ni desempeño.';

    return { incomingComponent: incoming, targetSubsystem, affectedSubsystems: affected, warningMessage };
  }

  /**
   * Evaluates if a selected component provides real balanced value for the user's intended target
   */
  evaluateValueRating(
    component: BuildComponentItem,
    requirements: BuildRequirements,
    selectedSoFar: BuildSessionData['selectedComponents']
  ): ComponentValueRating {
    const { purpose, resolution, targetFps } = requirements;

    // GPU value analysis
    if (component.subsystem === 'gpu') {
      const matchVram = component.specsSummary.match(/(\d+)\s*GB/i);
      const vramGb = matchVram ? parseInt(matchVram[1], 10) : 0;
      const isIntegrada = component.model.includes('Integrada');

      if (purpose === 'OFFICE_STUDY_MULTITASK') {
        if (isIntegrada) return 'BALANCED';
        if (vramGb >= 16) return 'EXCESSIVE';
        return 'BALANCED';
      }

      if (purpose === 'GAMING_COMPETITIVE') {
        if (isIntegrada && targetFps >= 120) return 'INSUFFICIENT';
        if (resolution === '1080p' && vramGb > 16) return 'EXCESSIVE';
        return 'BALANCED';
      }

      if (resolution === '4K') {
        if (isIntegrada) return 'INSUFFICIENT';
        if (vramGb < 12) return 'INSUFFICIENT';
        return 'BALANCED';
      }
    }

    // CPU value analysis
    if (component.subsystem === 'cpu') {
      const matchCores = component.specsSummary.match(/(\d+)\s*Cores/i);
      const cores = matchCores ? parseInt(matchCores[1], 10) : 0;

      if (purpose === 'OFFICE_STUDY_MULTITASK') {
        if (cores >= 24) return 'EXCESSIVE';
        return 'BALANCED';
      }

      if (purpose === '3D_CAD_ENGINEERING' || purpose === 'CONTENT_CREATION_VIDEO') {
        if (cores <= 4) return 'INSUFFICIENT';
        if (cores >= 16) return 'NECESSARY';
        return 'BALANCED';
      }

      if (purpose === 'GAMING_COMPETITIVE') {
        return 'BALANCED';
      }
    }

    // RAM value analysis
    if (component.subsystem === 'ram') {
      const is64Gb = component.specsSummary.includes('64GB');
      const is16Gb = component.specsSummary.includes('16GB');

      if (purpose === 'OFFICE_STUDY_MULTITASK') {
        if (is64Gb) return 'EXCESSIVE';
        return 'BALANCED';
      }

      if ((purpose === 'CONTENT_CREATION_VIDEO' || purpose === '3D_CAD_ENGINEERING') && resolution === '4K') {
        if (is16Gb) return 'INSUFFICIENT';
        if (is64Gb) return 'NECESSARY';
        return 'BALANCED';
      }
    }

    return 'BALANCED';
  }
}
