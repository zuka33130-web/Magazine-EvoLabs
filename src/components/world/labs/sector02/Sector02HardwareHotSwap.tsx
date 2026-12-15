import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Cpu, 
  Layers, 
  Zap, 
  Activity, 
  ArrowRight, 
  Sliders, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown, 
  Gauge,
  Microscope,
  Info,
  Flame,
  Thermometer,
  ShieldAlert,
  HardDrive,
  Tv,
  Sparkles,
  Download,
  FileText
} from 'lucide-react';
import { useEvoOperatingMode } from '../../../../hooks/useEvoOperatingMode';
import { UserHardwarePassport } from '../../../../types';
import { calculateRamLatency } from '../../../../utils/ramLatencyUtils';
import { knownPcieBandwidthGBps } from '../../../../utils/pcieBandwidth';
import { EVO_HARDWARE_PASSPORT_UPDATED_EVENT, loadPreferredHardwarePassport } from '../../../../services/hardwareRecordStorage';
import { sha256HexUtf8 } from '../../../../services/reportIntegrity';

interface CpuPreset {
  id: string;
  name: string;
  generationFamily: 'AMD Zen 3' | 'AMD Zen 4' | 'AMD Zen 5' | 'Intel 12ª Gen' | 'Intel 13/14ª Gen' | 'Intel 15ª Gen (Arrow Lake)';
  architecture: string;
  cores: string;
  baseClock: string;
  boostClock: string;
  l3CacheMb: number;
  has3dVCache: boolean;
  imcMode: string;
  tdpWatt: number;
  tjMaxC: number;
  relativeStutterResistance: number; // 0 - 100
}

const CPU_PRESETS: CpuPreset[] = [
  {
    id: '7800x3d',
    name: 'AMD Ryzen 7 7800X3D',
    generationFamily: 'AMD Zen 4',
    architecture: 'Zen 4 // 5nm TSMC // V-Cache 3D',
    cores: '8 Núcleos / 16 Hilos (Single CCD)',
    baseClock: '4.2 GHz',
    boostClock: '5.0 GHz',
    l3CacheMb: 96,
    has3dVCache: true,
    imcMode: '1:1 UCLK=MCLK (FCLK 2000 MHz)',
    tdpWatt: 120,
    tjMaxC: 89,
    relativeStutterResistance: 98,
  },
  {
    id: '9950x',
    name: 'AMD Ryzen 9 9950X',
    generationFamily: 'AMD Zen 5',
    architecture: 'Zen 5 // 4nm TSMC // Dual CCD',
    cores: '16 Núcleos / 32 Hilos',
    baseClock: '4.3 GHz',
    boostClock: '5.7 GHz',
    l3CacheMb: 64,
    has3dVCache: false,
    imcMode: '1:1 UCLK=MCLK (FCLK 2100 MHz)',
    tdpWatt: 170,
    tjMaxC: 95,
    relativeStutterResistance: 94,
  },
  {
    id: '5800x3d',
    name: 'AMD Ryzen 7 5800X3D',
    generationFamily: 'AMD Zen 3',
    architecture: 'Zen 3 // 7nm TSMC // AM4',
    cores: '8 Núcleos / 16 Hilos',
    baseClock: '3.4 GHz',
    boostClock: '4.5 GHz',
    l3CacheMb: 96,
    has3dVCache: true,
    imcMode: '1:1 FCLK 1900 MHz (DDR4)',
    tdpWatt: 105,
    tjMaxC: 90,
    relativeStutterResistance: 91,
  },
  {
    id: '14900ks',
    name: 'Intel Core i9-14900KS',
    generationFamily: 'Intel 13/14ª Gen',
    architecture: 'Raptor Lake Refresh // Intel 7',
    cores: '24 Núcleos (8P + 16E) / 32 Hilos',
    baseClock: '3.2 GHz',
    boostClock: '6.2 GHz',
    l3CacheMb: 36,
    has3dVCache: false,
    imcMode: 'Gear 2 (IMC a mitad de frecuencia)',
    tdpWatt: 320,
    tjMaxC: 100,
    relativeStutterResistance: 92,
  },
  {
    id: '285k',
    name: 'Intel Core Ultra 9 285K',
    generationFamily: 'Intel 15ª Gen (Arrow Lake)',
    architecture: 'Arrow Lake-S // TSMC N3B + Foveros',
    cores: '24 Núcleos (8P + 16E) / 24 Hilos',
    baseClock: '3.7 GHz',
    boostClock: '5.7 GHz',
    l3CacheMb: 36,
    has3dVCache: false,
    imcMode: 'Gear 2 / Dual Channel CUDIMM',
    tdpWatt: 250,
    tjMaxC: 105,
    relativeStutterResistance: 90,
  },
  {
    id: '12700k',
    name: 'Intel Core i7-12700K',
    generationFamily: 'Intel 12ª Gen',
    architecture: 'Alder Lake // Intel 7 Hybrid',
    cores: '12 Núcleos (8P + 4E) / 20 Hilos',
    baseClock: '3.6 GHz',
    boostClock: '5.0 GHz',
    l3CacheMb: 25,
    has3dVCache: false,
    imcMode: 'Gear 1 (DDR4) / Gear 2 (DDR5)',
    tdpWatt: 190,
    tjMaxC: 100,
    relativeStutterResistance: 84,
  },
  {
    id: '7600',
    name: 'AMD Ryzen 5 7600',
    generationFamily: 'AMD Zen 4',
    architecture: 'Zen 4 // 5nm TSMC // AM5 Base',
    cores: '6 Núcleos / 12 Hilos',
    baseClock: '3.8 GHz',
    boostClock: '5.1 GHz',
    l3CacheMb: 32,
    has3dVCache: false,
    imcMode: '1:1 UCLK=MCLK (FCLK 2000 MHz)',
    tdpWatt: 65,
    tjMaxC: 95,
    relativeStutterResistance: 78,
  },
  {
    id: '13600k',
    name: 'Intel Core i5-13600K',
    generationFamily: 'Intel 13/14ª Gen',
    architecture: 'Raptor Lake // Intel 7',
    cores: '14 Núcleos (6P + 8E) / 20 Hilos',
    baseClock: '3.5 GHz',
    boostClock: '5.1 GHz',
    l3CacheMb: 24,
    has3dVCache: false,
    imcMode: 'Gear 1 / Gear 2',
    tdpWatt: 181,
    tjMaxC: 100,
    relativeStutterResistance: 82,
  },
];

interface PciePreset {
  id: string;
  label: string;
  generation: string;
  lanes: 'x4' | 'x8' | 'x16';
  bandwidthGBs: number;
  gtPerSec: number;
  isBifurcatedWithM2: boolean;
  modeledPciePenaltyWeight: number;
  description: string;
}

