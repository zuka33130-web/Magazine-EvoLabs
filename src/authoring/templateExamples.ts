import { EVO_AUTHORING_SNAPSHOT_AT } from './canonicalAdapter';
import type { CaseSchema, ChapterSchema, LabSchema } from './schema';

export interface AuthoringTemplateExamples {
  chapter: ChapterSchema;
  lab: LabSchema;
  caseStudy: CaseSchema;
}

/**
 * Fictional, non-crediting fixtures used only to preview authoring templates.
 * They are deliberately outside the canonical registry and cannot claim native measurements.
 */
export const AUTHORING_TEMPLATE_EXAMPLES: AuthoringTemplateExamples = {
  chapter: {
    id: 'example:chapter-socket-imc',
    origin: 'TEMPLATE_EXAMPLE',
    tomoId: 'tomo-01',
    chapterNumber: 1,
    title: 'Ejemplo editorial · Anatomía del zócalo y el IMC',
    subtitle: 'Fixture de plantilla; el capítulo canónico se abre en el lector del Tomo 01.',
    type: 'EDITORIAL',
    sections: [
      {
        id: 'example:chapter-socket-imc:s01',
        title: '1. El procesador y el zócalo (LGA vs PGA)',
        layout: 'NARRATIVE',
        contentText: 'El zócalo no es solo un soporte mecánico: define la interconexión eléctrica entre los contactos de la CPU y las pistas de la placa madre. La topología concreta depende de la plataforma.',
        technicalCallout: {
          type: 'KEY_CONCEPT',
          title: 'Diferencia física LGA vs PGA',
          text: 'En LGA los contactos flexibles están en el zócalo; en PGA los pines están en el encapsulado del procesador.',
        },
      },
      {
        id: 'example:chapter-socket-imc:s02',
        title: '2. Consulta CIM de inventario, no de sensores universales',
        layout: 'CODE_TERMINAL',
        contentText: 'Win32_Processor reporta inventario y relojes que Windows exponga. VoltageCaps describe capacidades; no equivale a una lectura universal de Vcore en tiempo real.',
        codeSnippet: {
          language: 'powershell',
          code: 'Get-CimInstance Win32_Processor | Select-Object Name, CurrentClockSpeed, MaxClockSpeed, VoltageCaps',
          caption: 'Ejemplo CIM · SYSTEM_REPORTED sólo cuando existe captura real asociada',
        },
      },
    ],
    readingTimeMin: 8,
    checkpoints: [
      {
        id: 'example:check-socket-imc',
        origin: 'TEMPLATE_EXAMPLE',
        label: 'Comprobación conceptual de ejemplo',
        question: '¿Por qué un contacto dañado en la ruta entre zócalo y DIMM puede afectar un canal de memoria?',
        checkType: 'KNOWLEDGE_CHECK',
        options: [
          { id: 'example:opt-imc', text: 'Porque puede interrumpir señales dedicadas de la ruta entre el controlador de memoria y esa ranura.', isCorrect: true, feedbackText: 'Correcto como modelo conceptual; la plataforma concreta debe verificarse en su documentación.' },
          { id: 'example:opt-chipset', text: 'Porque todo kit RAM siempre se conecta exclusivamente al chipset, sin líneas hacia la CPU.', isCorrect: false, feedbackText: 'Incorrecto para las arquitecturas con controlador de memoria integrado en CPU.' },
        ],
        explanation: 'La integridad de contactos, pistas y terminaciones es necesaria para el canal; una respuesta conceptual no sustituye inspección o diagnóstico físico.',
        failureFeedback: 'Revisá la topología del IMC y la documentación de la plataforma.',
        weight: 1,
        targetSkillId: 'comp-hardware-topology',
        version: '2.0.0',
        updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
        status: 'STABLE',
      },
    ],
    targetSkills: ['comp-hardware-topology'],
    evidenceGenerated: [
      {
        id: 'example:evidence-comprehension',
        origin: 'TEMPLATE_EXAMPLE',
        sourceId: 'example:chapter-socket-imc',
        sourceType: 'CHAPTER',
        skillId: 'comp-hardware-topology',
        title: 'Ejemplo de artefacto de estudio · no acreditativo',
        description: 'Ilustra cómo se presenta una comprobación conceptual. No es una medición ni una instancia persistida de LearningEvidence.',
        provenance: 'UNKNOWN',
        expectedArtifacts: ['Respuesta conceptual en vista previa local'],
        whyExplanation: 'Un checkpoint aislado demuestra como máximo comprensión del ítem; no acredita dominio de arquitectura ni diagnóstico físico.',
        version: '2.0.0',
        updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
        status: 'STABLE',
      },
    ],
    version: '2.0.0',
    updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
    status: 'STABLE',
  },
  lab: {
    id: 'example:lab-post-protocol',
    origin: 'TEMPLATE_EXAMPLE',
    tomoId: 'tomo-08',
    chapterId: 'unit:tomo-08:01',
    title: 'Ejemplo de plantilla · Protocolo de arranque ATX',
    objective: 'Previsualizar una secuencia de pasos y criterios. No ejecuta instrumental ni certifica una reparación; el trabajo físico exige formación y protocolo de seguridad.',
    labType: 'STEP_BY_STEP',
    difficulty: 'INTERMEDIO',
    steps: [
      {
        id: 'example:post-step-5vsb',
        stepNumber: 1,
        title: 'Referencia de 5VSB',
        instruction: 'En un banco físico preparado y con instrumental adecuado, medir 5VSB entre el pin 9 y GND según el pinout documentado.',
        targetComponent: 'Fuente ATX · conector 24 pines',
        expectedOutcome: 'Referencia ATX: 4,75–5,25 V. Valor medido en esta vista previa: UNKNOWN.',
        provenance: 'UNKNOWN',
      },
      {
        id: 'example:post-step-pwr-ok',
        stepNumber: 2,
        title: 'Secuencia PS_ON# y PWR_OK',
        instruction: 'Interpretar el orden conceptual de PS_ON#, rampas y PWR_OK sin puentear hardware desde esta interfaz.',
        targetComponent: 'Modelo ATX · firmware/POST',
        expectedOutcome: 'La secuencia observada pertenece a una demostración SIMULATED; tiempos físicos no capturados.',
        provenance: 'SIMULATED',
      },
    ],
    validationCriteria: [
      'Distinguir tolerancia de referencia de una lectura física efectivamente capturada.',
      'Registrar instrumento, pinout, estado de carga e incertidumbre antes de emitir un diagnóstico real.',
    ],
    toolsRequired: ['Multímetro físico externo (no conectado)', 'Documentación ATX / pinout de la fuente'],
    initialSystemState: { powerState: 'UNKNOWN', rail5VsbV: null, pwrOkMs: null, executionMode: 'TEMPLATE_PREVIEW' },
    evidenceGenerated: [
      {
        id: 'example:evidence-post-preview',
        origin: 'TEMPLATE_EXAMPLE',
        sourceId: 'example:lab-post-protocol',
        sourceType: 'LAB',
        skillId: 'comp-boot-diagnosis',
        title: 'Recorrido simulado de plantilla · sin acreditación física',
        description: 'El usuario recorrió pasos declarativos de una plantilla; no midió 5VSB ni PWR_OK.',
        provenance: 'SIMULATED',
        expectedArtifacts: ['Previsualización local de pasos y límites epistémicos'],
        whyExplanation: 'La certificación práctica requiere el adaptador canónico y evidencia nativa trazable; esta plantilla no la emite.',
        version: '2.0.0',
        updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
        status: 'STABLE',
      },
    ],
    version: '2.0.0',
    updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
    status: 'STABLE',
  },
  caseStudy: {
    id: 'example:case-bcd',
    tomoId: 'tomo-02',
    origin: 'TEMPLATE_EXAMPLE',
    title: 'Caso ficticio · Windows no arranca y WinRE menciona BCD',
    difficulty: 'INTERMEDIO',
    scenario: 'Escenario SIMULATED: tras un corte durante una actualización, el equipo entra en recuperación con 0xc0000098 y referencia a \\Boot\\BCD.',
    symptoms: ['El firmware entrega el arranque al gestor de Windows en el escenario.', 'WinRE muestra 0xc0000098.', 'El mensaje menciona \\Boot\\BCD.'],
    context: 'Caso didáctico ficticio para comparar hipótesis. Ningún dato proviene del equipo del usuario.',
    availableEvidence: [
      {
        id: 'example:ev-bcd',
        label: 'Salida simulada de bcdedit en WinRE',
        category: 'Escenario · consola',
        value: 'SIMULATED · el almacén BCD del escenario no puede abrirse.',
        provenance: 'SIMULATED',
      },
      {
        id: 'example:ev-smart',
        label: 'Atributos SMART simulados del NVMe',
        category: 'Escenario · almacenamiento',
        value: 'SIMULATED · sin alertas críticas ni sectores reubicados; temperatura de guion: 42 °C.',
        provenance: 'SIMULATED',
      },
    ],
    possibleActions: [
      { id: 'example:act-smart', label: 'Revelar atributos SMART del guion', toolRequired: 'Fixture simulado', unlockedEvidenceId: 'example:ev-smart' },
      { id: 'example:act-bcd', label: 'Revelar salida BCD del guion', toolRequired: 'Fixture simulado', unlockedEvidenceId: 'example:ev-bcd' },
    ],
    hypotheses: [
      {
        id: 'example:hyp-ssd',
        title: 'Falla NAND irreversible ya demostrada',
        description: 'Afirmar que el SSD está físicamente destruido sólo por el error de arranque.',
        isCorrectCause: false,
        refutationExplanation: 'El error BCD no demuestra daño NAND. El SMART simulado no muestra alertas, pero incluso un SMART normal no descarta toda falla física; hace falta más evidencia.',
        supportingEvidenceIds: [],
      },
      {
        id: 'example:hyp-bcd',
        title: 'Hipótesis mejor sustentada: corrupción lógica del BCD',
        description: 'El contexto de corte en escritura y la salida del almacén BCD son compatibles con corrupción lógica.',
        isCorrectCause: true,
        refutationExplanation: '',
        supportingEvidenceIds: ['example:ev-bcd'],
      },
    ],
    resolutionDiagnosis: {
      rootCause: 'Dentro del guion SIMULATED: corrupción lógica del almacén BCD como hipótesis compatible, no como medición del host.',
      technicalJustification: 'El mensaje BCD y el corte durante escritura sustentan la hipótesis lógica. SMART sin alertas aporta contexto limitado y no prueba por sí solo salud física total.',
      remediationGuide: 'En un equipo real: preservar datos, confirmar letras de volumen en WinRE y documentar cada cambio antes de reconstruir BCD/EFI; no ejecutar comandos destructivos desde esta vista previa.',
    },
    demonstratedSkills: ['comp-windows-safe-operations', 'comp-boot-diagnosis'],
    evidenceGenerated: [
      {
        id: 'example:evidence-case-preview',
        origin: 'TEMPLATE_EXAMPLE',
        sourceId: 'example:case-bcd',
        sourceType: 'CASE',
        skillId: 'comp-windows-safe-operations',
        title: 'Resolución de caso simulado · alcance didáctico',
        description: 'Contraste de hipótesis sobre un expediente ficticio. No es pericia ni validación física.',
        provenance: 'SIMULATED',
        expectedArtifacts: ['Hipótesis seleccionada y justificación dentro del escenario'],
        whyExplanation: 'Acredita como máximo razonamiento dentro del caso; no demuestra reparación segura de Windows en hardware real.',
        version: '2.0.0',
        updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
        status: 'STABLE',
      },
    ],
    version: '2.0.0',
    updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
    status: 'STABLE',
  },
};
