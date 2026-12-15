import { CANONICAL_LABS, type CanonicalPracticeLab } from '../data/evoCatalog';
import { EVO_MASTER_TOOLS_CATALOG, type EvoToolDefinition } from '../data/evoToolsData';
import type { SurfaceCapability, SurfaceCapabilityKind } from './contracts';

function capability(
  surfaceId: string,
  title: string,
  mountBoundary: string,
  kind: SurfaceCapabilityKind,
  explanation: string,
  realOperations: string[] = [],
  unsupportedRealOperations: string[] = [],
): SurfaceCapability {
  const canRealRead = kind === 'READ_ONLY_REAL' || kind === 'SIMULATION_AND_READ' || kind === 'SIMULATION_AND_REAL_EXECUTION';
  return {
    surfaceId, title, mountBoundary, kind,
    supportedModes: kind === 'READ_ONLY_REAL' ? ['REAL'] : canRealRead ? ['SIMULATED', 'REAL'] : ['SIMULATED'],
    realOperations,
    unsupportedRealOperations,
    restoration: kind === 'SIMULATION_AND_REAL_EXECUTION' ? 'AUTOMATIC' : 'NOT_APPLICABLE',
    explanation,
  };
}

/** Mount boundaries are the runtime unit of truth, not duplicated card counters. */
export const SURFACE_CAPABILITIES: Record<string, SurfaceCapability> = Object.fromEntries([
  capability('boot-lab', 'Boot Lab · 35 estados', 'AppContent:boot-lab / EvoBootLab', 'SIMULATION_ONLY', 'Secuencia y fallas eléctricas/firmware educativos; no lee POST, UEFI ni raíles del host.', [], ['POST físico', 'voltajes ATX', 'Secure Boot/CSM']),
  capability('lab-core', 'Digital Computer Lab Core', 'AppContent:lab-core / EvoLabCore', 'SIMULATION_AND_READ', 'Constructor y motores sobre la máquina activa. REAL aporta sólo snapshots válidos de DataCore; editar hardware físico crea un clon.', ['Inventario CIM normalizado', 'baseline CPU/RAM/disco/red/procesos'], ['sensores Ring-0 ausentes', 'estrés físico', 'flasheo/OC', 'edición del inventario físico']),
  capability('hotswap-hardware', 'HotSwap · arquitectura y hardware', 'AppContent:hotswap-lab[hardware|architecture]', 'SIMULATION_ONLY', 'Modelos de buses, caché, memorias y PCB; no instrumentan el host.', [], ['medición de buses físicos', 'PCB del host']),
  capability('hotswap-software', 'HotSwap · software', 'AppContent:hotswap-lab[software]', 'SIMULATION_ONLY', 'Ejercicios de software/kernel acotados al escenario.', [], ['mutación del SO físico']),
  capability('hotswap-sandbox', 'HotSwap · banco y A/B', 'AppContent:hotswap-lab[sandbox]', 'SIMULATION_ONLY', 'Banco de modelos y comparaciones educativas; evidencia física se gestiona en Observability Center.', [], ['A/B físico sin ventanas DataCore comparables']),
  capability('hotswap-telemetry', 'HotSwap · telemetría y frametime', 'AppContent:hotswap-lab[telemetry|gaming]', 'SIMULATION_ONLY', 'Analizadores y gráficos del escenario. El HUD global sí refleja DataCore en REAL sin rellenar sensores ausentes.', [], ['PresentMon/ETW implícito', 'temperaturas/GPU/PCIe no provistas']),
  capability('windows-matrix', 'Windows Matrix', 'AppContent:windows-matrix-lab / EvoWindowsMatrixLab', 'SIMULATION_ONLY', 'Matriz y escenarios NT didácticos; la subestación Services declara su capacidad real por separado.', [], ['reparación/instalación automática del host', 'lectura de minidumps no cargados']),
  capability('windows-services', 'Windows Services · banco CIM', 'WindowsServicesTelemetryLab (Matrix y X-Ray)', 'SIMULATION_AND_REAL_EXECUTION', 'REAL usa únicamente DataCore/Agente Windows emparejado y servicios allowlisted, con snapshot previo, lease y restauración verificada.', ['consulta CIM de servicios seleccionados', 'START/STOP de SysMain, WSearch, Spooler y DiagTrack', 'rollback por experimentId'], ['servicios fuera de allowlist', 'cambio de StartMode', 'estado UNKNOWN tratado como RUNNING', 'PowerShell remoto genérico']),
  capability('windows-xray', 'Windows X-Ray', 'AppContent:windows-xray-lab / EvoWindowsXRayLab', 'SIMULATION_ONLY', 'Visualización interna del escenario. La pestaña Services enlaza el banco CIM común.', [], ['inspección kernel física no expuesta por DataCore']),
  capability('digital-twin', 'Interactive Digital Twin', 'EvoDigitalTwinViewerModal', 'SIMULATION_AND_READ', 'Doce nodos sobre la máquina/frame activos. Fallos e intervenciones causales sólo existen en SIMULATED.', ['especificaciones CIM válidas y muestras DataCore disponibles'], ['reparación física', 'temperaturas/relojes/DPC no provistos']),
  capability('observability', 'Observability & Evidence Center', 'EvoObservabilityCenter / EvoDataCoreMonitor', 'SIMULATION_AND_READ', 'Snapshots e historial DataCore y comparabilidad A/B estricta. Una serie SIMULATED nunca forma evidencia física.', ['telemetría/procesos/red/servicios válidos del agente'], ['WMI/CIM validado desde mocks', 'métricas no soportadas por el protocolo']),
  capability('tool-autodetect', 'Autodetección / integridad', 'EvoAutoDetectPcModal / EvoTelemetryIntegrityModal', 'READ_ONLY_REAL', 'Importa y contrasta sólo respuestas válidas del agente o endpoint configurado; no fabrica hardware.', ['inventario CIM reportado', 'auditoría de discrepancias'], ['completar campos ausentes', 'validar Windows desde Linux']),
  capability('tool-builder', 'Constructor y arquitecto de PC', 'EvoUniversalPcBuilder / EvoPcBuildArchitect', 'SIMULATION_ONLY', 'Configuraciones virtuales/clonadas con campos nulables y compatibilidad UNKNOWN-safe.', [], ['guardar un build sobre el ID físico origen']),
  capability('tool-latency', 'Calculadora de latencia', 'EvoLatencyCalculator', 'DIDACTIC_REFERENCE', 'Cálculo algebraico de timings ingresados; no mide controlador de memoria físico.', [], ['medición física de tCL/tRCD']),
  capability('tool-doc', 'Dossiers y documentación', 'Modales de informe / expediente / fábrica', 'READ_ONLY', 'Documenta entradas y evidencia disponible sin convertirlas en certificaciones físicas.', [], ['certificar reparación o benchmark sin evidencia']),
  capability('tool-transfer', 'Casos y transferencia', 'EvoCaseResolverModal / EvoTransferChallengeModal', 'DIDACTIC_REFERENCE', 'Casos guiados y evaluación de método; no ejecutan hardware.', [], ['diagnóstico físico del host']),
  capability('tool-content', 'Catálogo / cobertura / discovery', 'CatalogCoverageDashboard / EvoHardwareDiscoveryModal', 'READ_ONLY', 'Metadatos de catálogo y fuentes; no son telemetría de una PC.', [], ['procedencia física derivada del catálogo']),
  capability('tomo02-protocols', '50 protocolos Windows', 'Tomo02Windows50LabReader', 'DIDACTIC_REFERENCE', 'Lectura y comandos voluntarios copiables. No ejecuta acciones ni reporta resultados del host.', [], ['ejecución física desde el lector']),
  capability('chapter-workstations', 'Capítulos y estaciones Tomo 01', 'EvoPracticeLabView[chapter] / Tomo 01', 'SIMULATION_ONLY', 'Conserva estaciones, casos y misiones sobre modelos propios del capítulo.', [], ['instrumentación física no declarada']),
  capability('embedded-sector01', 'Sector 01 · arranque', 'EvoPracticeLabView[embedded:sector01]', 'SIMULATION_ONLY', 'Casos de firmware/arranque guiados.', [], ['BCD/UEFI físico']),
  capability('embedded-pcb', 'PCB Canvas', 'EvoPracticeLabView[embedded:pcb]', 'SIMULATION_ONLY', 'Diseño y lectura conceptual de PCB.', [], ['inspección física de placa']),
  capability('embedded-live-bench', 'Live Bench físico', 'EvoPracticeLabView[embedded:live-bench]', 'SIMULATION_ONLY', 'Simuladores de resolución/carga/temperatura/timings; “físico” alude al dominio, no a captura del host.', [], ['medición del host']),
  capability('embedded-electronics', 'Electrónica y multímetro', 'EvoPracticeLabView[embedded:electronics]', 'SIMULATION_ONLY', 'Instrumentos virtuales y circuitos educativos.', [], ['instrumento físico conectado']),
  capability('embedded-game', 'Game Dev Lab', 'EvoPracticeLabView[embedded:game]', 'SIMULATION_ONLY', 'Lógica, matemática y prototipos de juego.', [], ['telemetría del host']),
  capability('framework-05', 'Tomo 05 · Redes', 'EvoLabFramework[tomo05]', 'SIMULATION_ONLY', 'Once pasos y bancos de red sobre escenarios/entradas declaradas.', [], ['sondeo de red física no conectado']),
  capability('framework-06', 'Tomo 06 · Ciberseguridad', 'EvoLabFramework[tomo06]', 'SIMULATION_ONLY', 'Once pasos y ejercicios defensivos acotados; no explota ni muta el host.', [], ['escaneo/explotación física']),
  capability('framework-07', 'Tomo 07 · Rendimiento', 'EvoLabFramework[tomo07]', 'SIMULATION_ONLY', 'Once pasos y modelos de rendimiento; las entradas simuladas nunca se promueven a evidencia física.', [], ['PresentMon/ETW implícito']),
  capability('framework-09', 'Tomo 09 · Programación', 'EvoLabFramework[tomo09]', 'SIMULATION_ONLY', 'Once pasos, código y pruebas del entorno educativo.', [], ['telemetría hardware del host']),
  capability('framework-10', 'Tomo 10 · Inteligencia artificial', 'EvoLabFramework[tomo10]', 'SIMULATION_ONLY', 'Once pasos y visualizadores de IA/prompts/RAG; no telemetría de PC.', [], ['inferencia sobre hardware físico']),
  capability('tomo02-sectors', 'Tomo 02 · sectores editoriales', 'Tomo02 readers / sector workstations', 'DIDACTIC_REFERENCE', 'Contenido, misiones y pruebas conservados; los bancos operativos tienen su propio límite.', [], ['ejecución implícita de comandos']),
  capability('tomo03-workbench', 'Tomo 03 · banco de reparación', 'Tomo03WorkbenchView / EvoRepairLab', 'SIMULATION_ONLY', 'Diagnóstico deductivo y banco virtual; voltajes físicos requieren instrumental externo.', [], ['medición ATX del host']),
  capability('campus', 'Campus EVO', 'EvoPracticeLabView[campus] / EvoWorldMap zones', 'DIDACTIC_REFERENCE', 'Navegación y contenido de las ocho zonas; cada laboratorio interno conserva su capacidad.', [], ['capacidad física genérica de campus']),
  capability('education-workspace', 'EVO Education · ciclo y Workspace', 'AppContent:learning / EvoEducationExperience', 'SIMULATION_AND_READ', 'Curriculum, evidencias y Machine First sobre DataCore/Operating Context. Exámenes acreditan comprensión; Twin y prácticas permanecen SIMULATED salvo adaptadores físicos nativos.', ['inventario físico válido importado por DataCore'], ['elevar un examen a dominio', 'convertir SIMULATED en PHYSICAL', 'validación CIM física desde el navegador']),
].map(item => [item.surfaceId, item]));

