import type { Tomo01BlockId } from '../types';

export interface Tomo01BlockDefinition {
  id: Tomo01BlockId;
  title: string;
  shortTitle: string;
  chapter?: string;
  outcome: string;
  coverage: string[];
}

export const TOMO01_BLOCKS: Tomo01BlockDefinition[] = [
  { id: '00', title: 'Apertura · Método y soberanía', shortTitle: 'Apertura & método', outcome: 'Formular un síntoma medible y congelar una condición A sin alterar el equipo.', coverage: ['síntoma', 'baseline', 'bitácora', 'privacidad', 'rutas por plataforma'] },
  { id: '01', title: 'Bloque 01 · Fundamentos e identidad', shortTitle: '01 · Fundamentos', chapter: '01–02', outcome: 'Explicar cómo ejecuta y transporta datos una PC y leer especificaciones sin mezclar unidades ni capas.', coverage: ['binario', 'bits y bytes', 'SI e IEC', 'arquitectura y flujo', 'hardware firmware drivers software', 'especificaciones'] },
  { id: '02', title: 'Bloque 02 · CPU y ejecución', shortTitle: '02 · CPU', chapter: '03', outcome: 'Relacionar pipeline, IPC, topología de hilos y límites sostenidos con un cuello de CPU observable.', coverage: ['ALU registros pipeline', 'núcleos hilos SMT', 'P-core E-core Thread Director', 'AMD CCX CCD CPPC', 'base boost sostenido', 'IPC ISA caché', 'throttling y CPU-bound'] },
  { id: '03', title: 'Bloque 03 · Memoria RAM', shortTitle: '03 · RAM', chapter: '04', outcome: 'Configurar y auditar memoria por generación, canales, ranks, timings, perfil y estabilidad, incluida iGPU.', coverage: ['DDR generaciones', 'MT/s CAS timings', 'canales ranks bancos', 'XMP EXPO JEDEC', 'UMA iGPU', 'errores e inestabilidad'] },
  { id: '04', title: 'Bloque 04 · GPU y pipeline gráfico', shortTitle: '04 · GPU', chapter: '05', outcome: 'Seguir un fotograma por la GPU y separar capacidad, ancho de banda, enlace, API, escalado y generación de cuadros.', coverage: ['iGPU dGPU arquitectura', 'VRAM compartida bus ancho de banda', 'PCIe', 'raster shaders', 'resolución escalado', 'DX Vulkan drivers', 'upscaling frame generation'] },
  { id: '05', title: 'Bloque 05 · Motherboard y firmware', shortTitle: '05 · Motherboard', chapter: '06', outcome: 'Validar compatibilidad y distribución de recursos con el manual y la revisión exacta de placa.', coverage: ['socket chipset VRM', 'UEFI POST', 'PCIe lanes bifurcación', 'M.2 SATA USB', 'red audio conectores', 'manual QVL'] },
  { id: '06', title: 'Bloque 06 · Almacenamiento', shortTitle: '06 · Almacenamiento', chapter: '07', outcome: 'Elegir y diagnosticar almacenamiento por patrón de I/O, régimen, salud y sistema de archivos.', coverage: ['HDD SATA NVMe', 'NAND controlador FTL caché', 'secuencial aleatorio', 'IOPS latencia colas', 'SMART TBW TRIM', 'temperatura sostenido', 'GPT NTFS espacio'] },
  { id: '07', title: 'Bloque 07 · Energía y refrigeración', shortTitle: '07 · Energía & calor', chapter: '08', outcome: 'Separar consumo nominal, potencia real, límites eléctricos y resistencia térmica en distintos formatos.', coverage: ['PSU eficiencia voltajes regulación', 'consumo nominal real', 'VRM límites', 'heatpipes fans presión', 'sensores', 'throttling térmico eléctrico', 'notebook Mini PC'] },
  { id: '08', title: 'Bloque 08 · Windows en profundidad', shortTitle: '08 · Windows', chapter: '09', outcome: 'Diagnosticar Windows con contadores, eventos y cambios reversibles sin confundir listas con carga.', coverage: ['kernel procesos hilos servicios', 'memoria virtual commit', 'drivers dispositivos', 'boot autoinicio', 'Task Manager Resource Monitor', 'Registro eventos WHEA', 'planificador prioridades', 'SysMain DWM Update', 'PowerShell'] },
  { id: '09', title: 'Bloque 09 · Gaming y metrología de frames', shortTitle: '09 · Gaming', chapter: '10', outcome: 'Medir fluidez, latencia y estabilidad con definiciones explícitas y benchmarks reproducibles.', coverage: ['FPS promedio mínimo máximo', 'frametime', '1% 0.1% lows percentiles', 'input present latency', 'V-Sync VRR tearing', 'CPU GPU bound', 'stutter shaders', 'benchmark reproducible sostenido'] },
  { id: '10', title: 'Bloque 10 · Diagnóstico y optimización', shortTitle: '10 · Diagnóstico', chapter: '11', outcome: 'Aislar anomalías y optimizar sólo donde existe evidencia, retorno seguro y beneficio práctico.', coverage: ['identificación anomalías', 'procesos drivers conflictos', 'servicios tareas', 'RAM disco temperaturas frecuencias', 'bajos recursos', 'reversión', 'cuándo no optimizar'] },
  { id: '11', title: 'Bloque 11 · Método y proyecto integrador', shortTitle: '11 · Método & síntesis', chapter: '12', outcome: 'Diseñar, ejecutar, auditar y comunicar una conclusión reproducible con alcance limitado.', coverage: ['hipótesis falsable', 'secuencia cruzada', 'dispersión efecto práctico', 'replicación', 'clasificación evidencia', 'proyecto integrador'] },
  { id: '90', title: 'Aparato crítico · Índices, fuentes y licencias', shortTitle: 'Fuentes & cierre', outcome: 'Auditar cada afirmación, herramienta, fotografía y comando desde un aparato crítico navegable.', coverage: ['índice de comandos', 'fuentes primarias', 'licencias', 'glosario remisiones', 'colofón'] },
];

