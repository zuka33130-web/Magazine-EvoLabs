// ============================================================================
// EVO LABS // TOMO 07: EVO PERFORMANCE METROLOGY LAB
// 07A Frametime Lab | 07B Frame Pacing Analyzer | 07C Bottleneck Investigator
// 07D A/B Performance Bench | 07E Cap & Refresh Lab | 07F Input Pipeline
// ============================================================================

import React, { useState } from 'react';
import { EvoLabFramework } from '../framework/EvoLabFramework';
import type { GuidedCase, SubLabModule } from '../framework/types';
import { buildSyntheticMemoryFrametimeSeries, summarizeFrametimeSeries, summarizeThreeWindows } from './frametimeStatistics';
import {
  ChoiceButton,
  ComparisonBars,
  FrametimeOscilloscope,
  LatencyPipeline,
  MetricStrip,
  MetrologyEvidenceHistory,
  MetrologyHero,
  MetrologyReadingGuide,
  MetrologyStepDetail,
  RunComparison,
  StationActionBar,
  StationControl,
  StationLearningNote,
} from './EvoPerformanceMetrologyUI';
import './performanceMetrology.css';

interface EvoPerformanceMetrologyLabProps {
  onClose?: () => void;
  initialSubLabId?: string;
}

const TOMO_07_SUBLABS: SubLabModule[] = [
  {
    id: '07a-frametime',
    code: '07A',
    title: 'FRAMETIME METROLOGY // FPS VS FRAMETIME',
    subtitle: 'Análisis de series temporales de cuadros, mediana y percentiles 1% / 0.1% Low',
    category: 'METROLOGÍA DE CUADROS',
    description:
      'Explorá por qué el FPS promedio puede ocultar dispersión. Trabajá sobre una serie sintética determinista de 240 cuadros y compará mediana, FPS medio, 1% Low y P99 con definiciones explícitas; después validá en hardware con PresentMon/CapFrameX.',
    standardReference: 'Estadística descriptiva interna; captura física prevista con PresentMon/CapFrameX (sus convenciones pueden diferir)',
    systemVariables: [
      { name: 'Carga Gráfica', description: 'Escena estable vs Escena con carga masiva de texturas y partículas' },
      { name: 'Topología de Memoria', description: '1 vs 2 módulos DDR5-6000 CL30; velocidad y timings constantes' },
      { name: 'Serie del Escenario', description: '240 frametimes sintéticos deterministas; no son muestras del host' },
    ],
    metrics: [
      {
        key: 'frametime_median',
        name: 'Mediana de Frametime',
        unit: 'ms',
        whatIsIt: 'Tiempo representativo que tarda la GPU/CPU en renderizar un cuadro central.',
        whereItComesFrom: 'Mediana de los 240 frametimes sintéticos del escenario; no es 1000 / FPS promedio.',
        whatItMeans: 'Fluidez visual percibida estable en el centro de la distribución.',
        whatItDoesNotMean: 'No garantiza que no existan tirones aislados en los percentiles inferiores.',
        formulaOrDetail: 'Mediana P50 de la serie; frametime individual(ms) = 1000 / FPS instantáneo',
        dataOrigin: 'SIMULATED',
      },
      {
        key: 'one_percent_low',
        name: 'Percentil 1% Low',
        unit: 'FPS',
        whatIsIt: 'FPS equivalentes del tramo formado por el 1% de cuadros con mayor frametime en esta serie.',
        whereItComesFrom: 'k × 1000 / Σ(frametimes más lentos), con k = ceil(0.01 × N). Es distinto de 1000 / P99.',
        whatItMeans: 'Sensación de estabilidad y ausencia de micro-cortes perceptibles.',
        whatItDoesNotMean: 'No es la tasa mínima absoluta de un solo fotograma atípico.',
        formulaOrDetail: '1% Low = k × 1000 / Σ(k frametimes mayores); P99 FPS = 1000 / P99(frametime)',
        dataOrigin: 'SIMULATED',
      },
    ],
    tutorAdvice: {
      whatYouAreMeasuring: 'La regularidad matemática con la que cada cuadro se entrega al monitor.',
      whyItMatters: 'Un juego a 140 FPS de promedio con 1% Low de 35 FPS se siente trabado y errático.',
      whatCanBeConcluded: 'Dentro de una misma serie, mediana, cola lenta y dispersión describen aspectos distintos; una cadencia más acotada no prueba por sí sola su causa física.',
      whatCannotBeConcluded: 'No atribuyas una caída de 1% Low a RAM, CPU o GPU sólo por la gráfica: hacen falta A/B controlado y contadores físicos.',
      evoGoldenRule: 'REGLA EVO: Reportá el método estadístico y la serie completa; FPS medio, 1% Low y P99 no son intercambiables.',
    },
  },
  {
    id: '07b-pacing',
    code: '07B',
    title: 'FRAME PACING ANALYZER // STUTTER CLUSTERS',
    subtitle: 'Detección de patrones periódicos vs esporádicos de tartamudeo',
    category: 'ESTABILIDAD TEMPORAL',
    description:
      'Formulá hipótesis sobre stuttering a partir de su periodicidad: picos regulares o esporádicos orientan qué traza capturar, pero no identifican por sí solos un proceso, GC, disco o VRAM.',
    standardReference: 'DirectX 12 Swapchain Flip Model / Vulkan Presentation Engine',
    systemVariables: [
      { name: 'Periodicidad de Picos', description: 'Picos cada 1,000ms (Polling de software) vs Picos esporádicos (Shader Compilation)' },
      { name: 'Saturación de VRAM', description: '95% de uso de memoria de video con trasvase al bus PCIe' },
    ],
    metrics: [
      {
        key: 'stutter_rate',
        name: 'Índice de Inestabilidad (Stutter Rate)',
        unit: '%',
        whatIsIt: 'Porcentaje de cuadros cuya duración difiere en más de 4ms respecto al cuadro previo.',
        whereItComesFrom: 'Derivada discreta $|Frametime_{i} - Frametime_{i-1}| > 4.0\\text{ ms}$.',
        whatItMeans: 'Irregularidad en la cadencia de presentación que el ojo percibe como tirón.',
        whatItDoesNotMean: 'No significa fallo del monitor.',
        dataOrigin: 'SIMULATED',
      },
    ],
    tutorAdvice: {
      whatYouAreMeasuring: 'La cadencia rítmica de los cuadros y la agrupación de picos de retardo.',
      whyItMatters: 'Un patrón periódico puede ser compatible con una tarea programada o un proceso en segundo plano y orienta la siguiente captura.',
      whatCanBeConcluded: 'Una periodicidad estable permite acotar hipótesis y correlacionarla con ETW/tareas; no prueba cuál proceso es el culpable.',
      whatCannotBeConcluded: 'No compres una placa de video más cara para solucionar un stuttering causado por una app en segundo plano.',
      evoGoldenRule: 'REGLA EVO: La periodicidad acota hipótesis; la atribución exige correlación temporal y una prueba A/B.',
    },
  },
  {
    id: '07c-bottleneck',
    code: '07C',
    title: 'BOTTLENECK INVESTIGATOR // SATURACIÓN',
    subtitle: 'Diagnóstico multidimensional sin reglas simplistas de porcentaje único',
    category: 'DIAGNÓSTICO DE SATURACIÓN',
    description:
      'Investigá cuellos de botella con rigor científico. Analizá por qué una CPU al 35% de uso global puede estar limitando la GPU si el hilo principal de render (Core 0) se encuentra al 100%.',
    standardReference: 'AMD / Intel Single-Thread Performance Spec / NVIDIA Nsight Graphics',
    systemVariables: [
      { name: 'Uso de GPU Core', description: '68% (Subutilizada por CPU) vs 99% (Saturación gráfica ideal)' },
      { name: 'Carga de CPU en Core 0', description: '100% en Hilo Principal de Render vs Carga distribuida' },
      { name: 'Ancho de Banda PCIe', description: 'PCIe 4.0 x16 (31.5 GB/s) vs PCIe 3.0 x4 (3.9 GB/s)' },
    ],
    metrics: [
      {
        key: 'gpu_utilization',
        name: 'Aprovechamiento de GPU',
        unit: '%',
        whatIsIt: 'Porcentaje de ciclos en los que los Compute Units de la GPU ejecutan shaders.',
        whereItComesFrom: 'Contadores de rendimiento del controlador gráfico.',
        whatItMeans: 'Eficiencia con la que la CPU alimenta de órdenes de dibujado (Draw Calls) a la GPU.',
        whatItDoesNotMean: 'No significa que el juego esté mal optimizado si el FPS está limitado por cap voluntario.',
        dataOrigin: 'SIMULATED',
      },
    ],
    tutorAdvice: {
      whatYouAreMeasuring: 'La sincronía entre el generador de órdenes (CPU) y el ejecutor de renderizado (GPU).',
      whyItMatters: 'Mirar solo el "Uso de CPU 30%" en el Administrador de Tareas engaña: un procesador de 16 núcleos puede tener 1 núcleo al 100% frenando todo.',
      whatCanBeConcluded: 'GPU sin saturar junto a un hilo persistentemente al 100%, sin cap ni límite térmico, es compatible con límite monohilo; confirmalo con A/B.',
      whatCannotBeConcluded: 'No asumas que cambiar la resolución de 1080p a 4K aumentará los FPS si el límite es la CPU.',
      evoGoldenRule: 'REGLA EVO: El uso global de CPU no alcanza: inspeccioná hilos, GPU, límites y frametimes antes de atribuir un cuello de botella.',
    },
  },
  {
    id: '07d-ab-bench',
    code: '07D',
    title: 'A/B PERFORMANCE BENCH // COMPARATIVA 1 VARIABLE',
    subtitle: 'Pruebas controladas con repetición x3, cálculo de mediana y descarte de ruido',
    category: 'BENCHMARKING CIENTÍFICO',
    description:
      'Practicá el diseño A/B con presets SIMULATED modificando una variable por vez. Los números enseñan el procedimiento; un benchmark físico exige escena, duración y captura reales.',
    standardReference: 'JEDEC DDR5 Timing Specification / PCI-SIG Resizable BAR Spec',
    systemVariables: [
      { name: 'Variable de Prueba', description: 'Dual Channel RAM vs Resizable BAR vs Plan de Energía' },
      { name: 'Repeticiones', description: '3 ejecuciones consecutivas para cálculo de mediana y varianza' },
    ],
    metrics: [
      {
        key: 'one_percent_low_median_delta_fps',
        name: 'Delta de mediana de 1% Low',
        unit: 'FPS',
        whatIsIt: 'Diferencia entre las medianas de 1% Low de tres corridas sintéticas de B y A; no es delta de FPS promedio ni de mediana de frametime.',
        whereItComesFrom: 'En esta estación: valores de un preset SIMULATED. En hardware: mediana de ventanas repetidas de duración declarada.',
        whatItMeans: 'Cada corrida aporta un 1% Low; la mediana de esos tres valores resume el preset sin ocultar las muestras.',
        whatItDoesNotMean: 'No es una prueba basada en una única captura aislada.',
        dataOrigin: 'SIMULATED',
      },
    ],
    tutorAdvice: {
      whatYouAreMeasuring: 'El impacto cuantificable de una modificación técnica aislada.',
      whyItMatters: 'Cambiar 5 cosas al mismo tiempo impide saber cuál de ellas mejoró o empeoró el sistema.',
      whatCanBeConcluded: 'Sólo si A/B controlado y repetido supera la variabilidad puede atribuirse un cambio a ReBAR en ese juego y equipo; no hay un porcentaje universal.',
      whatCannotBeConcluded: 'Una sola prueba no es evidencia; la varianza térmica puede alterar los resultados en +/- 3%.',
      evoGoldenRule: 'REGLA EVO: Modificá una sola variable por vez y calculá la mediana de 3 corridas.',
    },
  },
  {
    id: '07e-cap-refresh',
    code: '07E',
    title: 'CAP & REFRESH // TIEMPOS DE ESCANEO',
    subtitle: 'Matemática visual del refresco: 60Hz (16.6ms), 144Hz (6.9ms), 240Hz (4.1ms)',
    category: 'SINCRONIZACIÓN DE PANTALLA',
    description:
      'Comprobá la relación matemática entre tasa de refresco (Hz), límite de FPS (Cap), ventana de sincronización VRR (G-Sync/FreeSync) y latencia de V-Sync.',
    standardReference: 'VESA Adaptive-Sync Standard / CTA-861 Timing Extensions',
    systemVariables: [
      { name: 'Frecuencia de Monitor', description: '60 Hz (16.67ms) vs 144 Hz (6.94ms) vs 240 Hz (4.17ms)' },
      { name: 'Modo de Sincronización', description: 'Sin límite (Tearing) vs V-Sync Tradicional (Input Lag) vs VRR + Cap (-3 FPS)' },
    ],
    metrics: [
      {
        key: 'scanout_time',
        name: 'Tiempo de Escaneo de Cuadro',
        unit: 'ms',
        whatIsIt: 'Tiempo que tarda el panel del monitor en actualizar todos los píxeles de arriba hacia abajo.',
        whereItComesFrom: 'Cálculo físico $T = 1000 / \\text{RefreshRate(Hz)}$.',
        whatItMeans: 'Retardo físico inherente a la tasa de refresco del display.',
        whatItDoesNotMean: 'No es el tiempo de respuesta GtG (gris a gris) del píxel.',
        formulaOrDetail: '60Hz=16.67ms / 144Hz=6.94ms / 240Hz=4.17ms',
        dataOrigin: 'DERIVED',
      },
    ],
    tutorAdvice: {
      whatYouAreMeasuring: 'La sincronía temporal entre la GPU que genera el cuadro y el monitor que lo dibuja.',
      whyItMatters: 'Mantener el techo de FPS dentro del rango VRR reduce el riesgo de activar V-Sync en su límite; -3 FPS a 144 Hz es una heurística inicial, no una garantía universal.',
      whatCanBeConcluded: 'A 240Hz, cada ciclo de escaneo dura solo 4.17ms, reduciendo la penalización temporal de cuadros desincronizados.',
      whatCannotBeConcluded: 'Subir a 240Hz no te hará jugar mejor si el juego sufre de micro-stuttering a nivel de motor.',
      evoGoldenRule: 'REGLA EVO: Verificá el rango VRR real y estabilizá el cap según frametimes; 1000/Hz calcula periodo de escaneo, no latencia total.',
    },
  },
  {
    id: '07f-input-pipeline',
    code: '07F',
    title: 'INPUT PIPELINE // CADENA DE LATENCIA',
    subtitle: 'Desglose etapa por etapa: Mouse -> USB Polling -> Motor -> CPU -> GPU -> Display',
    category: 'LATENCIA DE ENTRADA',
    description:
      'Mapeá la canalización completa de latencia desde el click físico del ratón hasta el cambio de color en el píxel del monitor. Comprobá cuánto aporta el polling rate USB (1000Hz vs 8000Hz) vs la cola de renderizado.',
    standardReference: 'USB HID Specification / NVIDIA Reflex SDK / AMD Anti-Lag+',
    systemVariables: [
      { name: 'Polling Rate de Ratón', description: '125 Hz (8ms) vs 1000 Hz (1ms) vs 8000 Hz (0.125ms)' },
      { name: 'Cola de Renderizado Pre-Rendered Frames', description: '1 Cuadro (NVIDIA Reflex / Low Latency) vs 3 Cuadros de buffer' },
    ],
    metrics: [
      {
        key: 'end_to_end_latency',
        name: 'Latencia Total Click-to-Photon',
        unit: 'ms',
        whatIsIt: 'Tiempo acumulado desde que el micro-switch del ratón cierra contacto hasta que el monitor emite luz.',
        whereItComesFrom: 'Suma de términos de un preset SIMULATED simplificado (USB, motor/cola y escaneo a 144 Hz).',
        whatItMeans: 'Inmediatez absoluta de control sentida por el jugador.',
        whatItDoesNotMean: 'No es la latencia de red (Ping/RTT) al servidor.',
        dataOrigin: 'SIMULATED',
      },
    ],
    tutorAdvice: {
      whatYouAreMeasuring: 'La suma acumulativa de retrasos en hardware y software antes de ver tu acción en pantalla.',
      whyItMatters: 'El intervalo nominal baja 0,875 ms entre 1000 y 8000 Hz (espera media ideal ≈0,4375 ms); el efecto de la cola GPU depende de saturación, motor y juego.',
      whatCanBeConcluded: 'El mayor cuello de botella de input lag suele estar en las colas de fotogramas prerenderizados, no en el sensor del mouse.',
      whatCannotBeConcluded: 'Tener 5 ms de latencia click-to-photon no te protege del lag de red si tu ping al servidor es de 120 ms.',
      evoGoldenRule: 'REGLA EVO: Medí dónde está la cola antes de optimizar; un intervalo USB nominal no es la latencia click-to-photon completa.',
    },
  },
];