const PCIE_PRESETS: PciePreset[] = [
  {
    id: 'pcie5_16',
    label: 'PCIe 5.0 x16 (Máximo Enlace)',
    generation: 'Gen 5',
    lanes: 'x16',
    bandwidthGBs: knownPcieBandwidthGBps('PCIe 5.0 x16')!,
    gtPerSec: 32,
    isBifurcatedWithM2: false,
    modeledPciePenaltyWeight: 0,
    description: 'Enlace PHY teórico completo; la carga útil depende de protocolo y dispositivo.',
  },
  {
    id: 'pcie5_8_bifurcated',
    label: 'PCIe 5.0 x8 (Escenario bifurcado con M.2)',
    generation: 'Gen 5',
    lanes: 'x8',
    bandwidthGBs: knownPcieBandwidthGBps('PCIe 5.0 x8')!,
    gtPerSec: 32,
    isBifurcatedWithM2: true,
    modeledPciePenaltyWeight: 2,
    description: 'Supuesto de diseño de placa: x8 PEG para GPU y carriles para M.2; confirmar en manual/lspci/CIM.',
  },
  {
    id: 'pcie4_16',
    label: 'PCIe 4.0 x16 (Enlace completo)',
    generation: 'Gen 4',
    lanes: 'x16',
    bandwidthGBs: knownPcieBandwidthGBps('PCIe 4.0 x16')!,
    gtPerSec: 16,
    isBifurcatedWithM2: false,
    modeledPciePenaltyWeight: 3,
    description: 'Enlace x16 teórico; no implica que toda GPU/carga lo sature ni certifica una placa.',
  },
  {
    id: 'pcie4_8',
    label: 'PCIe 4.0 x8 (Enlace negociado x8)',
    generation: 'Gen 4',
    lanes: 'x8',
    bandwidthGBs: knownPcieBandwidthGBps('PCIe 4.0 x8')!,
    gtPerSec: 16,
    isBifurcatedWithM2: false,
    modeledPciePenaltyWeight: 18,
    description: 'Puede ser interfaz nativa x8 o negociación limitada; no implica bifurcación con M.2.',
  },
  {
    id: 'pcie4_4',
    label: 'PCIe 4.0 x4 (Escenario de enlace limitado)',
    generation: 'Gen 4',
    lanes: 'x4',
    bandwidthGBs: knownPcieBandwidthGBps('PCIe 4.0 x4')!,
    gtPerSec: 16,
    isBifurcatedWithM2: false,
    modeledPciePenaltyWeight: 58,
    description: 'Escenario x4; topología CPU/chipset y efecto en texturas dependen de placa y carga.',
  },
  {
    id: 'pcie3_16',
    label: 'PCIe 3.0 x16 (Enlace Gen3 completo)',
    generation: 'Gen 3',
    lanes: 'x16',
    bandwidthGBs: knownPcieBandwidthGBps('PCIe 3.0 x16')!,
    gtPerSec: 8,
    isBifurcatedWithM2: false,
    modeledPciePenaltyWeight: 22,
    description: 'Codificación 128b/130b (Gen3); el menor ancho frente a Gen4/5 deriva de GT/s, no de 8b/10b.',
  },
];

export interface GpuPreset {
  id: string;
  name: string;
  vramGb: number;
  vramType: string;
  busWidthBit: number;
  memoryBusBit?: number;
  memoryBandwidthGBs?: number;
  tgpWatt?: number;
  defaultPcieId: string;
  tier: 'enthusiast' | 'high' | 'mid' | 'entry';
}

export const GPU_PRESETS: GpuPreset[] = [
  {
    id: 'rtx_4090',
    name: 'NVIDIA GeForce RTX 4090',
    vramGb: 24,
    vramType: 'GDDR6X',
    busWidthBit: 384,
    defaultPcieId: 'pcie4_16',
    tier: 'enthusiast',
  },
  {
    id: 'rtx_4070ti_s',
    name: 'NVIDIA GeForce RTX 4070 Ti SUPER',
    vramGb: 16,
    vramType: 'GDDR6X',
    busWidthBit: 256,
    defaultPcieId: 'pcie4_16',
    tier: 'high',
  },
  {
    id: 'rtx_4060',
    name: 'NVIDIA GeForce RTX 4060 (Líneas x8)',
    vramGb: 8,
    vramType: 'GDDR6',
    busWidthBit: 128,
    defaultPcieId: 'pcie4_8',
    tier: 'mid',
  },
  {
    id: 'rx_7900xtx',
    name: 'AMD Radeon RX 7900 XTX',
    vramGb: 24,
    vramType: 'GDDR6',
    busWidthBit: 384,
    defaultPcieId: 'pcie4_16',
    tier: 'enthusiast',
  },
  {
    id: 'rx_7800xt',
    name: 'AMD Radeon RX 7800 XT',
    vramGb: 16,
    vramType: 'GDDR6',
    busWidthBit: 256,
    defaultPcieId: 'pcie4_16',
    tier: 'high',
  },
  {
    id: 'rtx_3060',
    name: 'NVIDIA GeForce RTX 3060',
    vramGb: 12,
    vramType: 'GDDR6',
    busWidthBit: 192,
    defaultPcieId: 'pcie4_16',
    tier: 'mid',
  },
  {
    id: 'gtx_1650',
    name: 'NVIDIA GeForce GTX 1650',
    vramGb: 4,
    vramType: 'GDDR5',
    busWidthBit: 128,
    defaultPcieId: 'pcie3_16',
    tier: 'entry',
  },
];

type ChannelTopology = 'single' | 'dual' | 'quad';

interface CoolingPreset {
  id: string;
  name: string;
  dissipationCapacityWatt: number;
  hysteresisFactor: number;
  description: string;
}

const COOLING_PRESETS: CoolingPreset[] = [
  {
    id: 'stock_air',
    name: 'Disipador por Aire Estándar (120W)',
    dissipationCapacityWatt: 130,
    hysteresisFactor: 1.4,
    description: 'Cooler compacto de stock. Se satura rápidamente bajo cargas AVX2/AVX-512 prolongadas.',
  },
  {
    id: 'dual_tower_air',
    name: 'Disipador Doble Torre (250W)',
    dissipationCapacityWatt: 250,
    hysteresisFactor: 1.0,
    description: 'Seis a ocho heatpipes con dos ventiladores de 140mm. Excelente equilibrio acústico y térmico.',
  },
  {
    id: 'aio_240',
    name: 'Refrigeración Líquida AIO 240mm (280W)',
    dissipationCapacityWatt: 280,
    hysteresisFactor: 0.85,
    description: 'Radiador de 240mm con bomba de velocidad fija. Buena inercia térmica en sesiones de gaming.',
  },
  {
    id: 'aio_360',
    name: 'Refrigeración Líquida AIO 360mm / Custom (380W)',
    dissipationCapacityWatt: 380,
    hysteresisFactor: 0.65,
    description: 'Gran volumen de líquido y triple ventilador de 120mm. Máxima retención frente a picos térmicos.',
  },
];