export interface Tomo01CurriculumEntry {
  id: string;
  blockId: Tomo01BlockId;
  legacyPage?: number;
  expansion?: boolean;
  labId?: string;
  labPart?: 'A' | 'B';
  generated?: 'index' | 'lab-index' | 'sources' | 'credits';
  part?: number;
  sourceIds?: string[];
}

const legacy = (legacyPage: number, id: string, blockId: Tomo01BlockId, sourceIds?: string[]): Tomo01CurriculumEntry => ({ legacyPage, id, blockId, sourceIds });
const expansion = (id: string, blockId: Tomo01BlockId, sourceIds: string[] = []): Tomo01CurriculumEntry => ({ id, blockId, expansion: true, sourceIds });
const lab = (labId: string, labPart: 'A' | 'B', blockId: Tomo01BlockId, legacyPage?: number): Tomo01CurriculumEntry => ({ id: `${labId.toLowerCase()}-${labPart.toLowerCase()}`, blockId, labId, labPart, ...(legacyPage ? { legacyPage } : {}) });
const generated = (id: string, blockId: Tomo01BlockId, kind: NonNullable<Tomo01CurriculumEntry['generated']>, part?: number, legacyPage?: number): Tomo01CurriculumEntry => ({ id, blockId, generated: kind, ...(part ? { part } : {}), ...(legacyPage ? { legacyPage } : {}) });

/**
 * Única secuencia física del tomo. El array es deliberadamente explícito:
 * cada página responde a una necesidad curricular y cada folio legacy aparece una vez.
 */
