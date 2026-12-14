// ============================================================================
// EVO LABS // INTERACTIVE CAUSAL DIGITAL TWIN
// Twelve-system educational dependency model configured by the active Machine
// and the shared telemetry frame. It never substitutes unknown specifications.
// ============================================================================

import type { Machine } from '../components/evoLabCore/types';
import { MachineAdapter } from '../components/evoLabCore/services/machineAdapter';
import type { OperatingEnvironmentMode, TelemetryProvenance } from '../evoLab/contracts';
import { cloneData, deepFreeze } from '../evoLab/machineWorkspace';
import type { UnifiedTelemetryFrame } from '../evoLab/telemetry';

export type ZoomLevel = 'PC_GLOBAL' | 'MOTHERBOARD' | 'FIRMWARE_KERNEL' | 'OS_SERVICES';
export type OperatingMode = 'OBSERVAR' | 'INTERVENIR' | 'FALLAR' | 'RECUPERAR';
export type SystemHealthState = 'OPERATIVO' | 'DEGRADADO' | 'ANOMALÍA' | 'FALLO_CRÍTICO' | 'UNKNOWN';

export interface SystemNodeState {
  id: string;
  name: string;
  category: 'HARDWARE' | 'FIRMWARE' | 'KERNEL' | 'SOFTWARE';
  health: SystemHealthState;
  statusLabel: string;
  primaryMetric: string;
  details: string;
  provenance: TelemetryProvenance;
  dependencies: string[];
  dependents: string[];
}

export interface CausalInterventionLog {
  id: string;
  timestamp: string;
  actionTitle: string;
  whatChanged: string;
  whatDependedOnIt: string;
  evidenceGenerated: string;
  affectedNodeIds: string[];
}

export interface DigitalTwinState {
  zoomLevel: ZoomLevel;
  /** Causal interaction mode; distinct from the global SIMULATED/REAL environment. */
  mode: OperatingMode;
  environmentMode: OperatingEnvironmentMode;
  isSimulatedFlag: boolean;
  machineId: string;
  scenarioId: string;
  scenarioHash: string;
  engineVersion: string;
  seed: string | null;
  postStateIndex: number;
  nodes: Record<string, SystemNodeState>;
  /** Exact selected-machine baseline used by recoverToBaseline. */
  baselineNodes: Record<string, SystemNodeState>;
  baselinePostStateIndex: number;
  machine: Machine;
  history: CausalInterventionLog[];
  overallSystemHealth: SystemHealthState;
  activeAnomalyDescription?: string;
}

function known(value: unknown): value is string {
  return typeof value === 'string' && Boolean(value.trim()) && !/^(UNKNOWN|null|undefined)$/i.test(value.trim()) && !/no especificada|gen[eé]rica/i.test(value);
}
function text(value: unknown, suffix = ''): string { return known(value) ? `${value}${suffix}` : 'UNKNOWN'; }
function positive(value: number | null | undefined): value is number { return typeof value === 'number' && Number.isFinite(value) && value > 0; }
function listKnown(values: Array<string | undefined>): string {
  const found = values.filter(known);
  return found.length ? found.join(' · ') : 'UNKNOWN';
}
function sampleText(frame: UnifiedTelemetryFrame | undefined, metricId: string, label: string, digits = 1): string {
  const sample = frame?.samples[metricId as keyof UnifiedTelemetryFrame['samples']];
  if (!sample || sample.value === null || sample.validity !== 'VALID') return `${label}: UNKNOWN`;
  return `${label}: ${sample.value.toFixed(digits)} ${sample.unit} [${sample.provenance}]`;
}
function nodeHealth(specKnown: boolean, frame: UnifiedTelemetryFrame | undefined, subsystemId?: string): SystemHealthState {
  const subsystem = frame?.subsystems.find(item => item.id === subsystemId);
  if (subsystem) return subsystem.status;
  return specKnown ? 'OPERATIVO' : 'UNKNOWN';
}
function provenanceFor(frame: UnifiedTelemetryFrame | undefined, metricId: string, fallback: TelemetryProvenance = 'UNKNOWN'): TelemetryProvenance {
  return frame?.samples[metricId as keyof UnifiedTelemetryFrame['samples']]?.provenance || fallback;
}
function overallHealth(nodes: Record<string, SystemNodeState>): SystemHealthState {
  const values = Object.values(nodes);
  if (values.some(node => node.health === 'FALLO_CRÍTICO')) return 'FALLO_CRÍTICO';
  if (values.some(node => node.health === 'ANOMALÍA')) return 'ANOMALÍA';
  if (values.some(node => node.health === 'DEGRADADO')) return 'DEGRADADO';
  if (values.some(node => node.health === 'UNKNOWN')) return 'UNKNOWN';
  return 'OPERATIVO';
}

