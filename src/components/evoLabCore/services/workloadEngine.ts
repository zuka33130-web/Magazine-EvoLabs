// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — WORKLOAD TARGETS & SUITABILITY ENGINE
// Principle: "NO INVENTAR RENDIMIENTO. SEPARAR COMPATIBILIDAD DE IDONEIDAD Y DESEMPEÑO."
// ============================================================================

import {
  WorkloadTarget,
  BuildComponentItem,
  MachineDisplayDetailed,
  CompatibilityReport,
} from '../types';

export type ReferenceCheckStatus = 'PASS' | 'BELOW_REFERENCE' | 'UNKNOWN';

export interface WorkloadAuditReport {
  target: WorkloadTarget;
  suitabilityStatus: 'MEETS_DECLARED_REFERENCES' | 'BELOW_DECLARED_REFERENCES' | 'UNKNOWN';
  /** Percentage of declared spec checks with enough data; NOT a performance score. */
  referenceCoveragePct: number;
  performanceEstimateTier: 'UNKNOWN';
  performanceEstimateLabel: string;
  technicalJustification: string;
  specChecks: {
    name: string;
    required: string;
    present: string;
    status: ReferenceCheckStatus;
    passed: boolean | null;
  }[];
}

export interface CategorizedSystemEvaluation {
  physicalCompatibility: {
    status: 'COMPATIBLE' | 'INCOMPATIBLE' | 'WARNING' | 'UNKNOWN';
    summary: string;
    details: string[];
  };
  electricalCompatibility: {
    status: 'COMPATIBLE' | 'INCOMPATIBLE' | 'WARNING' | 'UNKNOWN';
    totalPowerW: number | null;
    psuWattageW: number | null;
    headroomW: number | null;
    summary: string;
  };
  firmwareCompatibility: {
    status: 'COMPATIBLE' | 'COMPATIBLE_AFTER_BIOS_UPDATE' | 'WARNING' | 'UNKNOWN';
    biosAdvisories: string[];
    summary: string;
  };
  workloadSuitability: {
    overallStatus: 'MEETS_DECLARED_REFERENCES' | 'BELOW_DECLARED_REFERENCES' | 'UNKNOWN';
    workloadReports: WorkloadAuditReport[];
  };
}