const FRAMEWORK_ENGINES = new Set(['network', 'security', 'performance', 'code', 'ai']);

export function surfaceIdForLab(lab: CanonicalPracticeLab): string | null {
  if (lab.status !== 'DISPONIBLE' || !lab.target) return null;
  const target = lab.target;
  switch (target.type) {
    case 'boot': return 'boot-lab';
    case 'core': return 'lab-core';
    case 'chapter': return 'chapter-workstations';
    case 'campus': return 'campus';
    case 'windows': return target.scenario === 'services' ? 'windows-services' : 'windows-matrix';
    case 'xray': return target.scenario === 'services' ? 'windows-services' : 'windows-xray';
    case 'modal': return target.modal === 'twin' ? 'digital-twin' : 'tool-transfer';
    case 'hotswap':
      return target.panel === 'telemetry' || target.panel === 'gaming' ? 'hotswap-telemetry'
        : target.panel === 'sandbox' ? 'hotswap-sandbox'
        : target.panel === 'software' ? 'hotswap-software' : 'hotswap-hardware';
    case 'embedded':
      if (FRAMEWORK_ENGINES.has(target.engine)) {
        const tome = target.engine === 'network' ? '05' : target.engine === 'security' ? '06'
          : target.engine === 'performance' ? '07' : target.engine === 'code' ? '09' : '10';
        return `framework-${tome}`;
      }
      return `embedded-${target.engine}`;
    default: return null;
  }
}

