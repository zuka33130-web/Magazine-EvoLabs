import type {
  CurriculumAssessment, CurriculumCompetency, CurriculumLesson, CurriculumModule,
  CurriculumPractice, CurriculumProject, CurriculumUnit,
} from '../contracts';
import { TOMO01_MODULES_ABC } from './modulesABC';
import { TOMO01_MODULES_DEF } from './modulesDEF';
import { TOMO01_MODULES_GHI } from './modulesGHI';
import type { Tomo01JourneyStepSpec, Tomo01ModuleCode, Tomo01ModuleSpec } from './packTypes';
import { TOMO01_MODULE_TOOL_IDS, tomo01ToolSourceRefs } from './toolLinks';

export const TOMO_01_PACK_VERSION = '2.0.0';
export const TOMO_01_MODULE_ID = 'module:tomo-01';
export const TOMO_01_ASSESSMENT_ID = 'assessment:tomo-01';
export const TOMO_01_PROJECT_ID = 'project:tomo-01-integral';
export const TOMO_01_MODULES: Tomo01ModuleSpec[] = [...TOMO01_MODULES_ABC, ...TOMO01_MODULES_DEF, ...TOMO01_MODULES_GHI];

const criteria = (requiredPracticeCount = 1, requiresDiagnosticEvidence = false) => ({
  minimumComprehensionScorePct: 80,
  requiredPracticeCount,
  requiresDiagnosticEvidence,
  requiresVerifiedProject: true,
  physicalValidationRequired: false,
});