function buildNodes(machine: Machine, frame?: UnifiedTelemetryFrame): Record<string, SystemNodeState> {
  const cpuKnown = machine.cpu.provenance !== 'UNKNOWN' && known(machine.cpu.model);
  const ramKnown = machine.ram.provenance !== 'UNKNOWN' && positive(machine.ram.sizeGb);
  const gpuKnown = machine.gpu.provenance !== 'UNKNOWN' && known(machine.gpu.model);
  const storageKnown = machine.storage.provenance !== 'UNKNOWN' && machine.storage.type !== 'UNKNOWN';
  const mbKnown = machine.motherboard.provenance !== 'UNKNOWN' && known(machine.motherboard.model);
  const psuKnown = machine.psu.provenance !== 'UNKNOWN' && positive(machine.psu.wattageW);
  const biosKnown = Boolean(machine.bios && machine.bios.provenance !== 'UNKNOWN' && known(machine.bios.version));
  const osKnown = Boolean(machine.os && machine.os.provenance !== 'UNKNOWN' && known(machine.os.name));
  const isReal = frame?.mode === 'REAL';
  const sourceSpec = (value: string | undefined): TelemetryProvenance => {
    if (isReal) return 'AGENT_REPORTED';
    if (value === 'USER_ENTERED') return 'USER_ENTERED';
    if (value && value !== 'UNKNOWN') return frame ? 'SIMULATED' : 'DERIVED';
    return 'UNKNOWN';
  };
  const ramSpeed = positive(machine.ram.configuredSpeedMts) ? `${machine.ram.configuredSpeedMts} MT/s` : 'velocidad UNKNOWN';
  const ramChannels = positive(machine.ram.channels) ? `${machine.ram.channels} canal(es) declarados` : 'canales UNKNOWN';
  const cpuClock = positive(machine.cpu.boostClockGhz) ? `boost ${machine.cpu.boostClockGhz} GHz`
    : positive(machine.cpu.baseClockGhz) ? `base ${machine.cpu.baseClockGhz} GHz` : 'reloj UNKNOWN';
  const storageName = known(machine.storage.model) ? machine.storage.model! : text(machine.storage.type);
  const networkNames = [...(machine.network?.ethernet || []), machine.network?.wifi].filter(known);
  const ncsi = frame?.services.find(service => service.name.toLowerCase() === 'ncsi');
  const servicesRunning = frame?.services.filter(service => service.state?.toUpperCase() === 'RUNNING').length;
  const nodes: Record<string, SystemNodeState> = {
    cpu: {
      id: 'cpu', name: 'CPU (Procesador)', category: 'HARDWARE', health: nodeHealth(cpuKnown, frame, 'cpu'),
      statusLabel: cpuKnown ? `${machine.cpu.model} · ${cpuClock}` : 'CPU: UNKNOWN',
      primaryMetric: frame ? `${sampleText(frame, 'cpu.usage', 'Carga', 1)} | ${sampleText(frame, 'cpu.temperature', 'Temperatura', 1)}` : 'Carga y temperatura: UNKNOWN',
      details: `Núcleos: ${positive(machine.cpu.cores) ? machine.cpu.cores : 'UNKNOWN'} · Hilos: ${positive(machine.cpu.threads) ? machine.cpu.threads : 'UNKNOWN'} · Socket: ${text(machine.cpu.socket)}. VCORE físico no medido.`,
      provenance: frame ? provenanceFor(frame, 'cpu.usage') : sourceSpec(machine.cpu.provenance), dependencies: ['motherboard', 'psu'], dependents: ['bios', 'boot', 'windows'],
    },
    ram: {
      id: 'ram', name: 'RAM (Memoria Principal)', category: 'HARDWARE', health: nodeHealth(ramKnown, frame, 'ram'),
      statusLabel: ramKnown ? `${machine.ram.sizeGb} GB ${text(machine.ram.type)} · ${ramSpeed}` : 'Capacidad RAM: UNKNOWN',
      primaryMetric: frame ? `${sampleText(frame, 'ram.used', 'Uso', 1)} | ${sampleText(frame, 'ram.pressure', 'Presión', 1)}` : 'Uso y presión: UNKNOWN',
      details: `${ramChannels}. Slots/módulos reportados: ${machine.ramModules?.length ?? 'UNKNOWN'}. Latencias y WHEA no inspeccionados.`,
      provenance: frame ? provenanceFor(frame, 'ram.pressure') : sourceSpec(machine.ram.provenance), dependencies: ['motherboard', 'psu'], dependents: ['boot', 'windows'],
    },
    gpu: {
      id: 'gpu', name: 'GPU (Tarjeta Gráfica)', category: 'HARDWARE', health: nodeHealth(gpuKnown, frame, 'gpu'),
      statusLabel: gpuKnown ? `${machine.gpu.model}${positive(machine.gpu.vramGb) ? ` · ${machine.gpu.vramGb} GB` : ' · VRAM UNKNOWN'}` : 'GPU: UNKNOWN',
      primaryMetric: frame ? `${sampleText(frame, 'gpu.usage', 'Carga', 1)} | ${sampleText(frame, 'gpu.vramUsed', 'VRAM', 1)}` : 'Carga y VRAM: UNKNOWN',
      details: `Enlace: ${text(machine.gpu.pcieGen)}. Aceleración y reloj efectivo dependen del escenario/driver; no se presume resolución ni tasa de refresco física.`,
      provenance: frame ? provenanceFor(frame, 'gpu.usage') : sourceSpec(machine.gpu.provenance), dependencies: ['motherboard', 'psu', 'drivers'], dependents: ['windows'],
    },
    storage: {
      id: 'storage', name: 'STORAGE (Almacenamiento)', category: 'HARDWARE', health: nodeHealth(storageKnown, frame, 'storage'),
      statusLabel: `${storageName}${positive(machine.storage.capacityGb) ? ` · ${machine.storage.capacityGb} GB` : ' · capacidad UNKNOWN'}`,
      primaryMetric: frame ? `${sampleText(frame, 'storage.read', 'Lectura', 1)} | Salud SMART: UNKNOWN` : 'Lectura y salud SMART: UNKNOWN',
      details: 'Particiones EFI/BCD sólo cambian cuando el escenario lo declara; no se afirma salud SMART ni formato sin evidencia.',
      provenance: frame ? provenanceFor(frame, 'storage.read') : sourceSpec(machine.storage.provenance), dependencies: ['motherboard', 'psu'], dependents: ['boot', 'windows'],
    },
    motherboard: {
      id: 'motherboard', name: 'MOTHERBOARD (Placa Base)', category: 'HARDWARE', health: nodeHealth(mbKnown, frame),
      statusLabel: mbKnown ? `${machine.motherboard.model} · ${text(machine.motherboard.chipset)}` : 'Motherboard / chipset: UNKNOWN',
      primaryMetric: `Socket: ${text(machine.motherboard.socket)} | PCIe: ${text(machine.motherboard.pcieGen)} | Temp. VRM: UNKNOWN`,
      details: 'La alimentación ATX/EPS y la temperatura VRM no se leen desde el inventario CIM estándar.',
      provenance: sourceSpec(machine.motherboard.provenance), dependencies: ['psu'], dependents: ['cpu', 'ram', 'gpu', 'storage', 'bios'],
    },
    psu: {
      id: 'psu', name: 'PSU (Fuente de Alimentación)', category: 'HARDWARE', health: nodeHealth(psuKnown, frame, 'psu'),
      statusLabel: psuKnown ? `${machine.psu.wattageW} W · ${text(machine.psu.rating)}` : 'Potencia y certificación PSU: UNKNOWN',
      primaryMetric: frame ? `${sampleText(frame, 'psu.load', 'Carga modelada', 0)} | +12 V físico: UNKNOWN` : 'Carga y raíl +12 V: UNKNOWN',
      details: 'El sistema operativo no mide raíles ATX. PSUStressModel conserva el rating declarado, pero deja carga/margen UNKNOWN si sólo hay TDP/TGP y utilización.',
      provenance: frame ? provenanceFor(frame, 'psu.load') : sourceSpec(machine.psu.provenance), dependencies: [], dependents: ['motherboard', 'cpu', 'gpu', 'storage'],
    },
    bios: {
      id: 'bios', name: 'BIOS / UEFI FIRMWARE', category: 'FIRMWARE', health: biosKnown ? 'OPERATIVO' : 'UNKNOWN',
      statusLabel: biosKnown ? `${machine.bios!.manufacturer || 'Firmware'} · ${machine.bios!.version}` : 'Versión BIOS/UEFI: UNKNOWN',
      primaryMetric: `Modo UEFI: ${typeof machine.bios?.uefiMode === 'boolean' ? (machine.bios.uefiMode ? 'declarado' : 'no UEFI declarado') : 'UNKNOWN'} | Secure Boot/CSM: UNKNOWN`,
      details: `Fecha: ${text(machine.bios?.releaseDate)}. Secure Boot, CSM y orden de arranque requieren consulta específica.`,
      provenance: sourceSpec(machine.bios?.provenance), dependencies: ['motherboard', 'cpu', 'ram'], dependents: ['boot'],
    },
    boot: {
      id: 'boot', name: 'BOOT PIPELINE (POST & BCD)', category: 'FIRMWARE', health: nodeHealth(storageKnown && ramKnown, frame, 'boot'),
      statusLabel: frame?.subsystems.find(item => item.id === 'boot')?.status === 'FALLO_CRÍTICO' ? 'Fallo BCD virtual · winload.efi no montado' : 'Escenario: secuencia 35/35 completada',
      primaryMetric: 'Latencia POST física: UNKNOWN | BCD: estado de escenario, no captura del host',
      details: 'La línea temporal de 35 estados es conceptual. Un fallo BCD aislado propaga a Windows sin modificar el PC físico.',
      provenance: frame ? 'SIMULATED' : 'UNKNOWN', dependencies: ['bios', 'storage'], dependents: ['windows'],
    },
    windows: {
      id: 'windows', name: 'WINDOWS NT KERNEL', category: 'KERNEL', health: nodeHealth(osKnown, frame, 'windows'),
      statusLabel: osKnown ? listKnown([machine.os!.name, machine.os!.version, machine.os!.build]) : 'Perfil Windows del escenario · build física UNKNOWN',
      primaryMetric: frame ? `${sampleText(frame, 'kernel.dpcLatency', 'DPC', 0)} | Threads físicos: UNKNOWN` : 'DPC y threads: UNKNOWN',
      details: isReal ? 'DPC/ISR requiere ETW; el agente actual no lo provee.' : 'DPC es una salida del modelo educativo de carga y drivers, no ETW.',
      provenance: frame ? provenanceFor(frame, 'kernel.dpcLatency') : sourceSpec(machine.os?.provenance), dependencies: ['boot', 'cpu', 'ram', 'storage'], dependents: ['drivers', 'services'],
    },
    drivers: {
      id: 'drivers', name: 'DRIVERS (Controladores de Sistema)', category: 'KERNEL', health: nodeHealth(true, frame, 'drivers'),
      statusLabel: frame?.subsystems.find(item => item.id === 'drivers')?.status === 'ANOMALÍA'
        ? 'Driver WDDM deshabilitado virtualmente · Basic Display'
        : 'Perfil de drivers nominal del escenario · versiones físicas UNKNOWN',
      primaryMetric: 'Firmas/conflictos físicos: UNKNOWN | Estado causal: escenario',
      details: 'La intervención de driver representa pérdida de aceleración WDDM; no inventa versión ni validez de firmas del host.',
      provenance: frame ? 'SIMULATED' : 'UNKNOWN', dependencies: ['windows'], dependents: ['gpu', 'network'],
    },
    services: {
      id: 'services', name: 'SERVICES (Servicios de Sistema NT)', category: 'SOFTWARE', health: nodeHealth(true, frame, 'services'),
      statusLabel: frame?.services.length ? `Servicios acotados del ${isReal ? 'host CIM' : 'escenario'}` : 'Inventario de servicios: UNKNOWN',
      primaryMetric: frame?.services.length ? `${servicesRunning ?? 0}/${frame.services.length} RUNNING en la selección · total del SO no inferido` : 'Servicios en ejecución: UNKNOWN',
      details: 'Sólo se muestran servicios efectivamente incluidos en DataCore o en el escenario; nunca se reemplaza por un total fijo.',
      provenance: frame?.services.length ? (isReal ? 'AGENT_REPORTED' : 'SIMULATED') : 'UNKNOWN', dependencies: ['windows'], dependents: ['network'],
    },
    network: {
      id: 'network', name: 'NETWORK (Interfaz de Red & Sockets)', category: 'SOFTWARE', health: nodeHealth(networkNames.length > 0, frame, 'network'),
      statusLabel: networkNames.length ? networkNames.join(' · ') : 'Adaptador de red: UNKNOWN',
      primaryMetric: frame ? `${sampleText(frame, 'network.receive', 'RX', 2)} | NCSI: ${ncsi?.state || 'UNKNOWN'} | Ping: UNKNOWN` : 'Throughput, NCSI y ping: UNKNOWN',
      details: 'NCSI sondea conectividad; detenerlo degrada el indicador/diagnóstico, pero no prueba que los sockets o el enlace estén caídos.',
      provenance: frame ? provenanceFor(frame, 'network.receive') : sourceSpec(machine.network?.provenance), dependencies: ['services', 'drivers'], dependents: [],
    },
  };
  return nodes;
}