export function surfaceIdForTool(tool: EvoToolDefinition): string {
  switch (tool.actionKey) {
    case 'boot-lab': return 'boot-lab';
    case 'core': case 'operaciones': return 'lab-core';
    case 'digital-twin': return 'digital-twin';
    case 'autodetect': case 'telemetry-integrity': return 'tool-autodetect';
    case 'coverage-matrix': return 'tool-content';
    case 'forensic-report': case 'content-factory': return 'tool-doc';
    case 'case-resolver': case 'transfer-challenge': return 'tool-transfer';
    case 'windows-matrix': return tool.subParam === 'services' || tool.id === 'opt-nt-services' || tool.id === 'med-dpc-latency' ? 'windows-services' : 'windows-matrix';
    case 'software-kernel': return 'windows-xray';
    case 'consola': return 'tomo02-protocols';
    case 'telemetry': return 'hotswap-telemetry';
    case 'hardware': case 'silicon': case 'metrology': return 'hotswap-hardware';
    default: return 'tool-doc';
  }
}

export const LAB_SURFACE_BINDINGS: Readonly<Record<string, string | null>> = Object.freeze(
  Object.fromEntries(CANONICAL_LABS.map(lab => [lab.id, surfaceIdForLab(lab)])),
);
export const TOOL_SURFACE_BINDINGS: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(EVO_MASTER_TOOLS_CATALOG.map(tool => [tool.id, surfaceIdForTool(tool)])),
);