export const PRESET_WORKLOAD_TARGETS: WorkloadTarget[] = [
  {
    id: 'target-cs2',
    name: 'Counter-Strike 2 (CS2)',
    category: 'ESPORTS_GAMING',
    targetResolution: '1080p',
    targetFps: 240,
    qualityPreset: 'LOW_COMPETITIVE',
    workloadSize: 'PROFESSIONAL',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 6,
    minimumRamGb: 16,
    minimumVramGb: 6,
    requiresDedicatedGpu: true,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-valorant',
    name: 'Valorant',
    category: 'ESPORTS_GAMING',
    targetResolution: '1080p',
    targetFps: 240,
    qualityPreset: 'LOW_COMPETITIVE',
    workloadSize: 'CASUAL',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 4,
    minimumRamGb: 8,
    minimumVramGb: 4,
    requiresDedicatedGpu: true,
    storageTypeRequired: 'ANY_SSD',
  },
  {
    id: 'target-fortnite',
    name: 'Fortnite (Unreal Engine 5)',
    category: 'ESPORTS_GAMING',
    targetResolution: '1080p',
    targetFps: 144,
    qualityPreset: 'MEDIUM',
    workloadSize: 'CASUAL',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 6,
    minimumRamGb: 16,
    minimumVramGb: 8,
    requiresDedicatedGpu: true,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-aaa-gaming',
    name: 'AAA Gaming (Cyberpunk 2077 / Wukong)',
    category: 'AAA_GAMING',
    targetResolution: '1440p',
    targetFps: 60,
    qualityPreset: 'ULTRA_RAYTRACING',
    workloadSize: 'STUDIO_HEAVY',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 8,
    minimumRamGb: 32,
    minimumVramGb: 12,
    requiresDedicatedGpu: true,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-premiere',
    name: 'Adobe Premiere Pro (Edición 4K)',
    category: 'VIDEO_EDITING',
    targetResolution: '4K',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'PROFESSIONAL',
    multitaskingDemands: 'STREAMING_OBS',
    minimumCpuCores: 8,
    minimumRamGb: 32,
    minimumVramGb: 8,
    requiresDedicatedGpu: false,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-davinci',
    name: 'DaVinci Resolve Studio (Color & Fusion)',
    category: 'VIDEO_EDITING',
    targetResolution: '4K',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'STUDIO_HEAVY',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 8,
    minimumRamGb: 32,
    minimumVramGb: 12,
    requiresDedicatedGpu: false,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-photoshop',
    name: 'Adobe Photoshop / Ilustración Digital',
    category: 'PRODUCTIVITY_CREATIVE' as any,
    targetResolution: '1440p',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'PROFESSIONAL',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 6,
    minimumRamGb: 32,
    minimumVramGb: null,
    requiresDedicatedGpu: false,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-blender',
    name: 'Blender 3D (Cycles / EEVEE & Modelado)',
    category: '3D_CAD',
    targetResolution: '1440p',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'STUDIO_HEAVY',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 8,
    minimumRamGb: 32,
    minimumVramGb: 12,
    requiresDedicatedGpu: false,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-autocad',
    name: 'AutoCAD / SolidWorks (Ingeniería CAD)',
    category: '3D_CAD',
    targetResolution: '1440p',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'PROFESSIONAL',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 8,
    minimumRamGb: 32,
    minimumVramGb: 8,
    requiresDedicatedGpu: false,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-obs-stream',
    name: 'OBS Studio (Encoder hardware QSV / NVENC / AMF)',
    category: 'ESPORTS_GAMING',
    targetResolution: 'NOT_APPLICABLE',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'PROFESSIONAL',
    multitaskingDemands: 'STREAMING_OBS',
    minimumCpuCores: 8,
    minimumRamGb: 32,
    minimumVramGb: null,
    requiresDedicatedGpu: false,
    requiresHardwareEncoder: true,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-vms',
    name: 'Máquinas Virtuales & Contenedores Docker',
    category: 'PROGRAMMING',
    targetResolution: 'NOT_APPLICABLE',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'STUDIO_HEAVY',
    multitaskingDemands: 'BACKGROUND_VMS_CONTAINERS',
    minimumCpuCores: 12,
    minimumRamGb: 64,
    minimumVramGb: null,
    requiresDedicatedGpu: false,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-programming',
    name: 'Desarrollo de Software / Compilación',
    category: 'PROGRAMMING',
    targetResolution: 'NOT_APPLICABLE',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'PROFESSIONAL',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 8,
    minimumRamGb: 32,
    minimumVramGb: null,
    requiresDedicatedGpu: false,
    storageTypeRequired: 'NVMe M.2',
  },
  {
    id: 'target-office',
    name: 'Ofimática Avanzada & Multitasking (40+ Tabs)',
    category: 'OFFICE_MULTITASK',
    targetResolution: 'NOT_APPLICABLE',
    targetFps: null,
    qualityPreset: 'APPLICATION_PROJECT',
    workloadSize: 'CASUAL',
    multitaskingDemands: 'SINGLE_APP',
    minimumCpuCores: 4,
    minimumRamGb: 16,
    minimumVramGb: null,
    requiresDedicatedGpu: false,
    storageTypeRequired: 'ANY_SSD',
  },
];

