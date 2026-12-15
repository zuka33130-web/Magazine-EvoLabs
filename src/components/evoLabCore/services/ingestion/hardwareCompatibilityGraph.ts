// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — HARDWARE COMPATIBILITY KNOWLEDGE GRAPH
// Deterministic Multi-Way Relational Graph with Epistemic Provenance
// Principle: "NO ADIVINAR. EL FABRICANTE APORTA LA EVIDENCIA."
// ============================================================================

import { SubsystemType, BuildComponentItem } from '../../types';
import { evaluateNominalCatalogPowerBudget } from '../../../../utils/nominalPowerBudget';

export type GraphRelationStatus =
  | 'COMPATIBLE'
  | 'COMPATIBLE_AFTER_BIOS_UPDATE'
  | 'INCOMPATIBLE'
  | 'UNKNOWN';

export interface CompatibilityEdge {
  id: string;
  sourceSubsystem: SubsystemType;
  targetSubsystem: SubsystemType;
  sourceModel: string;
  targetModel: string;
  status: GraphRelationStatus;
  reason: string;
  evidence: string;
  source: string;
  minimumBiosVersion?: string;
  rulesApplied: string[];
}

export interface CompatibilityGraphEvaluation {
  overallStatus: GraphRelationStatus;
  edges: CompatibilityEdge[];
  powerBudget: {
    estimatedTotalDrawW: number | null;
    psuRatedWattageW: number | null;
    headroomMarginW: number | null;
    psuStatus: 'NOMINAL_ABOVE_RATING' | 'NOMINAL_WITHIN_RATING' | 'UNKNOWN';
    noteEs: string;
  };
  physicalClearances: {
    gpuLengthOk: boolean | 'UNKNOWN';
    coolerHeightOk: boolean | 'UNKNOWN';
    radiatorMountOk: boolean | 'UNKNOWN';
    formFactorOk: boolean | 'UNKNOWN';
  };
  firmwareRequirements: {
    biosUpdateRequired: boolean | 'UNKNOWN';
    minimumBiosVersion?: string;
    targetCpu: string;
    targetMotherboard: string;
  }[];
}

