import type { EvidenceKind } from '../types';

export interface PracticeDataset {
  id: string;
  labIds: string[];
  title: string;
  filename: string;
  mime: string;
  evidence: Extract<EvidenceKind, 'ESCENARIO ILUSTRATIVO'>;
  description: string;
  build: () => string;
}

const csv = (headers: string[], rows: Array<Array<string | number>>): string => `${headers.join(',')}\n${rows.map((row) => row.join(',')).join('\n')}\n`;

export function buildPracticeFramesCsv(): string {
  const rows: Array<Array<string | number>> = [];
  for (let i = 0; i < 1200; i += 1) {
    const base = [14.8, 15.1, 15.4, 15.0, 15.2][i % 5];
    const wave = (((i * 37) % 17) - 8) * 0.025;
    const mediumSpike = i % 197 === 96 ? 52 + (i % 4) * 5 : 0;
    const rareSpike = i % 521 === 250 ? 54 : 0;
    const value = Math.max(1, base + wave + mediumSpike + rareSpike);
    rows.push(['EVO-SYNTHETIC-V1', 0, i + 1, value.toFixed(3), 'ESCENARIO_ILUSTRATIVO']);
  }
  return csv(['Application', 'ProcessId', 'FrameId', 'msBetweenPresents', 'Origin'], rows);
}

const dpcRows = [
  ['2026-11-04T14:02:08.900-03:00', 118, 42, 'none'], ['2026-11-04T14:02:09.100-03:00', 126, 44, 'none'],
  ['2026-11-04T14:02:09.300-03:00', 121, 43, 'none'], ['2026-11-04T14:02:09.500-03:00', 132, 45, 'none'],
  ['2026-11-04T14:02:09.700-03:00', 129, 47, 'none'], ['2026-11-04T14:02:09.900-03:00', 135, 46, 'none'],
  ['2026-11-04T14:02:10.100-03:00', 141, 49, 'none'], ['2026-11-04T14:02:10.200-03:00', 1840, 310, 'driver-net-example.sys'],
  ['2026-11-04T14:02:10.220-03:00', 1620, 280, 'driver-net-example.sys'], ['2026-11-04T14:02:10.250-03:00', 220, 180, 'AUDIO_CRACKLE_REPORTED'],
  ['2026-11-04T14:02:10.400-03:00', 144, 52, 'none'], ['2026-11-04T14:02:10.600-03:00', 130, 46, 'none'],
  ['2026-11-04T14:02:12.100-03:00', 138, 48, 'none'], ['2026-11-04T14:02:12.300-03:00', 1720, 290, 'driver-net-example.sys'],
  ['2026-11-04T14:02:12.330-03:00', 1910, 320, 'driver-net-example.sys'], ['2026-11-04T14:02:12.360-03:00', 240, 175, 'AUDIO_CRACKLE_REPORTED'],
  ['2026-11-04T14:02:12.600-03:00', 125, 43, 'none'], ['2026-11-04T14:02:15.000-03:00', 980, 40, 'gpu-example.sys (sin glitch)'],
];

const memoryRows = Array.from({ length: 18 }, (_, i) => {
  const loaded = i >= 4 && i <= 13;
  const available = loaded ? Math.max(280, 3100 - (i - 3) * 310) : 2700 + (i % 3) * 80;
  const commit = loaded ? 18.2 + (i - 3) * 0.42 : 15.1 + (i % 2) * 0.1;
  const pageReads = loaded ? (i < 6 ? 20 : 210 + (i % 4) * 45) : (i === 2 ? 18 : 1);
  const diskMs = loaded ? (i < 6 ? 4 : 38 + (i % 4) * 12) : 2;
  const event = i === 8 ? 'Application-Hang-editor' : i === 14 ? 'editor-cerrado-datos-guardados' : 'none';
  return [`2026-11-05T09:10:${String(i).padStart(2, '0')}.000-03:00`, available, commit.toFixed(2), 24, pageReads, diskMs, event];
});

const thermalRows = [
  [0, 23, 41, 35, 0, 900, 0, 'none'], [2, 23, 55, 128, 0, 1200, 4900, 'none'],
  [4, 23, 68, 136, 148, 1450, 4880, 'none'], [6, 23, 74, 132, 150, 1600, 4550, 'EDC/current'],
  [8, 23, 79, 118, 142, 1750, 4520, 'EDC/current'], [15, 23, 84, 110, 138, 2050, 4480, 'EDC/current'],
  [30, 23, 88, 105, 132, 2300, 4420, 'EDC/current'], [60, 23.1, 90, 102, 130, 2500, 4380, 'EDC/current'],
  [120, 23.1, 91, 101, 129, 2550, 4370, 'EDC/current'], [300, 23.2, 91, 100, 128, 2550, 4360, 'EDC/current'],
  [600, 23.2, 90, 100, 128, 2520, 4365, 'EDC/current'], [660, 23.2, 73, 0, 0, 2100, 3200, 'load-stopped'],
];