export const TOMO01_LEGACY_CURRICULUM: Tomo01CurriculumEntry[] = [
  legacy(1, 't01-cover', '00'),
  legacy(2, 't01-manifesto', '00', ['BIPM-SI', 'NIST-BINARY']),
  legacy(3, 't01-reading-pact', '00', ['NIST-EDA']),
  generated('t01-index-1', '00', 'index', 1, 7),
  generated('t01-index-2', '00', 'index', 2),
  expansion('t01-learning-routes', '00', ['MS-WIN11-REQ', 'NIST-EDA']),
  legacy(4, 't01-method', '00', ['NIST-EDA']),
  lab('EVO-L01', 'A', '00', 5),
  lab('EVO-L01', 'B', '00'),
  legacy(6, 't01-notebook-sovereignty', '00'),

  legacy(10, 't01-b01-opening', '01', ['DMTF-SMBIOS', 'NIST-BINARY']),
  expansion('t01-b01-binary-logic', '01', ['INTEL-SDM', 'BIPM-SI']),
  expansion('t01-b01-units', '01', ['BIPM-SI', 'NIST-BINARY']),
  expansion('t01-b01-layers', '01', ['UEFI-SPEC', 'DMTF-SMBIOS', 'MS-DRIVERS']),
  legacy(8, 't01-b01-topology', '01', ['PCIE-SIG', 'UEFI-SPEC', 'AMD-AM5']),
  legacy(15, 't01-b01-data-opening', '01', ['MS-WDDM-GPUVA', 'NVME-BASE']),
  legacy(16, 't01-b01-latency-bandwidth', '01', ['PCIE-SIG', 'JEDEC-DDR5-ARCH', 'NVME-BASE']),
  legacy(11, 't01-b01-specifications', '01', ['JEDEC-DDR5-ARCH', 'NVME-SMART', 'CLEAR-80PLUS']),
  legacy(14, 't01-b01-identity-sheet', '01', ['MS-CIM-COLLECT', 'DMTF-SMBIOS']),
  lab('EVO-L02', 'A', '01', 12),
  lab('EVO-L02', 'B', '01'),

  expansion('t01-b02-opening', '02', ['INTEL-SDM', 'AMD-DEV-GUIDES']),
  expansion('t01-b02-cpu-pipeline', '02', ['INTEL-SDM', 'AMD-DEV-GUIDES']),
  expansion('t01-b02-cache-ipc', '02', ['INTEL-SDM', 'AMD-DEV-GUIDES']),
  expansion('t01-b02-smt-hybrid', '02', ['INTEL-HYBRID', 'AMD-DEV-GUIDES', 'MS-SCHEDULER']),
  expansion('t01-b02-frequency-power', '02', ['INTEL-POWER', 'AMD-AM5']),
  expansion('t01-b02-bottleneck', '02', ['PRESENTMON', 'MS-WMI-CPU']),
  lab('EVO-M02', 'A', '02', 13),
  lab('EVO-M02', 'B', '02'),
  lab('EVO-L10', 'A', '02'),
  lab('EVO-L10', 'B', '02'),

  expansion('t01-b03-opening', '03', ['JEDEC-DDR5', 'JEDEC-DDR5-ARCH']),
  expansion('t01-b03-generations', '03', ['JEDEC-DDR5', 'JEDEC-DDR5-ARCH']),
  expansion('t01-b03-timings', '03', ['JEDEC-DDR5', 'INTEL-XMP']),
  expansion('t01-b03-channels-ranks', '03', ['JEDEC-DDR5-ARCH', 'MS-WMI-RAM']),
  expansion('t01-b03-profiles-stability', '03', ['INTEL-XMP', 'AMD-EXPO', 'MS-WHEA']),
  expansion('t01-b03-igpu-uma', '03', ['MS-WDDM-GPUVA', 'JEDEC-DDR5-ARCH']),
  lab('EVO-M01', 'A', '03', 9),
  lab('EVO-M01', 'B', '03'),
  lab('EVO-L11', 'A', '03'),
  lab('EVO-L11', 'B', '03'),

  expansion('t01-b04-opening', '04', ['MS-WDDM-GPUVA', 'MS-DX12']),
  expansion('t01-b04-architecture', '04', ['MS-DX12', 'KHRONOS-VULKAN']),
  expansion('t01-b04-pipeline', '04', ['MS-DX12', 'KHRONOS-VULKAN']),
  expansion('t01-b04-vram-bandwidth', '04', ['MS-WDDM-GPUVA', 'MS-DX12']),
  expansion('t01-b04-pcie-resbar', '04', ['PCIE-SIG', 'MS-WDDM-GPUVA']),
  lab('EVO-M03', 'A', '04', 17),
  lab('EVO-M03', 'B', '04'),
  expansion('t01-b04-apis-drivers', '04', ['MS-DX12', 'KHRONOS-VULKAN', 'MS-DRIVERS']),
  expansion('t01-b04-scaling-framegen', '04', ['NVIDIA-DLSS', 'AMD-FSR', 'INTEL-XESS']),
  lab('EVO-L12', 'A', '04'),
  lab('EVO-L12', 'B', '04'),

  expansion('t01-b05-opening', '05', ['UEFI-SPEC', 'PCIE-SIG']),
  expansion('t01-b05-vrm-anatomy', '05', ['INTEL-ATX', 'AMD-AM5']),
  expansion('t01-b05-uefi-post', '05', ['UEFI-SPEC', 'DMTF-SMBIOS']),
  expansion('t01-b05-lanes', '05', ['PCIE-SIG', 'NVME-BASE']),
  expansion('t01-b05-io-connectors', '05', ['USB-IF', 'NVME-BASE', 'INTEL-ATX']),
  expansion('t01-b05-manual-compatibility', '05', ['AMD-AM5', 'DMTF-SMBIOS']),
  lab('EVO-L13', 'A', '05'),
  lab('EVO-L13', 'B', '05'),

  expansion('t01-b06-opening', '06', ['NVME-BASE', 'SNIA-PTS']),
  expansion('t01-b06-media-interfaces', '06', ['NVME-BASE', 'MS-STORAGE-PHYSICAL']),
  expansion('t01-b06-nand-controller', '06', ['NVME-BASE', 'SNIA-PTS']),
  expansion('t01-b06-iops-latency-qd', '06', ['SNIA-PTS', 'MS-DISKSPD']),
  expansion('t01-b06-smart-trim-endurance', '06', ['NVME-SMART', 'MS-STORAGE-PHYSICAL']),
  expansion('t01-b06-partitions-filesystems', '06', ['UEFI-SPEC', 'BIPM-SI', 'NIST-BINARY']),
  lab('EVO-L14', 'A', '06'),
  lab('EVO-L14', 'B', '06'),

  legacy(21, 't01-b07-opening', '07', ['INTEL-POWER', 'AMD-AM5']),
  expansion('t01-b07-psu-fundamentals', '07', ['INTEL-ATX', 'CLEAR-80PLUS']),
  expansion('t01-b07-power-measurement-vrm', '07', ['INTEL-POWER', 'INTEL-ATX', 'MS-POWER']),
  legacy(22, 't01-b07-sustained-walls', '07', ['INTEL-POWER', 'AMD-AM5']),
  expansion('t01-b07-cooling-physics-sensors', '07', ['INTEL-POWER', 'AMD-AM5']),
  expansion('t01-b07-airflow-mobile', '07', ['INTEL-ATX', 'AMD-AM5']),
  lab('EVO-M05', 'A', '07', 23),
  lab('EVO-M05', 'B', '07'),
  lab('EVO-M08', 'A', '07', 44),
  lab('EVO-M08', 'B', '07'),
  lab('EVO-L15', 'A', '07'),
  lab('EVO-L15', 'B', '07'),

  legacy(24, 't01-b08-opening', '08', ['MS-KERNEL', 'MS-DPC']),
  expansion('t01-b08-architecture', '08', ['MS-KERNEL', 'MS-SERVICES', 'MS-DX12']),
  expansion('t01-b08-virtual-memory', '08', ['MS-MEMORY', 'MS-PAGEFILE']),
  expansion('t01-b08-drivers-registry-events', '08', ['MS-DRIVERS', 'MS-REGISTRY', 'MS-EVENTS', 'MS-WHEA']),
  expansion('t01-b08-scheduler-priorities', '08', ['MS-SCHEDULER', 'INTEL-HYBRID', 'MS-POWER']),
  legacy(28, 't01-b08-boot-phases', '08', ['UEFI-SPEC', 'MS-WPR', 'MS-EVENTS']),
  lab('EVO-L05', 'A', '08', 27),
  lab('EVO-L05', 'B', '08'),
  lab('EVO-L06', 'A', '08', 29),
  lab('EVO-L06', 'B', '08'),
  legacy(30, 't01-b08-processes', '08', ['MS-KERNEL', 'MS-SERVICES']),
  legacy(31, 't01-b08-background', '08', ['MS-TASKS', 'MS-SERVICES']),
  legacy(32, 't01-b08-services', '08', ['MS-SERVICES']),
  lab('EVO-L04', 'A', '08', 25),
  lab('EVO-L04', 'B', '08'),
  lab('EVO-L07', 'A', '08', 33),
  lab('EVO-L07', 'B', '08'),
  legacy(34, 't01-b08-tasks', '08', ['MS-TASKS']),
  legacy(35, 't01-b08-temp-space', '08', ['MS-STORAGE-PHYSICAL']),
  legacy(36, 't01-b08-winsxs-update', '08', ['MS-DISM', 'MS-UPDATE']),
  expansion('t01-b08-toolbox', '08', ['MS-COUNTER', 'MS-WPR', 'MS-AUTORUNS', 'MS-DISKSPD']),
  legacy(37, 't01-b08-microtweaks', '08', ['MS-REGISTRY', 'MS-POWER']),
  lab('EVO-M06', 'A', '08', 26),
  lab('EVO-M06', 'B', '08'),
  lab('EVO-L08', 'A', '08', 38),
  lab('EVO-L08', 'B', '08'),
  lab('EVO-L16', 'A', '08'),
  lab('EVO-L16', 'B', '08'),

  legacy(18, 't01-b09-opening', '09', ['PRESENTMON', 'NIST-EDA']),
  expansion('t01-b09-metrics-percentiles', '09', ['PRESENTMON', 'NIST-EDA']),
  expansion('t01-b09-latency-chain', '09', ['PRESENTMON', 'NVIDIA-REFLEX', 'MS-DXGI-VRR']),
  expansion('t01-b09-benchmark-design', '09', ['PRESENTMON', 'NIST-EDA']),
  lab('EVO-L03', 'A', '09', 19),
  lab('EVO-L03', 'B', '09'),
  lab('EVO-M04', 'A', '09', 20),
  lab('EVO-M04', 'B', '09'),
  lab('EVO-L17', 'A', '09'),
  lab('EVO-L17', 'B', '09'),

  legacy(39, 't01-b10-opening', '10', ['MS-EVENTS', 'NIST-EDA']),
  legacy(40, 't01-b10-diagnostic-tree', '10', ['MS-EVENTS', 'MS-WHEA', 'MS-WPR']),
  expansion('t01-b10-symptom-matrix', '10', ['MS-WHEA', 'NVME-SMART', 'MS-DRIVERS']),
  expansion('t01-b10-optimization-playbooks', '10', ['MS-PAGEFILE', 'MS-SERVICES', 'MS-POWER']),
  lab('EVO-M07', 'A', '10', 41),
  lab('EVO-M07', 'B', '10'),
  lab('EVO-L18', 'A', '10'),
  lab('EVO-L18', 'B', '10'),

  legacy(42, 't01-b11-opening', '11', ['NIST-EDA']),
  expansion('t01-b11-experimental-statistics', '11', ['NIST-EDA', 'NIST-HANDBOOK']),
  lab('EVO-L09', 'A', '11', 43),
  lab('EVO-L09', 'B', '11'),
  expansion('t01-b11-capstone', '11', ['NIST-EDA']),
  expansion('t01-b11-glossary-1', '11', ['BIPM-SI', 'NIST-BINARY']),
  expansion('t01-b11-glossary-2', '11', ['BIPM-SI', 'NIST-BINARY']),

  generated('t01-lab-command-index', '90', 'lab-index'),
  generated('t01-sources-1', '90', 'sources', 1, 45),
  generated('t01-sources-2', '90', 'sources', 2),
  generated('t01-sources-3', '90', 'sources', 3),
  generated('t01-sources-4', '90', 'sources', 4),
  generated('t01-credits-licenses', '90', 'credits'),
  legacy(46, 't01-back-cover', '90'),
];

