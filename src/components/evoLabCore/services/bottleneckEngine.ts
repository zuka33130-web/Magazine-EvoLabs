// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — BOTTLENECK EVIDENCE ENGINE
// Principle: "NO SE ADIVINA. SE MIDE." Unknown inputs never become 0 or iGPU.
// ============================================================================

import { Machine, SubsystemType, EpistemicProvenance, TechnicalEvidence } from '../types';

export interface WorkloadProfile {
  id: string;
  name: string;
  category: 'GAMING' | 'PRODUCTIVITY' | 'HARDWARE';
  resolution?: string;
  targetFramerate?: number;
  cpuDemands: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  gpuDemands: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  ramCapacityDemandsGb: number;
  ramBandwidthCritical: boolean;
  vramDemandsGb: number;
  storageIopsCritical: boolean;
}

export interface BottleneckFinding {
  subsystem: SubsystemType;
  severity: 'CRITICAL' | 'MODERATE' | 'NEGLIGIBLE' | 'BALANCED' | 'UNKNOWN';
  title: string;
  explanationEs: string;
  provenance: EpistemicProvenance;
  confidencePct: number;
  evidence: TechnicalEvidence[];
  recommendedActionEs?: string;
}

export class BottleneckEngine {
  private static unknown(
    subsystem: SubsystemType,
    title: string,
    explanationEs: string,
    metricName: string,
    recommendedActionEs: string
  ): BottleneckFinding {
    return {
      subsystem,
      severity: 'UNKNOWN',
      title,
      explanationEs,
      provenance: 'UNKNOWN',
      confidencePct: 0,
      evidence: [{
        id: `ev-unknown-${subsystem}-${Date.now()}`,
        subsystem: subsystem as TechnicalEvidence['subsystem'],
        metricName,
        value: 'UNKNOWN',
        unit: '',
        provenance: 'UNKNOWN',
        source: 'Dato no expuesto o no comprobado',
        timestamp: new Date().toISOString(),
        confidencePct: 0,
        verdictNote: 'No se calcula déficit ni impacto sobre un valor ausente.',
      }],
      recommendedActionEs,
    };
  }

