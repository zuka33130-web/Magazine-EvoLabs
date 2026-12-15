// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — REVERSIBLE A/B PROTOCOL PLANNER
// Principle: preparing a protocol never applies an OS/BIOS change or invents A/B.
// ============================================================================

import { Machine, TechnicalEvidence } from '../types';
import { knownRamTheoreticalBandwidthGBps } from '../../../utils/ramBandwidth';

export interface OptimizationExperiment {
  id: string;
  name: string;
  targetSubsystem: 'kernel' | 'ram' | 'gpu' | 'cooling' | 'power';
  mode: 'PROTOCOL_ONLY';
  descriptionEs: string;
  riskLevel: 'MINIMAL' | 'LOW' | 'MEDIUM';
  reversibility: {
    isReversible: boolean;
    howToRevert: string;
  };
  beforeEvidence: TechnicalEvidence;
  /** Optional catalog arithmetic; never presented as a measured AFTER sample. */
  theoreticalReferenceEvidence?: TechnicalEvidence;
  /** Reserved for an external, provenance-bearing capture adapter. Never fabricated here. */
  afterEvidence?: TechnicalEvidence;
  verdict?: 'BETTER' | 'SAME' | 'WORSE' | 'INCONCLUSIVE';
  verdictExplanationEs?: string;
  status: 'PENDING' | 'PROTOCOL_READY';
  requiredInstrumentation: string[];
  protocolSteps: string[];
}

function unknownEvidence(
  id: string,
  subsystem: TechnicalEvidence['subsystem'],
  metricName: string,
  unit: string,
  source: string,
  verdictNote: string,
): TechnicalEvidence {
  return {
    id,
    subsystem,
    metricName,
    value: 'UNKNOWN',
    unit,
    provenance: 'UNKNOWN',
    source,
    timestamp: new Date().toISOString(),
    confidencePct: null,
    verdictNote,
  };
}