export const TOMO01_PRACTICE_DATASETS: PracticeDataset[] = [
  {
    id: 'DS-FRAMES-V1', labIds: ['EVO-L17', 'EVO-L03'], title: '1.200 intervalos de frames deterministas', filename: 'evo-frames-practice-v1.csv', mime: 'text/csv;charset=utf-8', evidence: 'ESCENARIO ILUSTRATIVO',
    description: 'Serie sintética reproducible para recalcular FPS ventana, mediana, p99 nearest-rank y Low1 EVO. No pertenece a una GPU real.', build: buildPracticeFramesCsv,
  },
  {
    id: 'DS-DPC-V1', labIds: ['EVO-L04', 'EVO-M07'], title: 'Traza breve DPC con dos glitches marcados', filename: 'evo-dpc-case-v1.csv', mime: 'text/csv;charset=utf-8', evidence: 'ESCENARIO ILUSTRATIVO',
    description: 'Coincidencia temporal y un pico GPU sin glitch para practicar atribución prudente; nombres de módulos ficticios.', build: () => csv(['timestamp', 'dpcMaxUs', 'isrMaxUs', 'moduleOrEvent'], dpcRows),
  },
  {
    id: 'DS-MEMORY-V1', labIds: ['EVO-L16', 'EVO-L18'], title: 'Serie commit, Available y hard I/O', filename: 'evo-memory-case-v1.csv', mime: 'text/csv;charset=utf-8', evidence: 'ESCENARIO ILUSTRATIVO',
    description: 'Dieciocho segundos didácticos con carga, Application Hang y liberación reversible. No son contadores del lector.', build: () => csv(['timestamp', 'availableMiB', 'committedGiB', 'commitLimitGiB', 'pageReadsPerSec', 'diskLatencyMs', 'event'], memoryRows),
  },
  {
    id: 'DS-THERMAL-V1', labIds: ['EVO-L15', 'EVO-M05', 'EVO-M08'], title: 'Ventanas fría, transitoria y sostenida', filename: 'evo-thermal-case-v1.csv', mime: 'text/csv;charset=utf-8', evidence: 'ESCENARIO ILUSTRATIVO',
    description: 'Serie temporal sintética donde EDC/corriente antecede al máximo térmico. Para ordenar primera pared sin cargar hardware.', build: () => csv(['seconds', 'ambientC', 'packageC', 'packageW', 'currentA', 'fanRpm', 'effectiveClockMHz', 'flag'], thermalRows),
  },
];

export const TOMO01_DATASET_BY_LAB = new Map(TOMO01_PRACTICE_DATASETS.flatMap((dataset) => dataset.labIds.map((labId) => [labId, dataset] as const)));

/** Descarga local determinista; no ejecuta fórmulas ni incorpora datos del lector. */
export function downloadPracticeDataset(id: string): boolean {
  const dataset = TOMO01_PRACTICE_DATASETS.find((item) => item.id === id);
  if (!dataset || typeof document === 'undefined') return false;
  const blob = new Blob([dataset.build()], { type: dataset.mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = dataset.filename;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export const FRAMES_DATASET_POWERSHELL = `$rows = 0..1199 | ForEach-Object {
  $base = @(14.8,15.1,15.4,15.0,15.2)[$_ % 5]
  $wave = ((($_ * 37) % 17) - 8) * 0.025
  $spike = if ($_ % 197 -eq 96) { 52 + ($_ % 4) * 5 } else { 0 }
  $rare = if ($_ % 521 -eq 250) { 54 } else { 0 }
  [pscustomobject]@{ Application='EVO-SYNTHETIC-V1'; ProcessId=0; FrameId=$_+1
    msBetweenPresents=[math]::Round($base+$wave+$spike+$rare,3).ToString('0.000',[cultureinfo]::InvariantCulture)
    Origin='ESCENARIO_ILUSTRATIVO' }
}
$rows | Export-Csv -NoTypeInformation -Encoding UTF8 .\\evo-frames-practice-v1.csv`;