export class EvoInteractiveDigitalTwin {
  /** Initializes from the selected machine and shared frame; no hidden demo PC. */
  public static createInitialState(
    machine: Machine = MachineAdapter.createBlankMachine('PC virtual sin especificar'),
    frame?: UnifiedTelemetryFrame,
    timestampUtc = new Date().toISOString(),
    seed: string | null = null,
    baselineFrame?: UnifiedTelemetryFrame,
  ): DigitalTwinState {
    const copy = cloneData(machine);
    const nodes = buildNodes(copy, frame);
    const baselineNodes = deepFreeze(buildNodes(cloneData(copy), baselineFrame || frame)) as Record<string, SystemNodeState>;
    const environmentMode = frame?.mode || 'SIMULATED';
    const postStateIndex = nodes.boot.health === 'FALLO_CRÍTICO' ? 18 : 35;
    return {
      zoomLevel: 'PC_GLOBAL', mode: 'OBSERVAR', environmentMode,
      isSimulatedFlag: environmentMode === 'SIMULATED', machineId: copy.id,
      scenarioId: frame?.scenarioId || 'unbound-scenario', scenarioHash: frame?.scenarioHash || 'unbound', engineVersion: frame?.engineVersion || 'unbound', seed,
      postStateIndex, baselinePostStateIndex: baselineNodes.boot.health === 'FALLO_CRÍTICO' ? 18 : 35, nodes, baselineNodes, machine: copy,
      overallSystemHealth: overallHealth(nodes),
      history: [{
        id: `init-${copy.id}`, timestamp: timestampUtc,
        actionTitle: environmentMode === 'SIMULATED' ? 'INICIALIZACIÓN DE GEMELO DIGITAL' : 'LECTURA REAL DEL SISTEMA SELECCIONADO',
        whatChanged: `Se cargó ${copy.alias || copy.id}; cada especificación conserva su procedencia y UNKNOWN.`,
        whatDependedOnIt: 'Los 12 subsistemas se vincularon al mismo machineId, escenario y frame de telemetría.',
        evidenceGenerated: environmentMode === 'SIMULATED'
          ? `SIMULACIÓN EDUCATIVA: baseline del motor ${frame?.engineVersion || 'no vinculado'}; no verifica Ring 0, UEFI ni sensores físicos.`
          : 'AGENT_REPORTED/DERIVED según campo; métricas no entregadas por DataCore permanecen UNKNOWN.',
        affectedNodeIds: Object.keys(nodes),
      }],
    };
  }