export class WorkloadEngine {
  /**
   * Evaluates system components against selected workload targets without fabricating data
   */
  static evaluateWorkloads(
    components: {
      cpu?: BuildComponentItem;
      gpu?: BuildComponentItem;
      ram?: BuildComponentItem;
      storage?: BuildComponentItem;
      motherboard?: BuildComponentItem;
    },
    targets: WorkloadTarget[],
    _display?: MachineDisplayDetailed
  ): WorkloadAuditReport[] {
    const { cpu, gpu, ram, storage } = components;
    const positive = (value: unknown): number | null => {
      const parsed = typeof value === 'number' ? value : Number(value);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    };
    const fromSpec = (item: BuildComponentItem | undefined, keys: string[], pattern: RegExp): number | null => {
      if (!item) return null;
      for (const key of keys) {
        const value = positive(item.specifications?.[key]);
        if (value !== null) return value;
      }
      return positive(item.specsSummary.match(pattern)?.[1]);
    };
    const cpuCores = fromSpec(cpu, ['cores'], /(\d+)\s*Cores/i);
    const ramGb = fromSpec(ram, ['capacityGb', 'sizeGb'], /(\d+)\s*GB/i);
    const gpuVramGb = fromSpec(gpu, ['vramGb'], /(\d+)\s*GB/i);
    const storageInterface = storage ? String(storage.specifications?.interface || storage.specsSummary) : '';
    const isNvme = /NVMe/i.test(storageInterface);
    const isSataSsd = /SATA/i.test(storageInterface) && /SSD/i.test(storageInterface);
    const storageKnown = Boolean(storage) && (isNvme || isSataSsd || /HDD|SSD|SATA|NVMe/i.test(storageInterface));
    const cpuHasExplicitIgpu = cpu?.specifications?.hasIGPU === true;

    return targets.map(target => {
      const storageRequired = target.storageTypeRequired;
      const storagePass = storageRequired === 'NVMe M.2' ? isNvme : (isNvme || isSataSsd);
      const specChecks: WorkloadAuditReport['specChecks'] = [
        {
          name: 'Núcleos CPU (referencia)', required: `${target.minimumCpuCores} núcleos declarados`,
          present: cpuCores !== null ? `${cpuCores} núcleos (${cpu?.model})` : cpu ? 'Cores UNKNOWN' : 'CPU no seleccionada',
          status: cpuCores === null ? 'UNKNOWN' : cpuCores >= target.minimumCpuCores ? 'PASS' : 'BELOW_REFERENCE',
          passed: cpuCores === null ? null : cpuCores >= target.minimumCpuCores,
        },
        {
          name: 'Capacidad RAM', required: `${target.minimumRamGb} GB de referencia`,
          present: ramGb !== null ? `${ramGb} GB` : ram ? 'Capacidad UNKNOWN' : 'RAM no seleccionada',
          status: ramGb === null ? 'UNKNOWN' : ramGb >= target.minimumRamGb ? 'PASS' : 'BELOW_REFERENCE',
          passed: ramGb === null ? null : ramGb >= target.minimumRamGb,
        },
        ...(target.minimumVramGb !== null ? [{
          name: 'VRAM dedicada', required: `${target.minimumVramGb} GB de referencia`,
          present: gpuVramGb !== null ? `${gpuVramGb} GB declarados` : !gpu && cpuHasExplicitIgpu ? 'iGPU declarada: memoria compartida/asignación UNKNOWN' : gpu ? 'VRAM dedicada UNKNOWN' : 'GPU/iGPU y memoria UNKNOWN',
          status: (gpuVramGb === null ? 'UNKNOWN' : gpuVramGb >= target.minimumVramGb! ? 'PASS' : 'BELOW_REFERENCE') as ReferenceCheckStatus,
          passed: gpuVramGb === null ? null : gpuVramGb >= target.minimumVramGb!,
        }] : []),
        {
          name: 'Interfaz almacenamiento', required: storageRequired,
          present: !storage ? 'Storage no seleccionado' : storageKnown ? storageInterface : 'Interfaz UNKNOWN',
          status: !storageKnown ? 'UNKNOWN' : storagePass ? 'PASS' : 'BELOW_REFERENCE',
          passed: !storageKnown ? null : storagePass,
        },
      ];
      if (target.requiresHardwareEncoder) {
        const declaredEncoder = [gpu?.specifications?.hardwareEncoder, cpu?.specifications?.hardwareEncoder]
          .find(value => typeof value === 'string' && value.trim() && !/UNKNOWN/i.test(value)) as string | undefined;
        specChecks.push({
          name: 'Encoder hardware declarado', required: 'QSV, NVENC o AMF explícito',
          present: declaredEncoder || 'Encoder/codec soportado UNKNOWN (nombre de GPU no basta)',
          status: declaredEncoder ? 'PASS' : 'UNKNOWN', passed: declaredEncoder ? true : null,
        });
      }
      const known = specChecks.filter(check => check.status !== 'UNKNOWN').length;
      const below = specChecks.filter(check => check.status === 'BELOW_REFERENCE');
      const allKnown = known === specChecks.length;
      const suitabilityStatus: WorkloadAuditReport['suitabilityStatus'] = below.length > 0
        ? 'BELOW_DECLARED_REFERENCES' : allKnown ? 'MEETS_DECLARED_REFERENCES' : 'UNKNOWN';
      const missingNames = specChecks.filter(check => check.status === 'UNKNOWN').map(check => check.name);
      return {
        target,
        suitabilityStatus,
        referenceCoveragePct: Math.round((known / specChecks.length) * 100),
        performanceEstimateTier: 'UNKNOWN',
        performanceEstimateLabel: target.targetFps === null
          ? `Rendimiento UNKNOWN · benchmark de aplicación/proyecto requerido (${target.name}); medir tiempos, colas, estabilidad y calidad según corresponda`
          : `Rendimiento UNKNOWN · benchmark requerido a ${target.targetResolution}, ${target.qualityPreset}, objetivo ${target.targetFps} FPS`,
        technicalJustification: below.length > 0
          ? `${below.map(check => check.name).join(', ')} está(n) por debajo de referencias editoriales declaradas. Señal de capacidad/idoneidad, NO predicción de FPS, 1% low ni tiempo de render.`
          : allKnown
            ? `Coincide con ${known}/${specChecks.length} referencias declaradas. No existe un “índice GPU /100” universal ni ${target.targetFps === null ? 'tiempo/fluidez de aplicación' : `garantía de ${target.targetFps} FPS`}: validar escena, versión, ajustes, drivers, cooling y percentiles con benchmark.`
            : `Cobertura de referencias ${known}/${specChecks.length}; faltan ${missingNames.join(', ')}. Los datos ausentes no cuentan como 0 ni como fallo físico. FPS/frametimes permanecen UNKNOWN.`,
        specChecks,
      };
    });
  }