export function getSurfaceCapability(surfaceId: string): SurfaceCapability {
  return SURFACE_CAPABILITIES[surfaceId] || capability(
    surfaceId, `Superficie ${surfaceId}`, 'UNREGISTERED_MOUNT_BOUNDARY', 'DIDACTIC_REFERENCE',
    'Límite no registrado: modo seguro de sólo referencia; no se habilita lectura ni ejecución física.',
    [], ['toda operación física hasta registrar el límite'],
  );
}

export interface CatalogCapabilityAudit {
  totalLabs: number;
  availableLabs: number;
  unavailableLabs: number;
  totalTools: number;
  unboundAvailableLabs: string[];
  unboundTools: string[];
  invalidBindings: string[];
  mountBoundaries: number;
}

export function auditCatalogCapabilities(): CatalogCapabilityAudit {
  const available = CANONICAL_LABS.filter(lab => lab.status === 'DISPONIBLE');
  const unboundAvailableLabs = available.filter(lab => !LAB_SURFACE_BINDINGS[lab.id]).map(lab => lab.id);
  const unboundTools = EVO_MASTER_TOOLS_CATALOG.filter(tool => !TOOL_SURFACE_BINDINGS[tool.id]).map(tool => tool.id);
  const invalidBindings = [
    ...Object.entries(LAB_SURFACE_BINDINGS).filter(([, id]) => id && !SURFACE_CAPABILITIES[id]).map(([id]) => `lab:${id}`),
    ...Object.entries(TOOL_SURFACE_BINDINGS).filter(([, id]) => !SURFACE_CAPABILITIES[id]).map(([id]) => `tool:${id}`),
  ];
  return {
    totalLabs: CANONICAL_LABS.length, availableLabs: available.length,
    unavailableLabs: CANONICAL_LABS.length - available.length,
    totalTools: EVO_MASTER_TOOLS_CATALOG.length,
    unboundAvailableLabs, unboundTools, invalidBindings,
    mountBoundaries: Object.keys(SURFACE_CAPABILITIES).length,
  };
}