  /** Rebinds the same 12-node graph to the latest shared frame without losing baseline/history. */
  public static synchronizeWithFrame(
    currentState: DigitalTwinState,
    machine: Machine,
    frame: UnifiedTelemetryFrame,
    _baselineFrame?: UnifiedTelemetryFrame,
  ): DigitalTwinState {
    if (currentState.machineId !== machine.id || currentState.environmentMode !== frame.mode) {
      return EvoInteractiveDigitalTwin.createInitialState(machine, frame, new Date().toISOString(), frame.seed, _baselineFrame);
    }
    const nodes = buildNodes(machine, frame);
    const bootChanged = nodes.boot.health !== currentState.nodes.boot.health;
    return {
      ...currentState, machine: cloneData(machine), nodes,
      scenarioId: frame.scenarioId, scenarioHash: frame.scenarioHash,
      engineVersion: frame.engineVersion, seed: frame.seed,
      baselineNodes: currentState.baselineNodes,
      postStateIndex: bootChanged ? (nodes.boot.health === 'FALLO_CRÍTICO' ? 18 : currentState.baselinePostStateIndex) : currentState.postStateIndex,
      overallSystemHealth: overallHealth(nodes),
      activeAnomalyDescription: frame.subsystems.some(item => item.status === 'FALLO_CRÍTICO' || item.status === 'ANOMALÍA')
        ? frame.subsystems.find(item => item.status === 'FALLO_CRÍTICO' || item.status === 'ANOMALÍA')?.detail
        : currentState.activeAnomalyDescription,
    };
  }