  /**
   * Generates complete Categorized System Evaluation separating:
   * PHYSICAL, ELECTRICAL, FIRMWARE, WORKLOAD SUITABILITY
   */
  static categorizeSystemEvaluation(
    compatibility: CompatibilityReport,
    workloadReports: WorkloadAuditReport[],
    components: { cpu?: BuildComponentItem; gpu?: BuildComponentItem; motherboard?: BuildComponentItem; psu?: BuildComponentItem }
  ): CategorizedSystemEvaluation {
    const aggregate = (checks: CompatibilityReport['checks']): 'COMPATIBLE' | 'INCOMPATIBLE' | 'WARNING' | 'UNKNOWN' => {
      if (checks.some(check => check.status === 'INCOMPATIBLE')) return 'INCOMPATIBLE';
      if (checks.some(check => check.status === 'WARNING')) return 'WARNING';
      if (checks.length === 0 || checks.some(check => check.status === 'UNKNOWN' || check.status === 'COMPATIBLE_AFTER_BIOS_UPDATE')) return 'UNKNOWN';
      return 'COMPATIBLE';
    };
    const physicalChecks = compatibility.checks.filter(check =>
      ['chk-socket', 'chk-socket-unknown', 'chk-ram-gen', 'chk-ram-unknown', 'chk-ff-mb-case', 'chk-gpu-clearance', 'chk-cooler-clearance', 'chk-cooling-mount', 'chk-gpu-pcie-slot', 'chk-storage-interface'].includes(check.id)
    );
    const physicalStatus = aggregate(physicalChecks);
    const electricalChecks = compatibility.checks.filter(check => check.id.includes('psu') || check.id.includes('pwr'));
    const electricalStatus = aggregate(electricalChecks);
    const firmwareChecks = compatibility.checks.filter(check => check.id.includes('bios'));
    const firmwareStatus = firmwareChecks.some(check => check.status === 'INCOMPATIBLE') ? 'UNKNOWN'
      : firmwareChecks.some(check => check.status === 'WARNING') ? 'WARNING'
      : firmwareChecks.length === 0 || firmwareChecks.some(check => check.status === 'UNKNOWN') ? 'UNKNOWN'
      : firmwareChecks.some(check => check.status === 'COMPATIBLE_AFTER_BIOS_UPDATE') ? 'COMPATIBLE_AFTER_BIOS_UPDATE'
      : 'COMPATIBLE';
    const psuWattageW = components.psu
      ? Number(components.psu.specifications?.wattageW || components.psu.specsSummary.match(/(\d+)\s*W/i)?.[1]) || null
      : null;
    const overallStatus: CategorizedSystemEvaluation['workloadSuitability']['overallStatus'] = workloadReports.length === 0
      ? 'UNKNOWN'
      : workloadReports.some(report => report.suitabilityStatus === 'BELOW_DECLARED_REFERENCES') ? 'BELOW_DECLARED_REFERENCES'
      : workloadReports.every(report => report.suitabilityStatus === 'MEETS_DECLARED_REFERENCES') ? 'MEETS_DECLARED_REFERENCES'
      : 'UNKNOWN';

    return {
      physicalCompatibility: {
        status: physicalStatus,
        summary: physicalStatus === 'COMPATIBLE'
          ? 'Las relaciones mecánicas/de interfaz evaluadas declaran compatibilidad; no incluye montaje real ni relaciones ausentes.'
          : physicalStatus === 'INCOMPATIBLE' ? 'Existe al menos un conflicto físico/de interfaz explícito.'
          : physicalStatus === 'WARNING' ? 'Hay advertencias de interfaz o montaje que requieren validación.'
          : 'Una o más relaciones físicas carecen de datos explícitos: UNKNOWN, no compatibilidad presumida.',
        details: physicalChecks.map(check => check.detail),
      },
      electricalCompatibility: {
        status: electricalStatus,
        totalPowerW: compatibility.totalPowerDrawW,
        psuWattageW,
        headroomW: compatibility.psuMarginW,
        summary: electricalStatus === 'WARNING'
          ? `La suma nominal o los conectores requieren atención. ${compatibility.powerBudgetNoteEs}`
          : `Suficiencia eléctrica UNKNOWN. ${compatibility.powerBudgetNoteEs}`,
      },
      firmwareCompatibility: {
        status: firmwareStatus,
        biosAdvisories: firmwareChecks.map(check => check.detail),
        summary: firmwareStatus === 'COMPATIBLE_AFTER_BIOS_UPDATE'
          ? 'Existe evidencia explícita de actualización requerida.'
          : firmwareStatus === 'WARNING' ? 'Hay advisories de firmware/microcódigo a verificar.'
          : firmwareStatus === 'UNKNOWN' ? 'CPU Support List, stepping y BIOS instalada no acreditados: UNKNOWN.'
          : 'Compatibilidad de firmware explícitamente documentada para esta combinación.',
      },
      workloadSuitability: { overallStatus, workloadReports },
    };
  }

}