export const Sector02HardwareHotSwap: React.FC<{initialFocus?:'cpu'}> = ({initialFocus}) => {
  const cpuSection = useRef<HTMLDivElement>(null);
  useEffect(()=>{if(initialFocus==='cpu')cpuSection.current?.scrollIntoView({block:'start'});},[initialFocus]);
  const { isPericial } = useEvoOperatingMode();

  // State
  const [selectedCpuId, setSelectedCpuId] = useState<string>('7800x3d');
  const [selectedGpuId, setSelectedGpuId] = useState<string>('rtx_4070ti_s');
  const [ramFrequency, setRamFrequency] = useState<number>(6000);
  const [ramCl, setRamCl] = useState<number>(30);
  const [channelTopology, setChannelTopology] = useState<ChannelTopology>('dual');
  const [selectedPcieId, setSelectedPcieId] = useState<string>('pcie4_16');
  const [targetBaseFps, setTargetBaseFps] = useState<number>(144);
  const [sustainedLoadPct, setSustainedLoadPct] = useState<number>(75);
  const [coolingPresetId, setCoolingPresetId] = useState<string>('dual_tower_air');

  const [hardwareRecord, setHardwareRecord] = useState<UserHardwarePassport | null>(() => loadPreferredHardwarePassport());

  // A PHYSICAL or USER_RECORD may supply an input explicitly; it never auto-rewrites the virtual scene.
  useEffect(() => {
    const loadHardware = () => setHardwareRecord(loadPreferredHardwarePassport());
    window.addEventListener(EVO_HARDWARE_PASSPORT_UPDATED_EVENT, loadHardware);
    window.addEventListener('storage', loadHardware);
    return () => {
      window.removeEventListener(EVO_HARDWARE_PASSPORT_UPDATED_EVENT, loadHardware);
      window.removeEventListener('storage', loadHardware);
    };
  }, []);

  const recordedRamSpeedMts = hardwareRecord?.ramConfiguredClockMhz ?? hardwareRecord?.ramSpeedMhz ?? null;
  const handleApplyHardwareRecord = () => {
    if (recordedRamSpeedMts !== null && Number.isFinite(recordedRamSpeedMts) && recordedRamSpeedMts > 0) {
      // tCL is not reported by the basic passport and cannot be inferred from MT/s.
      setRamFrequency(recordedRamSpeedMts);
    }
  };

  const handleExportReportMetrologia = () => {
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const sessionId = `EVO-METRO-${Date.now()}`;
    const latencyReferenceText = ramLatencyMetrics.evaluationText;

    const reportBody = `================================================================================
           EVO LABS // REPORTE DE ESCENARIO HOT-SWAP SIMULATED
              PRESETS VIRTUALES · NO TELEMETRÍA NI CERTIFICACIÓN DEL HOST
================================================================================
FECHA DE EXPORTACIÓN    : ${timestamp}
MODO DE OPERACIÓN UI    : ${isPericial ? 'PERICIAL (la salida sigue siendo SIMULATED)' : 'ESENCIAL'}
ID DE SESIÓN LOCAL      : ${sessionId}
CLASE DE RESULTADO      : SIMULATED / ESTIMATED / CALCULATED — no apto como evidencia pericial
================================================================================

[1] TOPOLOGÍA DE SILICIO & MICROARQUITECTURA DE CPU
--------------------------------------------------------------------------------
- Modelo de Procesador   : ${selectedCpu.name}
- Familia / Generación   : ${selectedCpu.generationFamily}
- Microarquitectura      : ${selectedCpu.architecture}
- Conteo Físico / Lógico : ${selectedCpu.cores}
- Frecuencias de Reloj   : Base: ${selectedCpu.baseClock} | Boost: ${selectedCpu.boostClock}
- Jerarquía Caché L3     : ${selectedCpu.l3CacheMb} MB ${selectedCpu.has3dVCache ? '(Con 3D V-Cache Apilada)' : '(Caché monolítica)'}
- Controlador IMC        : ${selectedCpu.imcMode}
- TDP nominal del preset : ${selectedCpu.tdpWatt} W
- Límite Térmico TJMax   : ${selectedCpu.tjMaxC} °C
- Índice heurístico preset : ${selectedCpu.relativeStutterResistance} / 100 [SIMULATED; no medido]

[2] CONTROLADOR DE MEMORIA (IMC) & ANÁLISIS DE LATENCIA RAM
--------------------------------------------------------------------------------
- Tasa DDR del escenario : ${ramFrequency} MT/s (no reloj de E/S en MHz)
- CAS Latency (tCL)      : CL ${ramCl}
- Topología de Canales   : ${channelTopology.toUpperCase()} CHANNEL (${channelMultiplier}x 64-bit)
- Tiempo de Ciclo (tCK)  : ${tCkNs} ns
- FÓRMULA tCL TEÓRICO   : tCL (ns) = (CL × 2000) / tasa (MT/s)
- tCL TEÓRICO (CAS)      : ${absoluteRamLatencyNs} ns
- BANDA DIDÁCTICA tCL     : ${latencyReferenceText}
- Ancho de Banda Teórico : ${ramBandwidthGBs} GB/s
- Proxy heurístico SIM   : ~${modeledLatencyProxyNs} ns (incluye overhead IMC supuesto; NO es latencia total medida)

[3] PROCESADOR GRÁFICO (GPU) & INTERFAZ DE BUS PCIE
--------------------------------------------------------------------------------
- Aceleradora Gráfica    : ${selectedGpu.name}
- Memoria de Video VRAM  : ${selectedGpu.vramGb} GB ${selectedGpu.vramType} (${selectedGpu.memoryBusBit}-bit)
- Ancho de Banda VRAM    : ${selectedGpu.memoryBandwidthGBs} GB/s
- TGP Nominal            : ${selectedGpu.tgpWatt} W
- Interfaz PCIe Selec.   : ${selectedPcie.label}
- Generación y Carriles  : ${selectedPcie.generation} ${selectedPcie.lanes} (${selectedPcie.gtPerSec} GT/s)
- Ancho PHY PCIe         : ${selectedPcie.bandwidthGBs.toFixed(3)} GB/s decimales por dirección, antes de overhead TLP/DLLP
- Estado de Bifurcación  : ${selectedPcie.isBifurcatedWithM2 ? 'ESCENARIO DECLARADO: preset x8 bifurcado con M.2; contención NO medida' : `NO DECLARADA EN ESTE PRESET (${selectedPcie.lanes}); topología física de placa UNKNOWN`}
- Peso PCIe del modelo   : ${selectedPcie.modeledPciePenaltyWeight} (coeficiente interno SIMULATED; NO es % medido de saturación)

[4] DISIPACIÓN TÉRMICA & PROTECCIÓN DE FASE VRM (CARGA SOSTENIDA: ${sustainedLoadPct}%)
--------------------------------------------------------------------------------
- Sistema de Disipación  : ${selectedCooler.name}
- Potencia Activa CPU    : ${thermalState.activePowerWatt} W
- Temperatura Die CPU    : ${thermalState.cpuCoreTemp} °C (TJMax: ${selectedCpu.tjMaxC} °C)
- Temperatura Fase VRM   : ${thermalState.vrmTemp} °C (Límite OTP: 105 °C)
- Throttling en modelo   : ${thermalState.isCoreThermalThrottling ? 'UMBRAL DEL PRESET SUPERADO (no sensor)' : 'UMBRAL DEL PRESET NO SUPERADO (no certifica margen real)'}
- Umbral OTP didáctico   : ${thermalState.isCoreOtpCutoff || thermalState.isVrmOtpCutoff ? 'SUPERADO EN EL MODELO (no leído del firmware)' : 'NO SUPERADO EN EL MODELO (no declara SEGURO)'}
- Degradación / vida TIM : UNKNOWN — temperatura heurística no determina reología, pump-out ni años de vida

[5] PROYECCIÓN SIMULATED DE FRAME-PACING & 1% LOW
--------------------------------------------------------------------------------
- Tasa Base Objetivo     : ${targetBaseFps} FPS
- Percentil 1% Low Calc. : ${performanceImpact.computedOnePercentLow} FPS (${performanceImpact.netOnePercentDeltaPct >= 0 ? '+' : ''}${performanceImpact.netOnePercentDeltaPct}%)
- Dispersión / Pico Frametime : ~${performanceImpact.computedSpikeMs} ms

[6] ESTADO DEL ENSAYO A/B REAL
--------------------------------------------------------------------------------
NO EJECUTADO EN ESTE MÓDULO. Los deltas anteriores son salidas del modelo virtual.
Para evidencia REAL ejecutar Evidence Lab con agente emparejado y restauración verificada.

[7] ALCANCE DEL MODELO (NO DECLARACIÓN DE CONFORMIDAD)
--------------------------------------------------------------------------------
- tCL usa CL×2000/MT/s; no incluye todos los timings ni latencia de memoria del sistema.
- PCIe 3/4/5 usan 128b/130b; el ancho PHY no prueba saturación de GPU ni certifica PCI-SIG.
- Temperaturas/VRM/OTP son heurísticas con ambiente supuesto de 24 °C; TIM y vida de pasta quedan UNKNOWN.

${hardwareRecord ? `[8] REGISTRO ADJUNTO — SEPARADO DEL ESCENARIO VIRTUAL
--------------------------------------------------------------------------------
- Origen / Provenance    : ${hardwareRecord.recordOrigin ?? 'LEGACY_UNVERIFIED'} / ${hardwareRecord.provenance ?? 'UNKNOWN'}
- ID Físico Acreditado   : ${hardwareRecord.machineId ?? 'NO ACREDITADO'}
- CPU Registrada         : ${hardwareRecord.cpuModel ?? 'UNKNOWN'}
- GPU Registrada         : ${hardwareRecord.gpuModel ?? 'UNKNOWN'}
- RAM Registrada         : ${hardwareRecord.ramTotalGB ?? hardwareRecord.ramCapacityGb ?? hardwareRecord.ramSizeGb ?? 'UNKNOWN'} GB @ ${hardwareRecord.ramConfiguredClockMhz ?? hardwareRecord.ramSpeedMhz ?? 'UNKNOWN'} MT/s (${hardwareRecord.ramType ?? 'UNKNOWN'})
- Canales / tCL          : ${hardwareRecord.ramChannels ?? 'UNKNOWN'} / UNKNOWN
- Fecha del Registro     : ${hardwareRecord.capturedAt ?? 'UNKNOWN'}
` : ''}`;
    const reportContent = `${reportBody}================================================================================
        DIGEST SHA-256 DEL CUERPO UTF-8 // INTEGRIDAD LOCAL, NO FIRMA
================================================================================
DIGEST SHA-256 : ${sha256HexUtf8(reportBody)}
ALCANCE        : Verifica que el cuerpo no cambió; no acredita medición ni hardware.
================================================================================
`;

    const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Escenario_HotSwap_SIMULATED_EVO.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const selectedCpu = useMemo(
    () => CPU_PRESETS.find((c) => c.id === selectedCpuId) || CPU_PRESETS[0],
    [selectedCpuId]
  );

  const selectedGpu = useMemo(
    () => GPU_PRESETS.find((g) => g.id === selectedGpuId) || GPU_PRESETS[1],
    [selectedGpuId]
  );

  const selectedPcie = useMemo(
    () => PCIE_PRESETS.find((p) => p.id === selectedPcieId) || PCIE_PRESETS[2],
    [selectedPcieId]
  );

  const selectedCooler = useMemo(
    () => COOLING_PRESETS.find((c) => c.id === coolingPresetId) || COOLING_PRESETS[1],
    [coolingPresetId]
  );

  // Single source of truth calculation via calculateRamLatency
  const ramLatencyMetrics = useMemo(() => {
    return calculateRamLatency({
      frequencyMhz: ramFrequency,
      cl: ramCl,
      channelTopology,
    });
  }, [ramCl, ramFrequency, channelTopology]);

  const absoluteRamLatencyNs = ramLatencyMetrics.absoluteLatencyNs;
  const isHighTclReference = ramLatencyMetrics.evaluation === 'HIGH_TCL_REFERENCE';
  const tCkNs = ramLatencyMetrics.tCkNs;

  // Channel multiplier for bandwidth
  const channelMultiplier = channelTopology === 'single' ? 1 : channelTopology === 'dual' ? 2 : 4;

  // Theoretical Channel Bandwidth (GB/s) = MT/s * 8 bytes * channelMultiplier / 1000
  const ramBandwidthGBs = useMemo(() => {
    return +((ramFrequency * 8 * channelMultiplier) / 1000).toFixed(1);
  }, [ramFrequency, channelMultiplier]);

  // Overall System Latency (ns)
  const modeledLatencyProxyNs = useMemo(() => {
    const baseControllerOverhead = selectedCpu.has3dVCache
      ? 48
      : selectedCpu.imcMode.includes('Gear 2')
      ? 64
      : 54;
    const channelPenalty = channelTopology === 'single' ? 12 : 0;
    return +(absoluteRamLatencyNs + baseControllerOverhead + channelPenalty).toFixed(1);
  }, [absoluteRamLatencyNs, selectedCpu, channelTopology]);

  // Thermal & VRM Hysteresis and OTP Cutoff Prediction
  const thermalState = useMemo(() => {
    const activePowerWatt = selectedCpu.tdpWatt * (sustainedLoadPct / 100);
    const ambientTemp = 24;
    
    // Dissipation efficiency ratio
    const coolingDeficit = Math.max(0, activePowerWatt - selectedCooler.dissipationCapacityWatt);
    const thermalResistance = 0.26 * selectedCooler.hysteresisFactor;
    
    // Core temperature prediction
    let cpuCoreTemp = Math.round(ambientTemp + activePowerWatt * thermalResistance + coolingDeficit * 0.45);
    cpuCoreTemp = Math.max(ambientTemp + 5, Math.min(115, cpuCoreTemp));

    // VRM Power Stage Temperature (Motherboard power delivery)
    const vrmPowerDissipated = activePowerWatt * 0.08;
    let vrmTemp = Math.round(ambientTemp + 15 + vrmPowerDissipated * 3.4 * (sustainedLoadPct / 100));
    vrmTemp = Math.max(35, Math.min(125, vrmTemp));

    // OTP (Over Temperature Protection) and Thermal Throttling checks
    const isCoreThermalThrottling = cpuCoreTemp >= selectedCpu.tjMaxC;
    const isCoreOtpCutoff = cpuCoreTemp >= selectedCpu.tjMaxC + 5;
    const isVrmOtpCutoff = vrmTemp >= 105;

    // Performance penalty from thermal throttling
    let thermalThrottlePenaltyPct = 0;
    if (isCoreOtpCutoff || isVrmOtpCutoff) {
      thermalThrottlePenaltyPct = 45; // Emergency CPU frequency downclock (e.g. 548 MHz or PROCHOT#)
    } else if (isCoreThermalThrottling) {
      thermalThrottlePenaltyPct = Math.min(30, (cpuCoreTemp - selectedCpu.tjMaxC + 1) * 6);
    }

    return {
      activePowerWatt: Math.round(activePowerWatt),
      cpuCoreTemp,
      vrmTemp,
      isCoreThermalThrottling,
      isCoreOtpCutoff,
      isVrmOtpCutoff,
      thermalThrottlePenaltyPct,
    };
  }, [selectedCpu, sustainedLoadPct, selectedCooler]);

  // Overall Performance Impact (1% Lows & Frametime)
  const performanceImpact = useMemo(() => {
    // Latency factor (10.0 ns is optimal baseline)
    const latencyFactor = (11.5 - absoluteRamLatencyNs) * 2.2;
    // Single channel penalty
    const channelPenalty = channelTopology === 'single' ? -26 : channelTopology === 'quad' ? 5 : 0;
    // Cache bonus factor
    const cacheBonus = selectedCpu.has3dVCache ? 24 : selectedCpu.l3CacheMb >= 32 ? 10 : 0;
    // PCIe penalty factor
    const pciePenalty = selectedPcie.modeledPciePenaltyWeight * 0.4;
    // Thermal penalty
    const thermalPenalty = thermalState.thermalThrottlePenaltyPct;

    const netOnePercentDeltaPct = +(latencyFactor + channelPenalty + cacheBonus - pciePenalty - thermalPenalty).toFixed(1);
    
    // Baseline 1% Low: 65% of base FPS
    const baseOnePercentLow = targetBaseFps * 0.68;
    const computedOnePercentLow = Math.max(
      15,
      Math.round(baseOnePercentLow * (1 + netOnePercentDeltaPct / 100))
    );

    // Stutter spike ms (lower is smoother)
    const baseSpikeMs = 32;
    const computedSpikeMs = +(
      baseSpikeMs *
      (1 - netOnePercentDeltaPct / 140) *
      (selectedCpu.has3dVCache ? 0.65 : 1.0)
    ).toFixed(1);

    return {
      netOnePercentDeltaPct,
      computedOnePercentLow,
      computedSpikeMs,
    };
  }, [absoluteRamLatencyNs, channelTopology, selectedCpu, selectedPcie, targetBaseFps, thermalState]);

  return (
    <div className="space-y-6 font-mono-tech select-none animate-in fade-in duration-300">
      
      {/* Top Banner with Real Hardware Sync Badge */}
      <div 
        className="p-5 rounded-2xl border-2 shadow-2xl relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(14, 18, 25, 0.95) 45%, #080a0d 100%)',
          borderColor: 'rgba(245, 158, 11, 0.4)',
          backdropFilter: 'blur(16px)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-amber-400 text-black font-black text-[10px] uppercase tracking-wider">
                MÓDULO DE METROLOGÍA 02-A
              </span>
              <span className="text-zinc-400 text-xs">
                HOT-SWAP VIRTUAL // ESCENARIO SIMULATED CON PRESETS
              </span>
              {recordedRamSpeedMts !== null && (
                <button
                  type="button"
                  onClick={handleApplyHardwareRecord}
                  className="px-2 py-0.5 rounded-full bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 text-[10px] font-bold flex items-center gap-1 hover:bg-cyan-400/30 cursor-pointer transition-colors"
                  title="Usar MT/s del registro como entrada del escenario; CL permanece como supuesto elegido"
                >
                  <Sparkles className="w-3 h-3 text-cyan-400" />
                  <span>USAR MT/s DEL REGISTRO ({recordedRamSpeedMts} MT/s · CL SIGUE SIENDO SUPUESTO)</span>
                </button>
              )}
            </div>

            <h3 className="font-display font-black text-xl sm:text-2xl text-white uppercase tracking-tight">
              Hot-Swap de Hardware: CPU, Memoria RAM (ns), PCIe & Protección Térmica OTP
            </h3>

            <p className="text-zinc-300 font-sans-editorial text-xs leading-relaxed">
              Intercambiá presets virtuales para evaluar el impacto estimado dentro del escenario SIMULATED.
              Calculá la <strong className="text-amber-400">latencia CAS teórica en nanosegundos (ns)</strong>,
              descubrí pérdidas de carril por bifurcación con SSDs NVMe y explorá umbrales térmicos heurísticos del modelo; no son lecturas del host.
            </p>
          </div>

          {/* Master Latency Meter Badge */}
          <div className="p-4 rounded-xl bg-black/80 border border-zinc-800 text-right shrink-0 w-full lg:w-auto lg:min-w-[200px]">
            <span className="text-[10px] text-zinc-500 uppercase block tracking-wider font-bold">
              tCL TEÓRICO CALCULADO (ns)
            </span>
            <div className="flex items-baseline justify-end gap-1.5 my-1">
              <span
                className={`text-4xl font-black ${
                  absoluteRamLatencyNs < 10
                    ? 'text-cyan-300'
                    : absoluteRamLatencyNs <= 13.5
                    ? 'text-sky-300'
                    : 'text-amber-300'
                }`}
              >
                {absoluteRamLatencyNs}
              </span>
              <span className="text-xs text-zinc-400 font-bold">ns</span>
            </div>
            <span
              className={`text-[9.5px] font-bold block ${
                isHighTclReference
                  ? 'text-amber-300'
                  : absoluteRamLatencyNs < 10
                  ? 'text-cyan-300'
                  : 'text-sky-300'
              }`}
            >
              {isHighTclReference
                ? 'REFERENCIA tCL > 13,5 ns · EVALUAR SISTEMA'
                : absoluteRamLatencyNs < 10
                ? 'REFERENCIA tCL < 10 ns · SÓLO CAS'
                : 'REFERENCIA tCL 10–13,5 ns · SÓLO CAS'}
            </span>

            {/* Export Metrology Report Button */}
            <button
              type="button"
              onClick={handleExportReportMetrologia}
              className="mt-2.5 w-full px-3 py-1.5 rounded-lg bg-amber-400/10 hover:bg-amber-400 text-amber-300 hover:text-black border border-amber-400/40 hover:border-amber-400 text-[10.5px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_12px_rgba(245,158,11,0.15)]"
              title="Descargar escenario SIMULATED con límites explícitos y digest SHA-256 del cuerpo UTF-8"
            >
              <Download className="w-3.5 h-3.5" />
              <span>DESCARGAR REPORTE (.TXT)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Controls vs Metrology Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: HARDWARE CONTROLS (7 COLS) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* STEP 1: CPU SELECTOR & MICROARCHITECTURE */}
          <div ref={cpuSection} data-hardware-section="cpu" className="p-4 sm:p-5 rounded-2xl bg-[#0c0e15] border border-zinc-800 space-y-3.5">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
              <span className="text-xs font-bold text-amber-400 uppercase flex items-center gap-2">
                <Cpu className="w-4 h-4" />
                1. MICROARQUITECTURA DE CPU // CACHÉ & LÍMITE TJMAX
              </span>
              <span className="text-[10px] text-zinc-500">AMD ZEN 3/4/5 VS INTEL 12ª-15ª</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CPU_PRESETS.map((cpu) => {
                const isSelected = cpu.id === selectedCpuId;
                return (
                  <button
                    key={cpu.id}
                    type="button"
                    onClick={() => setSelectedCpuId(cpu.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                      isSelected
                        ? 'bg-amber-400/10 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.2)]'
                        : 'bg-zinc-950/60 border-zinc-800 hover:border-zinc-700 text-zinc-400'
                    }`}
                  >
                    {cpu.has3dVCache && (
                      <span className="absolute top-2 right-2 px-1.5 py-0.2 rounded text-[8.5px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/50">
                        3D V-CACHE
                      </span>
                    )}
                    <span className="text-xs font-bold text-white block truncate pr-16">
                      {cpu.name}
                    </span>
                    <span className="text-[10px] text-zinc-400 block mt-0.5">
                      {cpu.generationFamily} • {cpu.cores}
                    </span>
                    <div className="flex items-center gap-2 text-[10px] mt-1.5 text-zinc-400">
                      <span>L3: <strong className="text-white">{cpu.l3CacheMb} MB</strong></span>
                      <span>//</span>
                      <span>TDP: <strong className="text-zinc-300">{cpu.tdpWatt}W</strong></span>
                      <span>//</span>
                      <span>TJMax: <strong className="text-rose-400">{cpu.tjMaxC}°C</strong></span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active CPU Technical Insight Card */}
            <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800/90 text-xs font-sans-editorial flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-mono-tech font-bold text-white text-xs block">
                  Topología IMC & Enlace: {selectedCpu.imcMode}
                </span>
                <p className="text-zinc-300 text-[11px] leading-relaxed">
                  {selectedCpu.has3dVCache
                    ? 'La caché vertical del preset puede reducir accesos a RAM en ciertas cargas; el efecto sobre 1% low depende del juego y debe medirse, no está garantizado.'
                    : selectedCpu.generationFamily.includes('Arrow Lake')
                    ? 'Arquitectura desagregada por tiles de silicio (TSMC N3B + Foveros 3D). En modo Gear 2 con memorias CUDIMM se logran transferencias extremas a cambio de latencia interna base.'
                    : 'Controlador monolítico con alta frecuencia boost. Maximizar la velocidad y ajustar los ciclos CAS es vital para evitar esperas en cola del planificador.'}
                </p>
              </div>
            </div>
          </div>

          {/* STEP 2: RAM & IMC (FREQUENCY, CL, TOPOLOGY, NANOSECOND FORMULA) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0c0e15] border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
              <span className="text-xs font-bold text-cyan-400 uppercase flex items-center gap-2">
                <Zap className="w-4 h-4" />
                2. MEMORIA RAM & IMC // FRECUENCIA, LATENCIA (CL) & CANALES
              </span>
              <span className="text-[10px] text-zinc-500 font-bold">CÁLCULO TEÓRICO tCL · NO PERICIAL</span>
            </div>

            {/* Channel Topology Pill Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">TOPOLOGÍA DE CANAL (MEMORIA):</span>
                <span className="text-cyan-400 font-bold text-xs uppercase">
                  {channelTopology === 'single'
                    ? 'Single Channel (Penalización severa)'
                    : channelTopology === 'dual'
                    ? 'Dual Channel (Configuración Óptima Estándar)'
                    : 'Quad Channel (HEDT / Workstation)'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setChannelTopology('single')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    channelTopology === 'single'
                      ? 'bg-rose-500/20 border-rose-500 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.3)]'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  SINGLE CHANNEL (64-bit)
                </button>
                <button
                  type="button"
                  onClick={() => setChannelTopology('dual')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    channelTopology === 'dual'
                      ? 'bg-cyan-400 text-black border-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.45)]'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  DUAL CHANNEL (128-bit)
                </button>
                <button
                  type="button"
                  onClick={() => setChannelTopology('quad')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    channelTopology === 'quad'
                      ? 'bg-purple-400 text-black border-purple-300 shadow-[0_0_14px_rgba(192,132,252,0.45)]'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  QUAD CHANNEL (256-bit)
                </button>
              </div>
            </div>

            {/* Sliders for Frequency and CL */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              
              {/* Frequency Slider */}
              <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-zinc-400">TASA DE TRANSFERENCIA DDR:</span>
                  <span className="text-cyan-400 font-black text-sm">{ramFrequency} MT/s</span>
                </div>
                <input
                  type="range"
                  aria-label="Frecuencia RAM del escenario (MT/s)"
                  min={2666}
                  max={8400}
                  step={1}
                  value={ramFrequency}
                  onChange={(e) => setRamFrequency(+e.target.value)}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-zinc-500">
                  <span>3200 (DDR4)</span>
                  <span>6000 (DDR5 SweetSpot)</span>
                  <span>8400 (DDR5 XMP)</span>
                </div>
              </div>

              {/* CAS Latency (CL) Slider */}
              <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-zinc-400">LATENCIA CAS (tCL):</span>
                  <span className="text-amber-400 font-black text-sm">CL {ramCl}</span>
                </div>
                <input
                  type="range"
                  aria-label="CAS latency tCL del escenario"
                  min={14}
                  max={46}
                  step={1}
                  value={ramCl}
                  onChange={(e) => setRamCl(+e.target.value)}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-zinc-500">
                  <span>CL 14 (DDR4 Tight)</span>
                  <span>CL 30 (EXPO 1:1)</span>
                  <span>CL 42 (JEDEC Lento)</span>
                </div>
              </div>

            </div>

            {/* Fórmula teórica y banda descriptiva compartida */}
            <div className="p-3.5 rounded-xl bg-[#090b11] border border-cyan-950/80 font-mono-tech text-xs space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-cyan-400 font-bold border-b border-zinc-800 pb-1.5">
                <span>FÓRMULA TEÓRICA tCL:</span>
                <span className="text-zinc-300">
                  ({ramCl} × 2000) ÷ {ramFrequency} MT/s = <strong className="text-cyan-300 text-sm">{absoluteRamLatencyNs.toFixed(2).replace('.', ',')} ns</strong>
                </span>
              </div>

              {/* Banda didáctica neutral (sin semáforo de salud) */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-[10px] text-zinc-500 font-bold">BANDA DIDÁCTICA tCL:</span>
                {ramLatencyMetrics.evaluation === 'LOW_TCL_REFERENCE' ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-300" />
                    REFERENCIA &lt; 10 ns · SÓLO CAS TEÓRICO
                  </span>
                ) : ramLatencyMetrics.evaluation === 'MID_TCL_REFERENCE' ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-sky-500/15 text-sky-300 border border-sky-500/40 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-sky-300" />
                    REFERENCIA 10–13,5 ns · COMPARAR SISTEMA COMPLETO
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-300 border border-amber-500/40 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-300" />
                    REFERENCIA &gt; 13,5 ns · NO DECLARA CUELLO DE BOTELLA
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[10px] text-zinc-400 pt-1">
                <div>
                  <span className="text-zinc-500 block">TIEMPO DE CICLO (tCK):</span>
                  <span className="text-white font-bold">{tCkNs} ns</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">ANCHO DE BANDA TOTAL:</span>
                  <span className="text-white font-bold">{ramBandwidthGBs} GB/s</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">PROXY HEURÍSTICO (SIM):</span>
                  <span className="text-white font-bold">{modeledLatencyProxyNs} ns</span>
                </div>
              </div>
            </div>

            {isHighTclReference && (
              <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-600/40 text-xs text-amber-200 font-sans-editorial flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-mono-tech font-bold text-amber-300 text-xs uppercase block">Banda didáctica tCL alta ({absoluteRamLatencyNs} ns &gt; 13,5 ns)</span>
                  <p className="leading-relaxed text-[11px]">Este cálculo sólo convierte CL y MT/s a nanosegundos. No demuestra pipeline stalls, 1% low ni un cuello de botella; evaluá timings completos, IMC, carga y capturas PresentMon antes de modificar BIOS.</p>
                </div>
              </div>
            )}
          </div>

          {/* STEP 3: TARJETA GRÁFICA (GPU) & BUS PCIE */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0c0e15] border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
              <span className="text-xs font-bold text-purple-400 uppercase flex items-center gap-2">
                <Layers className="w-4 h-4" />
                3. TARJETA GRÁFICA (GPU) & ENLACE DE BUS PCIE
              </span>
              <span className="text-[10px] text-zinc-500">ANCHO DE BANDA & BIFURCACIÓN</span>
            </div>

            {/* GPU Selector Grid */}
            <div className="space-y-2">
              <span className="text-zinc-400 text-xs font-bold block">MODELO DE GPU & VRAM DEDICADA:</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {GPU_PRESETS.map((gpu) => {
                  const isSelected = gpu.id === selectedGpuId;
                  return (
                    <button
                      key={gpu.id}
                      type="button"
                      onClick={() => {
                        setSelectedGpuId(gpu.id);
                        setSelectedPcieId(gpu.defaultPcieId);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-purple-500/20 border-purple-400 text-purple-200 shadow-[0_0_12px_rgba(192,132,252,0.35)]'
                          : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-bold text-white block truncate">{gpu.name}</span>
                      <span className="text-[10px] text-purple-300 font-mono block mt-0.5">
                        {gpu.vramGb} GB {gpu.vramType} ({gpu.busWidthBit}-bit)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* PCIe Bus Generation & Lane Width */}
            <div className="space-y-2 pt-1">
              <span className="text-zinc-400 text-xs font-bold block">GENERACIÓN & ANCHO DE CARRILES PCIE:</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PCIE_PRESETS.map((pcie) => {
                const isSelected = pcie.id === selectedPcieId;
                return (
                  <button
                    key={pcie.id}
                    type="button"
                    onClick={() => setSelectedPcieId(pcie.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                      isSelected
                        ? 'bg-purple-400/15 border-purple-400 shadow-[0_0_14px_rgba(192,132,252,0.35)]'
                        : 'bg-zinc-950/60 border-zinc-800 hover:border-zinc-700 text-zinc-400'
                    }`}
                  >
                    {pcie.isBifurcatedWithM2 && (
                      <span className="absolute top-2 right-2 px-1.5 py-0.2 rounded text-[8px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        BIFURCADO
                      </span>
                    )}
                    <span className="text-xs font-bold text-white block pr-14">{pcie.label}</span>
                    <span className="text-[10px] text-purple-300 font-bold block mt-1">
                      {pcie.bandwidthGBs.toFixed(2)} GB/s ({pcie.gtPerSec} GT/s)
                    </span>
                    <span className="text-[9px] text-zinc-400 block mt-0.5">{pcie.description}</span>
                  </button>
                );
              })}
              </div>
            </div>

            {selectedPcie.isBifurcatedWithM2 && (
              <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-300 font-sans-editorial flex items-center gap-2.5">
                <HardDrive className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>Supuesto de bifurcación del preset:</strong> este escenario asigna carriles PEG entre GPU y M.2.
                  La topología real depende de CPU/placa/BIOS; el tráfico concurrente puede compartir recursos, pero este modelo no mide contención ni DirectStorage.
                </span>
              </div>
            )}
          </div>

          {/* STEP 4: MÓDULO TÉRMICO, VRM & HISTÉRESIS DE OTP */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0c0e15] border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
              <span className="text-xs font-bold text-rose-400 uppercase flex items-center gap-2">
                <Flame className="w-4 h-4" />
                4. MÓDULO TÉRMICO & VRM // HISTÉRESIS & PREDICCIÓN OTP
              </span>
              <span className="text-[10px] text-zinc-500 font-bold">OVER TEMPERATURE PROTECTION</span>
            </div>

            {/* Cooler Preset Selector */}
            <div className="space-y-1.5">
              <span className="text-zinc-400 text-xs">SOLUCIÓN TÉRMICA INSTALADA:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COOLING_PRESETS.map((cooler) => {
                  const isSelected = cooler.id === coolingPresetId;
                  return (
                    <button
                      key={cooler.id}
                      type="button"
                      onClick={() => setCoolingPresetId(cooler.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-rose-500/15 border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.3)]'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <div className="flex justify-between items-center text-xs font-bold text-white">
                        <span>{cooler.name}</span>
                        <span className="text-rose-400 text-[10px]">{cooler.dissipationCapacityWatt}W</span>
                      </div>
                      <span className="text-[9.5px] text-zinc-500 block mt-0.5">{cooler.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sustained Workload Slider */}
            <div className="p-3.5 rounded-xl bg-black/60 border border-zinc-800 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-400">CARGA SOSTENIDA EN SILICIO (ESTRÉS):</span>
                <span className="text-rose-400 font-black text-sm">{sustainedLoadPct}% TDP ({thermalState.activePowerWatt}W)</span>
              </div>
              <input
                type="range"
                min={20}
                max={150}
                step={5}
                value={sustainedLoadPct}
                onChange={(e) => setSustainedLoadPct(+e.target.value)}
                className="w-full accent-rose-500 cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-zinc-500">
                <span>20% (Idle / Navegación)</span>
                <span>75% (Gaming AAA)</span>
                <span>150% (Estrés AVX / Prime95)</span>
              </div>
            </div>

            {/* Thermal Output Gauge */}
            <div className="grid grid-cols-2 gap-3">
              <div className={`p-3.5 rounded-xl border ${
                thermalState.cpuCoreTemp >= selectedCpu.tjMaxC
                  ? 'bg-rose-950/50 border-rose-500 text-rose-200 shadow-[0_0_15px_rgba(244,63,94,0.4)]'
                  : thermalState.cpuCoreTemp > 75
                  ? 'bg-amber-950/30 border-amber-500/50 text-amber-200'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300'
              }`}>
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-zinc-400">
                  <span>TEMPERATURA NÚCLEO CPU</span>
                  <Thermometer className="w-3.5 h-3.5 text-rose-400" />
                </div>
                <div className="text-2xl font-black mt-1">
                  {thermalState.cpuCoreTemp}°C
                  <span className="text-xs text-zinc-400 font-normal ml-1">/ TJMax {selectedCpu.tjMaxC}°C</span>
                </div>
                <span className="text-[9.5px] block mt-0.5">
                  {thermalState.isCoreOtpCutoff
                    ? '⚠️ DISPARO DE CORTE OTP / PROCHOT'
                    : thermalState.isCoreThermalThrottling
                    ? '⚠️ THERMAL THROTTLING ACTIVO'
                    : 'Margen térmico dentro de norma'}
                </span>
              </div>

              <div className={`p-3.5 rounded-xl border ${
                thermalState.vrmTemp >= 105
                  ? 'bg-rose-950/50 border-rose-500 text-rose-200 shadow-[0_0_15px_rgba(244,63,94,0.4)]'
                  : thermalState.vrmTemp > 85
                  ? 'bg-amber-950/30 border-amber-500/50 text-amber-200'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300'
              }`}>
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-zinc-400">
                  <span>TEMPERATURA FASES VRM</span>
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-2xl font-black mt-1">
                  {thermalState.vrmTemp}°C
                  <span className="text-xs text-zinc-400 font-normal ml-1">/ Límite 105°C</span>
                </div>
                <span className="text-[9.5px] block mt-0.5">
                  {thermalState.isVrmOtpCutoff
                    ? '⚠️ ALERTA: OTP VRM DISPARADO'
                    : thermalState.vrmTemp > 85
                    ? 'VRM caliente: ventilación requerida'
                    : 'Fases PWM en zona fría y eficiente'}
                </span>
              </div>
            </div>

            {/* OTP Alert Callout */}
            {(thermalState.isCoreThermalThrottling || thermalState.isVrmOtpCutoff) && (
              <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500 text-xs text-rose-200 font-sans-editorial flex items-start gap-2.5 animate-in fade-in duration-200">
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-mono-tech font-bold text-rose-300 text-xs uppercase block">
                    PREDICCIÓN DE CORTE TÉRMICO POR PROTECCIÓN OTP (OVER TEMPERATURE PROTECTION)
                  </span>
                  <p className="leading-relaxed text-[11px]">
                    El procesador o los MOSFETs del VRM superaron el límite de diseño térmico. El circuito de telemetría de silicio
                    fuerza una caída de frecuencia de hasta <strong>-{thermalState.thermalThrottlePenaltyPct}%</strong> para salvaguardar
                    la unión semiconductora y evitar degradación electromigratoria.
                  </p>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* RIGHT COLUMN: REAL-TIME TELEMETRY & RESULTS (5 COLS) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* MASTER METRICS CARDS */}
          <div className="p-5 rounded-2xl bg-[#0e111a] border-2 border-zinc-800 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <span className="text-xs font-bold text-white uppercase flex items-center gap-2">
                <Activity className="w-4 h-4 text-amber-400" />
                TELEMETRÍA METROLÓGICA DE SALIDA
              </span>
              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                SYSINTERNALS LEVEL
              </span>
            </div>

            {/* Target Baseline FPS Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-400">CARGA OBJETIVO (FPS PROMEDIO):</span>
                <span className="text-white font-bold">{targetBaseFps} FPS</span>
              </div>
              <input
                type="range"
                min={60}
                max={240}
                step={12}
                value={targetBaseFps}
                onChange={(e) => setTargetBaseFps(+e.target.value)}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            {/* Output Result Meters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-500 uppercase block">1% LOW DEL MODELO SIMULATED</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span
                    className={`text-2xl font-black ${
                      performanceImpact.netOnePercentDeltaPct >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {performanceImpact.computedOnePercentLow}
                  </span>
                  <span className="text-xs text-zinc-400">FPS</span>
                </div>
                <span className="text-[10px] text-zinc-400 block mt-1">
                  Delta: {performanceImpact.netOnePercentDeltaPct > 0 ? '+' : ''}
                  {performanceImpact.netOnePercentDeltaPct}% vs estándar
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-500 uppercase block">PICO DE FRAMETIME (JITTER)</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span
                    className={`text-2xl font-black ${
                      performanceImpact.computedSpikeMs <= 20
                        ? 'text-emerald-400'
                        : performanceImpact.computedSpikeMs <= 35
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {performanceImpact.computedSpikeMs}
                  </span>
                  <span className="text-xs text-zinc-400">ms</span>
                </div>
                <span className="text-[10px] text-zinc-400 block mt-1">
                  {performanceImpact.computedSpikeMs <= 20
                    ? 'Trazo uniforme (Ultra fluido)'
                    : 'Variación de cuadro perceptible'}
                </span>
              </div>

            </div>

            {/* Simulated Frametime Waveform Graphic (Oscilloscope at 60 frames) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-bold text-white">OSCILOSCOPIO DE FRAMETIME (60 CUADROS)</span>
                <span className="text-emerald-400 font-bold text-[11px]">
                  Caché L3: {selectedCpu.l3CacheMb} MB
                </span>
              </div>

              <div className="h-28 bg-black/90 rounded-xl border border-zinc-800 p-2 flex items-end gap-0.5 overflow-hidden relative">
                {/* Target frametime guide line (16.6 ms) */}
                <div
                  className="absolute left-0 right-0 border-b border-dashed border-amber-400/40 z-10 pointer-events-none"
                  style={{ bottom: '48%' }}
                />

                {Array.from({ length: 60 }).map((_, i) => {
                  let barHeight = 48;
                  const varianceNoise = Math.sin(i * 1.3) * (absoluteRamLatencyNs * 0.9);
                  const cacheDamping = selectedCpu.has3dVCache ? 0.35 : 1.0;
                  const channelSpike = channelTopology === 'single' && i % 4 === 0 ? 30 : 0;
                  const pcieSpike = selectedPcie.modeledPciePenaltyWeight > 15 && i % 8 === 0 ? 35 : 0;
                  const thermalJitter = thermalState.thermalThrottlePenaltyPct > 0 && i % 5 === 0 ? 40 : 0;

                  barHeight = Math.min(96, Math.max(15, 48 + (varianceNoise * cacheDamping) + channelSpike + pcieSpike + thermalJitter));
                  const isSpike = barHeight > 70;

                  return (
                    <div
                      key={i}
                      className={`flex-1 rounded-t-xs transition-all duration-300 ${
                        isSpike
                          ? 'bg-rose-500 shadow-[0_0_8px_#f43f5e]'
                          : selectedCpu.has3dVCache
                          ? 'bg-emerald-400'
                          : 'bg-cyan-400'
                      }`}
                      style={{ height: `${barHeight}%` }}
                    />
                  );
                })}
              </div>
            </div>

            {/* DUAL-LEVEL MODE-AWARE INSIGHT BLOCK */}
            {!isPericial ? (
              // MODO ESENCIAL (LENGUAJE NATURAL DIRECTO)
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-sans-editorial space-y-2">
                <div className="flex items-center gap-2 text-amber-400 font-bold font-mono-tech">
                  <Gauge className="w-4 h-4" />
                  <span>LECTURA DEL ESCENARIO SIMULATED:</span>
                </div>
                <p className="text-zinc-200 leading-relaxed">
                  {channelTopology === 'single'
                    ? 'Seleccionaste Single Channel en el escenario. El modelo aplica una penalización hipotética; añadir un módulo compatible no garantiza eliminar tirones ni un porcentaje universal de mejora.'
                    : isHighTclReference
                    ? `El supuesto CL/MT/s produce ${absoluteRamLatencyNs} ns de tCL teórico. No demuestra que tu RAM real sea lenta ni exige activar XMP/EXPO; verificá estabilidad y un A/B controlado.`
                    : thermalState.isCoreThermalThrottling
                    ? 'La fórmula térmica cruza el umbral del preset con ambiente supuesto de 24 °C. No es una alerta de sensores ni implica daño físico; contrastá temperatura y reloj reales.'
                    : selectedPcie.isBifurcatedWithM2 && selectedPcie.modeledPciePenaltyWeight > 15
                    ? 'El preset supone carriles compartidos con M.2. No demuestra micro-tirones: confirmá el diseño de la placa y el ancho negociado bajo carga.'
                    : 'Los supuestos elegidos no activan penalizaciones extremas del modelo. Esto no certifica equilibrio, ausencia de cuellos de botella ni rendimiento del host.'}
                </p>
              </div>
            ) : (
              // MODO AVANZADO DE UI (LA SALIDA SIGUE SIENDO SIMULATED)
              <div className="p-4 rounded-xl bg-cyan-950/30 border border-cyan-500/40 text-xs font-mono-tech space-y-2.5">
                <div className="flex items-center justify-between text-cyan-400 font-bold">
                  <span className="flex items-center gap-2">
                    <Microscope className="w-4 h-4" />
                    <span>DESGLOSE TÉCNICO DEL ESCENARIO · NO PERICIAL:</span>
                  </span>
                  <span className="text-[10px] text-zinc-400">MODEL OUTPUT · SIMULATED</span>
                </div>
                
                <div className="space-y-1.5 text-[11px] text-zinc-300 leading-relaxed font-sans-editorial">
                  <p>
                    • <strong>Relación UCLK:MCLK:</strong> En el preset {selectedCpu.name}, se supone{' '}
                    <span className="text-amber-400 font-mono-tech">{selectedCpu.imcMode}</span> con tCK de{' '}
                    <span className="text-cyan-300 font-mono-tech">{tCkNs} ns</span>.
                  </p>
                  <p>
                    • <strong>Topología de Ancho de Banda:</strong> Canal {channelTopology.toUpperCase()} rinde{' '}
                    <span className="text-emerald-400 font-mono-tech">{ramBandwidthGBs} GB/s</span> teóricos.
                  </p>
                  <p>
                    • <strong>Margen Térmico TJMax:</strong> TJMax nominal del preset: {selectedCpu.tjMaxC}°C. Potencia modelada:{' '}
                    <span className="text-rose-300 font-mono-tech">{thermalState.activePowerWatt}W</span> con delta T modelado (ambiente 24 °C) de{' '}
                    <span className="text-zinc-200 font-mono-tech">{thermalState.cpuCoreTemp - 24}°C</span>.
                  </p>
                  <p>
                    • <strong>Tasa PCIe:</strong> {selectedPcie.generation} {selectedPcie.lanes} rinde{' '}
                    <span className="text-purple-300 font-mono-tech">{selectedPcie.bandwidthGBs.toFixed(2)} GB/s</span> a {selectedPcie.gtPerSec} GT/s.
                  </p>
                </div>
              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
};