  /** Evaluates isolated virtual causal propagation; never calls DataCore/Agent. */
  public static evaluateCausalChain(
    currentState: DigitalTwinState,
    action: {
      actionTitle: string;
      targetNodeId: string;
      newHealth: SystemHealthState;
      customMetric?: string;
      customDetails?: string;
      explanationWhatChanged: string;
      timestampUtc?: string;
    },
  ): DigitalTwinState {
    if (!currentState.isSimulatedFlag) return currentState;
    const updatedNodes = cloneData(currentState.nodes);
    const targetNode = updatedNodes[action.targetNodeId];
    if (!targetNode) return currentState;
    updatedNodes[action.targetNodeId] = {
      ...targetNode, health: action.newHealth,
      primaryMetric: action.customMetric || targetNode.primaryMetric,
      details: action.customDetails || targetNode.details,
      provenance: 'SIMULATED',
    };
    let whatDependedOnIt = '';
    let evidenceGenerated = '';
    const affected = new Set<string>([action.targetNodeId]);

    if (action.targetNodeId === 'storage' && action.newHealth === 'FALLO_CRÍTICO') {
      updatedNodes.boot = { ...updatedNodes.boot, health: 'FALLO_CRÍTICO', statusLabel: 'ERROR DE ARRANQUE VIRTUAL: BCD inaccesible', primaryMetric: 'Estado conceptual 18/35: fallo al abrir BCD Store', details: 'winload.efi no puede abrir el almacén BCD declarado como corrupto en este escenario.', provenance: 'SIMULATED' };
      updatedNodes.windows = { ...updatedNodes.windows, health: 'FALLO_CRÍTICO', statusLabel: 'Escenario WinRE: kernel NT no montado', primaryMetric: 'SrtTrail.txt: artefacto esperado del escenario, no archivo capturado del host', details: 'El modelo redirige a recuperación porque depende del almacén BCD virtual.', provenance: 'SIMULATED' };
      affected.add('boot').add('windows');
      whatDependedOnIt = 'BOOT depende del almacén BCD en STORAGE y WINDOWS depende de BOOT.';
      evidenceGenerated = 'EVIDENCIA SIMULADA: firma conceptual BCD/winload/SrtTrail; no se leyó ningún archivo físico.';
    } else if (action.targetNodeId === 'drivers' && action.newHealth === 'ANOMALÍA') {
      updatedNodes.gpu = { ...updatedNodes.gpu, health: 'DEGRADADO', statusLabel: 'Adaptador de Pantalla Básico (escenario)', primaryMetric: 'Aceleración D3D/WDDM deshabilitada | FPS proyectado: UNKNOWN', details: 'El modelo desplaza trabajo a CPU y suprime la proyección FPS con aceleración dedicada.', provenance: 'SIMULATED' };
      affected.add('gpu');
      whatDependedOnIt = 'La aceleración de GPU depende del driver WDDM; el hardware físico no fue desinstalado.';
      evidenceGenerated = 'EVIDENCIA SIMULADA: transición WDDM → BasicDisplay y caída de capacidad de aceleración.';
    } else if (action.targetNodeId === 'services' && action.newHealth === 'DEGRADADO') {
      updatedNodes.network = { ...updatedNodes.network, health: 'DEGRADADO', statusLabel: 'Sondeo NCSI detenido · enlace físico no inferido', primaryMetric: 'NCSI: STOPPED (virtual) | Sockets/throughput: no determinados por NCSI', details: 'NCSI deja de evaluar/ mostrar conectividad; no es el driver ni el servicio de datos de red.', provenance: 'SIMULATED' };
      affected.add('network');
      whatDependedOnIt = 'El indicador de conectividad depende del sondeo NCSI; el tráfico depende de pila, driver y enlace.';
      evidenceGenerated = 'EVIDENCIA SIMULADA: indicador NCSI desconocido/limitado, sin afirmar pérdida de Internet.';
    } else if (action.targetNodeId === 'ram' && action.newHealth === 'ANOMALÍA') {
      const modules = currentState.machine.ramModules || [];
      const remaining = modules.length > 1 ? modules.slice(0, -1) : [];
      const capacities = remaining.map(item => item.capacityGb ?? item.sizeGb);
      const capacity = remaining.length > 0 && capacities.every(value => positive(value))
        ? `${capacities.reduce((sum, value) => sum + (value ?? 0), 0)} GB` : 'Capacidad resultante UNKNOWN';
      updatedNodes.ram = { ...updatedNodes.ram, health: 'ANOMALÍA', statusLabel: `${capacity} · canales resultantes UNKNOWN`, primaryMetric: 'Presión resultante: recalculada por el motor si la capacidad es conocida', details: `Módulo virtual deshabilitado (${modules.at(-1)?.deviceLocator || 'ubicación UNKNOWN'}). No se presupone 8 GB ni single channel.`, provenance: 'SIMULATED' };
      whatDependedOnIt = 'BOOT/WINDOWS y cargas dependen de capacidad y ancho de banda RAM; el solver recalcula sólo con datos conocidos.';
      evidenceGenerated = 'EVIDENCIA SIMULADA: delta de capacidad/canales y presión del modelo; pagefile físico no inspeccionado.';
    } else {
      // Generic dependency propagation covers PSU, motherboard, CPU and custom faults.
      if (action.newHealth === 'FALLO_CRÍTICO') {
        const queue = [...targetNode.dependents];
        while (queue.length) {
          const id = queue.shift()!;
          if (affected.has(id) || !updatedNodes[id]) continue;
          affected.add(id);
          updatedNodes[id] = { ...updatedNodes[id], health: 'DEGRADADO', primaryMetric: 'Sin servicio nominal por dependencia upstream (modelo)', details: `Degradación propagada desde ${targetNode.id}; magnitud física no medida.`, provenance: 'SIMULATED' };
          queue.push(...updatedNodes[id].dependents);
        }
      }
      whatDependedOnIt = targetNode.dependents.length
        ? `Propagación sobre dependientes: ${targetNode.dependents.join(', ')}.`
        : `${targetNode.name} es un nodo hoja en este grafo causal.`;
      evidenceGenerated = `SIMULACIÓN EDUCATIVA: cambio aislado en ${targetNode.name}, máquina ${currentState.machineId}.`;
    }

    const timestamp = action.timestampUtc || new Date().toISOString();
    const newLog: CausalInterventionLog = {
      id: `log-${currentState.machineId}-${currentState.history.length}-${action.targetNodeId}`,
      timestamp, actionTitle: action.actionTitle, whatChanged: action.explanationWhatChanged,
      whatDependedOnIt, evidenceGenerated, affectedNodeIds: [...affected],
    };
    const health = overallHealth(updatedNodes);
    return {
      ...currentState, nodes: updatedNodes, overallSystemHealth: health,
      postStateIndex: updatedNodes.boot.health === 'FALLO_CRÍTICO' ? 18 : currentState.postStateIndex,
      history: [newLog, ...currentState.history],
      activeAnomalyDescription: health === 'OPERATIVO' ? undefined : `${targetNode.name}: ${action.explanationWhatChanged} [SIMULATED]`,
    };
  }