export const TOMO01_COMPETENCIES: CurriculumCompetency[] = [
  { id: 'comp-t01-representation', title: 'Representación digital y unidades', domain: 'HARDWARE', availability: 'AVAILABLE', description: 'Convertir bits, bytes, GB/GiB y tasas conservando codificación, base y límites del cálculo.', prerequisiteCompetencyIds: [], criteria: criteria(1) },
  { id: 'comp-t01-cpu-execution', title: 'Ejecución y límites de CPU', domain: 'HARDWARE', availability: 'AVAILABLE', description: 'Relacionar ISA, pipeline, CPI, paralelismo, reloj efectivo y rendimiento por carga.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: criteria(1) },
  { id: 'comp-t01-gpu-presentation', title: 'GPU, memoria gráfica y presentación', domain: 'PERFORMANCE', availability: 'AVAILABLE', description: 'Explicar pipeline/WDDM y analizar frametimes, percentiles y cadena de display.', prerequisiteCompetencyIds: ['comp-hardware-topology', 'comp-method-evidence'], criteria: criteria(1) },
  { id: 'comp-t01-storage-systems', title: 'Almacenamiento, colas y continuidad', domain: 'HARDWARE', availability: 'AVAILABLE', description: 'Distinguir forma/bus/protocolo/medio, relacionar IOPS/QD/latencia e interpretar SMART sin falsas predicciones.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: criteria(1) },
  { id: 'comp-t01-windows-foundations', title: 'Fundamentos de Windows para hardware', domain: 'WINDOWS', availability: 'AVAILABLE', description: 'Ubicar procesos, memoria virtual, kernel, drivers y eventos antes de diagnosticar.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: criteria(1, true) },
  { id: 'comp-t01-hardware-identification', title: 'Identificación CIM y Pasaporte', domain: 'WINDOWS', availability: 'AVAILABLE', description: 'Consultar y normalizar inventario con null-safety, procedencia, frescura y discrepancias visibles.', prerequisiteCompetencyIds: ['comp-t01-representation', 'comp-t01-windows-foundations'], criteria: criteria(2, true) },
  { id: 'comp-t01-integration', title: 'Integración y transferencia a Windows', domain: 'HARDWARE', availability: 'AVAILABLE', description: 'Integrar necesidad, arquitectura, Pasaporte, experimento, decisión y retest en un expediente auditable.', prerequisiteCompetencyIds: ['comp-t01-cpu-execution', 'comp-memory-latency', 'comp-t01-gpu-presentation', 'comp-t01-storage-systems', 'comp-t01-hardware-identification', 'comp-assembly-compatibility', 'comp-method-evidence'], criteria: criteria(0) },
];

export const TOMO01_UNIT_BY_CODE = Object.fromEntries(TOMO_01_MODULES.map(module => [module.code, `unit:tomo-01:${module.code}`])) as Record<Tomo01ModuleCode, string>;
export const tomo01LessonId = (slug: string) => `lesson:tomo-01:${slug}`;
export const tomo01CheckActivityId = (lessonId: string) => `${lessonId}:check`;

const labDefinitions: Array<{ code: Tomo01ModuleCode; slug: string; title: string; brief: string; competencies: string[]; diagnostic?: boolean; stage: CurriculumPractice['methodStage'] }> = [
  { code: 'A', slug: 'system-units-evidence', title: 'Lab A · Unidades, flujo y clasificación de evidencia', brief: 'Convertir GB/GiB y Gb/s, reconstruir el flujo funcional y auditar procedencia sin convertir UNKNOWN en cero.', competencies: ['comp-t01-representation', 'comp-hardware-topology', 'comp-t01-hardware-identification', 'comp-method-evidence'], stage: 'PRACTICAR' },
  { code: 'B', slug: 'cpu-power-thermal', title: 'Lab B · CPU, reloj efectivo y throttling', brief: 'Comparar instrucciones/CPI, burst y régimen sostenido para separar ocupación, frecuencia, potencia y límite térmico.', competencies: ['comp-t01-cpu-execution', 'comp-thermal-causal-diagnosis', 'comp-method-evidence'], diagnostic: true, stage: 'OBSERVAR' },
  { code: 'C', slug: 'memory-bandwidth-pressure', title: 'Lab C · Canales, BW, tCAS y presión de memoria', brief: 'Calcular techos y CAS teórico, validar canales y diagnosticar Available/Commit/hard faults.', competencies: ['comp-memory-latency', 'comp-method-evidence'], stage: 'PRACTICAR' },
  { code: 'D', slug: 'gpu-frametime-pacing', title: 'Lab D · VRAM/WDDM y distribución de frametimes', brief: 'Analizar una captura de presentación, percentiles, pausa de streaming y memoria dedicada/compartida.', competencies: ['comp-t01-gpu-presentation', 'comp-method-evidence'], diagnostic: true, stage: 'EXPERIMENTAR' },
  { code: 'E', slug: 'storage-queues-health', title: 'Lab E · IOPS, colas, NVMe y respuesta SMART', brief: 'Convertir un patrón 4K, detectar salida de caché sostenida y priorizar datos ante alertas.', competencies: ['comp-t01-storage-systems', 'comp-method-evidence'], diagnostic: true, stage: 'OBSERVAR' },
  { code: 'F', slug: 'uefi-pcie-topology', title: 'Lab F · UEFI, Secure Boot y topología PCIe', brief: 'Resolver una matriz de lanes, estimar enlace codificado y distinguir capacidad/estado de arranque seguro.', competencies: ['comp-hardware-topology', 'comp-assembly-compatibility'], stage: 'RESOLVER' },
  { code: 'G', slug: 'cim-powershell-inventory', title: 'Lab G · Expediente CIM/PowerShell y Pasaporte', brief: 'Normalizar CPU, RAM, GPU, discos y build Windows desde CIM simulado o snapshot elegible del agente.', competencies: ['comp-t01-windows-foundations', 'comp-t01-hardware-identification', 'comp-method-evidence'], diagnostic: true, stage: 'DIAGNOSTICAR' },
  { code: 'H', slug: 'causal-ab-recovery', title: 'Lab H · Hipótesis causal, A/B y retest seguro', brief: 'Construir un diagnóstico diferencial, analizar réplicas, intervenir reversiblemente y cerrar o declarar INCONCLUSO.', competencies: ['comp-method-evidence', 'comp-thermal-causal-diagnosis', 'comp-t01-windows-foundations'], diagnostic: true, stage: 'EVALUAR' },
  { code: 'I', slug: 'integral-4k-handoff', title: 'Lab I · Ensayo integral 4K y handoff auditable', brief: 'Ensayar una decisión 4K controlada, justificar alternativa y preparar la transferencia al Tomo 02.', competencies: ['comp-t01-integration', 'comp-method-evidence'], diagnostic: true, stage: 'EVALUAR' },
];

export const TOMO01_PRACTICES: CurriculumPractice[] = labDefinitions.map(lab => ({
  id: `practice:tomo-01:${lab.slug}`,
  unitId: TOMO01_UNIT_BY_CODE[lab.code],
  methodStage: lab.stage,
  title: lab.title,
  brief: lab.brief,
  availability: 'AVAILABLE',
  adapter: 'TOMO01_GUIDED_LAB',
  operation: 'TOMO01_LAB',
  labId: null,
  surfaceId: 'education-workspace',
  toolIds: TOMO01_MODULE_TOOL_IDS[lab.code],
  competencyIds: lab.competencies,
  evidenceCriteria: [
    'Replay íntegro del escenario, seed, respuestas y rúbrica versionada.',
    'Puntaje ≥80% y todos los criterios críticos aprobados.',
    'Procedencia SIMULATED o PHYSICAL según la fuente; nunca promoción automática.',
    ...(lab.diagnostic ? ['Diagnóstico diferencial y retest/límite explícitos.'] : []),
  ],
  sourceRefs: [{ kind: 'LAB', id: `tomo01-${lab.code}`, tomoId: '01', label: lab.title }, { kind: 'SURFACE', id: 'education-workspace', label: 'EVO Academy · Tomo 01' }],
}));

export interface Tomo01CurriculumSlice {
  module: CurriculumModule;
  units: CurriculumUnit[];
  lessons: CurriculumLesson[];
  practices: CurriculumPractice[];
  assessments: CurriculumAssessment[];
  projects: CurriculumProject[];
}

export function buildTomo01CurriculumSlice(): Tomo01CurriculumSlice {
  const units: CurriculumUnit[] = [];
  const lessons: CurriculumLesson[] = [];
  for (const [moduleIndex, module] of TOMO_01_MODULES.entries()) {
    const unitId = TOMO01_UNIT_BY_CODE[module.code];
    const moduleLessons: CurriculumLesson[] = module.lessons.map((spec, lessonIndex) => {
      const id = tomo01LessonId(spec.slug);
      const next = module.lessons[lessonIndex + 1] || TOMO_01_MODULES[moduleIndex + 1]?.lessons[0];
      return {
        id, unitId, order: lessonIndex + 1, methodStage: spec.methodStage,
        title: spec.title, objective: spec.objective, availability: 'AVAILABLE', delivery: 'EMBEDDED',
        content: { ...spec.content, nextLessonId: next ? tomo01LessonId(next.slug) : null },
        knowledgeCheck: { ...spec.check, id: `${id}:check` },
        competencyIds: spec.competencyIds,
        sourceRefs: [
          ...module.legacyChapterIds.map(chapterId => ({ kind: 'CHAPTER' as const, id: `chapter-${chapterId}`, tomoId: '01', chapterId, label: `Magazine · capítulo ${chapterId}` })),
          ...tomo01ToolSourceRefs(module.code),
          { kind: 'LAB' as const, id: `practice:tomo-01:${labDefinitions.find(item => item.code === module.code)!.slug}`, tomoId: '01', label: `Práctica integrada · Lab ${module.code}` },
        ],
      };
    });
    lessons.push(...moduleLessons);
    const practices = TOMO01_PRACTICES.filter(practice => practice.unitId === unitId);
    const isIntegration = module.code === 'I';
    units.push({
      id: unitId, code: module.code, moduleId: TOMO_01_MODULE_ID, sourceChapterId: module.legacyChapterIds[0] || null,
      order: moduleIndex + 1, title: `${module.code} · ${module.title}`, subtitle: module.subtitle,
      estimatedMinutes: module.estimatedMinutes, availability: 'AVAILABLE',
      lessonIds: moduleLessons.map(lesson => lesson.id), practiceIds: practices.map(practice => practice.id),
      assessmentIds: isIntegration ? [TOMO_01_ASSESSMENT_ID] : [], projectIds: isIntegration ? [TOMO_01_PROJECT_ID] : [],
      competencyIds: module.competencyIds,
      sourceRefs: [{ kind: 'TOME', id: '01', tomoId: '01', label: `Tomo 01 · Módulo ${module.code}` }],
    });
  }
  const allCompetencyIds = [...new Set([...TOMO_01_MODULES.flatMap(module => module.competencyIds), 'comp-memory-latency', 'comp-thermal-causal-diagnosis', 'comp-method-evidence'])];
  const assessments: CurriculumAssessment[] = [{
    id: TOMO_01_ASSESSMENT_ID, unitId: TOMO01_UNIT_BY_CODE.I, methodStage: 'DOMINAR',
    title: 'Evaluación integral A–I · comprensión verificada', availability: 'AVAILABLE', examBankId: 'tomo-01',
    passingScorePercent: 80, competencyIds: allCompetencyIds, scope: 'COMPREHENSION_ONLY',
    sourceRefs: [{ kind: 'EXAM', id: 'tomo-01', tomoId: '01', label: 'Banco Tomo 01 v2 · 18 ítems estratificados' }],
  }];
  const projects: CurriculumProject[] = [{
    id: TOMO_01_PROJECT_ID, unitId: TOMO01_UNIT_BY_CODE.I, specializationIds: [], methodStage: 'DISEÑAR',
    title: 'Capstone I · Del síntoma a una decisión auditable',
    brief: 'Resolver el caso de edición 4K con Pasaporte, mapa funcional, dos alternativas, protocolo A/B, criterio de aceptación y transferencia al Tomo 02.',
    availability: 'AVAILABLE', verification: 'DETERMINISTIC_RUBRIC', competencyIds: allCompetencyIds,
    requiredEvidenceIds: TOMO01_PRACTICES.map(practice => practice.id),
    deliverables: ['Brief de carga y restricciones', 'Mapa de recursos y datos UNKNOWN', 'Pasaporte V2 coherente', 'Dos alternativas y trade-offs', 'Protocolo/retest y conclusión con límites', 'Puente explícito a Tomo 02'],
    rubric: [
      { id: 'model', criterion: 'Modelo funcional, unidades y recursos limitantes', points: 15 },
      { id: 'subsystems', criterion: 'CPU, RAM, GPU, almacenamiento y plataforma correctamente relacionados', points: 25 },
      { id: 'provenance', criterion: 'Pasaporte, Windows/CIM, UNKNOWN y procedencia', points: 20 },
      { id: 'experiment', criterion: 'Diagnóstico diferencial, A/B, seguridad, retest y dispersión', points: 25 },
      { id: 'transfer', criterion: 'Decisión acotada, alternativa y transferencia al Tomo 02', points: 15 },
    ],
  }];
  const module: CurriculumModule = {
    id: TOMO_01_MODULE_ID, code: 'T01', order: 1, title: 'Tomo 01 · Arquitectura de Computadoras y Diagnóstico de Hardware',
    summary: 'Recorrido profesional A–I: desde bits y sistema hasta Windows/CIM, metrología, Pasaporte V2 y transferencia al Tomo 02.',
    tomeId: '01', availability: 'AVAILABLE', unitIds: units.map(unit => unit.id),
    assessmentIds: [TOMO_01_ASSESSMENT_ID], projectId: TOMO_01_PROJECT_ID, competencyIds: allCompetencyIds,
    prerequisiteModuleIds: [], sourceRefs: [{ kind: 'TOME', id: '01', tomoId: '01', label: 'Tomo 01 · edición profesional A–I' }],
  };
  return { module, units, lessons, practices: TOMO01_PRACTICES, assessments, projects };
}

/** Visible learning sequence. Profiles change scaffolding, never evidentiary thresholds. */
export const TOMO01_JOURNEY: Tomo01JourneyStepSpec[] = TOMO_01_MODULES.flatMap(module => {
  const [first, second] = module.lessons;
  const practice = TOMO01_PRACTICES.find(item => item.unitId === TOMO01_UNIT_BY_CODE[module.code]);
  const steps: Tomo01JourneyStepSpec[] = [
    { id: `${module.code}-understand`, stage: 'COMPRENDER', moduleCode: module.code, title: first.title, activityId: tomo01LessonId(first.slug), kind: 'LESSON' },
    { id: `${module.code}-explore`, stage: 'EXPLORAR', moduleCode: module.code, title: second.title, activityId: tomo01LessonId(second.slug), kind: 'LESSON' },
  ];
  if (practice) steps.push({ id: `${module.code}-practice`, stage: practice.methodStage === 'PRACTICAR' ? 'PRACTICAR' : practice.methodStage as Tomo01JourneyStepSpec['stage'], moduleCode: module.code, title: practice.title, activityId: practice.id, kind: 'LAB' });
  if (module.code === 'I') {
    steps.push(
      { id: 'I-evaluate', stage: 'EVALUAR', moduleCode: 'I', title: 'Evaluación integral A–I', activityId: 'tomo-01', kind: 'EXAM' },
      { id: 'I-master', stage: 'DOMINAR', moduleCode: 'I', title: 'Capstone integral y Pasaporte', activityId: TOMO_01_PROJECT_ID, kind: 'PROJECT' },
      { id: 'I-progress', stage: 'PROGRESAR', moduleCode: 'I', title: 'Transferencia al Tomo 02 · Windows', activityId: 'transition:tomo-02', kind: 'TRANSITION' },
    );
  }
  return steps;
});