const TOMO_07_GUIDED_CASES: GuidedCase[] = [
  {
    id: 'case-07-01',
    caseNumber: 'CASO 01',
    title: 'Micro-stuttering constante en DDR5 Single Channel con GPU de alta gama',
    symptom: 'El juego indica 120 FPS pero se sienten tirones continuos en movimientos de cámara.',
    evidence: 'CASO SIMULADO: la serie del caso declara mediana de 8,3 ms, 1% Low de 32 FPS y varianza de 14,5 ms²; no es telemetría del host.',
    hypothesis: 'La memoria RAM en Single Channel limita el ancho de banda del IMC del procesador, asfixiando los Draw Calls.',
    testAction: 'En el modelo, comparar 1 vs 2 módulos manteniendo DDR5-6000 CL30 y la misma escena.',
    resultSummary: 'En el preset del caso mejora la cola lenta; el valor pertenece a la simulación y no acredita reparación física.',
    conclusion: 'Dos módulos pueden mejorar cargas limitadas por memoria; el impacto depende de IMC, timings y motor. No es un requisito universal.',
    targetSubLabId: '07a-frametime',
  },
  {
    id: 'case-07-02',
    caseNumber: 'CASO 02',
    title: 'GPU al 68% de uso en 1080p con procesador de 16 núcleos',
    symptom: 'La GPU RTX no pasa del 68% de carga y los FPS no suben de 85 a pesar de bajar los gráficos.',
    evidence: 'CASO SIMULADO: el preset representa GPU al 68% y un hilo principal al 100%; faltan contadores físicos y control de cap/temperatura.',
    hypothesis: 'Cuello de botella en rendimiento monohilo de CPU: el motor gráfico depende de un hilo principal para despachar llamadas de dibujado.',
    testAction: 'Explorar el cambio de resolución en el preset y formular un A/B físico sin modificar clocks ni tensión automáticamente.',
    resultSummary: 'El escenario desplaza carga hacia GPU al subir resolución; la utilización por sí sola no demuestra mejora de FPS.',
    conclusion: 'El promedio global de CPU puede ocultar saturación de un hilo; ese patrón orienta el diagnóstico, pero requiere confirmación A/B.',
    targetSubLabId: '07c-bottleneck',
  },
  {
    id: 'case-07-03',
    caseNumber: 'CASO 03',
    title: 'Caídas bruscas a 15 FPS tras 10 minutos de juego por Thermal Throttling de VRM',
    symptom: 'El juego inicia perfecto a 144 FPS pero tras 10 minutos cae a 15 FPS durante 8 segundos y luego se recupera cíclicamente.',
    evidence: 'CASO SIMULADO: se inyecta una caída de clock asociada a un umbral VRM del guion; no se leyeron sensores del equipo.',
    hypothesis: 'Fases de alimentación de la placa madre sin disipación activa entran en protección térmica (PROCHOT).',
    testAction: 'Comparar dentro del modelo con y sin el término térmico; en hardware, verificar sensores VRM y PROCHOT antes de intervenir.',
    resultSummary: 'Al quitar el término inyectado desaparece la caída en el modelo; esto valida coherencia del escenario, no una reparación.',
    conclusion: 'La protección térmica de VRM es una hipótesis plausible ante caídas cíclicas; exige telemetría física y descarte de otras causas.',
    targetSubLabId: '07b-pacing',
  },
  {
    id: 'case-07-04',
    caseNumber: 'CASO 04',
    title: 'Caso SIMULATED: cambio de 1% Low al activar Resizable BAR en un preset DX12',
    symptom: 'Tirones leves al cruzar zonas abiertas en títulos de mundo abierto con streaming masivo de texturas.',
    evidence: 'CASO SIMULADO: se representa streaming limitado por ventana BAR de 256 MB; no se capturó tráfico PCIe ni PresentMon.',
    hypothesis: 'Habilitar Resizable BAR permite a la CPU direccionar toda la VRAM simultáneamente, acelerando la carga de shaders.',
    testAction: 'Activar Resizable BAR en el banco A/B Performance Bench.',
    resultSummary: 'El preset actual modela 71 → 84 FPS de 1% Low (+18,3%); es un resultado del escenario, no una ganancia garantizada.',
    conclusion: 'ReBAR puede ayudar o perjudicar según título y plataforma; sólo un A/B físico controlado determina su efecto.',
    targetSubLabId: '07d-ab-bench',
  },
  {
    id: 'case-07-05',
    caseNumber: 'CASO 05',
    title: 'Input lag elevado (45 ms) en monitor de 144Hz por V-Sync sin limitador',
    symptom: 'El movimiento del ratón se siente "pesado" o "flotante" a pesar de tener 144 FPS en pantalla.',
    evidence: 'CASO SIMULADO: se supone una cola de tres cuadros para el cálculo; no se midió click-to-photon ni la swapchain real.',
    hypothesis: 'La GPU produce cuadros más rápido que el refresco, acumulando búferes y disparando la latencia de entrada.',
    testAction: 'Configurar VRR + Cap a 141 FPS (-3 FPS) y activar NVIDIA Reflex / Low Latency en el Input Pipeline.',
    resultSummary: 'La suma del preset disminuye al limitar la cola modelada; no equivale a una medición con fotodiodo/LDAT.',
    conclusion: 'VRR y un cap dentro de rango pueden reducir espera por sincronización; no eliminan todas las colas ni garantizan el mínimo absoluto.',
    targetSubLabId: '07f-input-pipeline',
  },
];