  /**
   * Evalúa criterios de capacidad/topología para una carga concreta. Los efectos
   * de rendimiento son ESTIMATED hasta contrastarlos con telemetría de la misma carga.
   */
  static analyzeBottlenecks(machine: Machine, workload: WorkloadProfile): BottleneckFinding[] {
    const findings: BottleneckFinding[] = [];
    const now = new Date().toISOString();
    const ramGb = machine.ram.provenance !== 'UNKNOWN' && machine.ram.sizeGb !== null && machine.ram.sizeGb > 0
      ? machine.ram.sizeGb
      : null;

    if (ramGb === null) {
      findings.push(this.unknown(
        'ram',
        'Capacidad de RAM no comprobada',
        `El perfil ${workload.name} declara ${workload.ramCapacityDemandsGb} GB como referencia, pero la capacidad instalada es UNKNOWN. No se afirma déficit ni paginación.`,
        'Capacidad física instalada',
        'Capturar Win32_PhysicalMemory con EVO Local Agent o completar la capacidad desde documentación física.'
      ));
    } else if (ramGb < workload.ramCapacityDemandsGb) {
      const deficit = Number((workload.ramCapacityDemandsGb - ramGb).toFixed(2));
      findings.push({
        subsystem: 'ram',
        severity: 'CRITICAL',
        title: `Capacidad RAM por debajo de la referencia (${ramGb} GB / ${workload.ramCapacityDemandsGb} GB)`,
        explanationEs: `Hay un déficit aritmético de ${deficit} GB frente al perfil declarado. Es una señal ESTIMATED de riesgo de paginación; debe confirmarse con memoria comprometida, working set y actividad de disco durante ${workload.name}.`,
        provenance: 'ESTIMATED',
        confidencePct: 75,
        evidence: [{
          id: `ev-ram-cap-${Date.now()}`,
          subsystem: 'ram', metricName: 'Déficit frente al perfil', value: -deficit, unit: 'GB',
          provenance: 'DERIVED', source: 'RAM reportada − referencia de carga', timestamp: now, confidencePct: 100,
          verdictNote: 'El déficit es exacto; la consecuencia en FPS/latencia requiere medición bajo carga.',
        }],
        recommendedActionEs: `Medir commit y paginación bajo la carga; si se confirma presión, evaluar ampliar RAM hacia ${workload.ramCapacityDemandsGb} GB o más.`,
      });
    }

    if (workload.ramBandwidthCritical) {
      if (machine.ram.channels === null) {
        findings.push(this.unknown(
          'ram', 'Topología de canales RAM no expuesta',
          'La carga es sensible a ancho de banda, pero WMI no informa si los canales están activos. La cantidad de módulos no demuestra Single ni Dual Channel.',
          'Canales de memoria activos',
          'Verificar manual/Q-LED/BIOS o documentación de placa y repetir una prueba de ancho de banda antes/después.'
        ));
      } else if (machine.ram.channels === 1) {
        findings.push({
          subsystem: 'ram', severity: 'MODERATE',
          title: 'Interfaz de memoria de un canal (64-bit teóricos)',
          explanationEs: `La topología reportada es de un canal. El bus teórico tiene la mitad de ancho que dos canales a igual frecuencia; el impacto real en ${workload.name} es ESTIMATED y depende de CPU/iGPU y working set.`,
          provenance: 'ESTIMATED', confidencePct: 80,
          evidence: [{
            id: `ev-ram-chan-${Date.now()}`, subsystem: 'ram', metricName: 'Canales activos', value: 1,
            unit: 'canales', provenance: machine.ram.provenance, source: machine.ram.source || 'Configuración declarada',
            timestamp: now, confidencePct: 90, verdictNote: 'Topología conocida; no equivale a una pérdida fija de 50% de FPS.',
          }],
          recommendedActionEs: 'Comprobar población DIMM y compatibilidad QVL; comparar ancho de banda y percentiles con la misma carga antes/después.',
        });
      }
    }

    const dedication = machine.gpu.isDedicated;
    const vramGb = machine.gpu.provenance !== 'UNKNOWN' && machine.gpu.vramGb !== null && machine.gpu.vramGb > 0
      ? machine.gpu.vramGb
      : null;
    if (workload.vramDemandsGb > 0) {
      if (dedication === true && vramGb === null) {
        findings.push(this.unknown(
          'gpu', 'VRAM dedicada no comprobada',
          `La GPU parece dedicada, pero AdapterRAM no aportó una VRAM fiable para comparar con ${workload.vramDemandsGb} GB. No se convierte el dato ausente en 0 GB.`,
          'VRAM dedicada fiable',
          'Consultar el proveedor del driver (NVIDIA/AMD/Intel) o documentación exacta del SKU; AdapterRAM WMI puede truncarse.'
        ));
      } else if (dedication === true && vramGb !== null && vramGb < workload.vramDemandsGb) {
        findings.push({
          subsystem: 'gpu', severity: 'CRITICAL',
          title: `VRAM por debajo de la referencia (${vramGb} GB / ${workload.vramDemandsGb} GB)`,
          explanationEs: `La capacidad dedicada reportada es menor que la referencia de ${workload.name}. Existe riesgo ESTIMATED de migración de recursos a RAM; comprobar asignación VRAM y frametimes con los ajustes reales.`,
          provenance: 'ESTIMATED', confidencePct: 78,
          evidence: [{
            id: `ev-vram-${Date.now()}`, subsystem: 'gpu', metricName: 'VRAM dedicada reportada', value: vramGb,
            unit: 'GB', provenance: machine.gpu.provenance, source: machine.gpu.source || 'Adaptador de video',
            timestamp: now, confidencePct: 85, verdictNote: 'Comparación de capacidad; no predice por sí sola una caída de FPS.',
          }],
          recommendedActionEs: 'Medir VRAM asignada con las texturas/resolución objetivo y reducirlas si hay migración o stuttering.',
        });
      }
    }

    if (dedication === null && (workload.gpuDemands === 'HIGH' || workload.gpuDemands === 'EXTREME')) {
      findings.push(this.unknown(
        'gpu', 'Arquitectura y rendimiento GPU sin comprobar',
        `El nombre reportado no permite clasificar de forma fiable la dedicación ni el rendimiento para ${workload.name}. No se asume que sea integrada ni dedicada.`,
        'Dedicación y capacidad de cómputo GPU',
        'Verificar el adaptador en el fabricante/driver y capturar utilización GPU, VRAM y frametime bajo la carga.'
      ));
    } else if (dedication === false && (workload.gpuDemands === 'HIGH' || workload.gpuDemands === 'EXTREME')) {
      findings.push({
        subsystem: 'gpu', severity: 'CRITICAL',
        title: 'Adaptador integrado frente a una carga gráfica alta',
        explanationEs: `La clasificación por nombre identifica gráficos integrados. Para ${workload.name} es una hipótesis ESTIMATED de limitación por cómputo y memoria compartida; se confirma con GPU ocupada, CPU lejos de saturación y frametimes.`,
        provenance: 'ESTIMATED', confidencePct: 85,
        evidence: [{
          id: `ev-igpu-${Date.now()}`, subsystem: 'gpu', metricName: 'Clasificación del adaptador', value: machine.gpu.model,
          unit: 'iGPU', provenance: machine.gpu.isDedicatedProvenance || 'DERIVED', source: machine.gpu.source || 'Nombre CIM',
          timestamp: now, confidencePct: 85, verdictNote: 'La arquitectura es una pista; el cuello de botella se verifica bajo carga.',
        }],
        recommendedActionEs: 'Capturar GPU/CPU/frametime en escena reproducible antes de evaluar una GPU dedicada.',
      });
    }

    if ((workload.cpuDemands === 'HIGH' || workload.cpuDemands === 'EXTREME') && machine.cpu.cores === null) {
      findings.push(this.unknown(
        'cpu', 'Topología CPU desconocida',
        'La carga declara alta demanda de CPU, pero los núcleos/hilos no fueron reportados. El nombre comercial por sí solo tampoco certifica rendimiento.',
        'Topología y rendimiento CPU',
        'Capturar Win32_Processor y medir ocupación por núcleo, relojes y frametime bajo la carga.'
      ));
    }

    if (workload.storageIopsCritical && machine.storage.type === 'HDD') {
      findings.push({
        subsystem: 'storage', severity: 'MODERATE',
        title: 'Almacenamiento rotacional en una carga sensible a IOPS',
        explanationEs: `El tipo reportado es HDD. Es una hipótesis ESTIMATED de latencia/tiempos de carga elevados en ${workload.name}; comprobar actividad y latencias de lectura/escritura.`,
        provenance: 'ESTIMATED', confidencePct: 75, evidence: [], recommendedActionEs: 'Comparar latencia de disco y tiempos de carga con la misma secuencia de trabajo.',
      });
    } else if (workload.storageIopsCritical && machine.storage.type === 'UNKNOWN') {
      findings.push(this.unknown(
        'storage', 'Tipo y latencia de almacenamiento desconocidos',
        'La carga es sensible a IOPS, pero CIM no permitió clasificar el medio ni mide todavía su latencia bajo esta carga.',
        'Medio y latencia de almacenamiento',
        'Identificar el modelo exacto y observar read/write latency durante la carga.'
      ));
    }

    if (findings.length === 0) {
      findings.push({
        subsystem: 'cpu', severity: 'NEGLIGIBLE',
        title: 'Sin déficit en los criterios de capacidad evaluados',
        explanationEs: `Los datos disponibles no muestran un déficit frente a las referencias declaradas de ${workload.name}. Esto NO certifica equilibrio ni FPS: hace falta una captura temporal de la carga real.`,
        provenance: 'ESTIMATED', confidencePct: 60, evidence: [],
        recommendedActionEs: 'Ejecutar una sesión de telemetría reproducible y revisar saturación sostenida, procesos y anomalías.',
      });
    }

    return findings;
  }
}