export const TOMO01_PAGE_COUNT = TOMO01_LEGACY_CURRICULUM.length;
export const TOMO01_PAGE_BY_ID = new Map(TOMO01_LEGACY_CURRICULUM.map((entry, index) => [entry.id, index + 1]));
export const TOMO01_BLOCK_BY_ID = new Map(TOMO01_BLOCKS.map((block) => [block.id, block]));
export const TOMO01_LAB_PAGES = Object.fromEntries(
  TOMO01_LEGACY_CURRICULUM.filter((entry) => entry.labId).reduce((map, entry, _index) => {
    const page = TOMO01_PAGE_BY_ID.get(entry.id)!;
    const record = map.get(entry.labId!) || {};
    record[entry.labPart!] = page;
    map.set(entry.labId!, record);
    return map;
  }, new Map<string, Partial<Record<'A' | 'B', number>>>()),
) as Record<string, Record<'A' | 'B', number>>;

/** Folios de la edición 1.0 → página física equivalente de la edición integral. */
export const TOMO01_LEGACY_PAGE_MAP: Record<number, number> = Object.fromEntries(
  TOMO01_LEGACY_CURRICULUM.filter((entry) => entry.legacyPage).map((entry) => [entry.legacyPage!, TOMO01_PAGE_BY_ID.get(entry.id)!]),
);