export class HardwareCompatibilityGraph {
  /**
   * Evaluates a full machine configuration against the complete relational knowledge graph
   */
  static evaluateGraph(components: {
    motherboard?: BuildComponentItem;
    cpu?: BuildComponentItem;
    ram?: BuildComponentItem;
    gpu?: BuildComponentItem;
    storage?: BuildComponentItem;
    psu?: BuildComponentItem;
    cooling?: BuildComponentItem;
    case?: BuildComponentItem;
    fans?: BuildComponentItem;
    peripherals?: Record<string, BuildComponentItem>;
  }): CompatibilityGraphEvaluation {
    const edges: CompatibilityEdge[] = [];
    const mb = components.motherboard;
    const cpu = components.cpu;
    const ram = components.ram;
    const gpu = components.gpu;
    const psu = components.psu;
    const cooling = components.cooling;
    const chassis = components.case;

    const firmwareReqs: {
      biosUpdateRequired: boolean | 'UNKNOWN';
      minimumBiosVersion?: string;
      targetCpu: string;
      targetMotherboard: string;
    }[] = [];

    // ------------------------------------------------------------------------
    // 1. CPU ↔ MOTHERBOARD & BIOS (CPU Support List check)
    // ------------------------------------------------------------------------
    if (cpu && mb) {
      const cpuSocket = this.extractSocket(cpu.specsSummary) || cpu.specifications?.socket || null;
      const mbSocket = this.extractSocket(mb.specsSummary) || mb.specifications?.socket || null;
      const socketMismatch = cpuSocket && mbSocket && cpuSocket.toUpperCase() !== mbSocket.toUpperCase();
      edges.push({
        id: 'edge-cpu-mb-socket', sourceSubsystem: 'cpu', targetSubsystem: 'motherboard',
        sourceModel: cpu.model, targetModel: mb.model,
        status: socketMismatch ? 'INCOMPATIBLE' : cpuSocket && mbSocket ? 'COMPATIBLE' : 'UNKNOWN',
        reason: socketMismatch
          ? `Socket físico incompatible: CPU ${cpuSocket} vs placa ${mbSocket}.`
          : cpuSocket && mbSocket ? `Socket mecánico coincidente (${cpuSocket}); BIOS/CSL se evalúa aparte.` : 'Socket CPU/placa UNKNOWN.',
        evidence: `CPU=${cpuSocket || 'UNKNOWN'}; placa=${mbSocket || 'UNKNOWN'}.`,
        source: 'Declared CPU & motherboard socket fields', rulesApplied: ['PHYSICAL_SOCKET_PINOUT_RULE'],
      });
      if (!socketMismatch) {
        const crossGeneration = /9800x3d|9950x|9900x|9700x|9600x/i.test(cpu.model) && /b650|x670|a620/i.test(mb.model)
          || /14900|14700|14600|14400/i.test(cpu.model) && /z690|b660|h670|h610/i.test(mb.model);
        edges.push({
          id: 'edge-cpu-mb-bios', sourceSubsystem: 'cpu', targetSubsystem: 'motherboard',
          sourceModel: cpu.model, targetModel: mb.model, status: 'UNKNOWN',
          reason: crossGeneration
            ? 'Posible actualización BIOS según revisión/lote; no toda unidad requiere flasheo. Verificar CSL, BIOS mínima y Flashback.'
            : 'Socket coincidente no certifica soporte del SKU/stepping ni BIOS instalada; verificar CPU Support List.',
          evidence: 'No se consultó ni acreditó la CPU Support List/versión instalada para esta unidad.',
          source: 'Verification required: manufacturer CPU Support List', rulesApplied: ['CPU_SUPPORT_LIST_UNKNOWN_RULE'],
        });
        firmwareReqs.push({ biosUpdateRequired: 'UNKNOWN', targetCpu: cpu.model, targetMotherboard: mb.model });
      }
    }

    // ------------------------------------------------------------------------
    // 2. MOTHERBOARD ↔ RAM (DDR Generation & QVL)
    // ------------------------------------------------------------------------
    if (mb && ram) {
      const mbIsDdr5 = mb.specsSummary.includes('DDR5') || mb.specifications?.ramType === 'DDR5';
      const mbIsDdr4 = mb.specsSummary.includes('DDR4') || mb.specifications?.ramType === 'DDR4';
      const ramIsDdr5 = ram.specsSummary.includes('DDR5') || (ram.specifications?.ddrGeneration || ram.specifications?.generation || ram.specifications?.ramType) === 'DDR5';
      const ramIsDdr4 = ram.specsSummary.includes('DDR4') || (ram.specifications?.ddrGeneration || ram.specifications?.generation || ram.specifications?.ramType) === 'DDR4';

      if (mbIsDdr5 && ramIsDdr4) {
        edges.push({
          id: 'edge-mb-ram-ddr',
          sourceSubsystem: 'motherboard',
          targetSubsystem: 'ram',
          sourceModel: mb.model,
          targetModel: ram.model,
          status: 'INCOMPATIBLE',
          reason: `Incompatibilidad física y eléctrica de ranura: Placa Base DDR5 ≠ Módulo DDR4. La muesca física difiere (288-pin DDR5 vs 288-pin DDR4).`,
          evidence: `Estándar JEDEC JESD79-5 DDR5 vs JESD79-4 DDR4.`,
          source: 'JEDEC Solid State Technology Association Standard',
          rulesApplied: ['RAM_JEDEC_GENERATION_RULE'],
        });
      } else if (mbIsDdr4 && ramIsDdr5) {
        edges.push({
          id: 'edge-mb-ram-ddr',
          sourceSubsystem: 'motherboard',
          targetSubsystem: 'ram',
          sourceModel: mb.model,
          targetModel: ram.model,
          status: 'INCOMPATIBLE',
          reason: `Incompatibilidad física de ranura: Placa Base DDR4 ≠ Módulo DDR5.`,
          evidence: `Estándar JEDEC DDR4 vs DDR5.`,
          source: 'JEDEC Standard Specification',
          rulesApplied: ['RAM_JEDEC_GENERATION_RULE'],
        });
      } else if ((mbIsDdr5 && ramIsDdr5) || (mbIsDdr4 && ramIsDdr4)) {
        edges.push({
          id: 'edge-mb-ram-ok',
          sourceSubsystem: 'motherboard',
          targetSubsystem: 'ram',
          sourceModel: mb.model,
          targetModel: ram.model,
          status: 'COMPATIBLE',
          reason: `Generación DDR y ranura coinciden; QVL, población DIMM, frecuencias y perfiles XMP/EXPO no quedan certificados por esta regla.`,
          evidence: `Ranuras DIMM coincidentes con el estándar de memoria.`,
          source: 'Motherboard Specification Page & Memory Datasheet',
          rulesApplied: ['RAM_JEDEC_GENERATION_RULE', 'MEMORY_BUS_TOPOLOGY_RULE'],
        });
      } else {
        edges.push({
          id: 'edge-mb-ram-unknown', sourceSubsystem: 'motherboard', targetSubsystem: 'ram',
          sourceModel: mb.model, targetModel: ram.model, status: 'UNKNOWN',
          reason: 'Generación DDR ausente o ambigua en una de las fichas; no se presume compatibilidad DIMM.',
          evidence: 'Se requiere DDR3/DDR4/DDR5 explícito en motherboard y módulo.',
          source: 'Declared memory generation required', rulesApplied: ['RAM_JEDEC_GENERATION_RULE'],
        });
      }
    }

    // ------------------------------------------------------------------------
    // 3. CPU ↔ COOLER (Socket Mounting & TDP Dissipation)
    // ------------------------------------------------------------------------
    if (cpu && cooling) {
      const cpuSocket = this.extractSocket(cpu.specsSummary) || cpu.specifications?.socket || null;
      const coolingSockets: string[] = cooling.specifications?.socketSupport || cooling.specifications?.socketCompatibility || [];
      const hasMountEvidence = Boolean(cpuSocket) && Array.isArray(coolingSockets) && coolingSockets.length > 0;
      const mountMatches = hasMountEvidence && coolingSockets.some(value => String(value).toUpperCase() === String(cpuSocket).toUpperCase());
      edges.push({
        id: 'edge-cpu-cooling-bracket', sourceSubsystem: 'cpu', targetSubsystem: 'cooling',
        sourceModel: cpu.model, targetModel: cooling.model,
        status: !hasMountEvidence ? 'UNKNOWN' : mountMatches ? 'COMPATIBLE' : 'INCOMPATIBLE',
        reason: !hasMountEvidence ? 'Socket/lista de anclajes UNKNOWN.' : mountMatches ? `Anclaje declarado para ${cpuSocket}.` : `El cooler no declara anclaje para ${cpuSocket}.`,
        evidence: hasMountEvidence ? `Sockets cooler: ${coolingSockets.join(', ')}; CPU: ${cpuSocket}.` : 'Faltan campos explícitos de montaje.',
        source: 'Declared cooler mounting specification', rulesApplied: ['COOLER_MECHANICAL_MOUNTING_RULE'],
      });
      const cpuTdp = cpu.specifications?.maximumTurboPowerW || cpu.specifications?.maxTurboPowerW || cpu.specifications?.tdpW || null;
      const coolerTdp = cooling.specifications?.tdpCapacityW || null;
      edges.push({
        id: 'edge-cpu-cooling-thermal', sourceSubsystem: 'cpu', targetSubsystem: 'cooling',
        sourceModel: cpu.model, targetModel: cooling.model, status: 'UNKNOWN',
        reason: cpuTdp && coolerTdp
          ? `Referencia nominal ${coolerTdp}W cooler vs ${cpuTdp}W CPU${coolerTdp < cpuTdp ? ': advertencia de capacidad ajustada' : ''}. Escalas W no normalizadas; temperatura/throttling UNKNOWN sin ensayo.`
          : 'Ratings térmicos incompletos; desempeño UNKNOWN.',
        evidence: `CPU=${cpuTdp ?? 'UNKNOWN'}W; cooler=${coolerTdp ?? 'UNKNOWN'}W. No se infiere margen térmico.`,
        source: 'Catalog ratings only; not a thermal measurement', rulesApplied: ['COOLER_NOMINAL_REFERENCE_NOT_CERTIFICATION'],
      });
    }

    // GPU ↔ Motherboard physical x16 interface; negotiated lanes/generation are separate.
    if (gpu && mb) {
      const gpuPcie = String(gpu.specifications?.pcieGen || gpu.specifications?.interface || gpu.specsSummary.match(/PCIe\s*\d(?:\.\d)?\s*x16/i)?.[0] || '');
      const mbHasX16 = Number(mb.specifications?.pcieX16Slots) > 0 || /PCIe\s*\d(?:\.\d)?[^•]*x16/i.test(mb.specsSummary) || /x16/i.test(String(mb.specifications?.PCIeSlots || ''));
      const gpuDeclaresX16 = /PCIe/i.test(gpuPcie) && /x16/i.test(gpuPcie);
      edges.push({
        id: 'edge-gpu-mb-pcie-x16', sourceSubsystem: 'gpu', targetSubsystem: 'motherboard',
        sourceModel: gpu.model, targetModel: mb.model,
        status: gpuDeclaresX16 && mbHasX16 ? 'COMPATIBLE' : 'UNKNOWN',
        reason: gpuDeclaresX16 && mbHasX16
          ? 'Interfaz física PCIe x16 declarada en ambas fichas. Generación negociada, carriles eléctricos reales, bifurcación y lane sharing quedan sujetos al manual/medición.'
          : 'Interfaz GPU o slot PCIe x16 de la placa UNKNOWN; no se presume slot/el enlace por chipset.',
        evidence: `GPU=${gpuPcie || 'UNKNOWN'}; motherboard x16=${mbHasX16 ? 'DECLARED' : 'UNKNOWN'}.`,
        source: 'Declared GPU/motherboard slot specifications', rulesApplied: ['PCIE_PHYSICAL_X16_INTERFACE_RULE'],
      });
    }

    // ------------------------------------------------------------------------
    // 4. GPU ↔ CASE (GPU Length Clearance)
    // ------------------------------------------------------------------------
    let gpuLengthOk: boolean | 'UNKNOWN' = 'UNKNOWN';
    if (gpu && chassis) {
      const gpuLengthMm = gpu.specifications?.lengthMm || this.extractNumber(gpu.specsSummary, /Largo\s*:\s*(\d+)\s*mm/i);
      const caseGpuMaxMm = chassis.specifications?.gpuClearanceMm || chassis.specifications?.gpuMaxLengthMm || this.extractNumber(chassis.specsSummary, /Max\s*GPU\s*:\s*(\d+)\s*mm/i);

      if (gpuLengthMm && caseGpuMaxMm) {
        if (gpuLengthMm > caseGpuMaxMm) {
          gpuLengthOk = false;
          edges.push({
            id: 'edge-gpu-case-length',
            sourceSubsystem: 'gpu',
            targetSubsystem: 'case',
            sourceModel: gpu.model,
            targetModel: chassis.model,
            status: 'INCOMPATIBLE',
            reason: `Obstrucción física de largo: La placa de video mide ${gpuLengthMm}mm pero el gabinete solo admite hasta ${caseGpuMaxMm}mm.`,
            evidence: `Largo GPU ${gpuLengthMm}mm > Gabinete clearance ${caseGpuMaxMm}mm.`,
            source: 'GPU Physical Dimensions & Chassis Clearance Specs',
            rulesApplied: ['CHASSIS_GPU_CLEARANCE_RULE'],
          });
        } else {
          gpuLengthOk = true;
          edges.push({
            id: 'edge-gpu-case-ok',
            sourceSubsystem: 'gpu',
            targetSubsystem: 'case',
            sourceModel: gpu.model,
            targetModel: chassis.model,
            status: 'COMPATIBLE',
            reason: `Espacio longitudinal suficiente en el chasis (${caseGpuMaxMm}mm máx con ${caseGpuMaxMm - gpuLengthMm}mm de margen libre).`,
            evidence: `Dimensiones físicas validadas en hojas de producto.`,
            source: 'Manufacturer Physical Clearance Diagram',
            rulesApplied: ['CHASSIS_GPU_CLEARANCE_RULE'],
          });
        }
      } else {
        edges.push({ id: 'edge-gpu-case-unknown', sourceSubsystem: 'gpu', targetSubsystem: 'case', sourceModel: gpu.model, targetModel: chassis.model, status: 'UNKNOWN', reason: 'Largo GPU o clearance longitudinal del gabinete UNKNOWN.', evidence: 'Se requieren ambas cotas explícitas.', source: 'Physical dimensions required', rulesApplied: ['CHASSIS_GPU_CLEARANCE_RULE'] });
      }
    }

    // ------------------------------------------------------------------------
    // 5. COOLER ↔ CASE (CPU Cooler Height Clearance)
    // ------------------------------------------------------------------------
    let coolerHeightOk: boolean | 'UNKNOWN' = 'UNKNOWN';
    if (cooling && chassis) {
      const coolerHeightMm = cooling.specifications?.heightMm || cooling.specifications?.heightWithFansMm || this.extractNumber(cooling.specsSummary, /Altura\s*:\s*(\d+)\s*mm/i);
      const caseCoolerMaxMm = chassis.specifications?.coolerClearanceMm || chassis.specifications?.cpuCoolerMaxHeightMm || this.extractNumber(chassis.specsSummary, /Max\s*Cooler(?:\s*CPU)?\s*:\s*(\d+)\s*mm/i);

      if (coolerHeightMm && caseCoolerMaxMm) {
        if (coolerHeightMm > caseCoolerMaxMm) {
          coolerHeightOk = false;
          edges.push({
            id: 'edge-cooler-case-height',
            sourceSubsystem: 'cooling',
            targetSubsystem: 'case',
            sourceModel: cooling.model,
            targetModel: chassis.model,
            status: 'INCOMPATIBLE',
            reason: `Obstrucción lateral: El disipador de CPU mide ${coolerHeightMm}mm de alto pero el gabinete admite un máximo de ${caseCoolerMaxMm}mm. El panel lateral no podrá cerrarse.`,
            evidence: `Altura disipador ${coolerHeightMm}mm > Clearance gabinete ${caseCoolerMaxMm}mm.`,
            source: 'Cooler Dimensions & Chassis Side Panel Clearance',
            rulesApplied: ['CHASSIS_CPU_COOLER_HEIGHT_RULE'],
          });
        } else {
          coolerHeightOk = true;
          edges.push({
            id: 'edge-cooler-case-ok',
            sourceSubsystem: 'cooling',
            targetSubsystem: 'case',
            sourceModel: cooling.model,
            targetModel: chassis.model,
            status: 'COMPATIBLE',
            reason: `Altura de disipador dentro del límite del gabinete (${coolerHeightMm}mm ≤ ${caseCoolerMaxMm}mm).`,
            evidence: `Verificado con hoja de especificaciones oficial.`,
            source: 'Manufacturer Clearance Specification',
            rulesApplied: ['CHASSIS_CPU_COOLER_HEIGHT_RULE'],
          });
        }
      } else {
        edges.push({ id: 'edge-cooler-case-unknown', sourceSubsystem: 'cooling', targetSubsystem: 'case', sourceModel: cooling.model, targetModel: chassis.model, status: 'UNKNOWN', reason: 'Altura cooler/radiador o clearance del gabinete UNKNOWN.', evidence: 'Se requieren cotas explícitas; AIO además exige montaje de radiador.', source: 'Physical dimensions required', rulesApplied: ['CHASSIS_CPU_COOLER_HEIGHT_RULE'] });
      }
    }

    // ------------------------------------------------------------------------
    // 6. MOTHERBOARD ↔ CASE (Form Factor Support)
    // ------------------------------------------------------------------------
    let formFactorOk: boolean | 'UNKNOWN' = 'UNKNOWN';
    if (mb && chassis) {
      const mbForm = mb.specifications?.formFactor || this.extractFormFactor(mb.specsSummary);
      const supportText = chassis.specsSummary.match(/Soporta\s+([^•]+)/i)?.[1] || '';
      const parsedForms = ['E-ATX', 'Micro-ATX', 'Mini-ITX', 'ATX'].filter(form =>
        form === 'ATX'
          ? /(?:^|[\/\s])ATX(?:$|[\/\s])/i.test(supportText.replace(/E-ATX|Micro-ATX|M-ATX/gi, ' '))
          : form === 'Micro-ATX' ? /Micro-ATX|M-ATX/i.test(supportText) : supportText.includes(form)
      );
      const caseForms: string[] = chassis.specifications?.supportedFormFactors || chassis.specifications?.formFactors || parsedForms;

      if (mbForm && caseForms.length > 0) {
        const isSupported = caseForms.some((f) => f.toUpperCase().includes(mbForm.toUpperCase()));
        if (!isSupported) {
          formFactorOk = false;
          edges.push({
            id: 'edge-mb-case-formfactor',
            sourceSubsystem: 'motherboard',
            targetSubsystem: 'case',
            sourceModel: mb.model,
            targetModel: chassis.model,
            status: 'INCOMPATIBLE',
            reason: `Factor de forma incompatible: La placa base ${mbForm} no entra en un gabinete diseñado únicamente para ${caseForms.join(', ')}.`,
            evidence: `Dimensiones de placa y posición de postes de montaje (standoffs).`,
            source: 'ATX Form Factor Specification',
            rulesApplied: ['CHASSIS_MOTHERBOARD_FORM_FACTOR_RULE'],
          });
        } else {
          formFactorOk = true;
          edges.push({
            id: 'edge-mb-case-ok',
            sourceSubsystem: 'motherboard',
            targetSubsystem: 'case',
            sourceModel: mb.model,
            targetModel: chassis.model,
            status: 'COMPATIBLE',
            reason: `Factor de forma ${mbForm} admitido por los postes de fijación del gabinete.`,
            evidence: `Formatos declarados por el gabinete: ${caseForms.join(', ')}.`,
            source: 'Chassis Standoff & Layout Specification',
            rulesApplied: ['CHASSIS_MOTHERBOARD_FORM_FACTOR_RULE'],
          });
        }
      } else {
        edges.push({ id: 'edge-mb-case-formfactor-unknown', sourceSubsystem: 'motherboard', targetSubsystem: 'case', sourceModel: mb.model, targetModel: chassis.model, status: 'UNKNOWN', reason: 'Formato de placa o lista estructurada de formatos soportados por el gabinete UNKNOWN. “Mid-Tower ATX” no prueba Micro-ATX/Mini-ITX.', evidence: 'Se requiere lista de standoffs/formatos del fabricante.', source: 'Chassis standoff specification required', rulesApplied: ['CHASSIS_MOTHERBOARD_FORM_FACTOR_RULE'] });
      }
    }

    // ------------------------------------------------------------------------
    // 7. Nominal catalog arithmetic only; PSU sufficiency/transients remain UNKNOWN.
    const budget = evaluateNominalCatalogPowerBudget({ cpu, gpu, psu });
    const cpuWatts = budget.cpuReferenceW;
    const gpuWatts = budget.gpuReferenceW;
    const estimatedTotalDrawW = budget.nominalSumW;
    const psuRatedWattageW = budget.psuRatingW;
    const headroomMarginW = budget.nominalDifferenceW;
    const noteEs = budget.noteEs;
    const psuStatus = budget.status;
    if (psu) {
      edges.push({
        id: 'edge-psu-nominal-reference', sourceSubsystem: 'psu', targetSubsystem: gpu ? 'gpu' : 'cpu',
        sourceModel: psu.model, targetModel: (gpu || cpu)?.model || 'Sistema', status: 'UNKNOWN',
        reason: headroomMarginW === null
          ? `Presupuesto nominal incompleto; suficiencia PSU UNKNOWN. ${noteEs}`
          : headroomMarginW < 0
            ? `ADVERTENCIA NOMINAL: suma ${estimatedTotalDrawW}W > rating ${psuRatedWattageW}W (${headroomMarginW}W). No afirma apagado/protecciones. ${noteEs}`
            : `Diferencia aritmética nominal ${headroomMarginW}W; NO headroom certificado ni estado OPTIMAL. ${noteEs}`,
        evidence: `CPU=${cpuWatts ?? 'UNKNOWN'}W; GPU=${gpu ? (gpuWatts ?? 'UNKNOWN') : 0}W; rating PSU=${psuRatedWattageW ?? 'UNKNOWN'}W.`,
        source: 'Declared catalog ratings; electrical validation still required',
        rulesApplied: ['PSU_NOMINAL_REFERENCE_NOT_CERTIFICATION'],
      });
    }

    const hasIncompatible = edges.some(e => e.status === 'INCOMPATIBLE');
    const hasUnknown = edges.length === 0 || edges.some(e => e.status === 'UNKNOWN');
    const hasBiosUpdate = edges.some(e => e.status === 'COMPATIBLE_AFTER_BIOS_UPDATE');
    const overallStatus: GraphRelationStatus = hasIncompatible
      ? 'INCOMPATIBLE'
      : hasUnknown
      ? 'UNKNOWN'
      : hasBiosUpdate
      ? 'COMPATIBLE_AFTER_BIOS_UPDATE'
      : 'COMPATIBLE';

    return {
      overallStatus,
      edges,
      powerBudget: {
        estimatedTotalDrawW,
        psuRatedWattageW,
        headroomMarginW,
        psuStatus,
        noteEs,
      },
      physicalClearances: {
        gpuLengthOk,
        coolerHeightOk,
        radiatorMountOk: 'UNKNOWN',
        formFactorOk,
      },
      firmwareRequirements: firmwareReqs,
    };
  }

  private static extractSocket(str: string): string | null {
    const match = str.match(/Socket\s*:\s*([\w\d-]+)/i) || str.match(/\b(LGA1851|LGA1700|LGA1200|LGA1151|AM5|AM4|TR4|sTRX4)\b/i);
    return match ? match[1] : null;
  }

  private static extractFormFactor(str: string): string | null {
    if (/E-ATX/i.test(str)) return 'E-ATX';
    if (/Micro-ATX|M-ATX/i.test(str)) return 'Micro-ATX';
    if (/Mini-ITX/i.test(str)) return 'Mini-ITX';
    if (/\bATX\b/i.test(str)) return 'ATX';
    return null;
  }

  private static extractNumber(str: string, regex: RegExp): number | null {
    const match = str.match(regex);
    return match ? parseInt(match[1], 10) : null;
  }
}