export class OptimizationEngine {
  /** Returns reversible measurement protocols; it does not claim host capabilities. */
  static getAvailableExperiments(machine: Machine): OptimizationExperiment[] {
    const experiments: OptimizationExperiment[] = [
      {
        id: 'opt-power-plan',
        name: 'Protocolo A/B: plan de energía y respuesta de frecuencia',
        targetSubsystem: 'power',
        mode: 'PROTOCOL_ONLY',
        descriptionEs: 'Comparar manualmente “Equilibrado” y otro plan disponible bajo la misma carga. El navegador no lee ni cambia planes ACPI, C-States, P-States ni relojes; el efecto depende de CPU, firmware, cooling y scheduler.',
        riskLevel: 'LOW',
        reversibility: {
          isReversible: true,
          howToRevert: 'Anotar el GUID del plan previo y restaurarlo manualmente en Windows si el usuario decide ejecutar el ensayo fuera de la web.',
        },
        beforeEvidence: unknownEvidence(
          'ev-pwr-before-unknown', 'kernel', 'Latencia de transición de frecuencia', 'ms',
          'Sin captura ETW/ACPI acreditada',
          'No existe BEFORE físico: los rangos de P-State no se inventan.',
        ),
        status: 'PENDING',
        requiredInstrumentation: ['Plan/GUID inicial documentado', 'Misma carga y temperatura inicial', 'ETW/ relojes efectivos y frametimes capturados fuera de esta superficie'],
        protocolSteps: [
          'Registrar plan, GUID, energía, temperatura ambiente y condiciones iniciales.',
          'Capturar al menos 5 ventanas BEFORE comparables sin cambiar otra variable.',
          'Cambiar el plan manualmente, estabilizar y repetir las mismas ventanas AFTER.',
          'Comparar mediana y dispersión; restaurar el plan previo si empeora o no hay beneficio.',
        ],
      },
    ];

    const ramKnown = (machine.ram.provenance === 'SYSTEM_REPORTED' || machine.ram.provenance === 'MEASURED')
      && (machine.ram.sizeGb ?? 0) > 0;
    if (ramKnown) {
      const configuredMts = machine.ram.configuredSpeedMts;
      const channels = machine.ram.channels;
      const theoreticalGBps = knownRamTheoreticalBandwidthGBps(configuredMts, channels);
      experiments.push({
        id: 'opt-ram-xmp',
        name: 'Protocolo A/B: verificación manual de perfil de memoria',
        targetSubsystem: 'ram',
        mode: 'PROTOCOL_ONLY',
        descriptionEs: 'Auditar en documentación/BIOS si existe un perfil XMP/EXPO admitido por kit, placa e IMC. Win32_PhysicalMemory.Speed es velocidad nominal SPD y NO demuestra que exista un perfil OC ni que sea estable.',
        riskLevel: 'MEDIUM',
        reversibility: {
          isReversible: true,
          howToRevert: 'Cargar el perfil JEDEC previo en BIOS o usar Clear CMOS si no POST; XMP/EXPO es overclocking y requiere prueba de estabilidad.',
        },
        beforeEvidence: theoreticalGBps !== null ? {
          id: 'ev-ram-before-phy',
          subsystem: 'ram',
          metricName: 'Ancho PHY teórico configurado',
          value: Number(theoreticalGBps.toFixed(2)),
          unit: 'GB/s',
          provenance: 'DERIVED',
          source: 'MT/s configurados × 8 bytes × canales activos',
          timestamp: new Date().toISOString(),
          confidencePct: null,
          verdictNote: 'Aritmética PHY exacta para los datos declarados; no es ancho efectivo ni un benchmark BEFORE.',
        } : unknownEvidence(
          'ev-ram-before-unknown', 'ram', 'Ancho PHY teórico configurado', 'GB/s',
          'MT/s configurados o canales activos UNKNOWN',
          'La cantidad de módulos y Speed SPD no sustituyen canales activos ni MT/s configurados.',
        ),
        status: 'PENDING',
        requiredInstrumentation: ['SKU exacto del kit y QVL/placa', 'Perfil y voltajes documentados en BIOS', 'Prueba de estabilidad y benchmark reproducible antes/después'],
        protocolSteps: [
          'Guardar perfil JEDEC actual y confirmar soporte conjunto de kit, BIOS, placa e IMC.',
          'Capturar BEFORE: ancho efectivo, tCL/tRCD/tRP/tRAS, estabilidad y percentiles de la carga.',
          'Si el usuario habilita manualmente un perfil admitido, validar POST y estabilidad antes de medir AFTER.',
          'No extrapolar MT/s SPD a ancho efectivo ni asumir un porcentaje fijo de mejora.',
        ],
      });
    }

    experiments.push({
      id: 'opt-dpc-latency',
      name: 'Protocolo A/B: aislamiento de drivers e ISR/DPC',
      targetSubsystem: 'kernel',
      mode: 'PROTOCOL_ONLY',
      descriptionEs: 'Contrastar una variable de dispositivo/driver por vez con trazas ETW y la misma carga de audio/red/juego. Desactivar ahorro de energía o audio virtual no garantiza reducir DPC ni eliminar tirones.',
      riskLevel: 'MEDIUM',
      reversibility: {
        isReversible: true,
        howToRevert: 'Documentar estado previo y rehabilitar el dispositivo/ajuste; no deshabilitar dispositivos críticos de entrada, audio o red sin alternativa.',
      },
      beforeEvidence: unknownEvidence(
        'ev-dpc-before-unknown', 'kernel', 'Pico ISR/DPC por driver', 'µs',
        'Sin traza ETW/WPA acreditada',
        'DPC máximo y umbral de stuttering son UNKNOWN sin traza; no hay un umbral universal de 500 µs.',
      ),
      status: 'PENDING',
      requiredInstrumentation: ['Traza ETW/WPA por driver', 'Latencia de audio o frametimes según síntoma', 'Secuencia y carga reproducibles'],
      protocolSteps: [
        'Capturar BEFORE con secuencia, duración y dispositivos documentados.',
        'Cambiar manualmente una sola variable reversible y repetir AFTER.',
        'Atribuir sólo si la distribución cambia de forma consistente y coincide con el síntoma.',
        'Revertir manualmente si no hay evidencia o aparece una regresión funcional.',
      ],
    });

    return experiments;
  }

  /** Marks UI planning state only. No OS/BIOS mutation and no AFTER evidence are produced. */
  static prepareProtocol(experiment: OptimizationExperiment): OptimizationExperiment {
    return {
      ...experiment,
      status: 'PROTOCOL_READY',
      afterEvidence: undefined,
      verdict: 'INCONCLUSIVE',
      verdictExplanationEs: 'Protocolo preparado sólo en la UI. No se aplicó ningún ajuste, no se capturó BEFORE/AFTER físico y el resultado permanece INCONCLUSO hasta importar mediciones con procedencia.',
    };
  }

  /** Clears local checklist state; explicitly not a host rollback. */
  static resetProtocolChecklist(experiment: OptimizationExperiment): OptimizationExperiment {
    return {
      ...experiment,
      status: 'PENDING',
      afterEvidence: undefined,
      verdict: undefined,
      verdictExplanationEs: undefined,
    };
  }
}
