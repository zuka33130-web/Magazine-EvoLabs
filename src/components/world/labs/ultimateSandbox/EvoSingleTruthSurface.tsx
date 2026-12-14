import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import JSZip from 'jszip';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts';
import {
  Flame,
  Search,
  X,
  Zap,
  Check,
  Download,
  FileText,
  Command,
  Cpu,
  Layers,
  Activity,
  Sliders,
  ShieldCheck,
  BookOpen,
  BarChart3,
  TrendingUp,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { EvoThermalHistoryModal } from './EvoThermalHistoryModal';
import { EvoDataCore } from '../../../../evoDataCore';
import { MachineAdapter } from '../../../evoLabCore/services/machineAdapter';
import { classifyEvoCaptureError } from '../../../evoLabCore/services/evoAgentClient';
import { hasAgentPhysicalIdentity } from '../../../../evoLab/physicalIdentity';
import {
  EVO_HARDWARE_PASSPORT_UPDATED_EVENT,
  loadPreferredHardwarePassport,
  sanitizeHardwarePassport,
  saveImportedHardwareRecord,
} from '../../../../services/hardwareRecordStorage';
import type { UserHardwarePassport } from '../../../../types';
import { hashReportPayload, sha256HexUtf8 } from '../../../../services/reportIntegrity';

// ============================================================================
// EPISTEMOLOGICAL CLASSIFICATION (EPISTEMIC PROVENANCE SYSTEM)
// ============================================================================
// Philosophy: "No se adivina, se mide."
// MEASURED:  Lectura directa de sensores/contadores físicos de hardware (WMI / ETW / PresentMon v2).
// ESTIMATED: Proyección analítica basada en modelos empíricos de silicio y cuellos de botella reales.
// SIMULATED: Simulación hipotética de componentes que NO están físicamente en la máquina (Sandbox cruzado).
// Epistemic Provenance tags
export type EpistemicProvenance = 'MEASURED' | 'ESTIMATED' | 'SIMULATED' | 'SYSTEM_REPORTED' | 'USER_ENTERED' | 'CALCULATED' | 'UNKNOWN';

export interface TelemetryMetric<T> {
  value: T;
  provenance: EpistemicProvenance;
  source: string;
  timestamp?: string;
  unit?: string;
  theoreticalGBps?: number | null;
}

// ============================================================================
// HARDWARE INGESTION CONTRACT & DATA ARCHITECTURE (WMI / ETW / PRESENTMON)
// ============================================================================
export interface StructuredSystemTelemetry {
  cpu: {
    model: string;
    cores: number | null;
    threads: number | null;
    pCores: number | null;
    eCores: number | null;
    baseClockGhz: number | null;
    boostClockGhz: number | null;
    tjMaxC: number | null;
    currentTempC: TelemetryMetric<number | null>;
    provenance: EpistemicProvenance;
  };
  memory: {
    totalGb: number | null;
    spdSpeedMts: number | null;          // Velocidad SPD Nominal (ej. 5600 MT/s)
    configuredSpeedMts: number | null;   // Velocidad Efectiva Configurada (ej. 5600 MT/s JEDEC/XMP)
    channels: number | null;             // Cantidad de canales físicos (ej. 2 = Dual Channel)
    busWidthBits: number | null;         // Ancho de bus total (ej. 64 / 128 bit)
    effectiveBandwidthGbps: TelemetryMetric<number | null>; // Medido empíricamente o computado formalmente
    moduleType: string;
    provenance: EpistemicProvenance;
  };
  gpu: {
    model: string;
    vramDedicatedGb: number | null;
    vramSharedGb: number | null;
    driverVersion: string;
    temperatureC: TelemetryMetric<number | null>;
    provenance: EpistemicProvenance;
  };
  kernel: {
    isrLatencyMs: TelemetryMetric<number | null>;     // Pico de interrupción ISR real
    dpcLatencyMs: TelemetryMetric<number | null>;     // Pico de ejecución DPC real
    culpritDriver: string;                     // Driver con mayor tiempo de atención (dxgkrnl, ntoskrnl, etc.)
    interruptRatePerSec: number | null;
    dpcRatePerSec: number | null;
    timerResolutionMs: number | null;                 // Sólo lectura real; las políticas simuladas no lo completan
    provenance: EpistemicProvenance;
  };
  overallProvenance: EpistemicProvenance;
  ingestedAt: string;
}

// Interfaz para compatibilidad con código existente
export interface SystemTelemetry {
  CPU: string;
  Cores: number | null;
  Threads: number | null;
  GPU: string;
  VRAM_GB: number | null;
  RAM_GB: number | null;
  RAM_Speed: number | null;           // Velocidad configurada reportada
  RAM_Spd_Speed?: number | null;      // Velocidad SPD nominal
  RAM_Channels?: number | null;
  provenance?: EpistemicProvenance;
}

export type Language = 'es' | 'en' | 'pt';
export type EvoLanguage = Language;
export type ActiveModule = 'truth' | 'dpc' | 'hardware' | 'remediation' | 'instructions' | 'sandbox';

export interface GameBenchmark {
  id: string;
  name: string;
  genre: string;
  maxFpsIGPU: number;
  low1PctIGPU: number;
  thermalLoad: 'low' | 'medium' | 'high';
  descEs: string;
  descEn: string;
  descPt: string;
  bottleneck?: string;
  verdictEs?: string;
  // Métricas empíricas sin multiplicadores estáticos
  empiricalBaseline: {
    avgFps: number;
    low1PctFps: number;
    tempC: number;
    bottleneckEs: string;
    bottleneckEn: string;
    bottleneckPt: string;
    provenance: EpistemicProvenance;
  };
  empiricalTweaked: {
    avgFps: number;
    low1PctFps: number;
    tempC: number;
    bottleneckEs: string;
    bottleneckEn: string;
    bottleneckPt: string;
    provenance: EpistemicProvenance;
  };
}

export interface HardwareComponentOption {
  id: string;
  name: string;
  category: 'cpu' | 'gpu' | 'ram' | 'cooling';
  multiplierFps: number;
  thermalDelta: number;
  powerDrawW: number;
  isPhysicalCurrentHardware?: boolean;
}

// ============================================================================
// FIXED REFERENCE SCENARIOS [ESTIMATED]
// Referencia declarativa: i3-1220P / Intel UHD / 16 GB DDR5-5600 Dual Channel.
// No son una captura del host ni un dataset crudo firmado. Las filas "tweaked" modelan
// políticas hipotéticas; no acreditan afinidad, timer, voltaje ni estabilidad aplicada.
// ============================================================================
export const INDIVIDUAL_GAMES: GameBenchmark[] = [
  {
    id: 'valorant',
    name: 'Valorant',
    genre: 'Tactical eSports',
    maxFpsIGPU: 160,
    low1PctIGPU: 75,
    thermalLoad: 'medium',
    descEs: 'Referencia en procesador multi-núcleo',
    descEn: 'Reference on multi-core CPU',
    descPt: 'Referência em processador multi-núcleo',
    bottleneck: 'CPU IPC / P-Cores',
    verdictEs: 'Optimizado en P-Cores',
    empiricalBaseline: {
      avgFps: 160,
      low1PctFps: 75,
      tempC: 68,
      bottleneckEs: 'Frecuencia mono-núcleo y contención en bus DDR5 de video',
      bottleneckEn: 'Single-core clock and DDR5 video bus contention',
      bottleneckPt: 'Frequência de núcleo único e contenção de barramento DDR5',
      provenance: 'ESTIMATED',
    },
    empiricalTweaked: {
      avgFps: 165,
      low1PctFps: 88,
      tempC: 66,
      bottleneckEs: 'Escenario que modela afinidad P-Core y solicitud de timer; 0.500 ms y estabilidad no verificados en el host',
      bottleneckEn: 'Scenario modeling P-Core affinity and timer request; 0.500 ms and stability not verified on the host',
      bottleneckPt: 'Cenário que modela afinidade P-Core e timer; 0.500 ms e estabilidade não verificados no host',
      provenance: 'ESTIMATED',
    },
  },
  {
    id: 'cs2',
    name: 'Counter-Strike 2',
    genre: 'Tactical FPS',
    maxFpsIGPU: 70,
    low1PctIGPU: 30,
    thermalLoad: 'high',
    descEs: 'Cuello de botella en iGPU / VRAM',
    descEn: 'iGPU / VRAM Bottleneck',
    descPt: 'Gargalo de iGPU / VRAM',
    bottleneck: 'iGPU / VRAM Compartida',
    verdictEs: 'Cuello de botella en iGPU / VRAM',
    empiricalBaseline: {
      avgFps: 70,
      low1PctFps: 30,
      tempC: 84,
      bottleneckEs: 'Cuello de botella térmico severo y saturación de ancho de banda iGPU',
      bottleneckEn: 'Severe thermal bottleneck and iGPU bandwidth saturation',
      bottleneckPt: 'Gargalo térmico severo e saturação de largura de banda iGPU',
      provenance: 'ESTIMATED',
    },
    empiricalTweaked: {
      avgFps: 72,
      low1PctFps: 36,
      tempC: 81,
      bottleneckEs: 'Hipótesis de menor contención de cola en la referencia UHD; frametimes del host no capturados',
      bottleneckEn: 'Hypothesis of lower queue contention on the UHD reference; host frametimes not captured',
      bottleneckPt: 'Hipótese de menor contenção de fila na referência UHD; frametimes do host não capturados',
      provenance: 'ESTIMATED',
    },
  },
  {
    id: 'fortnite',
    name: 'Fortnite',
    genre: 'Battle Royale',
    maxFpsIGPU: 120,
    low1PctIGPU: 55,
    thermalLoad: 'medium',
    descEs: 'Modo Rendimiento Activo',
    descEn: 'Performance Mode Active',
    descPt: 'Modo Desempenho Ativo',
    bottleneck: 'Ancho de Banda DDR5',
    verdictEs: 'Modo Rendimiento Activo',
    empiricalBaseline: {
      avgFps: 120,
      low1PctFps: 55,
      tempC: 74,
      bottleneckEs: 'Render en Unreal Engine 5 limitado por tasa de llenado compartida',
      bottleneckEn: 'Unreal Engine 5 render bound by shared fill-rate',
      bottleneckPt: 'Render em Unreal Engine 5 limitado pela taxa de preenchimento',
      provenance: 'ESTIMATED',
    },
    empiricalTweaked: {
      avgFps: 124,
      low1PctFps: 65,
      tempC: 71,
      bottleneckEs: 'Plan de energía modelado; ausencia de micro-tirones no verificada con PresentMon',
      bottleneckEn: 'Modeled power scheme; absence of micro-stutter not verified with PresentMon',
      bottleneckPt: 'Esquema de energia modelado; ausência de micro-travamentos não verificada com PresentMon',
      provenance: 'ESTIMATED',
    },
  },
  {
    id: 'apex',
    name: 'Apex Legends',
    genre: 'Battle Royale',
    maxFpsIGPU: 58,
    low1PctIGPU: 26,
    thermalLoad: 'high',
    descEs: 'Límite severo de bus gráfico',
    descEn: 'Severe graphics bus limit',
    descPt: 'Limite severo de barramento',
    bottleneck: 'Límite Severo de Bus Gráfico',
    verdictEs: 'Límite severo de bus gráfico',
    empiricalBaseline: {
      avgFps: 58,
      low1PctFps: 26,
      tempC: 82,
      bottleneckEs: 'Tasa de sombreado insuficiente en combates de humo y partículas',
      bottleneckEn: 'Insufficient shader throughput in heavy particle smoke combat',
      bottleneckPt: 'Taxa de shader insuficiente em fumaça e combate pesado',
      provenance: 'ESTIMATED',
    },
    empiricalTweaked: {
      avgFps: 60,
      low1PctFps: 31,
      tempC: 79,
      bottleneckEs: 'Política de reloj modelada; 16,6 ms es frametime de 60 FPS, no latencia de entrada medida',
      bottleneckEn: 'Modeled clock policy; 16.6 ms is a 60 FPS frame interval, not measured input latency',
      bottleneckPt: 'Política de clock modelada; 16,6 ms é intervalo de 60 FPS, não latência de entrada medida',
      provenance: 'ESTIMATED',
    },
  },
  {
    id: 'minecraft',
    name: 'Minecraft',
    genre: 'Sandbox / Voxel',
    maxFpsIGPU: 150,
    low1PctIGPU: 85,
    thermalLoad: 'low',
    descEs: 'Alto rendimiento mononúcleo',
    descEn: 'High single-core performance',
    descPt: 'Alto desempenho de núcleo único',
    bottleneck: 'Frecuencia Mononúcleo',
    verdictEs: 'Alto rendimiento mononúcleo',
    empiricalBaseline: {
      avgFps: 150,
      low1PctFps: 85,
      tempC: 62,
      bottleneckEs: 'Carga pura sobre hilo principal de Java en un único P-Core',
      bottleneckEn: 'Pure Java main-thread bottleneck bound to single P-Core',
      bottleneckPt: 'Gargalo de thread principal de Java em único P-Core',
      provenance: 'ESTIMATED',
    },
    empiricalTweaked: {
      avgFps: 156,
      low1PctFps: 98,
      tempC: 60,
      bottleneckEs: 'Escenario de prioridad modelado; tiempos de generación de chunks no capturados',
      bottleneckEn: 'Modeled priority scenario; chunk generation times not captured',
      bottleneckPt: 'Cenário de prioridade modelado; tempos de geração de chunks não capturados',
      provenance: 'ESTIMATED',
    },
  },
  {
    id: 'gta_v',
    name: 'Grand Theft Auto V',
    genre: 'Open World',
    maxFpsIGPU: 65,
    low1PctIGPU: 32,
    thermalLoad: 'high',
    descEs: 'Saturación de RAM compartida',
    descEn: 'Shared RAM saturation',
    descPt: 'Saturação de RAM compartilhada',
    bottleneck: 'Saturación de RAM Compartida',
    verdictEs: 'Saturación de RAM compartida',
    empiricalBaseline: {
      avgFps: 65,
      low1PctFps: 32,
      tempC: 81,
      bottleneckEs: 'Población densa y tráfico saturan el bus bidireccional DDR5',
      bottleneckEn: 'Crowd density and traffic choke the bidirectional DDR5 bus',
      bottleneckPt: 'Densidade populacional e tráfego sobrecarregam o barramento DDR5',
      provenance: 'ESTIMATED',
    },
    empiricalTweaked: {
      avgFps: 67,
      low1PctFps: 38,
      tempC: 78,
      bottleneckEs: 'Hipótesis de menor contención de streaming; descriptores del juego no modificados ni medidos',
      bottleneckEn: 'Hypothesis of lower streaming contention; game descriptors neither modified nor measured',
      bottleneckPt: 'Hipótese de menor contenção de streaming; descritores do jogo não modificados nem medidos',
      provenance: 'ESTIMATED',
    },
  },
];

export const MARKET_GAMES = INDIVIDUAL_GAMES;
export type IndividualGameBenchmark = GameBenchmark;

// ============================================================================
// SANDBOX OPTIONS (COMPONENTE SIMULADO VS REFERENCIA)
// ============================================================================
export const SANDBOX_OPTIONS: Record<string, HardwareComponentOption[]> = {
  cpu: [
    { id: 'i3_1220p', name: 'Intel Core i3-1220P (Referencia Benchmark)', category: 'cpu', multiplierFps: 1.0, thermalDelta: 72, powerDrawW: 35, isPhysicalCurrentHardware: false },
    { id: 'i7_13700h', name: 'Intel Core i7-13700H (Alto Rendimiento)', category: 'cpu', multiplierFps: 1.45, thermalDelta: 82, powerDrawW: 65, isPhysicalCurrentHardware: false },
    { id: 'i9_14900ks', name: 'Intel Core i9-14900KS (Envíos de Élite)', category: 'cpu', multiplierFps: 1.85, thermalDelta: 95, powerDrawW: 250, isPhysicalCurrentHardware: false },
    { id: 'ryzen_7800x3d', name: 'AMD Ryzen 7 7800X3D (Gaming Benchmark)', category: 'cpu', multiplierFps: 1.92, thermalDelta: 68, powerDrawW: 85, isPhysicalCurrentHardware: false }
  ],
  gpu: [
    { id: 'uhd_intel', name: 'Intel UHD Graphics (Referencia Integrada)', category: 'gpu', multiplierFps: 1.0, thermalDelta: 70, powerDrawW: 15, isPhysicalCurrentHardware: false },
    { id: 'rtx_4060', name: 'NVIDIA GeForce RTX 4060 8GB (Dedicada)', category: 'gpu', multiplierFps: 2.30, thermalDelta: 65, powerDrawW: 115, isPhysicalCurrentHardware: false },
    { id: 'rtx_4070_ti', name: 'NVIDIA GeForce RTX 4070 Ti 12GB', category: 'gpu', multiplierFps: 3.40, thermalDelta: 72, powerDrawW: 220, isPhysicalCurrentHardware: false },
    { id: 'rx_7800_xt', name: 'AMD Radeon RX 7800 XT 16GB', category: 'gpu', multiplierFps: 3.25, thermalDelta: 75, powerDrawW: 260, isPhysicalCurrentHardware: false }
  ],
  ram: [
    { id: 'ddr5_4800', name: '16GB DDR5 @ 4800 MT/s (JEDEC Base)', category: 'ram', multiplierFps: 0.95, thermalDelta: 50, powerDrawW: 5, isPhysicalCurrentHardware: false },
    { id: 'ddr5_5600', name: '16GB DDR5 @ 5600 MT/s (Referencia DDR5)', category: 'ram', multiplierFps: 1.0, thermalDelta: 52, powerDrawW: 6, isPhysicalCurrentHardware: false },
    { id: 'ddr5_7200', name: '32GB DDR5 @ 7200 MT/s XMP Elite', category: 'ram', multiplierFps: 1.12, thermalDelta: 58, powerDrawW: 10, isPhysicalCurrentHardware: false }
  ],
  cooling: [
    { id: 'stock_fan', name: 'Disipador Pasivo / Mini Ventilador Stock', category: 'cooling', multiplierFps: 0.92, thermalDelta: 88, powerDrawW: 2, isPhysicalCurrentHardware: false },
    { id: 'copper_vapor', name: 'Cámara de Vapor de Cobre (Simulada)', category: 'cooling', multiplierFps: 1.05, thermalDelta: 65, powerDrawW: 8, isPhysicalCurrentHardware: false },
    { id: 'liquid_aio', name: 'Refrigeración Líquida AIO 240mm', category: 'cooling', multiplierFps: 1.15, thermalDelta: 54, powerDrawW: 25, isPhysicalCurrentHardware: false }
  ]
};

// ============================================================================
// INITIAL EMPIRICAL TELEMETRY STATE (STRICTLY UNKNOWN BEFORE REAL TELEMETRY)
// ============================================================================
export const DEFAULT_EMPIRICAL_SNAPSHOT: StructuredSystemTelemetry = {
  cpu: {
    model: 'UNKNOWN', cores: null, threads: null, pCores: null, eCores: null,
    baseClockGhz: null, boostClockGhz: null, tjMaxC: null,
    currentTempC: { value: null, provenance: 'UNKNOWN', source: 'Sin telemetría de temperatura', unit: '°C' },
    provenance: 'UNKNOWN',
  },
  memory: {
    totalGb: null, spdSpeedMts: null, configuredSpeedMts: null, channels: null, busWidthBits: null,
    effectiveBandwidthGbps: { value: null, theoreticalGBps: null, provenance: 'UNKNOWN', source: 'Sin canales/MT/s; ancho efectivo no medido', unit: 'GB/s' },
    moduleType: 'UNKNOWN', provenance: 'UNKNOWN',
  },
  gpu: {
    model: 'UNKNOWN', vramDedicatedGb: null, vramSharedGb: null, driverVersion: 'UNKNOWN',
    temperatureC: { value: null, provenance: 'UNKNOWN', source: 'Sin sensor de GPU', unit: '°C' },
    provenance: 'UNKNOWN',
  },
  kernel: {
    isrLatencyMs: { value: null, provenance: 'UNKNOWN', source: 'Sin monitor ETW activo', unit: 'ms' },
    dpcLatencyMs: { value: null, provenance: 'UNKNOWN', source: 'Sin monitor ETW activo', unit: 'ms' },
    culpritDriver: 'UNKNOWN', interruptRatePerSec: null, dpcRatePerSec: null, timerResolutionMs: null,
    provenance: 'UNKNOWN',
  },
  overallProvenance: 'UNKNOWN',
  ingestedAt: '',
};

function positiveOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

/** Maps a guarded PHYSICAL passport or an explicit USER_RECORD without promotion. */
export function snapshotFromHardwarePassport(input: UserHardwarePassport | null | undefined): StructuredSystemTelemetry {
  if (!input) return DEFAULT_EMPIRICAL_SNAPSHOT;
  const physical = input.recordOrigin === 'PHYSICAL_AGENT' && input.isVerified === true;
  const record = sanitizeHardwarePassport(input, physical ? 'PHYSICAL_AGENT' : 'USER_RECORD');
  if (!record) return DEFAULT_EMPIRICAL_SNAPSHOT;
  const reported: EpistemicProvenance = physical ? 'SYSTEM_REPORTED' : 'USER_ENTERED';
  const cpuProv = record.cpuModel ? reported : 'UNKNOWN';
  const gpuProv = record.gpuModel ? reported : 'UNKNOWN';
  const ramGb = record.ramTotalGB ?? record.ramCapacityGb ?? record.ramSizeGb ?? null;
  const configured = record.ramConfiguredClockMhz ?? record.ramSpeedMhz ?? null;
  const channels = record.ramChannels ?? null;
  const theoreticalGBps = configured !== null && channels !== null ? +((configured * 8 * channels) / 1000).toFixed(1) : null;
  return {
    cpu: {
      model: record.cpuModel ?? 'UNKNOWN', cores: positiveOrNull(record.cores), threads: positiveOrNull(record.threads ?? record.logicalProcessors),
      pCores: null, eCores: null, baseClockGhz: null, boostClockGhz: null, tjMaxC: null,
      currentTempC: { value: null, provenance: 'UNKNOWN', source: 'El pasaporte de inventario no incluye sensor térmico', unit: '°C' },
      provenance: cpuProv,
    },
    memory: {
      totalGb: ramGb, spdSpeedMts: record.ramSpdSpeedMhz ?? null, configuredSpeedMts: configured,
      channels, busWidthBits: channels !== null ? channels * 64 : null,
      effectiveBandwidthGbps: {
        value: null, theoreticalGBps, provenance: 'UNKNOWN',
        source: theoreticalGBps !== null ? `Ancho PHY teórico ${theoreticalGBps} GB/s; efectivo no medido` : 'Canales/MT/s UNKNOWN; efectivo no medido', unit: 'GB/s',
      },
      moduleType: record.ramType ?? 'UNKNOWN', provenance: ramGb !== null || configured !== null ? reported : 'UNKNOWN',
    },
    gpu: {
      model: record.gpuModel ?? 'UNKNOWN', vramDedicatedGb: record.gpuVramGB ?? record.vramGb ?? null, vramSharedGb: null,
      driverVersion: 'UNKNOWN', temperatureC: { value: null, provenance: 'UNKNOWN', source: 'El pasaporte no incluye sensor GPU', unit: '°C' },
      provenance: gpuProv,
    },
    kernel: DEFAULT_EMPIRICAL_SNAPSHOT.kernel,
    overallProvenance: cpuProv !== 'UNKNOWN' || gpuProv !== 'UNKNOWN' || ramGb !== null ? reported : 'UNKNOWN',
    ingestedAt: new Date().toISOString(),
  };
}

export const translations = {
  es: {
    brand: "MUNDO EVO // TELEMETRÍA EMPÍRICA & SANDBOX",
    truthModule: "Superficie de Verdad",
    dpcModule: "Kernel DPC & ISR",
    hardwareModule: "Bus DDR5 & VRAM",
    remediationModule: "User Mode Tweaks",
    instructionsModule: "Manual Técnico",
    sandboxModule: "Banco Cruzado",
    statusOpt: "BANCO DE REFERENCIA + REGISTRO NULLABLE // SIN CAPTURA AUTOMÁTICA",
    statusAct: "ESTADO: ESCENARIO DE REFERENCIA / REGISTRO LOCAL",
    selectGameTitle: "Auditoría Aislada de Silicio",
    workshopLabel: "Etiqueta de taller / autor (USER_ENTERED, no certifica):",
    workshopPlaceholder: "Ej. EvoTech Enterprise Labs",
    optimizeBtn: "SIMULAR POLÍTICAS USER MODE (SIN MODIFICAR WINDOWS)",
    restoreBtn: "↺ VOLVER AL ESCENARIO BASE (SÓLO UI)",
    zipBtn: "📦 CHECKLIST + USER_RECORD (.ZIP)",
    pdfBtn: "📄 EXPORTAR INFORME DESCRIPTIVO (.TXT)",
    globalPercentile: "Índice Global de Elite:",
    verdictTitle: "Lectura técnica del escenario EVO (no pericial)",
    searchPlaceholder: "Buscar título, componente o registro del Kernel en vivo... (Ctrl + K)",
    deepDiveBtn: "🛠️ Laboratorio Completo",
    thermalModalBtn: "🔥 Historial Térmico",
    sandboxTitle: "Banco Cruzado de Referencia + Registro de Hardware",
    sandboxDesc: "Referencia fija ESTIMATED i3-1220P / UHD / DDR5-5600 y proyecciones SIMULATED. El registro activo no sustituye esta bancada ni aporta FPS del host.",
    sandboxChartTitle: "Comparativa Gráfica de Silicio por Título",
    sandboxChartSubtitle: "Silicio proyectado vs. referencia fija i3-1220P + UHD [ESTIMATED / SIMULATED]",
    barBaseLabel: "Hardware Base de Referencia (iGPU) [REFERENCE]",
    barSimulatedLabel: "Simulación Proyectada [SIMULATED]",
    barLow1PctLabel: "1% Low Proyectado",
    chartAllView: "Vista Integral (Base vs Simulado vs 1% Low)",
    chartFocusView: "Enfoque FPS Proyectados",
    chartClickHint: "💡 Haz clic en cualquier barra para auditar ese título en el panel superior",
    avgGainLabel: "Multiplicador de Silicio:",
    target60: "Umbral 60 FPS",
    target144: "Estándar 144 FPS",
    tagMeasured: "MEASURED",
    tagEstimated: "ESTIMATED",
    tagSimulated: "SIMULATED",
  },
  en: {
    brand: "MUNDO EVO // EMPIRICAL TELEMETRY & SANDBOX",
    truthModule: "Truth Surface",
    dpcModule: "Kernel DPC & ISR",
    hardwareModule: "DDR5 Bus & VRAM",
    remediationModule: "User Mode Tweaks",
    instructionsModule: "Expert Manual",
    sandboxModule: "Cross Sandbox",
    statusOpt: "REFERENCE BENCH + NULLABLE RECORD // NO AUTOMATIC CAPTURE",
    statusAct: "STATUS: REFERENCE SCENARIO / LOCAL RECORD",
    selectGameTitle: "Isolated Silicon Audit",
    workshopLabel: "Workshop / author label (USER_ENTERED, non-certifying):",
    workshopPlaceholder: "E.g. EvoTech Enterprise Labs",
    optimizeBtn: "SIMULATE USER MODE POLICIES (NO OS CHANGES)",
    restoreBtn: "↺ RESET VIRTUAL SCENARIO",
    zipBtn: "📦 CHECKLIST + USER_RECORD (.ZIP)",
    pdfBtn: "📄 EXPORT DESCRIPTIVE REPORT (.TXT)",
    globalPercentile: "Global Elite Index:",
    verdictTitle: "EVO scenario technical reading (non-expert report)",
    searchPlaceholder: "Search title, component or kernel register live... (Ctrl + K)",
    deepDiveBtn: "🛠️ Full Lab",
    thermalModalBtn: "🔥 Thermal History",
    sandboxTitle: "Reference Cross-Sandbox + Hardware Record",
    sandboxDesc: "Fixed ESTIMATED i3-1220P / UHD / DDR5-5600 reference and SIMULATED projections. The active record does not replace this bench or provide host FPS.",
    sandboxChartTitle: "Comparative Silicon Performance by Title",
    sandboxChartSubtitle: "Projected silicon vs. fixed i3-1220P + UHD reference [ESTIMATED / SIMULATED]",
    barBaseLabel: "Base Reference Hardware (iGPU) [REFERENCE]",
    barSimulatedLabel: "Projected Simulation [SIMULATED]",
    barLow1PctLabel: "Projected 1% Low",
    chartAllView: "Full View (Base vs Simulated vs 1% Low)",
    chartFocusView: "Projected FPS Focus",
    chartClickHint: "💡 Click any bar to audit that title in the panel above",
    avgGainLabel: "Silicon Multiplier:",
    target60: "60 FPS Target",
    target144: "144 FPS Standard",
    tagMeasured: "MEASURED",
    tagEstimated: "ESTIMATED",
    tagSimulated: "SIMULATED",
  },
  pt: {
    brand: "MUNDO EVO // TELEMETRIA EMPÍRICA & SANDBOX",
    truthModule: "Superfície de Verdade",
    dpcModule: "Kernel DPC & ISR",
    hardwareModule: "Barramento DDR5 & VRAM",
    remediationModule: "User Mode Tweaks",
    instructionsModule: "Manual Técnico",
    sandboxModule: "Banco Cruzado",
    statusOpt: "BANCO DE REFERÊNCIA + REGISTRO NULLABLE // SEM CAPTURA AUTOMÁTICA",
    statusAct: "STATUS: CENÁRIO DE REFERÊNCIA / REGISTRO LOCAL",
    selectGameTitle: "Auditoria Isolada de Silício",
    workshopLabel: "Etiqueta de oficina / autor (USER_ENTERED, não certifica):",
    workshopPlaceholder: "Ex. EvoTech Enterprise Labs",
    optimizeBtn: "SIMULAR POLÍTICAS USER MODE (SEM ALTERAR O WINDOWS)",
    restoreBtn: "↺ VOLTAR AO CENÁRIO BASE (SÓ UI)",
    zipBtn: "📦 CHECKLIST + USER_RECORD (.ZIP)",
    pdfBtn: "📄 EXPORTAR RELATÓRIO DESCRITIVO (.TXT)",
    globalPercentile: "Índice Global de Elite:",
    verdictTitle: "Leitura técnica do cenário EVO (não pericial)",
    searchPlaceholder: "Pesquisar título, componente ou registro ao vivo... (Ctrl + K)",
    deepDiveBtn: "🛠️ Laboratório Completo",
    thermalModalBtn: "🔥 Histórico Térmico",
    sandboxTitle: "Banco Cruzado de Referência + Registro de Hardware",
    sandboxDesc: "Referência fixa ESTIMATED i3-1220P / UHD / DDR5-5600 e projeções SIMULATED. O registro ativo não substitui esta bancada nem fornece FPS do host.",
    sandboxChartTitle: "Comparativo Gráfico de Silício por Título",
    sandboxChartSubtitle: "Silício projetado vs. referência fixa i3-1220P + UHD [ESTIMATED / SIMULATED]",
    barBaseLabel: "Hardware Base de Referência (iGPU) [REFERENCE]",
    barSimulatedLabel: "Simulação Projetada [SIMULATED]",
    barLow1PctLabel: "1% Low Projetado",
    chartAllView: "Visão Completa (Base vs Simulado vs 1% Low)",
    chartFocusView: "Foco FPS Projetados",
    chartClickHint: "💡 Clique em qualquer barra para auditar esse título no painel acima",
    avgGainLabel: "Multiplicador de Silício:",
    target60: "Meta 60 FPS",
    target144: "Meta 144 FPS",
    tagMeasured: "MEASURED",
    tagEstimated: "ESTIMATED",
    tagSimulated: "SIMULATED",
  }
};

export const evoTranslations = translations;

export function formatNullableMetric(value: number | null | undefined, unit = '', digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'UNKNOWN';
  const rounded = Number(value.toFixed(digits));
  return `${rounded}${unit ? ` ${unit}` : ''}`;
}

function singleLine(value: unknown): string {
  const text = String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return text.slice(0, 240) || 'UNKNOWN';
}

export interface SingleTruthExportPayload {
  schemaVersion: 'EVO_SINGLE_TRUTH_RECORD_V1';
  generatedAtUtc: string;
  workshopLabel: { value: string; provenance: 'USER_ENTERED' };
  activeRecord: StructuredSystemTelemetry;
  referenceBenchmark: { id: string; name: string; provenance: 'ESTIMATED'; source: string };
  sandboxSelection: { cpuId: string; gpuId: string; ramId: string; coolingId: string };
  simulatedPoliciesSelected: boolean;
  projection: {
    avgFps: number; low1PctFps: number; temperatureC: number; componentPowerSumW: number;
    bottleneckHypothesis: string; provenance: EpistemicProvenance;
  };
  safety: {
    operatingSystemModified: false; executableScriptsIncluded: false; certificationIssued: false;
    psuSizingVerified: false; effectiveMemoryBandwidthMeasured: false;
  };
  limitations: string[];
}

export function buildSingleTruthExportPayload(input: {
  generatedAtUtc: string;
  workshopName: string;
  snapshot: StructuredSystemTelemetry;
  game: GameBenchmark;
  selection: { cpuId: string; gpuId: string; ramId: string; coolingId: string };
  simulatedPoliciesSelected: boolean;
  simulation: SingleTruthExportPayload['projection'];
}): SingleTruthExportPayload {
  return {
    schemaVersion: 'EVO_SINGLE_TRUTH_RECORD_V1',
    generatedAtUtc: input.generatedAtUtc,
    workshopLabel: { value: singleLine(input.workshopName), provenance: 'USER_ENTERED' },
    activeRecord: JSON.parse(JSON.stringify(input.snapshot)) as StructuredSystemTelemetry,
    referenceBenchmark: {
      id: input.game.id, name: input.game.name, provenance: 'ESTIMATED',
      source: 'Escenario fijo de referencia i3-1220P / Intel UHD / DDR5-5600; no es captura del host',
    },
    sandboxSelection: { ...input.selection },
    simulatedPoliciesSelected: input.simulatedPoliciesSelected,
    projection: { ...input.simulation, bottleneckHypothesis: singleLine(input.simulation.bottleneckHypothesis) },
    safety: {
      operatingSystemModified: false, executableScriptsIncluded: false, certificationIssued: false,
      psuSizingVerified: false, effectiveMemoryBandwidthMeasured: false,
    },
    limitations: [
      'Los FPS, 1% low, temperatura y suma de vatios del Sandbox son proyecciones; no telemetría PresentMon/sensores del host.',
      'La coincidencia de selectores con un registro no convierte una proyección en MEASURED.',
      'La suma de potencias nominales de catálogo no dimensiona PSU ni acredita picos/transitorios.',
      'Las políticas seleccionadas sólo cambian el escenario React; no ejecutan afinidad, timer, registro, voltaje ni powercfg.',
      'Este archivo es un registro técnico descriptivo, no un peritaje ni un certificado de taller.',
    ],
  };
}

export function serializeSingleTruthRecord(payload: SingleTruthExportPayload): string {
  const s = payload.activeRecord;
  const phy = s.memory.effectiveBandwidthGbps.theoreticalGBps;
  const lines = [
    '=== EVO SINGLE TRUTH RECORD · NO PERICIAL ===',
    `Schema: ${payload.schemaVersion}`,
    `UTC: ${payload.generatedAtUtc}`,
    `SHA-256 payload JSON canónico: ${hashReportPayload(payload)}`,
    `Etiqueta de taller (USER_ENTERED, no certifica): ${payload.workshopLabel.value}`,
    '',
    '[REGISTRO ACTIVO · NULLABLE]',
    `CPU: ${singleLine(s.cpu.model)} [${s.cpu.provenance}] · cores ${formatNullableMetric(s.cpu.cores)} · threads ${formatNullableMetric(s.cpu.threads)}`,
    `GPU: ${singleLine(s.gpu.model)} [${s.gpu.provenance}] · VRAM dedicada ${formatNullableMetric(s.gpu.vramDedicatedGb, 'GB')} · compartida ${formatNullableMetric(s.gpu.vramSharedGb, 'GB')}`,
    `RAM: ${formatNullableMetric(s.memory.totalGb, 'GB')} · tipo ${singleLine(s.memory.moduleType)} · canales ${formatNullableMetric(s.memory.channels)} [${s.memory.provenance}]`,
    `RAM configurada ${formatNullableMetric(s.memory.configuredSpeedMts, 'MT/s')} · SPD ${formatNullableMetric(s.memory.spdSpeedMts, 'MT/s')}`,
    `Ancho PHY teórico: ${formatNullableMetric(phy, 'GB/s')} [${phy === null || phy === undefined ? 'UNKNOWN' : 'CALCULATED'}] · ancho efectivo: ${formatNullableMetric(s.memory.effectiveBandwidthGbps.value, 'GB/s')} [${s.memory.effectiveBandwidthGbps.provenance}]`,
    `Temperatura CPU ${formatNullableMetric(s.cpu.currentTempC.value, '°C')} [${s.cpu.currentTempC.provenance}] · GPU ${formatNullableMetric(s.gpu.temperatureC.value, '°C')} [${s.gpu.temperatureC.provenance}]`,
    `Kernel ISR ${formatNullableMetric(s.kernel.isrLatencyMs.value, 'ms')} · DPC ${formatNullableMetric(s.kernel.dpcLatencyMs.value, 'ms')} · timer ${formatNullableMetric(s.kernel.timerResolutionMs, 'ms')} [${s.kernel.provenance}]`,
    '',
    '[ESCENARIO DE REFERENCIA / SANDBOX · NO ES MEDICIÓN DEL HOST]',
    `Referencia: ${payload.referenceBenchmark.name} [${payload.referenceBenchmark.provenance}]`,
    `Selección: ${JSON.stringify(payload.sandboxSelection)}`,
    `Políticas simuladas seleccionadas en UI: ${payload.simulatedPoliciesSelected ? 'SÍ (sin cambios en el SO)' : 'NO'}`,
    `Proyección [${payload.projection.provenance}]: ${payload.projection.avgFps} FPS medio · ${payload.projection.low1PctFps} FPS 1% low · ${payload.projection.temperatureC} °C · suma nominal ${payload.projection.componentPowerSumW} W`,
    `Hipótesis de cuello de botella (no diagnóstico medido): ${payload.projection.bottleneckHypothesis}`,
    'PSU requerida: UNKNOWN — no se dimensiona desde esta suma de catálogo.',
    '',
    '[LÍMITES Y SEGURIDAD]',
    ...payload.limitations.map(item => `- ${item}`),
    `Cambios en el SO realizados por este módulo: NO · scripts ejecutables incluidos: NO · certificación emitida: NO.`,
  ];
  return `${lines.join('\n')}\n`;
}

export function buildSingleTruthExportFiles(input: Parameters<typeof buildSingleTruthExportPayload>[0]) {
  const payload = buildSingleTruthExportPayload(input);
  const jsonText = `${JSON.stringify(payload, null, 2)}\n`;
  const reportText = serializeSingleTruthRecord(payload);
  const jsonSha256 = sha256HexUtf8(jsonText);
  const reportSha256 = sha256HexUtf8(reportText);
  const manifest = [
    '# SHA-256 sobre los bytes UTF-8 exactos de cada archivo',
    `${jsonSha256}  EVO_SingleTruth_Record.json`,
    `${reportSha256}  EVO_SingleTruth_Report.txt`,
    '',
  ].join('\n');
  const readme = [
    'EVO_SINGLE_TRUTH_RECORD_V1 — paquete descriptivo no pericial.',
    'No contiene .cmd, .ps1, .exe ni comandos de mutación. No modifica Windows ni emite certificaciones.',
    `SHA-256 del payload JSON canónico: ${hashReportPayload(payload)}`,
    'Verificá SHA256SUMS.txt contra los bytes UTF-8 exactos de los otros dos archivos.',
    '',
  ].join('\n');
  return { payload, jsonText, reportText, manifest, readme, jsonSha256, reportSha256 };
}

export interface EvoSingleTruthSurfaceProps {
  passport?: UserHardwarePassport | null;
  onSwitchToDeepDive?: () => void;
  className?: string;
}

export const EvoSingleTruthSurface: React.FC<EvoSingleTruthSurfaceProps> = ({
  passport,
  onSwitchToDeepDive,
  className = '',
}) => {
  // Estado principal con tipado epistemológico riguroso
  const [snapshot, setSnapshot] = useState<StructuredSystemTelemetry>(DEFAULT_EMPIRICAL_SNAPSHOT);
  const [activeModule, setActiveModule] = useState<ActiveModule>('sandbox');
  const [selectedGameId, setSelectedGameId] = useState<string>('valorant');
  const [userModeTweaksActive, setUserModeTweaksActive] = useState(false);
  const [lang, setLang] = useState<Language>('es');
  const [workshopName, setWorkshopName] = useState('Evo Labs Elite Engineering');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [showThermalModal, setShowThermalModal] = useState<boolean>(false);

  // Estados del Banco de Pruebas sincronizados con el hardware real detectado
  const [selectedCpu, setSelectedCpu] = useState<string>('i3_1220p');
  const [selectedGpu, setSelectedGpu] = useState<string>('uhd_intel');
  const [selectedRam, setSelectedRam] = useState<string>('ddr5_5600');
  const [selectedCooling, setSelectedCooling] = useState<string>('copper_vapor');
  const [chartViewMode, setChartViewMode] = useState<'all' | 'simulated'>('all');

  const searchInputRef = useRef<HTMLInputElement>(null);
  const t = translations[lang];

  useEffect(() => {
    const sync = () => setSnapshot(snapshotFromHardwarePassport(passport ?? loadPreferredHardwarePassport()));
    sync();
    if (passport) return;
    window.addEventListener(EVO_HARDWARE_PASSPORT_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVO_HARDWARE_PASSPORT_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [passport]);

  // Electron/DOM bridges are unauthenticated input: always persist and render as USER_RECORD.
  const ingestReceivedTelemetry = useCallback((datosRecibidos: any) => {
    try {
      const parsed = typeof datosRecibidos === 'string' ? JSON.parse(datosRecibidos) : datosRecibidos;
      if (!parsed || typeof parsed !== 'object') return;
      const imported = saveImportedHardwareRecord({
        cpuModel: parsed.CPU ?? parsed.cpuModel ?? parsed.cpu?.model,
        cores: positiveOrNull(parsed.Cores ?? parsed.cores ?? parsed.cpu?.cores) ?? undefined,
        threads: positiveOrNull(parsed.Threads ?? parsed.threads ?? parsed.cpu?.threads) ?? undefined,
        gpuModel: parsed.GPU ?? parsed.gpuModel ?? parsed.gpu?.model,
        vramGb: positiveOrNull(parsed.VRAM_GB ?? parsed.vramGb ?? parsed.gpu?.vramDedicatedGb) ?? undefined,
        ramCapacityGb: positiveOrNull(parsed.RAM_GB ?? parsed.ramSizeGb ?? parsed.memory?.totalGb) ?? undefined,
        ramConfiguredClockMhz: positiveOrNull(parsed.RAM_Speed ?? parsed.ramSpeedMhz ?? parsed.memory?.configuredSpeedMts) ?? undefined,
        ramSpdSpeedMhz: positiveOrNull(parsed.RAM_Spd_Speed ?? parsed.ramSpdSpeedMhz ?? parsed.memory?.spdSpeedMts) ?? undefined,
        ramChannels: positiveOrNull(parsed.RAM_Channels ?? parsed.ramChannels ?? parsed.memory?.channels),
        capturedAt: parsed.CapturedAt ?? parsed.capturedAt,
      });
      setSnapshot(snapshotFromHardwarePassport(imported));
    } catch (err) {
      console.error('[EVO LABS] USER_RECORD inválido desde puente auxiliar:', err);
    }
  }, []);

  // Puente bidireccional Node.js / Electron IPC / Custom Events ('telemetria-lista')
  useEffect(() => {
    const win = window as any;

    // 1. Electron IPC contextBridge (win.webContents.send('telemetria-lista', stdout))
    if (win.electronAPI?.on) {
      win.electronAPI.on('telemetria-lista', (_event: any, data: any) => {
        ingestReceivedTelemetry(data !== undefined ? data : _event);
      });
    } else if (win.ipcRenderer?.on) {
      win.ipcRenderer.on('telemetria-lista', (_event: any, data: any) => {
        ingestReceivedTelemetry(data !== undefined ? data : _event);
      });
    }

    // No window.postMessage ingestion: cross-origin messages cannot authenticate host telemetry.
    // CustomEvent nativo (USER_RECORD only) en el DOM ('telemetria-lista' y 'evo_telemetry_snapshot')
    const handleCustomEvent = (e: any) => {
      const data = e.detail !== undefined ? e.detail : e.data;
      if (data) ingestReceivedTelemetry(data);
    };
    window.addEventListener('telemetria-lista', handleCustomEvent);
    window.addEventListener('evo_telemetry_snapshot', handleCustomEvent);

    return () => {
      window.removeEventListener('telemetria-lista', handleCustomEvent);
      window.removeEventListener('evo_telemetry_snapshot', handleCustomEvent);
    };
  }, [ingestReceivedTelemetry]);

  // Captura local unificada: nunca consulta hardware del servidor web.
  const [isScanningLive, setIsScanningLive] = useState(false);
  const [liveBridgeMessage, setLiveBridgeMessage] = useState<string | null>(null);
  const handleLiveBridgeScan = useCallback(async () => {
    setIsScanningLive(true);
    setLiveBridgeMessage(null);
    try {
      const hardware = await EvoDataCore.getHardware({ forceRefresh: true });
      if (hardware.error || !hardware.canonicalMachine) {
        const code = classifyEvoCaptureError(hardware.error);
        setLiveBridgeMessage(`${code}: ${hardware.error || 'Inventario no disponible.'}`);
        return;
      }
      if (!hardware.agentConnected || !hasAgentPhysicalIdentity(hardware.canonicalMachine)) {
        setSnapshot(DEFAULT_EMPIRICAL_SNAPSHOT);
        setLiveBridgeMessage('PHYSICAL_IDENTITY_REQUIRED: la captura no tiene identidad de agente válida; no se promueve a SYSTEM_REPORTED.');
        return;
      }
      const mapProv = (field: { provenance: string; value: unknown }): EpistemicProvenance =>
        field.value === null || field.value === undefined ? 'UNKNOWN'
          : ['MEASURED', 'SYSTEM_REPORTED', 'USER_ENTERED', 'CALCULATED', 'ESTIMATED', 'SIMULATED'].includes(field.provenance)
            ? field.provenance as EpistemicProvenance : 'UNKNOWN';

      const cpuModel = hardware.cpu.model.value;
      const configuredSpeed = hardware.ram.configuredSpeedMts.value;
      const channels = hardware.ram.channels.value;
      const theoreticalBandwidth = configuredSpeed !== null && channels !== null
        ? Number(((configuredSpeed * 8 * channels) / 1000).toFixed(1))
        : null;
      const source = 'EvoDataCore / EVO Local Agent';
      setSnapshot((prev) => ({
        ...prev,
        cpu: {
          ...prev.cpu,
          model: cpuModel ?? 'UNKNOWN',
          cores: hardware.cpu.cores.value,
          threads: hardware.cpu.threads.value,
          pCores: null,
          eCores: null,
          baseClockGhz: null,
          boostClockGhz: null,
          tjMaxC: null,
          currentTempC: {
            value: hardware.temperatures.cpuPackageCelsius.value,
            provenance: mapProv(hardware.temperatures.cpuPackageCelsius),
            source: hardware.temperatures.cpuPackageCelsius.source,
            unit: '°C',
          },
          provenance: mapProv(hardware.cpu.model),
        },
        memory: {
          ...prev.memory,
          totalGb: hardware.ram.totalGb.value,
          spdSpeedMts: hardware.ram.spdSpeedMts.value,
          configuredSpeedMts: configuredSpeed,
          channels,
          busWidthBits: channels !== null ? channels * 64 : null,
          effectiveBandwidthGbps: {
            value: null,
            theoreticalGBps: theoreticalBandwidth,
            provenance: 'UNKNOWN',
            source: theoreticalBandwidth !== null ? `PHY teórico ${theoreticalBandwidth} GB/s (MT/s × 8 bytes × canales); efectivo no medido` : 'Canales/MT/s UNKNOWN; efectivo no medido',
            unit: 'GB/s',
          },
          moduleType: hardware.ram.type.value ?? 'UNKNOWN',
          provenance: mapProv(hardware.ram.totalGb),
        },
        gpu: {
          ...prev.gpu,
          model: hardware.gpu.primaryModel.value ?? 'UNKNOWN',
          vramDedicatedGb: hardware.gpu.vramGb.value,
          vramSharedGb: null,
          driverVersion: hardware.gpu.driverVersion.value ?? 'UNKNOWN',
          temperatureC: {
            value: hardware.temperatures.gpuCoreCelsius.value,
            provenance: mapProv(hardware.temperatures.gpuCoreCelsius),
            source: hardware.temperatures.gpuCoreCelsius.source,
            unit: '°C',
          },
          provenance: mapProv(hardware.gpu.primaryModel),
        },
        kernel: {
          isrLatencyMs: { value: null, provenance: 'UNKNOWN', source: 'ETW no capturado en inventario', unit: 'ms' },
          dpcLatencyMs: { value: null, provenance: 'UNKNOWN', source: 'ETW no capturado en inventario', unit: 'ms' },
          culpritDriver: 'UNKNOWN',
          interruptRatePerSec: null,
          dpcRatePerSec: null,
          timerResolutionMs: null,
          provenance: 'UNKNOWN',
        },
        overallProvenance: mapProv(hardware.cpu.model) !== 'UNKNOWN' ? mapProv(hardware.cpu.model) : mapProv(hardware.ram.totalGb),
        ingestedAt: hardware.capturedAtUtc,
      }));
      MachineAdapter.saveActiveMachine(hardware.canonicalMachine);
      setLiveBridgeMessage(`Captura SYSTEM_REPORTED sincronizada desde ${source} (${hardware.capturedAtUtc}).`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'CAPTURE_FAILED';
      setLiveBridgeMessage(`${classifyEvoCaptureError(message)}: ${message}`);
    } finally {
      setIsScanningLive(false);
    }
  }, []);

  // Spotlight Command shortcut (Ctrl + K / Cmd + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredGames = useMemo(() => {
    if (!searchQuery.trim()) return INDIVIDUAL_GAMES;
    const q = searchQuery.toLowerCase();
    return INDIVIDUAL_GAMES.filter(g => 
      g.name.toLowerCase().includes(q) || 
      g.genre.toLowerCase().includes(q) ||
      g.descEs.toLowerCase().includes(q) ||
      g.descEn.toLowerCase().includes(q) ||
      g.descPt.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const currentGame = useMemo(() => {
    return INDIVIDUAL_GAMES.find(g => g.id === selectedGameId) || INDIVIDUAL_GAMES[0];
  }, [selectedGameId]);

  // Telemetría para el módulo de Superficie de Verdad empírica
  // REGLA: No usar multiplicadores abstractos. Usar mediciones de laboratorio reales.
  const engineState = useMemo(() => {
    const data = userModeTweaksActive ? currentGame.empiricalTweaked : currentGame.empiricalBaseline;
    const baseFps = data.avgFps;
    const low1Pct = data.low1PctFps;
    const thermal = `${data.tempC}°C (REFERENCIA ESTIMATED DEL BANCO i3-1220P/UHD; no sensor del host)`;
    const percentile = 'Percentil global UNKNOWN — sin dataset poblacional verificado';
    const bandwidth = snapshot.memory.effectiveBandwidthGbps.theoreticalGBps ?? 'UNKNOWN';
    const verdict = lang === 'es'
      ? `Escenario ${userModeTweaksActive ? 'con políticas simuladas' : 'base'} para ${currentGame.name} sobre la referencia i3-1220P/UHD: ${baseFps} FPS y 1% low ${low1Pct} FPS [ESTIMATED]. El registro activo (${snapshot.cpu.model}) no sustituye ese banco. Ancho PHY teórico del registro: ${bandwidth} GB/s; efectivo no medido.`
      : lang === 'en'
        ? `${userModeTweaksActive ? 'Simulated-policy' : 'Baseline'} scenario for ${currentGame.name} on the i3-1220P/UHD reference: ${baseFps} FPS and ${low1Pct} FPS 1% low [ESTIMATED]. The active record (${snapshot.cpu.model}) does not replace that bench. Record PHY theoretical bandwidth: ${bandwidth} GB/s; effective bandwidth not measured.`
        : `Cenário ${userModeTweaksActive ? 'com políticas simuladas' : 'base'} para ${currentGame.name} na referência i3-1220P/UHD: ${baseFps} FPS e 1% low ${low1Pct} FPS [ESTIMATED]. O registro ativo (${snapshot.cpu.model}) não substitui essa bancada. Banda PHY teórica: ${bandwidth} GB/s; efetiva não medida.`;
    return { baseFps, low1Pct, thermal, percentile, verdict, provenance: data.provenance };
  }, [snapshot, currentGame, userModeTweaksActive, lang]);

  // Motor del Banco Cruzado: seleccionar componentes nunca promueve una proyección a MEASURED.
  const simulationResult = useMemo(() => {
    const cpuObj = SANDBOX_OPTIONS.cpu.find(c => c.id === selectedCpu) || SANDBOX_OPTIONS.cpu[0];
    const gpuObj = SANDBOX_OPTIONS.gpu.find(g => g.id === selectedGpu) || SANDBOX_OPTIONS.gpu[0];
    const ramObj = SANDBOX_OPTIONS.ram.find(r => r.id === selectedRam) || SANDBOX_OPTIONS.ram[0];
    const coolingObj = SANDBOX_OPTIONS.cooling.find(cl => cl.id === selectedCooling) || SANDBOX_OPTIONS.cooling[0];

    const isPhysicalCurrentSetup = cpuObj.isPhysicalCurrentHardware && gpuObj.isPhysicalCurrentHardware && ramObj.isPhysicalCurrentHardware && coolingObj.isPhysicalCurrentHardware;
    const currentProvenance: 'ESTIMATED' | 'SIMULATED' = isPhysicalCurrentSetup ? 'ESTIMATED' : 'SIMULATED';

    // Para el hardware físico detectado, tomamos la estimación de modelo empírico de laboratorio
    if (isPhysicalCurrentSetup) {
      const empirical = userModeTweaksActive ? currentGame.empiricalTweaked : currentGame.empiricalBaseline;
      return {
        baseFps: empirical.avgFps,
        low1Pct: empirical.low1PctFps,
        temp: empirical.tempC,
        power: 35 + 15 + 6 + 8,
        bottleneck: empirical.bottleneckEs,
        provenance: currentProvenance
      };
    }

    // Para componentes no presentes físicamente, calculamos la proyección de silicio (SIMULATED)
    const compositeMultiplier = cpuObj.multiplierFps * gpuObj.multiplierFps * ramObj.multiplierFps * coolingObj.multiplierFps;
    const baseline = currentGame.empiricalBaseline;
    const baseFps = Math.round(baseline.avgFps * compositeMultiplier);
    const low1Pct = Math.round(baseline.low1PctFps * compositeMultiplier);
    const estimatedTemp = Math.round((cpuObj.thermalDelta + gpuObj.thermalDelta) / 2 - (coolingObj.thermalDelta < 65 ? 10 : 0));
    const totalPower = cpuObj.powerDrawW + gpuObj.powerDrawW + ramObj.powerDrawW + coolingObj.powerDrawW;

    let bottleneck = "Balanceado (Rendimiento proyectado para silicio externo)";
    if (gpuObj.id === 'uhd_intel' && cpuObj.id !== 'i3_1220p') {
      bottleneck = "Cuello de botella en Gráficos Integrados (La CPU externa de alto cómputo espera a la iGPU de 64 EUs)";
    } else if (gpuObj.id !== 'uhd_intel' && cpuObj.id === 'i3_1220p') {
      bottleneck = "Cuello de botella en procesador base (La GPU dedicada de alta gama requiere mayor cantidad de P-Cores)";
    } else if (estimatedTemp > 85) {
      bottleneck = "Estrés Térmico Severo (Se requiere disipador de mayor TDP para evitar Thermal Throttling)";
    }

    return { 
      baseFps, 
      low1Pct, 
      temp: estimatedTemp, 
      power: totalPower, 
      bottleneck,
      provenance: currentProvenance 
    };
  }, [selectedCpu, selectedGpu, selectedRam, selectedCooling, currentGame, userModeTweaksActive]);

  // Datos comparativos computados para todos los juegos (Recharts)
  const crossComparisonData = useMemo(() => {
    const cpuObj = SANDBOX_OPTIONS.cpu.find(c => c.id === selectedCpu) || SANDBOX_OPTIONS.cpu[0];
    const gpuObj = SANDBOX_OPTIONS.gpu.find(g => g.id === selectedGpu) || SANDBOX_OPTIONS.gpu[0];
    const ramObj = SANDBOX_OPTIONS.ram.find(r => r.id === selectedRam) || SANDBOX_OPTIONS.ram[0];
    const coolingObj = SANDBOX_OPTIONS.cooling.find(cl => cl.id === selectedCooling) || SANDBOX_OPTIONS.cooling[0];

    const isPhysicalCurrentSetup = cpuObj.isPhysicalCurrentHardware && gpuObj.isPhysicalCurrentHardware && ramObj.isPhysicalCurrentHardware && coolingObj.isPhysicalCurrentHardware;
    const compositeMultiplier = cpuObj.multiplierFps * gpuObj.multiplierFps * ramObj.multiplierFps * coolingObj.multiplierFps;

    return INDIVIDUAL_GAMES.map(game => {
      const baseFps = game.empiricalBaseline.avgFps;
      const baseLow1Pct = game.empiricalBaseline.low1PctFps;
      
      let simulatedFps: number;
      let simulatedLow1Pct: number;

      if (isPhysicalCurrentSetup) {
        simulatedFps = userModeTweaksActive ? game.empiricalTweaked.avgFps : game.empiricalBaseline.avgFps;
        simulatedLow1Pct = userModeTweaksActive ? game.empiricalTweaked.low1PctFps : game.empiricalBaseline.low1PctFps;
      } else {
        simulatedFps = Math.round(game.empiricalBaseline.avgFps * compositeMultiplier);
        simulatedLow1Pct = Math.round(game.empiricalBaseline.low1PctFps * compositeMultiplier);
      }

      const deltaGain = simulatedFps - baseFps;
      const gainPercent = Math.round(((simulatedFps - baseFps) / (baseFps || 1)) * 100);

      return {
        id: game.id,
        name: game.name,
        genre: game.genre,
        baseFps,
        baseLow1Pct,
        simulatedFps,
        simulatedLow1Pct,
        deltaGain,
        gainPercent: gainPercent >= 0 ? `+${gainPercent}%` : `${gainPercent}%`,
        isSelected: game.id === selectedGameId,
        provenance: (isPhysicalCurrentSetup ? 'ESTIMATED' : 'SIMULATED') as 'ESTIMATED' | 'SIMULATED'
      };
    });
  }, [selectedCpu, selectedGpu, selectedRam, selectedCooling, userModeTweaksActive, selectedGameId]);

  const averageGainMultiplier = useMemo(() => {
    if (!crossComparisonData.length) return "1.00x";
    const totalSim = crossComparisonData.reduce((acc, curr) => acc + curr.simulatedFps, 0);
    const totalBase = crossComparisonData.reduce((acc, curr) => acc + curr.baseFps, 0);
    return (totalSim / (totalBase || 1)).toFixed(2) + "x";
  }, [crossComparisonData]);

  const createExportFiles = useCallback(() => buildSingleTruthExportFiles({
    generatedAtUtc: new Date().toISOString(),
    workshopName,
    snapshot,
    game: currentGame,
    selection: { cpuId: selectedCpu, gpuId: selectedGpu, ramId: selectedRam, coolingId: selectedCooling },
    simulatedPoliciesSelected: userModeTweaksActive,
    simulation: {
      avgFps: simulationResult.baseFps,
      low1PctFps: simulationResult.low1Pct,
      temperatureC: simulationResult.temp,
      componentPowerSumW: simulationResult.power,
      bottleneckHypothesis: simulationResult.bottleneck,
      provenance: simulationResult.provenance,
    },
  }), [workshopName, snapshot, currentGame, selectedCpu, selectedGpu, selectedRam, selectedCooling, userModeTweaksActive, simulationResult]);

  const downloadBlob = useCallback((blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  // Descriptive evidence package only: no executable tweaks, registry or power-plan mutation.
  const handleDownloadRemediationZip = useCallback(async () => {
    setDownloadingZip(true);
    try {
      const files = createExportFiles();
      const zip = new JSZip();
      zip.file('EVO_SingleTruth_Record.json', files.jsonText);
      zip.file('EVO_SingleTruth_Report.txt', files.reportText);
      zip.file('SHA256SUMS.txt', files.manifest);
      zip.file('LEEME.txt', files.readme);
      const content = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      downloadBlob(content, `EVO_SingleTruth_Package_${currentGame.id}_${Date.now()}.zip`);
    } catch (error) {
      console.error('Error generando paquete descriptivo Single Truth', error);
    } finally {
      setDownloadingZip(false);
    }
  }, [createExportFiles, currentGame.id, downloadBlob]);

  const handleDownloadJson = useCallback(() => {
    const files = createExportFiles();
    downloadBlob(new Blob([files.jsonText], { type: 'application/json;charset=utf-8' }), `EVO_SingleTruth_Record_${currentGame.id}_${Date.now()}.json`);
  }, [createExportFiles, currentGame.id, downloadBlob]);

  const handleExportPdfReport = useCallback(() => {
    setExportingPdf(true);
    try {
      const files = createExportFiles();
      downloadBlob(new Blob([files.reportText], { type: 'text/plain;charset=utf-8' }), `EVO_SingleTruth_Report_${currentGame.id}_${Date.now()}.txt`);
    } finally {
      setExportingPdf(false);
    }
  }, [createExportFiles, currentGame.id, downloadBlob]);

  const glowColor = currentGame.thermalLoad === 'high' 
    ? 'shadow-amber-500/15 border-amber-500/40' 
    : 'shadow-cyan-500/15 border-cyan-500/40';
  const kernelValuesMeasured = [snapshot.kernel.isrLatencyMs, snapshot.kernel.dpcLatencyMs]
    .every(metric => typeof metric.value === 'number' && Number.isFinite(metric.value) && metric.provenance === 'MEASURED');
  const kernelPeakMs = kernelValuesMeasured
    ? Math.max(snapshot.kernel.isrLatencyMs.value!, snapshot.kernel.dpcLatencyMs.value!)
    : null;

  return (
    <div className={`min-h-screen bg-[#030508] text-slate-100 p-6 md:p-12 flex flex-col items-center justify-center font-sans selection:bg-cyan-500 selection:text-black ${className}`}>
      
      {/* Contenedor Ejecutivo Obsidian Glassmorphism */}
      <div className={`w-full max-w-6xl bg-slate-900/60 backdrop-blur-3xl border rounded-[3rem] p-8 md:p-14 shadow-2xl relative overflow-hidden transition-all duration-700 ${glowColor}`}>
        
        {/* Cabecera Comercial */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-10 border-b border-slate-800/80 pb-8 gap-6">
          <div>
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-cyan-400 animate-ping"></span>
              <span className="text-xs uppercase tracking-[0.25em] text-cyan-400 font-mono font-bold">{t.brand}</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                [{snapshot.overallProvenance}]
              </span>
            </div>
            <h1 className="text-4xl md:text-5xl font-extralight tracking-tight text-white mt-2">
              Mundo Evo <span className="font-semibold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">Ultimate</span>
            </h1>
          </div>

          {/* Navegador Completo de Módulos */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-slate-950/90 border border-slate-800/90 rounded-2xl p-1.5 font-mono text-xs overflow-x-auto shadow-inner">
              <button 
                onClick={() => setActiveModule('sandbox')}
                className={`px-3.5 py-2.5 rounded-xl transition-all duration-300 cursor-pointer ${activeModule === 'sandbox' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/50 shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                🔬 {t.sandboxModule}
              </button>
              <button 
                onClick={() => setActiveModule('truth')}
                className={`px-3.5 py-2.5 rounded-xl transition-all duration-300 cursor-pointer ${activeModule === 'truth' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/50 shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {t.truthModule}
              </button>
              <button 
                onClick={() => setActiveModule('dpc')}
                className={`px-3.5 py-2.5 rounded-xl transition-all duration-300 cursor-pointer ${activeModule === 'dpc' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/50 shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {t.dpcModule}
              </button>
              <button 
                onClick={() => setActiveModule('hardware')}
                className={`px-3.5 py-2.5 rounded-xl transition-all duration-300 cursor-pointer ${activeModule === 'hardware' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/50 shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {t.hardwareModule}
              </button>
              <button 
                onClick={() => setActiveModule('remediation')}
                className={`px-3.5 py-2.5 rounded-xl transition-all duration-300 cursor-pointer ${activeModule === 'remediation' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/50 shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {t.remediationModule}
              </button>
              <button 
                onClick={() => setActiveModule('instructions')}
                className={`px-3.5 py-2.5 rounded-xl transition-all duration-300 cursor-pointer ${activeModule === 'instructions' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/50 shadow-md' : 'text-amber-400/80 hover:text-amber-300'}`}
              >
                📖 {t.instructionsModule}
              </button>
            </div>

            {/* Selector Global de Idioma */}
            <div className="flex bg-slate-950/90 border border-slate-800/90 rounded-2xl p-1 font-mono text-xs shadow-inner">
              {(['es', 'en', 'pt'] as Language[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-3 py-2 rounded-xl uppercase transition-all cursor-pointer ${lang === l ? 'bg-cyan-500/20 text-cyan-400 font-bold border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  {l}
                </button>
              ))}
            </div>

            {/* Historial Térmico Recharts */}
            <button
              type="button"
              onClick={() => setShowThermalModal(true)}
              className="px-3 py-2 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer shadow-sm hover:scale-[1.02]"
              title="Abrir Historial Térmico"
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">{t.thermalModalBtn}</span>
            </button>

            {onSwitchToDeepDive && (
              <button
                type="button"
                onClick={onSwitchToDeepDive}
                className="px-3 py-2 rounded-2xl bg-slate-950/80 hover:bg-slate-900 border border-slate-800 text-slate-300 text-xs font-mono transition-all cursor-pointer"
              >
                {t.deepDiveBtn}
              </button>
            )}
          </div>
        </div>

        {/* Spotlight Command Bar (Ctrl + K) con Live Bridge Tag */}
        <div className="mb-8 relative">
          <input 
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full bg-slate-950/80 border border-slate-800/90 text-slate-200 text-sm font-mono px-6 py-4.5 rounded-2xl focus:outline-none focus:border-cyan-500 transition-all shadow-inner"
          />
          <div className="absolute right-5 top-4.5 flex items-center gap-2">
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleLiveBridgeScan}
              disabled={isScanningLive}
              className="text-[10px] font-mono bg-slate-800 hover:bg-slate-700 text-cyan-400 px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50 hover:border-cyan-500/50"
              title="Solicitar inventario CIM mediante EVO Local Agent emparejado; no ejecuta comandos arbitrarios"
            >
              <Command className={`w-2.5 h-2.5 ${isScanningLive ? 'animate-spin text-amber-400' : ''}`} />
              {isScanningLive ? 'SCANNING...' : 'LIVE AGENT'}
            </button>
            {liveBridgeMessage && (
              <span className="text-[9px] text-amber-300 max-w-md" role="status">{liveBridgeMessage}</span>
            )}
          </div>
        </div>

        {/* Input de Marca Blanca */}
        <div className="mb-10 p-5 rounded-2xl bg-slate-950/60 border border-slate-800/90 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg">
          <label className="text-xs text-slate-400 font-mono tracking-wide">{t.workshopLabel}</label>
          <input 
            type="text" 
            value={workshopName} 
            onChange={(e) => setWorkshopName(e.target.value)}
            placeholder={t.workshopPlaceholder}
            className="bg-slate-900 border border-slate-700 text-slate-200 text-xs font-mono px-5 py-3 rounded-xl focus:outline-none focus:border-cyan-500 w-full md:w-96 transition-all shadow-inner"
          />
        </div>

        {/* MÓDULO PRINCIPAL: BANCO DE PRUEBAS CON TELEMETRÍA EN VIVO (SANDBOX) */}
        {activeModule === 'sandbox' && (
          <div className="flex flex-col gap-8 mb-10">
            <div className="p-6 rounded-3xl bg-slate-950/80 border border-slate-800/90 flex flex-col gap-2 shadow-xl">
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
                <span className="text-xs font-mono text-cyan-400 flex items-center gap-2 flex-wrap">
                  <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                  {snapshot.overallProvenance === 'UNKNOWN' ? 'SIN REGISTRO DE HARDWARE · BANCO INDEPENDIENTE' : 'REGISTRO ACTIVO (NO ES EL BANCO FPS)'}: {snapshot.cpu.model} · RAM {formatNullableMetric(snapshot.memory.totalGb, 'GB')} {snapshot.memory.moduleType} @ {formatNullableMetric(snapshot.memory.configuredSpeedMts, 'MT/s')}
                </span>
                <span className="px-3 py-1 bg-cyan-500/10 text-cyan-300 text-xs font-mono rounded-lg border border-cyan-500/30">
                  REGISTRO [{snapshot.overallProvenance}]
                </span>
              </div>
              <h2 className="text-2xl font-light text-white mt-1">{t.sandboxTitle}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{t.sandboxDesc}</p>
            </div>

            {/* Selectores de Ensamblaje Cruzado */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-col gap-3 shadow-inner">
                <div className="flex justify-between items-center">
                  <label className="text-xs uppercase font-mono text-cyan-400 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5" /> Procesador (CPU)
                  </label>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${selectedCpu === 'i3_1220p' ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-purple-500/20 text-purple-300 border-purple-500/40'}`}>
                    {selectedCpu === 'i3_1220p' ? 'REFERENCE' : 'SIMULATED'}
                  </span>
                </div>
                <select 
                  value={selectedCpu} 
                  onChange={(e) => setSelectedCpu(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs font-mono p-3 rounded-xl focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {SANDBOX_OPTIONS.cpu.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div className="p-5 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-col gap-3 shadow-inner">
                <div className="flex justify-between items-center">
                  <label className="text-xs uppercase font-mono text-cyan-400 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" /> Tarjeta Gráfica (GPU)
                  </label>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${selectedGpu === 'uhd_intel' ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-purple-500/20 text-purple-300 border-purple-500/40'}`}>
                    {selectedGpu === 'uhd_intel' ? 'REFERENCE' : 'SIMULATED'}
                  </span>
                </div>
                <select 
                  value={selectedGpu} 
                  onChange={(e) => setSelectedGpu(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs font-mono p-3 rounded-xl focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {SANDBOX_OPTIONS.gpu.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>

              <div className="p-5 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-col gap-3 shadow-inner">
                <div className="flex justify-between items-center">
                  <label className="text-xs uppercase font-mono text-cyan-400 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" /> Memoria RAM & Bus
                  </label>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${selectedRam === 'ddr5_5600' ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-purple-500/20 text-purple-300 border-purple-500/40'}`}>
                    {selectedRam === 'ddr5_5600' ? 'REFERENCE' : 'SIMULATED'}
                  </span>
                </div>
                <select 
                  value={selectedRam} 
                  onChange={(e) => setSelectedRam(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs font-mono p-3 rounded-xl focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {SANDBOX_OPTIONS.ram.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>

              <div className="p-5 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-col gap-3 shadow-inner">
                <div className="flex justify-between items-center">
                  <label className="text-xs uppercase font-mono text-cyan-400 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" /> Refrigeración & Térmica
                  </label>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${selectedCooling === 'copper_vapor' ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-purple-500/20 text-purple-300 border-purple-500/40'}`}>
                    {selectedCooling === 'copper_vapor' ? 'REFERENCE' : 'SIMULATED'}
                  </span>
                </div>
                <select 
                  value={selectedCooling} 
                  onChange={(e) => setSelectedCooling(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs font-mono p-3 rounded-xl focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {SANDBOX_OPTIONS.cooling.map(cl => <option key={cl.id} value={cl.id}>{cl.name}</option>)}
                </select>
              </div>
            </div>

            {/* Selector de Título para la Simulación Cruzada */}
            <div className="flex items-center gap-3 overflow-x-auto py-2 font-mono text-xs">
              <span className="text-slate-400 whitespace-nowrap">Título Auditado:</span>
              <div className="flex gap-2">
                {INDIVIDUAL_GAMES.map(g => (
                  <button
                    key={g.id}
                    onClick={() => setSelectedGameId(g.id)}
                    className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                      selectedGameId === g.id 
                        ? 'bg-cyan-500/20 border border-cyan-500 text-cyan-300 font-bold shadow-md' 
                        : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Panel de Métricas en Tiempo Real con Etiquetado Epistemológico */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="p-6 rounded-3xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between shadow-xl">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400 font-mono tracking-wider">{currentGame.name.toUpperCase()} (FPS)</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${simulationResult.provenance === 'ESTIMATED' ? 'bg-amber-500/15 text-amber-300 border-amber-500/40' : 'bg-purple-500/20 text-purple-300 border-purple-500/40'}`}>
                    [{simulationResult.provenance}]
                  </span>
                </div>
                <span className="text-4xl font-extralight text-white mt-2 font-mono">{simulationResult.baseFps} <span className="text-sm text-slate-500">FPS</span></span>
                <span className="text-xs text-cyan-400 font-mono mt-1">Multiplicador: {((simulationResult.baseFps / currentGame.empiricalBaseline.avgFps) || 1).toFixed(2)}x</span>
              </div>
              <div className="p-6 rounded-3xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between shadow-xl">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400 font-mono tracking-wider">1% LOW PROYECTADO</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${simulationResult.provenance === 'ESTIMATED' ? 'bg-amber-500/15 text-amber-300 border-amber-500/40' : 'bg-purple-500/20 text-purple-300 border-purple-500/40'}`}>
                    [{simulationResult.provenance}]
                  </span>
                </div>
                <span className="text-4xl font-extralight text-cyan-400 mt-2 font-mono">{simulationResult.low1Pct} <span className="text-sm text-slate-500">FPS</span></span>
                <span className="text-xs text-slate-500 font-mono mt-1">Mínimo sostenido</span>
              </div>
              <div className="p-6 rounded-3xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between shadow-xl">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400 font-mono tracking-wider">TEMPERATURA MODELADA</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${simulationResult.provenance === 'ESTIMATED' ? 'bg-amber-500/15 text-amber-300 border-amber-500/40' : 'bg-purple-500/20 text-purple-300 border-purple-500/40'}`}>
                    [{simulationResult.provenance}]
                  </span>
                </div>
                <span className={`text-4xl font-extralight mt-2 font-mono ${simulationResult.temp > 82 ? 'text-amber-400' : 'text-emerald-400'}`}>{simulationResult.temp}°C</span>
                <span className="text-xs text-slate-500 font-mono mt-1">{simulationResult.temp > 82 ? 'Estrés Térmico' : 'Disipación Nominal'}</span>
              </div>
              <div className="p-6 rounded-3xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between shadow-xl">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400 font-mono tracking-wider">SUMA NOMINAL DE COMPONENTES</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border bg-cyan-500/20 text-cyan-300 border-cyan-500/40">
                    [ESTIMATED]
                  </span>
                </div>
                <span className="text-4xl font-extralight text-indigo-400 mt-2 font-mono">{simulationResult.power} W</span>
                <span className="text-xs text-slate-500 font-mono mt-1">PSU requerida: UNKNOWN (picos/transitorios y fabricante no modelados)</span>
              </div>
            </div>

            {/* Visualización Recharts de Impacto de Componentes Cruzados */}
            <div className="p-6 md:p-8 rounded-3xl bg-slate-950/90 border border-slate-800 flex flex-col gap-6 shadow-2xl relative overflow-hidden">
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-800/80 pb-5">
                <div>
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-cyan-400" />
                    <span className="text-xs uppercase tracking-widest text-cyan-400 font-mono font-bold">
                      ANÁLISIS COMPARATIVO // MOTOR GRÁFICO RECHARTS
                    </span>
                    <span className="text-[10px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-800/80 px-2 py-0.5 rounded">
                      [{simulationResult.provenance}]
                    </span>
                  </div>
                  <h3 className="text-xl font-light text-white mt-1">
                    {t.sandboxChartTitle}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {t.sandboxChartSubtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-cyan-950/60 border border-cyan-800/60 font-mono text-xs shadow-inner">
                    <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="text-slate-400">{t.avgGainLabel}</span>
                    <span className="text-cyan-300 font-bold">{averageGainMultiplier}</span>
                  </div>

                  <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1 font-mono text-xs">
                    <button
                      type="button"
                      onClick={() => setChartViewMode('all')}
                      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                        chartViewMode === 'all'
                          ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.chartAllView}
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartViewMode('simulated')}
                      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                        chartViewMode === 'simulated'
                          ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.chartFocusView}
                    </button>
                  </div>
                </div>
              </div>

              {/* Contenedor del Gráfico Recharts */}
              <div className="w-full h-80 md:h-96">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={crossComparisonData}
                    margin={{ top: 20, right: 20, left: -10, bottom: 25 }}
                    onClick={(state: any) => {
                      if (state && state.activePayload && state.activePayload[0]?.payload?.id) {
                        setSelectedGameId(state.activePayload[0].payload.id);
                      }
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis
                      dataKey="name"
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
                      tickLine={false}
                      unit=" FPS"
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-slate-950/95 border border-cyan-500/50 rounded-2xl p-4 shadow-2xl backdrop-blur-xl font-mono text-xs min-w-[240px]">
                              <div className="flex justify-between items-center mb-2.5 pb-2 border-b border-slate-800">
                                <span className="font-bold text-white text-sm">{data.name}</span>
                                <span className="text-[10px] text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/80">
                                  [{data.provenance}]
                                </span>
                              </div>
                              <div className="space-y-1.5">
                                <div className="flex justify-between items-center">
                                  <span className="text-slate-400">Base de Referencia (iGPU) [REFERENCE]:</span>
                                  <span className="text-slate-200 font-semibold">{data.baseFps} FPS</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-cyan-400 font-medium">Proyectado [{data.provenance}]:</span>
                                  <span className="text-cyan-300 font-bold text-sm">{data.simulatedFps} FPS</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-emerald-400">1% Low Proyectado:</span>
                                  <span className="text-emerald-300 font-semibold">{data.simulatedLow1Pct} FPS</span>
                                </div>
                                <div className="flex justify-between items-center pt-2 mt-1 border-t border-slate-800/80 text-[11px]">
                                  <span className="text-amber-400">Delta Silicio:</span>
                                  <span className="text-amber-300 font-bold">+{data.deltaGain} FPS ({data.gainPercent})</span>
                                </div>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Legend
                      wrapperStyle={{
                        paddingTop: '16px',
                        fontFamily: 'monospace',
                        fontSize: '11px',
                      }}
                    />
                    <ReferenceLine
                      y={60}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      label={{
                        value: t.target60,
                        fill: '#10b981',
                        fontSize: 10,
                        position: 'insideTopLeft',
                        fontFamily: 'monospace',
                      }}
                    />
                    <ReferenceLine
                      y={144}
                      stroke="#06b6d4"
                      strokeDasharray="4 4"
                      label={{
                        value: t.target144,
                        fill: '#06b6d4',
                        fontSize: 10,
                        position: 'insideTopLeft',
                        fontFamily: 'monospace',
                      }}
                    />
                    {chartViewMode === 'all' && (
                      <Bar
                        dataKey="baseFps"
                        name={t.barBaseLabel}
                        fill="#334155"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={45}
                      />
                    )}
                    <Bar
                      dataKey="simulatedFps"
                      name={t.barSimulatedLabel}
                      fill="#06b6d4"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={45}
                    >
                      {crossComparisonData.map((entry) => (
                        <Cell
                          key={`cell-sim-${entry.id}`}
                          fill={entry.isSelected ? '#38bdf8' : '#0284c7'}
                          stroke={entry.isSelected ? '#38bdf8' : 'none'}
                          strokeWidth={entry.isSelected ? 2 : 0}
                          className="transition-all duration-300 hover:opacity-80 cursor-pointer"
                        />
                      ))}
                    </Bar>
                    <Bar
                      dataKey="simulatedLow1Pct"
                      name={t.barLow1PctLabel}
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={45}
                    >
                      {crossComparisonData.map((entry) => (
                        <Cell
                          key={`cell-low-${entry.id}`}
                          fill={entry.isSelected ? '#34d399' : '#059669'}
                          className="transition-all duration-300 hover:opacity-80 cursor-pointer"
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Barra inferior interactiva con indicación de clic */}
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-3 border-t border-slate-800/80 font-mono text-xs text-slate-400">
                <span className="flex items-center gap-1.5 text-cyan-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.chartClickHint}
                </span>
                <span className="text-[11px] bg-slate-900 px-3 py-1 rounded-lg border border-slate-800 text-slate-300">
                  Auditando: <strong className="text-white">{currentGame.name}</strong> ({crossComparisonData.find(d => d.id === selectedGameId)?.simulatedFps} FPS)
                </span>
              </div>
            </div>

            {/* Diagnóstico Predictivo */}
            <div className="p-8 rounded-3xl bg-slate-950/90 border border-cyan-500/40 flex flex-col gap-3 shadow-2xl">
              <div className="flex justify-between items-center">
                <span className="text-xs uppercase tracking-widest text-cyan-400 font-mono font-bold">
                  HIPÓTESIS DEL MODELO DE SILICIO // NO ES DIAGNÓSTICO MEDIDO
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-800/80">
                  [{simulationResult.provenance}]
                </span>
              </div>
              <p className="text-xl text-slate-100 font-light">
                {simulationResult.bottleneck}
              </p>
              <div className="text-xs text-slate-400 font-mono mt-2 leading-relaxed">
                * Hipótesis acotada al modelo y sus multiplicadores. No demuestra el cuello de botella de tu equipo ni garantiza una mejora de compra; verificá con PresentMon/sensores y una carga reproducible.
              </div>
            </div>
          </div>
        )}

        {/* MÓDULO: SUPERFICIE DE VERDAD */}
        {activeModule === 'truth' && (
          <>
            <div className="mb-10">
              <div className="flex justify-between items-center mb-5">
                <span className="text-xs uppercase tracking-[0.2em] text-slate-400 font-mono font-semibold">{t.selectGameTitle}</span>
                <span className="text-[11px] font-mono text-cyan-400 bg-cyan-950/40 px-3 py-1 rounded-full border border-cyan-800/50">
                  Mostrando {filteredGames.length} títulos validados [REFERENCE]
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                {filteredGames.map((game) => {
                  const isSelected = selectedGameId === game.id;
                  const descText = lang === 'en' ? game.descEn : lang === 'pt' ? game.descPt : game.descEs;
                  const displayFps = userModeTweaksActive ? game.empiricalTweaked.avgFps : game.empiricalBaseline.avgFps;
                  const displayLow1Pct = userModeTweaksActive ? game.empiricalTweaked.low1PctFps : game.empiricalBaseline.low1PctFps;
                  
                  return (
                    <button
                      key={game.id}
                      onClick={() => setSelectedGameId(game.id)}
                      className={`p-6 rounded-3xl text-left transition-all duration-300 transform hover:-translate-y-1.5 border flex flex-col justify-between cursor-pointer ${
                        isSelected 
                          ? 'bg-gradient-to-br from-cyan-500/20 to-blue-600/10 border-cyan-500/70 text-white shadow-2xl shadow-cyan-950/80 scale-[1.02] ring-2 ring-cyan-500/30' 
                          : 'bg-slate-950/60 border-slate-800/90 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <div>
                        <div className="flex justify-between items-center">
                          <div className="text-[10px] uppercase tracking-widest text-cyan-400 font-mono">{game.genre}</div>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-amber-300">
                            {(userModeTweaksActive ? game.empiricalTweaked : game.empiricalBaseline).provenance}
                          </span>
                        </div>
                        <div className="text-lg font-medium text-white mt-1.5">{game.name}</div>
                        <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{descText}</div>
                      </div>
                      <div className="mt-6 pt-4 border-t border-slate-900/90 flex justify-between items-baseline font-mono">
                        <span className="text-2xl font-light text-white">{displayFps} <span className="text-[10px] text-slate-400">FPS</span></span>
                        <span className="text-xs text-cyan-400 font-semibold">1% Low: {displayLow1Pct}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="p-6 rounded-3xl bg-slate-950/70 border border-slate-800/90 flex flex-col justify-between shadow-xl">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400 font-mono tracking-wider">FPS PROMEDIO DE REFERENCIA ({currentGame.name.toUpperCase()})</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    [{engineState.provenance}]
                  </span>
                </div>
                <span className="text-5xl font-extralight text-white mt-3 font-mono tracking-tighter">{engineState?.baseFps} <span className="text-base text-slate-500">FPS</span></span>
              </div>
              <div className="p-6 rounded-3xl bg-slate-950/70 border border-slate-800/90 flex flex-col justify-between shadow-xl">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400 font-mono tracking-wider">1% LOW DE REFERENCIA</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    [{engineState.provenance}]
                  </span>
                </div>
                <span className="text-5xl font-extralight text-cyan-400 mt-3 font-mono tracking-tighter">{engineState?.low1Pct} <span className="text-base text-slate-500">FPS</span></span>
              </div>
              <div 
                onClick={() => setShowThermalModal(true)}
                className="p-6 rounded-3xl bg-slate-950/70 border border-slate-800/90 flex flex-col justify-between shadow-xl hover:border-amber-500/50 cursor-pointer transition-all group"
                title="Abrir Historial Térmico"
              >
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400 group-hover:text-amber-300 font-mono tracking-wider flex items-center gap-1.5 transition-colors">
                    <Flame className="w-3.5 h-3.5 text-amber-500" />
                    ESTADO TÉRMICO Y BUS
                  </span>
                  <span className="text-[10px] text-amber-400 font-mono underline">Ver gráfico</span>
                </div>
                <span className="text-base font-light text-slate-200 mt-3 font-mono">{engineState?.thermal}</span>
              </div>
            </div>

            <div className="mb-10 p-8 rounded-3xl bg-slate-950/90 border border-slate-800/90 flex flex-col gap-4 shadow-2xl">
              <div className="flex justify-between items-center">
                <span className="text-xs uppercase tracking-[0.2em] text-slate-400 font-mono">{t.verdictTitle}</span>
                <span className="text-xs font-mono text-cyan-400 bg-cyan-950/60 border border-cyan-800 px-4 py-1.5 rounded-xl shadow-sm">
                  {t.globalPercentile} <strong className="text-white">{engineState?.percentile}</strong>
                </span>
              </div>
              <p className="text-xl text-slate-200 font-light leading-relaxed">
                {engineState?.verdict}
              </p>
              <div className="flex flex-wrap gap-6 mt-3 pt-4 border-t border-slate-900 text-xs font-mono text-slate-400">
                <span>CPU: {snapshot.cpu.model} ({formatNullableMetric(snapshot.cpu.cores)} cores / {formatNullableMetric(snapshot.cpu.threads)} threads)</span>
                <span>GPU: {snapshot.gpu.model} · VRAM dedicada {formatNullableMetric(snapshot.gpu.vramDedicatedGb, 'GB')}</span>
                <span>RAM: {formatNullableMetric(snapshot.memory.totalGb, 'GB')} {snapshot.memory.moduleType} @ {formatNullableMetric(snapshot.memory.configuredSpeedMts, 'MT/s')} · SPD {formatNullableMetric(snapshot.memory.spdSpeedMts, 'MT/s')} · canales {formatNullableMetric(snapshot.memory.channels)}</span>
              </div>
            </div>
          </>
        )}

        {/* MÓDULO: DPC & ISR AUDIT */}
        {activeModule === 'dpc' && (
          <div className="mb-10 p-10 rounded-3xl bg-slate-950/90 border border-slate-800/90 flex flex-col gap-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-5">
              <div>
                <span className="text-xs uppercase tracking-widest text-cyan-400 font-mono font-bold">SUBSYSTEM // KERNEL INTERRUPT AUDIT</span>
                <h2 className="text-3xl font-light text-white mt-1">Auditoría de Latencia DPC & ISR</h2>
              </div>
              <span className={`px-4 py-1.5 font-mono text-xs rounded-2xl font-bold border ${kernelPeakMs === null ? 'bg-slate-800/60 border-slate-700 text-slate-300' : kernelPeakMs < 0.4 ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-amber-500/10 border-amber-500/30 text-amber-300'}`}>
                {kernelPeakMs === null ? 'ESTADO UNKNOWN · SIN DOS PICOS ETW MEDIDOS' : kernelPeakMs < 0.4 ? `PICO MEDIDO ${formatNullableMetric(kernelPeakMs, 'ms')} (< 0,4 ms)` : `ATENCIÓN · PICO MEDIDO ${formatNullableMetric(kernelPeakMs, 'ms')}`} [{snapshot.kernel.provenance}]
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-inner">
                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span>ISR Latency Peak</span>
                  <span className="text-[10px] text-cyan-400 border border-cyan-500/30 px-1 rounded">{snapshot.kernel.isrLatencyMs.provenance}</span>
                </div>
                <div className="text-3xl font-light text-white mt-2">{formatNullableMetric(snapshot.kernel.isrLatencyMs.value, 'ms')}</div>
                <div className="text-[11px] text-slate-500 mt-1">{snapshot.kernel.isrLatencyMs.source}</div>
              </div>
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-inner">
                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span>DPC Execution Spike</span>
                  <span className="text-[10px] text-cyan-400 border border-cyan-500/30 px-1 rounded">{snapshot.kernel.dpcLatencyMs.provenance}</span>
                </div>
                <div className="text-3xl font-light text-cyan-400 mt-2">{formatNullableMetric(snapshot.kernel.dpcLatencyMs.value, 'ms')}</div>
                <div className="text-[11px] text-slate-500 mt-1">{snapshot.kernel.dpcLatencyMs.source}</div>
              </div>
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-inner">
                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span>Driver Culprit Check</span>
                  <span className="text-[10px] text-cyan-400 border border-cyan-500/30 px-1 rounded">{snapshot.kernel.provenance}</span>
                </div>
                <div className="text-base font-semibold text-slate-300 mt-2">{snapshot.kernel.culpritDriver}</div>
                <div className="text-[11px] text-slate-500 mt-1">Timer Resolution del host: {formatNullableMetric(snapshot.kernel.timerResolutionMs, 'ms')} · la simulación de políticas no lo modifica</div>
              </div>
            </div>
          </div>
        )}

        {/* MÓDULO: HARDWARE (BUS DDR5 Y VRAM) */}
        {activeModule === 'hardware' && (
          <div className="mb-10 p-10 rounded-3xl bg-slate-950/90 border border-slate-800/90 flex flex-col gap-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-5">
              <div>
                <span className="text-xs uppercase tracking-widest text-cyan-400 font-mono font-bold">SUBSYSTEM // SILICON BUS & MEMORY</span>
                <h2 className="text-3xl font-light text-white mt-1">Telemetría de Canales de Memoria</h2>
              </div>
              <span className="px-4 py-1.5 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-mono text-xs rounded-2xl font-bold">
                {snapshot.memory.channels !== null && snapshot.memory.channels > 0 ? `${snapshot.memory.channels === 2 ? 'DUAL-CHANNEL' : snapshot.memory.channels === 1 ? 'SINGLE-CHANNEL' : `${snapshot.memory.channels} CANALES REPORTADOS`} · ${snapshot.memory.moduleType}` : 'CANALES // UNKNOWN'} [{snapshot.memory.provenance}]
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-sm">
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col gap-3 shadow-inner">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400">Velocidad configurada vs. SPD nominal</span>
                  <span className="text-[10px] text-cyan-400 border border-cyan-500/30 px-1 rounded">{snapshot.memory.provenance}</span>
                </div>
                <span className="text-2xl text-white">
                  {formatNullableMetric(snapshot.memory.configuredSpeedMts, 'MT/s')} <span className="text-xs text-slate-400">(configurada)</span> / {formatNullableMetric(snapshot.memory.spdSpeedMts, 'MT/s')} <span className="text-xs text-slate-400">(SPD)</span>
                </span>
                <span className="text-xs text-slate-500">
                  PHY teórico: {formatNullableMetric(snapshot.memory.effectiveBandwidthGbps.theoreticalGBps, 'GB/s')} [CALCULATED si hay canales + MT/s] · Efectivo: {formatNullableMetric(snapshot.memory.effectiveBandwidthGbps.value, 'GB/s')} [{snapshot.memory.effectiveBandwidthGbps.provenance}]
                </span>
              </div>
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col gap-3 shadow-inner">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400">VRAM dedicada y asignación compartida</span>
                  <span className="text-[10px] text-cyan-400 border border-cyan-500/30 px-1 rounded">{snapshot.gpu.vramSharedGb === null ? 'UNKNOWN' : snapshot.gpu.provenance}</span>
                </div>
                <span className="text-2xl text-cyan-400">Dedicada {formatNullableMetric(snapshot.gpu.vramDedicatedGb, 'GB')} · Compartida {formatNullableMetric(snapshot.gpu.vramSharedGb, 'GB')}</span>
                <span className="text-xs text-slate-500">
                  Modelo registrado: {snapshot.gpu.model} · Controlador: {snapshot.gpu.driverVersion}. No se deduce iGPU/EUs ni VRAM compartida desde el nombre.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* MÓDULO: CHECKLIST NO EJECUTABLE */}
        {activeModule === 'remediation' && (
          <div className="mb-10 p-6 md:p-10 rounded-3xl bg-slate-950/90 border border-slate-800/90 flex flex-col gap-6 font-mono shadow-2xl">
            <div>
              <span className="text-xs uppercase tracking-widest text-cyan-400 font-bold">CHECKLIST // SIN CAMBIOS EN EL SISTEMA OPERATIVO</span>
              <h2 className="text-3xl font-light text-white mt-1">Paquete descriptivo y verificación externa</h2>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                El ZIP contiene únicamente el registro JSON nullable, un informe TXT, un manifiesto SHA-256 y una guía. No incluye .cmd, .ps1 ni ejecutables; no modifica afinidad, timer, registro, voltaje ni esquemas de energía de {snapshot.cpu.model}.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-300 shadow-inner space-y-3">
              <div><code>[NO EJECUTADO] Afinidad P-Core: topología P/E del registro = pCores {formatNullableMetric(snapshot.cpu.pCores)} / eCores {formatNullableMetric(snapshot.cpu.eCores)}. No asumir cores 0–3.</code></div>
              <div><code>[NO EJECUTADO] Timer del host: {formatNullableMetric(snapshot.kernel.timerResolutionMs, 'ms')}. El selector de políticas sólo cambia el escenario de referencia.</code></div>
              <div><code>[PENDIENTE] Repetir la misma carga y capturar FPS/1% low con PresentMon y DPC/ISR con ETW antes de atribuir mejoras.</code></div>
              <div><code>[INTEGRIDAD] SHA-256 del payload canónico y de cada archivo UTF-8 incluido en SHA256SUMS.txt; no equivale a firma de autoría ni certificación.</code></div>
            </div>
          </div>
        )}

        {/* MÓDULO: INSTRUCTIONS */}
        {activeModule === 'instructions' && (
          <div className="mb-10 p-6 md:p-10 rounded-3xl bg-slate-950/95 border border-amber-500/40 flex flex-col gap-8 text-slate-200 shadow-2xl">
            <div className="border-b border-slate-800 pb-5">
              <span className="text-xs uppercase tracking-[0.25em] text-amber-400 font-mono font-bold">MANUAL TÉCNICO // ALCANCE Y LÍMITES</span>
              <h2 className="text-3xl font-light text-white mt-1">Cómo separar referencia, registro y medición</h2>
              <p className="text-sm text-slate-400 mt-2">Guía operativa para no confundir un escenario pedagógico con una captura del equipo ni con una certificación.</p>
            </div>
            <div className="p-6 md:p-8 rounded-3xl bg-slate-900/90 border border-slate-800 flex flex-col gap-4 shadow-xl">
              <span className="self-start px-4 py-1.5 bg-cyan-500/20 text-cyan-400 font-mono text-xs rounded-2xl font-bold">PISTA A // USUARIO</span>
              <ol className="list-decimal list-inside text-sm text-slate-300 space-y-3 leading-relaxed">
                <li><strong className="text-white">Leé la referencia:</strong> FPS y 1% low pertenecen al escenario fijo i3-1220P/UHD [ESTIMATED], no al procesador mostrado en tu registro.</li>
                <li><strong className="text-white">Explorá el Sandbox:</strong> los componentes alternativos y el botón de políticas cambian sólo la proyección [SIMULATED]. No aplican tweaks ni restauran Windows.</li>
                <li><strong className="text-white">Comprobá en tu PC:</strong> repetí exactamente la misma escena, versión, resolución y duración; capturá baseline e intervención con herramientas externas.</li>
                <li><strong className="text-white">Exportá sin sobreafirmar:</strong> el TXT/ZIP documenta origen, UNKNOWN y hashes SHA-256. La etiqueta de taller es USER_ENTERED y no certifica resultados.</li>
              </ol>
            </div>
            <div className="p-6 md:p-8 rounded-3xl bg-slate-900/90 border border-slate-800 flex flex-col gap-4 shadow-xl">
              <span className="self-start px-4 py-1.5 bg-amber-500/20 text-amber-400 font-mono text-xs rounded-2xl font-bold">PISTA B // INGENIERÍA</span>
              <div className="text-sm text-slate-300 space-y-4 leading-relaxed font-mono">
                <p><strong className="text-white font-sans text-base block mb-1">1. Memoria e iGPU/dGPU:</strong> sólo una iGPU sin VRAM dedicada comparte memoria del sistema de esa forma. El registro actual declara VRAM dedicada {formatNullableMetric(snapshot.gpu.vramDedicatedGb, 'GB')} y compartida {formatNullableMetric(snapshot.gpu.vramSharedGb, 'GB')}; no se infiere arquitectura por el nombre {snapshot.gpu.model}.</p>
                <p><strong className="text-white font-sans text-base block mb-1">2. Topología y drivers:</strong> P-Cores={formatNullableMetric(snapshot.cpu.pCores)}, E-Cores={formatNullableMetric(snapshot.cpu.eCores)}, ISR/DPC={snapshot.kernel.provenance}. Sin esos datos no se fijan máscaras de afinidad ni se declara dxgkrnl.sys como culpable.</p>
                <p><strong className="text-white font-sans text-base block mb-1">3. Protocolo mínimo de comprobación:</strong></p>
                <pre className="p-5 rounded-2xl bg-slate-950 text-cyan-200 text-xs overflow-x-auto border border-slate-800 whitespace-pre-wrap">{`1. Congelar build, drivers, resolución, escena y duración.
2. Capturar A y B con PresentMon (FPS avg + 1% low + frametimes).
3. Capturar ETW si se investigan ISR/DPC; conservar huecos como UNKNOWN.
4. Revertir cualquier cambio externo y verificar estado; no usar este ZIP como script.
5. Reportar delta descriptivo de esa ejecución, nunca ganancia universal.`}</pre>
              </div>
            </div>
          </div>
        )}

        {/* Botonera de Acción Global */}
        <div className="flex flex-col md:flex-row gap-5 mt-10 pt-8 border-t border-slate-800">
          <button 
            type="button"
            onClick={() => setUserModeTweaksActive(!userModeTweaksActive)}
            className={`flex-1 py-5 rounded-2xl font-semibold tracking-wide transition-all duration-300 shadow-2xl flex items-center justify-center gap-3 text-sm cursor-pointer ${
              userModeTweaksActive 
                ? 'bg-emerald-600/20 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-600/30' 
                : 'bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 text-white hover:shadow-cyan-500/40 hover:scale-[1.01] active:scale-[0.99]'
            }`}
          >
            {userModeTweaksActive ? <span className="font-mono">{t.restoreBtn}</span> : <span className="font-mono">{t.optimizeBtn}</span>}
          </button>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-6 py-5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-mono text-xs transition-all duration-200 flex items-center justify-center shadow-md cursor-pointer"
            >
              DESCARGAR JSON (.JSON)
            </button>
            <button
              type="button"
              onClick={handleDownloadRemediationZip}
              disabled={downloadingZip}
              className="px-6 py-5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-mono text-xs transition-all duration-200 flex items-center justify-center hover:scale-[1.02] shadow-md cursor-pointer disabled:opacity-50"
            >
              {downloadingZip ? "..." : t.zipBtn}
            </button>
            <button
              type="button"
              onClick={handleExportPdfReport}
              disabled={exportingPdf}
              className="px-6 py-5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-400 font-mono text-xs transition-all duration-200 flex items-center justify-center hover:scale-[1.02] shadow-md cursor-pointer disabled:opacity-50"
            >
              {exportingPdf ? "..." : t.pdfBtn}
            </button>
          </div>
        </div>

      </div>

      {/* Modal Recharts de Historial Térmico */}
      <EvoThermalHistoryModal
        isOpen={showThermalModal}
        onClose={() => setShowThermalModal(false)}
        isOptimized={userModeTweaksActive}
        onToggleOptimization={() => setUserModeTweaksActive(!userModeTweaksActive)}
        cpuName={snapshot.cpu.model}
        lang={lang}
      />
    </div>
  );
};

export default EvoSingleTruthSurface;