export const EvoPerformanceMetrologyLab: React.FC<EvoPerformanceMetrologyLabProps> = ({
  onClose,
  initialSubLabId,
}) => {
  const [activeSubLabId, setActiveSubLabId] = useState<string>(() => TOMO_07_SUBLABS.some((lab) => lab.id === initialSubLabId) ? initialSubLabId! : '07a-frametime');
  const [ramConfig, setRamConfig] = useState<'single_module_cl30' | 'dual_module_cl30'>('single_module_cl30');
  const [bgPolluterActive, setBgPolluterActive] = useState<boolean>(true);
  const [resolutionPreset, setResolutionPreset] = useState<'1080p' | '1440p' | '4k'>('1080p');
  const [rebarEnabled, setRebarEnabled] = useState<boolean>(false);
  const [refreshRateHz, setRefreshRateHz] = useState<number>(144);
  const [syncMode, setSyncMode] = useState<'uncapped' | 'vsync_buffer' | 'vrr_cap'>('vsync_buffer');
  const [mousePolling, setMousePolling] = useState<1000 | 8000>(1000);
  const [reflexEnabled, setReflexEnabled] = useState<boolean>(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const resetTimer = React.useRef<number | undefined>(undefined);

  React.useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const restorePresets = () => {
    setRamConfig('single_module_cl30');
    setBgPolluterActive(true);
    setResolutionPreset('1080p');
    setRebarEnabled(false);
    setRefreshRateHz(144);
    setSyncMode('vsync_buffer');
    setMousePolling(1000);
    setReflexEnabled(false);
    setResetNotice('Parámetros restaurados a los presets iniciales. Las evidencias y el expediente se conservaron.');
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setResetNotice(null), 4500);
  };

  return (
    <EvoLabFramework
      tomeId="tomo-07"
      tomeNumber="07"
      tomeTitle="GAMING PRO // METROLOGÍA DE RENDIMIENTO & FRAME PACING"
      accentColor="#f5c842"
      variant="performance-metrology"
      subLabs={TOMO_07_SUBLABS}
      guidedCases={TOMO_07_GUIDED_CASES}
      activeSubLabId={activeSubLabId}
      onSelectSubLab={setActiveSubLabId}
      onClose={onClose}
      renderLabHero={({ activeSubLab, evidenceHistory, latestEvidence, currentStep, onStepChange }) => (
        <MetrologyHero
          key={activeSubLab.id}
          activeSubLab={activeSubLab}
          evidenceCount={evidenceHistory.length}
          latestEvidence={latestEvidence}
          currentStep={currentStep}
          onReset={restorePresets}
          resetNotice={resetNotice}
          onStepChange={onStepChange}
        />
      )}
      renderStepDetail={(props) => <MetrologyStepDetail {...props} />}
      renderContextGuide={({ activeSubLab }) => <MetrologyReadingGuide activeSubLab={activeSubLab} />}
      renderEvidenceHistory={(props) => <MetrologyEvidenceHistory {...props} />}
      renderExperimentStation={({ activeSubLab, onRecordMeasurement }) => {
        if (activeSubLab.id === '07a-frametime') {
          const dualSelected = ramConfig === 'dual_module_cl30';
          const baselineSeries = buildSyntheticMemoryFrametimeSeries('single_module_cl30');
          const frametimes = buildSyntheticMemoryFrametimeSeries(ramConfig);
          const baseline = summarizeFrametimeSeries(baselineSeries)!;
          const summary = summarizeFrametimeSeries(frametimes)!;
          const windows = summarizeThreeWindows(frametimes);
          const baselineWindows = summarizeThreeWindows(baselineSeries);
          const deltaLow = Number((summary.onePercentLowFps - baseline.onePercentLowFps).toFixed(2));
          const signed = (value: number, digits = 2) => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;

          return (
            <>
              <div className="metrology-workbench metrology-frametime-workbench">
                  <MetricStrip metrics={[
                    { label: 'FPS medio', value: summary.meanFps, unit: 'FPS', delta: `Δ ${signed(summary.meanFps - baseline.meanFps)} vs A` },
                    { label: '1% Low', value: summary.onePercentLowFps, unit: 'FPS', delta: `Δ ${signed(deltaLow)} FPS vs A`, tone: 'yellow' },
                    { label: 'Mediana FT', value: summary.medianFrametimeMs, unit: 'ms', delta: `A ${baseline.medianFrametimeMs} ms`, tone: 'blue' },
                    { label: 'P99 frametime', value: summary.p99FrametimeMs, unit: 'ms', delta: `A ${baseline.p99FrametimeMs} ms` },
                    { label: 'P99 equivalente', value: summary.p99Fps, unit: 'FPS', delta: 'No confundir con 1% Low', tone: 'blue' },
                    { label: 'Varianza muestral', value: summary.sampleVarianceMs2 ?? 'UNKNOWN', unit: 'ms²', delta: `A ${baseline.sampleVarianceMs2 ?? 'UNKNOWN'} ms²` },
                  ]} />

                <div className="metrology-frametime-stage">
                  <StationControl
                    index="01 / CONTROL"
                    title="Topología de memoria DDR5"
                    description="Sólo cambia la topología de módulos. Los picos de A están inyectados deliberadamente para enseñar dispersión, no una ley universal de escalado."
                  >
                    <div className="metrology-choice-stack" role="group" aria-label="Topología DDR5 del escenario">
                      <ChoiceButton
                        selected={!dualSelected}
                        onClick={() => setRamConfig('single_module_cl30')}
                        eyebrow="BASELINE A · CONTROL"
                        title="1 módulo / 2 subcanales de 32 bit"
                        detail="64 bit agregados · picos periódicos inyectados"
                        tone="blue"
                        name="A · 1 módulo / 2 subcanales de 32 bit (64 bit agregados)"
                      />
                      <ChoiceButton
                        selected={dualSelected}
                        onClick={() => setRamConfig('dual_module_cl30')}
                        eyebrow="EXPERIMENTO B · VARIABLE"
                        title="2 módulos / 4 subcanales de 32 bit"
                        detail="128 bit agregados · misma velocidad y timings"
                        tone="yellow"
                        name="B · 2 módulos / 4 subcanales de 32 bit (128 bit agregados)"
                      />
                    </div>
                    <div className="metrology-constant-row" aria-label="Condiciones constantes"><span>DDR5-6000 MT/s</span><span>CL30 FIJO</span><span>240 CUADROS</span></div>
                  </StationControl>

                <FrametimeOscilloscope
                  baselineSeries={baselineSeries}
                  experimentSeries={frametimes}
                  baseline={baseline}
                  summary={summary}
                  dualSelected={dualSelected}
                />
                </div>

                <section className="metrology-windows-table" aria-label="Comparación por ventanas de 80 cuadros; desplazamiento horizontal disponible en pantallas pequeñas" tabIndex={0}>
                  <div className="metrology-windows-table-header"><strong>REPETIBILIDAD DESCRIPTIVA · 3 VENTANAS CONTIGUAS</strong><span>Muestras registradas = 1% Low de W1 / W2 / W3</span></div>
                  <table>
                    <thead><tr><th>VENTANA</th><th>A · 1% LOW</th><th>B · 1% LOW</th><th>Δ FPS</th><th>A · P50</th><th>B · P50</th></tr></thead>
                    <tbody>{windows.map((window, index) => {
                      const baseWindow = baselineWindows[index];
                      const delta = Number((window.onePercentLowFps - baseWindow.onePercentLowFps).toFixed(2));
                      return <tr key={index}><th>W{index + 1} · cuadros {index * 80 + 1}–{(index + 1) * 80}</th><td>{baseWindow.onePercentLowFps}</td><td className="is-b">{window.onePercentLowFps}</td><td className="is-b">{signed(delta)}</td><td>{baseWindow.medianFrametimeMs} ms</td><td className="is-b">{window.medianFrametimeMs} ms</td></tr>;
                    })}</tbody>
                  </table>
                </section>

                <StationLearningNote tone={dualSelected ? 'success' : 'info'}>
                  {dualSelected
                    ? <>Lectura: B reduce la dispersión del preset y eleva el 1% Low de {baseline.onePercentLowFps} a {summary.onePercentLowFps} FPS. Demuestra consistencia estadística del escenario; para atribuir el efecto físico a los canales se requiere PresentMon, misma escena y control térmico.</>
                    : <>Control A/A: B reproduce exactamente A. Los picos elevan P99 y varianza aunque la mediana permanezca en {summary.medianFrametimeMs} ms; por eso FPS medio, P50, P99 y 1% Low responden preguntas distintas.</>}
                </StationLearningNote>
              </div>
              <StationActionBar
                status={dualSelected ? `B vs A · Δ 1% LOW ${signed(deltaLow)} FPS EN EL PRESET` : 'CONTROL A/A · MISMO PRESET QUE EL BASELINE'}
                actionLabel="REGISTRAR ESTADÍSTICA DEL ESCENARIO"
                onRecord={() => onRecordMeasurement({
                  controlledVariable: `Topología de módulos DDR5 (${dualSelected ? '2 módulos' : '1 módulo'}; 6000 MT/s CL30 constante)`,
                  baselineValue: baseline.onePercentLowFps,
                  experimentValue: summary.onePercentLowFps,
                  deltaValue: deltaLow,
                  metricKey: 'one_percent_low', metricUnit: 'FPS', dataOrigin: 'SIMULATED',
                  originDetail: '240 frametimes sintéticos deterministas por configuración. 1% Low = k×1000/Σ(k frametimes mayores); muestras = 3 ventanas contiguas de 80 cuadros. PresentMon no ejecutado.',
                  samples: windows.map(window => window.onePercentLowFps),
                  interpretation: dualSelected
                    ? `En este preset, B pasa de ${baseline.onePercentLowFps} a ${summary.onePercentLowFps} FPS de 1% Low manteniendo MT/s y CL. El ancho PHY agregado cambia 64→128 bit; el ancho efectivo y la mejora física no se deducen de esta serie.`
                    : `Control A/A: B reproduce el baseline de 1 módulo (${summary.onePercentLowFps} FPS de 1% Low). Mediana ${summary.medianFrametimeMs} ms y P99 ${summary.p99FrametimeMs} ms describen métricas distintas.`,
                  verdict: dualSelected ? 'MEJORA' : 'SIN CAMBIO',
                  conclusion: 'Consistencia estadística de un escenario SIMULATED. Para atribuir un efecto físico a la topología, repetir A/B con la misma escena, captura PresentMon y control térmico.',
                })}
              />
            </>
          );
        }

        if (activeSubLab.id === '07b-pacing') {
          const stutterRate = bgPolluterActive ? 18.5 : 1.1;
          return (
            <>
              <div className="metrology-workbench">
                <div className="metrology-two-controls">
                  <StationControl index="01 / CONTROL" title="Procesos en segundo plano" description="El contaminante es virtual. El patrón ilustra cadencia irregular; no identifica un proceso, driver ni DPC físico.">
                    <div className="metrology-choice-stack">
                      <ChoiceButton selected={bgPolluterActive} onClick={() => setBgPolluterActive(true)} eyebrow="ESCENARIO A · CONTAMINADO" title="Software RGB + Antivirus" detail="Escaneo periódico virtual en hilo · 18,5% declarado" tone="danger" />
                      <ChoiceButton selected={!bgPolluterActive} onClick={() => setBgPolluterActive(false)} eyebrow="ESCENARIO B · BASE LIMPIA" title="Sin contaminante virtual" detail="Cadencia uniforme del preset · DPC físico UNKNOWN" tone="yellow" />
                    </div>
                  </StationControl>
                  <ComparisonBars title="ÍNDICE DECLARADO DE STUTTERING" scaleLabel="Escala común 0–20% · SIMULATED" items={[
                    { label: 'A · Contaminante activo', value: 18.5, max: 20, unit: '%', tone: 'danger', detail: 'Preset con picos cíclicos inyectados' },
                    { label: `B · ${bgPolluterActive ? 'Control A/A' : 'Sin contaminante'}`, value: stutterRate, max: 20, unit: '%', tone: bgPolluterActive ? 'danger' : 'yellow', detail: 'Cuadros irregulares declarados por el escenario' },
                  ]} />
                </div>
                <StationLearningNote tone="warning">Un patrón temporal no identifica al culpable en un host real. La verificación física requiere ETW + PresentMon y una comparación A/B controlada.</StationLearningNote>
              </div>
              <StationActionBar
                status={bgPolluterActive ? 'CONTAMINANTE PERIÓDICO VIRTUAL ACTIVO' : 'ESCENARIO BASE DETERMINISTA · SIN ETW FÍSICO'}
                actionLabel="REGISTRAR ANÁLISIS DE PACING"
                onRecord={() => onRecordMeasurement({
                  controlledVariable: `Interrupciones en Segundo Plano (${bgPolluterActive ? 'Activas' : 'Limpias'})`,
                  baselineValue: 18.5,
                  experimentValue: stutterRate,
                  deltaValue: (stutterRate - 18.5).toFixed(1),
                  metricKey: 'stutter_rate', metricUnit: '%', dataOrigin: 'SIMULATED',
                  originDetail: 'Valor fijo del preset SIMULATED (18,5% con contaminante virtual; 1,1% sin él); no se calculó desde una captura ni se ejecutaron PresentMon/ETW.',
                  samples: [stutterRate],
                  interpretation: !bgPolluterActive
                    ? 'En el modelo, desactivar el contaminante elimina el término inyectado. No demuestra que cerrar RGB/telemetría erradique tirones en un PC real.'
                    : 'El escenario representa picos cíclicos asociados a un contaminante virtual; no atribuye DPC ni driver físico sin ETW.',
                  verdict: !bgPolluterActive ? 'MEJORA' : 'SIN CAMBIO',
                  conclusion: 'Comparación SIMULATED de cadencia registrada; para diagnóstico físico repetir A/B y capturar ETW/PresentMon.',
                })}
              />
            </>
          );
        }

        if (activeSubLab.id === '07c-bottleneck') {
          const gpuUsage = resolutionPreset === '1080p' ? 68 : resolutionPreset === '1440p' ? 88 : 99;
          const cpuCore0 = resolutionPreset === '1080p' ? 100 : resolutionPreset === '1440p' ? 82 : 65;
          const isCpuBound = gpuUsage < 90;
          const presets = [
            { id: '1080p' as const, label: '1080p (CPU Bound)' },
            { id: '1440p' as const, label: '1440p (Equilibrado)' },
            { id: '4k' as const, label: '4K (GPU Bound)' },
          ];
          return (
            <>
              <div className="metrology-workbench">
                <div className="metrology-two-controls">
                  <StationControl index="01 / CONTROL" title="Resolución de render" description="Cambiar resolución desplaza la carga declarada entre el hilo principal y la GPU dentro del preset.">
                    <div className="metrology-segmented" role="group" aria-label="Resolución de render">
                      {presets.map(preset => <button key={preset.id} type="button" aria-pressed={resolutionPreset === preset.id} onClick={() => setResolutionPreset(preset.id)} className={`metrology-segment ${resolutionPreset === preset.id ? 'is-active' : ''}`}>{preset.label}</button>)}
                    </div>
                    <div className="metrology-constant-row"><span>MISMA ESCENA</span><span>CAP / TÉRMICA: CONTROLAR EN FÍSICO</span></div>
                  </StationControl>
                  <ComparisonBars title="OCUPACIÓN DEL PRESET" scaleLabel="Escala 0–100% · No son contadores del host" items={[
                    { label: 'GPU agregada', value: gpuUsage, max: 100, unit: '%', tone: gpuUsage >= 90 ? 'yellow' : 'blue', detail: gpuUsage >= 90 ? 'Alta ocupación; no prueba FPS óptimos por sí sola' : 'Margen de GPU en este escenario' },
                    { label: 'CPU Core 0 · hilo principal', value: cpuCore0, max: 100, unit: '%', tone: cpuCore0 === 100 ? 'danger' : 'blue', detail: cpuCore0 === 100 ? 'Saturación monohilo del preset' : 'Hilo principal por debajo de saturación' },
                  ]} />
                </div>
                <StationLearningNote>{isCpuBound ? 'Hipótesis compatible con límite de hilo principal sólo si se descartan cap, sincronización, límite térmico y otras cargas.' : 'El preset desplaza carga hacia GPU; 99% de utilización no demuestra ausencia de otros límites ni una mejor experiencia.'}</StationLearningNote>
              </div>
              <StationActionBar
                status={isCpuBound ? 'HIPÓTESIS SIM · POSIBLE LÍMITE MONO-HILO' : 'HIPÓTESIS SIM · MAYOR CARGA GPU EN EL PRESET'}
                actionLabel="REGISTRAR SATURACIÓN"
                onRecord={() => onRecordMeasurement({
                  controlledVariable: `Resolución de Renderizado (${resolutionPreset})`,
                  baselineValue: 68, experimentValue: gpuUsage, deltaValue: gpuUsage - 68,
                  metricKey: 'gpu_utilization', metricUnit: '%', dataOrigin: 'SIMULATED',
                  originDetail: 'Preset SIMULATED de utilización por resolución; no se consultaron contadores de GPU/CPU ni sensores del host.',
                  samples: [gpuUsage],
                  interpretation: isCpuBound
                    ? `El preset combina GPU ${gpuUsage}% y un hilo ${cpuCore0}%. Es compatible con límite monohilo sólo si se descartan cap, sincronización y límites térmicos.`
                    : `El preset eleva GPU a ${gpuUsage}% al aumentar resolución; mayor ocupación no equivale automáticamente a mejor experiencia o más FPS.`,
                  verdict: 'INCONCLUSO',
                  conclusion: 'Registro de hipótesis SIMULATED: la utilización aislada no identifica metrológicamente un cuello de botella. Confirmar con frametimes y A/B físico.',
                })}
              />
            </>
          );
        }

        if (activeSubLab.id === '07d-ab-bench') {
          const lowRunsA = [69, 71, 73];
          const lowRunsB = rebarEnabled ? [82, 84, 86] : [...lowRunsA];
          const medianRun = (runs: number[]) => [...runs].sort((a, b) => a - b)[Math.floor(runs.length / 2)];
          const lowA = medianRun(lowRunsA);
          const lowB = medianRun(lowRunsB);
          return (
            <>
              <div className="metrology-workbench">
                <StationControl index="01 / VARIABLE PCIe" title="Resizable BAR · benchmark A/B ×3" description="Tres valores declarados por configuración. La línea discontinua marca la mediana de cada terna; ninguna corrida procede de DirectX 12 o PresentMon.">
                  <div className="metrology-choice-stack is-horizontal">
                    <ChoiceButton selected={!rebarEnabled} onClick={() => setRebarEnabled(false)} eyebrow="BASELINE A" title="Resizable BAR: OFF" detail="Bloques declarados de 256 MB · runs 69 / 71 / 73" tone="blue" />
                    <ChoiceButton selected={rebarEnabled} onClick={() => setRebarEnabled(true)} eyebrow="EXPERIMENTO B" title="Resizable BAR: ON" detail="Acceso completo modelado a VRAM · runs 82 / 84 / 86" tone="yellow" />
                  </div>
                </StationControl>
                <RunComparison runsA={lowRunsA} runsB={lowRunsB} medianA={lowA} medianB={lowB} rebarEnabled={rebarEnabled} />
                <StationLearningNote tone={rebarEnabled ? 'success' : 'info'}>La dispersión A=[69,71,73] y B=[{lowRunsB.join(',')}] es parte del escenario. ReBAR puede ayudar o perjudicar según título y plataforma; sólo un A/B físico determina su efecto.</StationLearningNote>
              </div>
              <StationActionBar
                status={rebarEnabled ? `Δ MEDIANA 1% LOW +${(((lowB - lowA) / lowA) * 100).toFixed(1)}% (+${lowB - lowA} FPS) EN EL PRESET` : 'CONTROL A/A · Δ 0% · MISMAS TRES CORRIDAS'}
                actionLabel="REGISTRAR BENCHMARK A/B"
                onRecord={() => onRecordMeasurement({
                  controlledVariable: `Resizable BAR (${rebarEnabled ? 'Activado' : 'Desactivado'})`,
                  baselineValue: lowA, experimentValue: lowB, deltaValue: lowB - lowA,
                  metricKey: 'one_percent_low_median_delta_fps', metricUnit: 'FPS', dataOrigin: 'SIMULATED',
                  originDetail: `Tres valores SIMULATED declarados por configuración; A=[${lowRunsA.join(', ')}] FPS y B=[${lowRunsB.join(', ')}] FPS de 1% Low. Se calcula la mediana de cada terna. No se ejecutaron DirectX 12, PresentMon ni captura PCIe.`,
                  samples: [...lowRunsB],
                  interpretation: rebarEnabled
                    ? 'El escenario modela 71 → 84 FPS de 1% Low con ReBAR activado. La cifra ilustra cómo registrar un delta; no demuestra transferencia PCIe ni escalado en otro juego/equipo.'
                    : 'Control A/A: B mantiene ReBAR desactivado y reproduce el baseline de 71 FPS.',
                  verdict: rebarEnabled ? 'MEJORA' : 'SIN CAMBIO',
                  conclusion: 'Delta dentro de un benchmark SIMULATED. La ganancia física sólo se evalúa con A/B repetido, misma escena y variabilidad declarada.',
                })}
              />
            </>
          );
        }

        if (activeSubLab.id === '07e-cap-refresh') {
          const scanTime = (1000 / refreshRateHz).toFixed(2);
          const lagEstimate = syncMode === 'vsync_buffer' ? Number(scanTime) * 3 : syncMode === 'vrr_cap' ? Number(scanTime) * 1.1 : Number(scanTime) * 0.8;
          return (
            <>
              <div className="metrology-workbench">
                <div className="metrology-two-controls">
                  <StationControl index="01 / DISPLAY" title="Tasa de refresco nominal" description="El periodo de escaneo T = 1000 / Hz es un cálculo DERIVED; no incluye GtG ni procesamiento del panel.">
                    <div className="metrology-segmented" role="group" aria-label="Tasa de refresco del monitor">
                      {[60, 144, 240].map(hz => <button key={hz} type="button" aria-pressed={refreshRateHz === hz} onClick={() => setRefreshRateHz(hz)} className={`metrology-segment ${refreshRateHz === hz ? 'is-active' : ''}`}>{hz} Hz</button>)}
                    </div>
                  </StationControl>
                  <StationControl index="02 / SYNC" title="Modo de sincronización" description="Los multiplicadores de espera son didácticos y se visualizan aparte del periodo DERIVED.">
                    <div className="metrology-choice-stack">
                      <ChoiceButton selected={syncMode === 'uncapped'} onClick={() => setSyncMode('uncapped')} eyebrow="SIN CAP" title="Posible tearing · espera baja" detail="0,8 periodos en el modelo" />
                      <ChoiceButton selected={syncMode === 'vsync_buffer'} onClick={() => setSyncMode('vsync_buffer')} eyebrow="V-SYNC TRADICIONAL" title="Cola de tres periodos" detail="3 periodos en el modelo" tone="danger" />
                      <ChoiceButton selected={syncMode === 'vrr_cap'} onClick={() => setSyncMode('vrr_cap')} eyebrow="VRR + CAP" title="Cap −3 FPS · heurística en rango" detail="1,1 periodos en el modelo" tone="yellow" />
                    </div>
                  </StationControl>
                </div>
                <ComparisonBars title="SCANOUT NOMINAL VS ESPERA MODELADA" scaleLabel="Escala común 0–50 ms · orígenes separados" items={[
                  { label: 'Periodo de escaneo · DERIVED', value: Number(scanTime), max: 50, unit: 'ms', tone: 'blue', detail: `T = 1000 / ${refreshRateHz} Hz` },
                  { label: 'Espera de sincronización · SIMULATED', value: Number(lagEstimate.toFixed(2)), max: 50, unit: 'ms', tone: lagEstimate > 20 ? 'danger' : 'yellow', detail: 'No es latencia click-to-photon ni medición instrumental' },
                ]} />
              </div>
              <StationActionBar
                origin="DERIVED"
                status={`PERIODO NOMINAL A ${refreshRateHz} HZ: ${scanTime} ms · LA ESPERA MODELADA NO SE REGISTRA COMO REAL`}
                actionLabel="REGISTRAR TIEMPO DE ESCANEO"
                onRecord={() => onRecordMeasurement({
                  controlledVariable: `Frecuencia y Sincronización (${refreshRateHz} Hz // ${syncMode})`,
                  baselineValue: 16.67, experimentValue: Number(scanTime), deltaValue: (Number(scanTime) - 16.67).toFixed(2),
                  metricKey: 'scanout_time', metricUnit: 'ms', dataOrigin: 'DERIVED',
                  originDetail: `DERIVED aritmético: periodo nominal T=1000/${refreshRateHz} Hz. La espera mostrada aparte usa multiplicadores didácticos del preset (3 / 1,1 / 0,8 periodos); no es medición física.`,
                  samples: [Number(scanTime)],
                  interpretation: `A ${refreshRateHz} Hz el periodo nominal entre exploraciones es ${scanTime} ms. Describe una etapa del display, no GtG, cola de render ni latencia total click-to-photon.`,
                  verdict: refreshRateHz > 60 ? 'MEJORA' : 'SIN CAMBIO',
                  conclusion: 'Cálculo DERIVED del periodo de escaneo; no acredita una mejora física integral de latencia sin medir el pipeline completo.',
                })}
              />
            </>
          );
        }

        if (activeSubLab.id === '07f-input-pipeline') {
          const usbDelay = mousePolling === 8000 ? 0.125 : 1.0;
          const engineDelay = reflexEnabled ? 4.2 : 28.5;
          const totalDelay = (usbDelay + engineDelay + 6.94).toFixed(1);
          const samePollingBaseline = Number((usbDelay + 28.5 + 6.94).toFixed(1));
          return (
            <>
              <div className="metrology-workbench">
                <div className="metrology-two-controls">
                  <StationControl index="01 / INPUT" title="Polling rate del ratón" description="Diferencia nominal de intervalo: 0,875 ms; no incluye jitter ni procesamiento USB.">
                    <div className="metrology-segmented is-two" role="group" aria-label="Polling rate del ratón">
                      {([1000, 8000] as const).map(rate => <button key={rate} type="button" aria-pressed={mousePolling === rate} onClick={() => setMousePolling(rate)} className={`metrology-segment ${mousePolling === rate ? 'is-active' : ''}`}>{rate} Hz ({rate === 1000 ? '1.0' : '0.125'} ms)</button>)}
                    </div>
                  </StationControl>
                  <StationControl index="02 / QUEUE" title="Cola de render de GPU" description="El checkbox cambia únicamente el término de motor + cola del preset; no invoca Reflex SDK ni lee el driver.">
                    <label className="metrology-checkbox"><input type="checkbox" checked={reflexEnabled} onChange={(event) => setReflexEnabled(event.target.checked)} /><span>Limitar cola en el preset (modelo Reflex / Low Latency)</span></label>
                  </StationControl>
                </div>
                <LatencyPipeline usbDelay={usbDelay} engineDelay={engineDelay} totalDelay={totalDelay} reflexEnabled={reflexEnabled} />
                <StationLearningNote tone={reflexEnabled ? 'success' : 'info'}>La suma simplificada ayuda a localizar qué etapa domina el modelo. La latencia física click-to-photon requiere LDAT/fotodiodo y control de FPS, render y display.</StationLearningNote>
              </div>
              <StationActionBar
                status={reflexEnabled ? 'COLA LIMITADA EN EL MODELO · POLLING Y DISPLAY FIJOS' : 'CONTROL A/A · COLA TRADICIONAL DEL PRESET'}
                actionLabel="REGISTRAR CADENA DE LATENCIA"
                onRecord={() => onRecordMeasurement({
                  controlledVariable: `Modelo de cola (${reflexEnabled ? 'limitada' : 'tradicional'}); polling fijo en ${mousePolling} Hz y escaneo 144 Hz`,
                  baselineValue: samePollingBaseline, experimentValue: Number(totalDelay), deltaValue: (Number(totalDelay) - samePollingBaseline).toFixed(1),
                  metricKey: 'end_to_end_latency', metricUnit: 'ms', dataOrigin: 'SIMULATED',
                  originDetail: 'Suma SIMULATED de tres términos didácticos: intervalo USB + motor/cola (28,5 o 4,2 ms) + periodo 144 Hz (6,94 ms). No se usó Reflex SDK, LDAT ni fotodiodo.',
                  samples: [Number(totalDelay)],
                  interpretation: reflexEnabled
                    ? `Con ${mousePolling} Hz fijo, el preset pasa de ${samePollingBaseline.toFixed(1)} a ${totalDelay} ms al cambiar sólo el término de cola (−${(samePollingBaseline - Number(totalDelay)).toFixed(1)} ms en el modelo).`
                    : `Control A/A a ${mousePolling} Hz: la configuración B reproduce el baseline de cola tradicional (${totalDelay} ms). Cambiar polling aparte requeriría otro A/B.`,
                  verdict: reflexEnabled ? 'MEJORA' : 'SIN CAMBIO',
                  conclusion: 'Resultado de un pipeline SIMULATED simplificado. La mejora física de click-to-photon requiere medición instrumental y control de FPS, render y display.',
                })}
              />
            </>
          );
        }

        return null;
      }}
    />
  );
};