  /** Restores the exact selected-machine baseline captured at initialization. */
  public static recoverToBaseline(currentState: DigitalTwinState, timestampUtc = new Date().toISOString()): DigitalTwinState {
    const nodes = cloneData(currentState.baselineNodes);
    const recoveryLog: CausalInterventionLog = {
      id: `log-rec-${currentState.machineId}-${currentState.history.length}`, timestamp: timestampUtc,
      actionTitle: 'RECUPERACIÓN AL BASELINE DE LA MÁQUINA SELECCIONADA',
      whatChanged: `Se descartaron fallos virtuales y se restauró ${currentState.machine.alias || currentState.machineId}; no se aplicó una configuración de fábrica genérica.`,
      whatDependedOnIt: 'Los 12 nodos vuelven al snapshot causal inicial conservando UNKNOWN y procedencia.',
      evidenceGenerated: currentState.isSimulatedFlag ? 'SIMULACIÓN EDUCATIVA: baseline restaurado por snapshot; no es una reparación física certificada.' : 'Lectura REAL sin mutaciones.',
      affectedNodeIds: Object.keys(nodes),
    };
    return {
      ...currentState, nodes, baselineNodes: cloneData(currentState.baselineNodes),
      postStateIndex: currentState.baselinePostStateIndex, overallSystemHealth: overallHealth(nodes),
      mode: 'RECUPERAR', history: [recoveryLog, ...currentState.history], activeAnomalyDescription: undefined,
    };
  }
}