export const TOMO01_INDEX_PAGE = TOMO01_PAGE_BY_ID.get('t01-index-1')!;
export const TOMO01_SOURCES_PAGE = TOMO01_PAGE_BY_ID.get('t01-sources-1')!;
export const TOMO01_BACK_COVER_PAGE = TOMO01_PAGE_COUNT;

export function resolveTomo01PageReference(reference: string | number): number | null {
  if (typeof reference === 'number') return reference >= 1 && reference <= TOMO01_PAGE_COUNT ? reference : null;
  return TOMO01_PAGE_BY_ID.get(reference) ?? null;
}

export interface Tomo01LocationResolution {
  page: number;
  editorialId: string;
  source: 'canonical' | 'legacy-query' | 'physical-query' | 'legacy-hash' | 'fallback' | 'invalid-canonical';
  legacyPage?: number;
  invalidId?: string;
}

/** Canonical `p` wins exclusively; legacy folios are consulted only when `p` is absent. */
export function resolveTomo01Location(search: string, hash: string, fallback = 1): Tomo01LocationResolution {
  const safeFallback = Math.max(1, Math.min(TOMO01_PAGE_COUNT, Math.trunc(fallback) || 1));
  const idFor = (page: number) => TOMO01_LEGACY_CURRICULUM[page - 1].id;
  const params = new URLSearchParams(search);
  if (params.has('p')) {
    const requested = (params.get('p') || '').trim();
    const canonical = TOMO01_PAGE_BY_ID.get(requested);
    if (canonical) return { page: canonical, editorialId: requested, source: 'canonical' };
    return { page: safeFallback, editorialId: idFor(safeFallback), source: 'invalid-canonical', invalidId: requested };
  }
  const rawQuery = params.get('page');
  if (rawQuery !== null && /^\d{1,3}$/.test(rawQuery)) {
    const requested = Number(rawQuery);
    if (requested >= 1 && requested <= 46) {
      const page = TOMO01_LEGACY_PAGE_MAP[requested];
      return { page, editorialId: idFor(page), source: 'legacy-query', legacyPage: requested };
    }
    if (requested >= 47 && requested <= TOMO01_PAGE_COUNT) return { page: requested, editorialId: idFor(requested), source: 'physical-query' };
  }
  const match = hash.match(/magazine-page-(\d{1,3})(?:\b|$)/);
  if (match) {
    const requested = Number(match[1]);
    if (requested >= 1 && requested <= 46) {
      const page = TOMO01_LEGACY_PAGE_MAP[requested];
      return { page, editorialId: idFor(page), source: 'legacy-hash', legacyPage: requested };
    }
    if (requested >= 47 && requested <= TOMO01_PAGE_COUNT) return { page: requested, editorialId: idFor(requested), source: 'legacy-hash' };
  }
  return { page: safeFallback, editorialId: idFor(safeFallback), source: 'fallback' };
}
