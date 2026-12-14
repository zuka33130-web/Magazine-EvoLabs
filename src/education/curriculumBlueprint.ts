import { CANONICAL_LABS, CANONICAL_TOMES } from '../data/evoCatalog';
import { EVO_TOMES_PEDAGOGY } from '../data/evoLearningPaths';
import { TOME_DETAILED_CURRICULUM } from '../data/tomeDetailedCurriculum';
import { TOMO_01_CHAPTERS } from '../data/tomo01Chapters';
import { TOMO_02_MODULES } from '../data/tomo02Data';
import { TOMO_03_MODULES } from '../data/tomo03Data';
import { TOMO_04_MODULES } from '../data/tomo04Data';
import { TOMO_05_CHAPTERS } from '../data/tomo05Data';
import { TOMO_06_CHAPTERS } from '../data/tomo06Data';
import { TOMO_07_CHAPTERS } from '../data/tomo07Data';
import { TOMO_08_MODULES } from '../data/tomo08Data';
import { TOMO_09_CHAPTERS } from '../data/tomo09Data';
import { TOMO_10_CHAPTERS } from '../data/tomo10Data';
import { TOMO_11_CHAPTERS } from '../data/tomo11Data';
import { TOMO_12_CHAPTERS } from '../data/tomo12Data';
import { ALL_EXAM_BANKS } from '../components/exam/data';
import { buildTomo01CurriculumSlice, TOMO01_COMPETENCIES, TOMO_01_PROJECT_ID } from './tomo01/tomo01Pack';
import { surfaceIdForLab } from '../evoLab/capabilities';
import {
  EVO_EDUCATION_SCHEMA_VERSION,
  type CompetencyDomain,
  type CurriculumAssessment,
  type CurriculumCompetency,
  type CurriculumLesson,
  type CurriculumModule,
  type CurriculumPractice,
  type CurriculumProject,
  type CurriculumSourceRef,
  type CurriculumSpecialization,
  type CurriculumStage,
  type CurriculumUnit,
  type EvoCurriculum,
  type IntegratedLearningCycle,
} from './contracts';

type RawChapter = Record<string, any>;
const CHAPTERS_BY_TOME: Record<string, RawChapter[]> = {
  '01': TOMO_01_CHAPTERS as unknown as RawChapter[],
  '02': TOMO_02_MODULES as unknown as RawChapter[],
  '03': TOMO_03_MODULES as unknown as RawChapter[],
  '04': TOMO_04_MODULES as unknown as RawChapter[],
  '05': TOMO_05_CHAPTERS as unknown as RawChapter[],
  '06': TOMO_06_CHAPTERS as unknown as RawChapter[],
  '07': TOMO_07_CHAPTERS as unknown as RawChapter[],
  '08': TOMO_08_MODULES as unknown as RawChapter[],
  '09': TOMO_09_CHAPTERS as unknown as RawChapter[],
  '10': TOMO_10_CHAPTERS as unknown as RawChapter[],
  '11': TOMO_11_CHAPTERS as unknown as RawChapter[],
  '12': TOMO_12_CHAPTERS as unknown as RawChapter[],
};

const PREREQUISITES: Record<string, string[]> = {
  '01': [], '02': ['01'], '03': ['01', '08'], '04': ['03'],
  '05': ['01'], '06': ['05'], '07': ['01', '02'], '08': ['01'],
  '09': [], '10': ['09'], '11': ['01'], '12': ['09'],
};

const mastery = (domain: CompetencyDomain) => ({
  minimumComprehensionScorePct: 75,
  requiredPracticeCount: 1,
  requiresDiagnosticEvidence: ['REPAIR', 'PERFORMANCE', 'WINDOWS', 'NETWORKS', 'SECURITY', 'ELECTRONICS'].includes(domain),
  requiresVerifiedProject: true,
  physicalValidationRequired: false,
});

export const EVO_COMPETENCIES: CurriculumCompetency[] = [
  { id: 'comp-method-evidence', title: 'Método experimental y procedencia', domain: 'METHOD', availability: 'AVAILABLE', description: 'Controlar una variable, conservar contexto y distinguir simulación, cálculo y observación física.', prerequisiteCompetencyIds: [], criteria: { ...mastery('METHOD'), requiredPracticeCount: 3, requiresDiagnosticEvidence: true } },
  { id: 'comp-hardware-topology', title: 'Arquitectura y topología de PC', domain: 'HARDWARE', availability: 'AVAILABLE', description: 'Explicar CPU, IMC, RAM, buses, almacenamiento, GPU y alimentación como sistema.', prerequisiteCompetencyIds: [], criteria: mastery('HARDWARE') },
  { id: 'comp-memory-latency', title: 'Cálculo y límites de latencia de memoria', domain: 'HARDWARE', availability: 'AVAILABLE', description: 'Calcular tCL teórico desde MT/s y CL sin confundirlo con latencia total ni cuello de botella.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: mastery('HARDWARE') },
  { id: 'comp-assembly-compatibility', title: 'Diseño, compatibilidad y upgrades', domain: 'HARDWARE', availability: 'AVAILABLE', description: 'Diseñar configuraciones con incertidumbre explícita, compatibilidad física/eléctrica y verificación posterior.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: mastery('HARDWARE') },
  { id: 'comp-thermal-causal-diagnosis', title: 'Diagnóstico causal de límites térmicos', domain: 'HARDWARE', availability: 'AVAILABLE', description: 'Contrastar baseline, carga, refrigeración y throttling; intervenir y repetir sin afirmar causalidad física desde un modelo.', prerequisiteCompetencyIds: ['comp-hardware-topology', 'comp-method-evidence'], criteria: { ...mastery('HARDWARE'), requiredPracticeCount: 2, requiresDiagnosticEvidence: true } },
  { id: 'comp-windows-architecture', title: 'Arquitectura de Windows y kernel NT', domain: 'WINDOWS', availability: 'AVAILABLE', description: 'Interpretar procesos, hilos, memoria, drivers, servicios y frontera usuario/kernel.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: mastery('WINDOWS') },
  { id: 'comp-windows-safe-operations', title: 'Operación reversible de Windows', domain: 'WINDOWS', availability: 'AVAILABLE', description: 'Auditar y ejecutar operaciones allowlisted con snapshot, journal, rollback y verificación.', prerequisiteCompetencyIds: ['comp-windows-architecture'], criteria: { ...mastery('WINDOWS'), requiresDiagnosticEvidence: true } },
  { id: 'comp-boot-diagnosis', title: 'Secuencia de arranque y diagnóstico POST', domain: 'REPAIR', availability: 'AVAILABLE', description: 'Aislar fallos entre standby, firmware, POST, bootloader y hand-off al SO.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: mastery('REPAIR') },
  { id: 'comp-atx-repair', title: 'Diagnóstico instrumental y reparación de PC', domain: 'REPAIR', availability: 'AVAILABLE', description: 'Formular hipótesis y descartar alimentación, placa, memoria y silicio con protocolo seguro.', prerequisiteCompetencyIds: ['comp-boot-diagnosis'], criteria: mastery('REPAIR') },
  { id: 'comp-notebook-repair', title: 'Reparación y alimentación de notebooks', domain: 'REPAIR', availability: 'AVAILABLE', description: 'Diagnosticar desmontaje, DC jack, carga, batería, eDP y límites térmicos portátiles.', prerequisiteCompetencyIds: ['comp-atx-repair'], criteria: mastery('REPAIR') },
  { id: 'comp-network-fundamentals', title: 'Redes TCP/IP y servicios de infraestructura', domain: 'NETWORKS', availability: 'AVAILABLE', description: 'Explicar enlace, IP, rutas, ARP, DNS, DHCP, TCP/UDP y conectividad.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: mastery('NETWORKS') },
  { id: 'comp-packet-diagnosis', title: 'Análisis y diagnóstico de tráfico', domain: 'NETWORKS', availability: 'AVAILABLE', description: 'Interpretar capturas, latencia, pérdida, bufferbloat y estados de transporte sin alarmismo.', prerequisiteCompetencyIds: ['comp-network-fundamentals'], criteria: mastery('NETWORKS') },
  { id: 'comp-defensive-security', title: 'Seguridad defensiva y hardening', domain: 'SECURITY', availability: 'AVAILABLE', description: 'Reducir superficie, analizar indicadores y documentar mitigaciones con autorización.', prerequisiteCompetencyIds: ['comp-network-fundamentals'], criteria: mastery('SECURITY') },
  { id: 'comp-ethical-offensive-lab', title: 'Hacking ético en entorno autorizado', domain: 'SECURITY', availability: 'PLANNED', description: 'Aplicar reconocimiento y validación ofensiva sólo en objetivos propios/aislados con reglas de engagement.', prerequisiteCompetencyIds: ['comp-defensive-security', 'comp-programming-logic'], criteria: mastery('SECURITY') },
  { id: 'comp-frametime-metrology', title: 'Metrología de frametimes y rendimiento', domain: 'PERFORMANCE', availability: 'AVAILABLE', description: 'Medir distribuciones, percentiles, pacing y latencia con comparabilidad A/B.', prerequisiteCompetencyIds: ['comp-method-evidence'], criteria: mastery('PERFORMANCE') },
  { id: 'comp-programming-logic', title: 'Lógica algorítmica y programación', domain: 'PROGRAMMING', availability: 'AVAILABLE', description: 'Descomponer problemas en algoritmos deterministas, tipados, probados y auditables.', prerequisiteCompetencyIds: [], criteria: { ...mastery('PROGRAMMING'), requiresDiagnosticEvidence: false } },
  { id: 'comp-software-automation', title: 'Automatización e ingeniería de software', domain: 'PROGRAMMING', availability: 'AVAILABLE', description: 'Construir herramientas con TypeScript/Python, JSON, APIs, Git y pruebas.', prerequisiteCompetencyIds: ['comp-programming-logic'], criteria: { ...mastery('PROGRAMMING'), requiresDiagnosticEvidence: false } },
  { id: 'comp-reverse-engineering', title: 'Ingeniería inversa desde fundamentos', domain: 'PROGRAMMING', availability: 'PLANNED', description: 'Pasar de representación binaria e ISA a análisis estático/dinámico controlado y documentado.', prerequisiteCompetencyIds: ['comp-software-automation', 'comp-windows-architecture'], criteria: mastery('PROGRAMMING') },
  { id: 'comp-ai-systems', title: 'Sistemas de IA, prompts y RAG', domain: 'AI', availability: 'AVAILABLE', description: 'Diseñar y evaluar instrucciones, recuperación, límites y trazabilidad de sistemas con LLM.', prerequisiteCompetencyIds: ['comp-programming-logic'], criteria: { ...mastery('AI'), requiresDiagnosticEvidence: false } },
  { id: 'comp-vision-agents', title: 'Visión artificial y agentes herramentales', domain: 'AI', availability: 'PLANNED', description: 'Integrar percepción, datasets, métricas, herramientas y evaluación de agentes con presupuestos y guardas.', prerequisiteCompetencyIds: ['comp-ai-systems', 'comp-software-automation'], criteria: mastery('AI') },
  { id: 'comp-applied-electronics', title: 'Electrónica aplicada y medición segura', domain: 'ELECTRONICS', availability: 'AVAILABLE', description: 'Analizar Ley de Ohm, potencia, semiconductores, Buck/VRM y mediciones de banco.', prerequisiteCompetencyIds: ['comp-hardware-topology'], criteria: mastery('ELECTRONICS') },
  { id: 'comp-game-engine', title: 'Arquitectura de motores y simulación', domain: 'GAME_ENGINE', availability: 'AVAILABLE', description: 'Diseñar game loop, vectores, físicas, render y un proyecto jugable verificable.', prerequisiteCompetencyIds: ['comp-software-automation'], criteria: { ...mastery('GAME_ENGINE'), requiresDiagnosticEvidence: false } },
  { id: 'comp-virtualization', title: 'Ingeniería de virtualización', domain: 'VIRTUALIZATION', availability: 'PLANNED', description: 'Diseñar hipervisores, hardware virtual, snapshots, redes aisladas y recuperación reproducible.', prerequisiteCompetencyIds: ['comp-windows-architecture', 'comp-network-fundamentals'], criteria: mastery('VIRTUALIZATION') },
  { id: 'comp-technology-research', title: 'Investigación tecnológica reproducible', domain: 'RESEARCH', availability: 'PLANNED', description: 'Formular preguntas, revisar fuentes, controlar sesgos, publicar datos y separar evidencia de hipótesis.', prerequisiteCompetencyIds: ['comp-method-evidence'], criteria: mastery('RESEARCH') },
];

const TOME_COMPETENCIES: Record<string, string[]> = {
  '01': ['comp-hardware-topology', 'comp-assembly-compatibility'],
  '02': ['comp-windows-architecture', 'comp-windows-safe-operations'],
  '03': ['comp-atx-repair', 'comp-thermal-causal-diagnosis'],
  '04': ['comp-notebook-repair'],
  '05': ['comp-network-fundamentals', 'comp-packet-diagnosis'],
  '06': ['comp-defensive-security'],
  '07': ['comp-frametime-metrology', 'comp-thermal-causal-diagnosis'],
  '08': ['comp-boot-diagnosis'],
  '09': ['comp-programming-logic', 'comp-software-automation'],
  '10': ['comp-ai-systems'],
  '11': ['comp-applied-electronics', 'comp-thermal-causal-diagnosis'],
  '12': ['comp-game-engine'],
};

function parseMinutes(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}
function chapterNumber(chapter: RawChapter, index: number): string {
  return String(chapter.chapterNumber || chapter.number || chapter.moduleNumber || index + 1).replace(/^M/, '').padStart(2, '0');
}
function chapterRef(tomoId: string, chapter: RawChapter, unitId: string): CurriculumSourceRef {
  return { kind: 'CHAPTER', id: unitId, tomoId, chapterId: String(chapter.id || chapter.number || chapter.moduleNumber), label: `Tomo ${tomoId} · ${chapter.title}` };
}
function practiceCompetencies(tomoId: string, labId: string, title: string): string[] {
  const text = `${labId} ${title}`.toLowerCase();
  // Word boundaries matter: /ram/ also matches "frametime" and "frame".
  if (tomoId === '07' && /^07[a-f]-/.test(labId)) return ['comp-frametime-metrology', 'comp-method-evidence'];
  if (/\b(?:latency|ram|memory)\b/.test(text)) return ['comp-memory-latency', 'comp-method-evidence'];
  if (/thermal|twin|stress|estabilidad|cooling|temperatura/.test(text)) return ['comp-thermal-causal-diagnosis', 'comp-method-evidence'];
  if (/bottleneck/.test(text)) return [tomoId === '07' ? 'comp-frametime-metrology' : 'comp-hardware-topology', 'comp-method-evidence'];
  if (/builder|upgrade|pcb/.test(text)) return ['comp-assembly-compatibility'];
  return [TOME_COMPETENCIES[tomoId][0], 'comp-method-evidence'];
}

function lessonsForChapter(tomoId: string, chapter: RawChapter, unitId: string, index: number, competencyIds: string[], sourceRefs: CurriculumSourceRef[]): CurriculumLesson[] {
  const number = chapterNumber(chapter, index);
  if (chapter.capa1Explicacion) {
    const layers = [
      { key: 'understand', stage: 'COMPRENDER' as const, title: `Comprender · ${chapter.title}`, text: chapter.capa1Explicacion, objective: chapter.subtitle || 'Construir el modelo conceptual.' },
      { key: 'explore', stage: 'EXPLORAR' as const, title: `Explorar mecanismo · ${chapter.title}`, text: chapter.capa2DetalleTecnico, objective: 'Explicar el mecanismo técnico y sus límites.' },
      { key: 'apply', stage: 'APLICAR' as const, title: `Aplicar · ${chapter.title}`, text: chapter.capa3PracticaMedicion, objective: chapter.decisionRule || 'Aplicar el concepto con una regla de decisión explícita.' },
    ];
    return layers.map((layer, order) => ({
      id: `${unitId}:lesson:${layer.key}`, unitId, order: order + 1, methodStage: layer.stage,
      title: layer.title, objective: layer.objective, availability: 'AVAILABLE', delivery: 'EMBEDDED',
      content: {
        explanation: String(layer.text || 'Contenido editorial pendiente de revisión.'),
        technicalDetail: order === 0 ? String(chapter.capa2DetalleTecnico || '') || null : null,
        application: chapter.microformatos?.comprobalo || chapter.miniDesafio?.prompt || null,
        decisionRule: chapter.decisionRule || null,
        keyTakeaways: Array.isArray(chapter.topicsCovered) ? chapter.topicsCovered.map(String) : [],
      },
      competencyIds, sourceRefs,
    }));
  }
  const explanation = tomoId === '01'
    ? `${chapter.aprende || chapter.subtitle} Práctica del capítulo: ${chapter.hace || 'estación guiada'}. Resultado esperado: ${chapter.desbloquea || 'evidencia declarada en el lector'}.`
    : String(chapter.summary || chapter.subtitle || 'Abrir el módulo fuente para estudiar su contenido completo.');
  return [{
    id: `${unitId}:lesson:reader`, unitId, order: 1, methodStage: 'COMPRENDER',
    title: `Comprender · ${chapter.title}`, objective: chapter.subtitle || explanation,
    availability: 'AVAILABLE', delivery: 'SOURCE_READER',
    content: {
      explanation,
      technicalDetail: Array.isArray(chapter.keyTakeaways) ? chapter.keyTakeaways.join(' · ') : null,
      application: chapter.bancoTool || chapter.workshopVerification?.measurement || chapter.practicalCommand || null,
      decisionRule: chapter.decisionRule || chapter.decisionTree?.question || null,
      keyTakeaways: (chapter.keyTakeaways || chapter.keySignals || chapter.topicsCovered || []).map(String),
    },
    competencyIds, sourceRefs,
  }];
}

function buildCanonicalModules() {
  const modules: CurriculumModule[] = [];
  const units: CurriculumUnit[] = [];
  const lessons: CurriculumLesson[] = [];
  const practices: CurriculumPractice[] = [];
  const assessments: CurriculumAssessment[] = [];
  const projects: CurriculumProject[] = [];

  for (const tome of CANONICAL_TOMES) {
    if (tome.id === '01') continue; // Tomo 01 is supplied by its versioned A–I editorial pack.
    const moduleId = `module:tomo-${tome.id}`;
    const chapters = CHAPTERS_BY_TOME[tome.id];
    const moduleCompetencies = TOME_COMPETENCIES[tome.id];
    const labs = CANONICAL_LABS.filter(lab => lab.tomo === tome.id && lab.status === 'DISPONIBLE' && lab.kind !== 'CAMPUS');
    const unitIds: string[] = [];
    chapters.forEach((chapter, index) => {
      const number = chapterNumber(chapter, index);
      const unitId = `unit:tomo-${tome.id}:${number}`;
      const refs = [chapterRef(tome.id, chapter, unitId)];
      let competencyIds = [...moduleCompetencies];
      if (tome.id === '01' && number === '02') competencyIds = ['comp-memory-latency', 'comp-hardware-topology'];
      if (tome.id === '01' && number === '04') competencyIds = ['comp-thermal-causal-diagnosis', 'comp-method-evidence'];
      if (tome.id === '01' && number === '07') competencyIds = ['comp-method-evidence', 'comp-memory-latency', 'comp-thermal-causal-diagnosis'];
      const generatedLessons = lessonsForChapter(tome.id, chapter, unitId, index, competencyIds, refs);
      lessons.push(...generatedLessons);
      const isLast = index === chapters.length - 1;
      const unitPractices: CurriculumPractice[] = [];
      if (isLast) {
        for (const lab of labs) {
          const surfaceId = surfaceIdForLab(lab);
          if (!surfaceId) continue;
          unitPractices.push({
            id: `practice:lab:${lab.id}`, unitId, methodStage: lab.kind === 'CASO' ? 'DIAGNOSTICAR' : 'EXPERIMENTAR',
            title: lab.title, brief: lab.experiment || lab.description, availability: 'AVAILABLE', adapter: 'EXTERNAL_SURFACE',
            labId: lab.id, toolIds: [], surfaceId, competencyIds: practiceCompetencies(tome.id, lab.id, lab.title),
            evidenceCriteria: lab.evidence ? [lab.evidence] : ['Conservar el artefacto o resultado generado por la superficie; una visita no acredita práctica.'],
            sourceRefs: [{ kind: 'LAB', id: lab.id, tomoId: tome.id, label: lab.title }, { kind: 'SURFACE', id: surfaceId, label: surfaceId }],
          });
        }
      }
      const assessmentId = `assessment:tomo-${tome.id}`;
      const projectId = tome.id === '01' ? 'project:hardware-causal-design' : `project:tomo-${tome.id}`;
      const unitAssessments: CurriculumAssessment[] = isLast ? [{
        id: assessmentId, unitId, methodStage: 'DOMINAR', title: `Evaluación de comprensión · Tomo ${tome.id}`,
        availability: 'AVAILABLE', examBankId: `tomo-${tome.id}`, passingScorePercent: ALL_EXAM_BANKS[`tomo-${tome.id}`].passingScorePercent, competencyIds: moduleCompetencies,
        scope: 'COMPREHENSION_ONLY', sourceRefs: [{ kind: 'EXAM', id: `tomo-${tome.id}`, tomoId: tome.id, label: `Banco Tomo ${tome.id}` }],
      }] : [];
      const detailed = TOME_DETAILED_CURRICULUM[tome.id];
      const unitProjects: CurriculumProject[] = isLast && tome.id !== '01' ? [{
        id: projectId, unitId, specializationIds: [], methodStage: 'DISEÑAR',
        title: `Proyecto integrador · ${tome.title}`,
        brief: EVO_TOMES_PEDAGOGY[tome.id]?.expectedOutcome || detailed.finalResult,
        availability: 'AVAILABLE', verification: 'EXPERT_REVIEW_REQUIRED', competencyIds: moduleCompetencies,
        requiredEvidenceIds: [],
        deliverables: ['Problema y contexto acotados', 'Hipótesis o arquitectura propuesta', 'Evidencias con procedencia y límites', 'Resultado, verificación y próximos pasos'],
        rubric: [
          { id: 'scope', criterion: 'Problema, alcance y autorización explícitos', points: 20 },
          { id: 'method', criterion: 'Método, variables y decisiones justificadas', points: 20 },
          { id: 'evidence', criterion: 'Artefactos trazables y UNKNOWN tratados sin invención', points: 20 },
          { id: 'verification', criterion: 'Verificación o pruebas reproducibles', points: 20 },
          { id: 'limits', criterion: 'Limitaciones y diferencia simulación/realidad', points: 20 },
        ],
      }] : [];
      units.push({
        id: unitId, moduleId, sourceChapterId: String(chapter.id || number), order: index + 1,
        title: `${number} · ${chapter.title}`, subtitle: chapter.subtitle || chapter.categoryTag || '',
        estimatedMinutes: parseMinutes(chapter.readTime), availability: 'AVAILABLE',
        lessonIds: generatedLessons.map(item => item.id), practiceIds: unitPractices.map(item => item.id),
        assessmentIds: unitAssessments.map(item => item.id), projectIds: unitProjects.map(item => item.id),
        competencyIds, sourceRefs: refs,
      });
      practices.push(...unitPractices);
      assessments.push(...unitAssessments);
      projects.push(...unitProjects);
      unitIds.push(unitId);
    });
    modules.push({
      id: moduleId, title: `Tomo ${tome.id} · ${tome.title}`, summary: tome.description, tomeId: tome.id,
      availability: 'AVAILABLE', unitIds, assessmentIds: [`assessment:tomo-${tome.id}`],
      projectId: tome.id === '01' ? 'project:hardware-causal-design' : `project:tomo-${tome.id}`,
      competencyIds: [...new Set([...moduleCompetencies, ...(tome.id === '01' ? ['comp-memory-latency', 'comp-thermal-causal-diagnosis', 'comp-method-evidence'] : [])])],
      prerequisiteModuleIds: PREREQUISITES[tome.id].map(id => `module:tomo-${id}`),
      sourceRefs: [{ kind: 'TOME', id: tome.id, tomoId: tome.id, label: tome.title }],
    });
  }
  return { modules, units, lessons, practices, assessments, projects };
}

const canonical = buildCanonicalModules();
const tomo01Slice = buildTomo01CurriculumSlice();
canonical.modules.unshift(tomo01Slice.module);
canonical.units.unshift(...tomo01Slice.units);
canonical.lessons.unshift(...tomo01Slice.lessons);
canonical.practices.unshift(...tomo01Slice.practices);
canonical.assessments.unshift(...tomo01Slice.assessments);
canonical.projects.unshift(...tomo01Slice.projects);
EVO_COMPETENCIES.push(...TOMO01_COMPETENCIES);
EVO_COMPETENCIES.find(item => item.id === 'comp-hardware-topology')!.prerequisiteCompetencyIds = ['comp-t01-representation'];
EVO_COMPETENCIES.find(item => item.id === 'comp-method-evidence')!.prerequisiteCompetencyIds = ['comp-t01-representation'];

// Curated embedded lessons for the first complete vertical cycle. They cite their source and model limits.
const memoryUnit = 'unit:tomo-01:C';
const thermalUnit = 'unit:tomo-01:H';
const integrationUnit = 'unit:tomo-01:H';
canonical.lessons.push(
  {
    id: 'lesson:hardware-memory-latency', unitId: memoryUnit, order: 2, methodStage: 'COMPRENDER',
    title: 'Del dato comercial al tiempo: MT/s, CL y tCL', objective: 'Calcular latencia CAS teórica y declarar qué queda fuera del cálculo.',
    availability: 'AVAILABLE', delivery: 'EMBEDDED',
    content: {
      explanation: 'MT/s expresa transferencias por segundo; CL expresa ciclos de espera CAS. Para comparar ambos en tiempo se usa tCL teórico (ns) = CL × 2000 / MT/s. DDR5-6000 CL30 produce 10 ns de tCL teórico.',
      technicalDetail: 'tCL no incluye tRCD, tRP, tRAS, colas, controlador, topología ni cachés. Sin canales explícitos, el ancho PHY también es UNKNOWN. SPD, XMP/EXPO y frecuencia configurada son datos distintos.',
      application: 'Compará DDR4-3200 CL16 con DDR5-6000 CL30 y explicá por qué un tCL menor no garantiza por sí solo más FPS.',
      decisionRule: 'Usá el cálculo para formular una hipótesis; para diagnosticar rendimiento medí el sistema completo bajo una carga controlada.',
      keyTakeaways: ['MT/s no es MHz de reloj base', 'CL son ciclos', 'UNKNOWN nunca se reemplaza por cero', 'Cálculo DERIVED ≠ medición física'],
    },
    competencyIds: ['comp-memory-latency', 'comp-method-evidence'],
    sourceRefs: [{ kind: 'CHAPTER', id: memoryUnit, tomoId: '01', chapterId: '02', label: 'Tomo 01 · Cómo trabajan juntos' }, { kind: 'TOOL', id: 'med-latency-calc', label: 'Calculadora de latencia' }],
  },
  {
    id: 'lesson:hardware-thermal-causality', unitId: thermalUnit, order: 2, methodStage: 'EXPLORAR',
    title: 'Del síntoma térmico a una hipótesis causal', objective: 'Diseñar una comparación controlada antes de atribuir throttling a refrigeración.',
    availability: 'AVAILABLE', delivery: 'EMBEDDED',
    content: {
      explanation: 'Temperatura alta, reloj reducido y pérdida de rendimiento pueden coexistir sin que una captura instantánea pruebe la causa. Primero se registra un baseline, luego se cambia una sola variable y se repite la misma carga, semilla y duración.',
      technicalDetail: 'El gemelo EVO integra masas térmicas y una capacidad de disipación declarada. Sus temperaturas, relojes y eventos son SIMULATED: sirven para aprender causalidad y consistencia del modelo, no para medir tu habitación ni certificar un cooler físico.',
      application: 'En un clon aislado compararás refrigeración nominal ↔ refrigeración degradada, formularás diagnóstico y restaurarás el escenario.',
      decisionRule: 'Si faltan TDP, capacidad del cooler o una serie válida, el resultado es UNKNOWN o INCONCLUSO; nunca se completa con un valor de catálogo.',
      keyTakeaways: ['Baseline antes de intervenir', 'Una variable controlada', 'Misma semilla y duración', 'Restaurar y volver a comprobar'],
    },
    competencyIds: ['comp-thermal-causal-diagnosis', 'comp-method-evidence'],
    sourceRefs: [{ kind: 'CHAPTER', id: thermalUnit, tomoId: '01', chapterId: '04', label: 'Tomo 01 · Encontrá el límite' }, { kind: 'SURFACE', id: 'digital-twin', label: 'EVO Unified Digital Twin' }],
  },
);
for (const unit of canonical.units) {
  if (unit.id === memoryUnit) unit.lessonIds.push('lesson:hardware-memory-latency');
  if (unit.id === thermalUnit) unit.lessonIds.push('lesson:hardware-thermal-causality');
}

canonical.practices.push(
  {
    id: 'practice:ram-latency-ab', unitId: memoryUnit, methodStage: 'APLICAR', title: 'A/B algebraico: ¿más MT/s siempre implica menor tCL?',
    brief: 'Calculá dos configuraciones, seleccioná la de menor tCL teórico y justificá por qué el resultado no diagnostica el sistema completo.',
    availability: 'AVAILABLE', adapter: 'RAM_LATENCY', operation: 'RAM_AB', labId: 'lab-hardware-latency', toolIds: ['med-latency-calc'], surfaceId: 'tool-latency',
    competencyIds: ['comp-memory-latency', 'comp-method-evidence'],
    evidenceCriteria: ['Dos entradas válidas calculadas con calculateRamLatency', 'Comparación correcta', 'Límite epistémico explícito'],
    sourceRefs: [{ kind: 'LAB', id: 'lab-hardware-latency', label: 'HotSwap · Hardware' }],
  },
  {
    id: 'practice:twin-capture-causal', unitId: thermalUnit, methodStage: 'EXPERIMENTAR', title: 'Capturar baseline y perturbación en un clon',
    brief: 'Creá un clon de la PC virtual de referencia, ejecutá baseline y perturbación de refrigeración con igual seed, carga y duración.',
    availability: 'AVAILABLE', adapter: 'DIGITAL_TWIN_CAUSAL', operation: 'CAPTURE_CAUSAL', labId: 'lab-digital-twin', toolIds: [], surfaceId: 'digital-twin',
    competencyIds: ['comp-method-evidence', 'comp-thermal-causal-diagnosis'],
    evidenceCriteria: ['MachineKind CLONE y snapshot de origen', 'Mismas condiciones salvo COOLING_DEGRADED', 'Muestras SIMULATED válidas y experimento persistido'],
    sourceRefs: [{ kind: 'LAB', id: 'lab-digital-twin', label: 'Gemelo digital' }],
  },
  {
    id: 'practice:twin-diagnose-causal', unitId: thermalUnit, methodStage: 'DIAGNOSTICAR', title: 'Diagnosticar la perturbación sin adivinar',
    brief: 'Interpretá deltas de temperatura/reloj/estado y seleccioná la causa compatible con la variable que cambió.',
    availability: 'AVAILABLE', adapter: 'DIGITAL_TWIN_CAUSAL', operation: 'DIAGNOSE_CAUSAL', labId: 'lab-digital-twin', toolIds: [], surfaceId: 'digital-twin',
    competencyIds: ['comp-thermal-causal-diagnosis', 'comp-method-evidence'],
    evidenceCriteria: ['Experimento previo válido', 'Diagnóstico compatible con evidencia', 'Alcance SIMULATED declarado'],
    sourceRefs: [{ kind: 'LAB', id: 'lab-digital-twin', label: 'Gemelo digital' }],
  },
  {
    id: 'practice:twin-verify-restoration', unitId: thermalUnit, methodStage: 'RESOLVER', title: 'Restaurar y repetir la condición control',
    brief: 'Retirá la falla virtual, reiniciá el reloj determinista y verificá que la condición control se reproduce sin afectar la máquina origen.',
    availability: 'AVAILABLE', adapter: 'DIGITAL_TWIN_CAUSAL', operation: 'VERIFY_RESTORATION', labId: 'lab-digital-twin', toolIds: [], surfaceId: 'digital-twin',
    competencyIds: ['comp-thermal-causal-diagnosis', 'comp-method-evidence'],
    evidenceCriteria: ['Fallo virtual retirado', 'Mismo clon/seed/duración', 'Control reproducido dentro de tolerancia y origen intacto'],
    sourceRefs: [{ kind: 'LAB', id: 'lab-digital-twin', label: 'Gemelo digital' }],
  },
);
canonical.units.find(unit => unit.id === memoryUnit)!.practiceIds.push('practice:ram-latency-ab');
canonical.units.find(unit => unit.id === thermalUnit)!.practiceIds.push('practice:twin-capture-causal', 'practice:twin-diagnose-causal', 'practice:twin-verify-restoration');

canonical.assessments.push({
  id: 'assessment:hardware-causal-integrative', unitId: integrationUnit, methodStage: 'DOMINAR',
  title: 'Evaluación integradora · memoria, evidencia y causalidad', availability: 'AVAILABLE',
  examBankId: 'vertical-hw-causal', passingScorePercent: 75,
  competencyIds: ['comp-memory-latency', 'comp-thermal-causal-diagnosis', 'comp-method-evidence'], scope: 'COMPREHENSION_ONLY',
  sourceRefs: [{ kind: 'EXAM', id: 'vertical-hw-causal', label: 'Banco integrador Hardware' }],
});
canonical.units.find(unit => unit.id === integrationUnit)!.assessmentIds.push('assessment:hardware-causal-integrative');
canonical.modules.find(module => module.id === 'module:tomo-01')!.assessmentIds.push('assessment:hardware-causal-integrative');

const verticalSpecializations = ['spec-hardware-engineering', 'spec-diagnostics-maintenance', 'spec-performance-bottlenecks', 'spec-pc-notebook-repair', 'spec-technology-research'];
canonical.projects.push({
  id: 'project:hardware-causal-design', unitId: integrationUnit, specializationIds: verticalSpecializations, methodStage: 'DISEÑAR',
  title: 'Proyecto · diseñar una intervención térmica verificable',
  brief: 'A partir del experimento SIMULATED y del cálculo de memoria, diseñá una intervención de una variable, su retest y los límites de transferencia a una PC física.',
  availability: 'AVAILABLE', verification: 'DETERMINISTIC_RUBRIC',
  competencyIds: ['comp-memory-latency', 'comp-thermal-causal-diagnosis', 'comp-method-evidence'],
  requiredEvidenceIds: ['practice:ram-latency-ab', 'practice:twin-capture-causal', 'practice:twin-diagnose-causal', 'practice:twin-verify-restoration'],
  deliverables: ['Vínculo al experimento y clon', 'Diagnóstico causal acotado', 'Diseño de intervención y retest', 'Justificación técnica y límites físicos'],
  rubric: [
    { id: 'evidence', criterion: 'Vincula evidencias válidas del mismo clon/experimento', points: 25 },
    { id: 'diagnosis', criterion: 'Distingue límite térmico de memoria/PSU sin evidencia', points: 25 },
    { id: 'design', criterion: 'Propone restaurar disipación y repetir control A/B', points: 25 },
    { id: 'limits', criterion: 'Justifica el diseño y no presenta el modelo como medición física', points: 25 },
  ],
});
canonical.units.find(unit => unit.id === integrationUnit)!.projectIds.unshift('project:hardware-causal-design');

interface PlannedModuleSpec { id: string; title: string; summary: string; competencyIds: string[]; prerequisites: string[]; units: Array<[string, string]>; }
const plannedSpecs: PlannedModuleSpec[] = [
  { id: 'module:reverse-engineering', title: 'Ingeniería inversa · de bytes a comportamiento', summary: 'Extensión planificada; reutiliza programación y Windows antes de abrir análisis binario.', competencyIds: ['comp-reverse-engineering'], prerequisites: ['module:tomo-09', 'module:tomo-02'], units: [['Representación binaria y memoria', 'Endianness, registros, stack y formato ejecutable'], ['ISA y desensamblado controlado', 'Instrucciones, calling conventions y CFG'], ['Análisis dinámico aislado', 'Trazas, depuración, diferencias e informe reproducible']] },
  { id: 'module:ethical-hacking-lab', title: 'Hacking ético · laboratorio autorizado', summary: 'Extensión planificada con objetivos propios/CTF; no habilita escaneo contra terceros.', competencyIds: ['comp-ethical-offensive-lab'], prerequisites: ['module:tomo-06', 'module:tomo-09'], units: [['Reglas de engagement y alcance', 'Autorización, evidencia y seguridad del laboratorio'], ['Reconocimiento y superficie', 'Metodología sobre targets locales deliberadamente vulnerables'], ['Validación, mitigación y reporte', 'Prueba mínima, remediación y retest']] },
  { id: 'module:vision-agents', title: 'Visión artificial y agentes', summary: 'Extensión planificada sobre programación e IA; sin simulador de visión activo todavía.', competencyIds: ['comp-vision-agents'], prerequisites: ['module:tomo-10'], units: [['Imagen, datasets y métricas', 'Pipeline de percepción, sesgo y evaluación'], ['Agentes con herramientas', 'Estado, planificación, presupuesto y permisos'], ['Proyecto percepción → acción', 'Trazas, fallos, evaluación y límites']] },
  { id: 'module:virtualization', title: 'Virtualización e infraestructura aislada', summary: 'Extensión planificada; el gemelo de hardware EVO no se presenta como hipervisor.', competencyIds: ['comp-virtualization'], prerequisites: ['module:tomo-02', 'module:tomo-05'], units: [['Hipervisores y hardware virtual', 'CPU, memoria, dispositivos y aislamiento'], ['Redes, discos y snapshots', 'Topologías de laboratorio y recuperación'], ['Diseño de un entorno reproducible', 'Plantillas, pruebas y destrucción segura']] },
  { id: 'module:technology-research', title: 'Investigación tecnológica y publicación', summary: 'Extensión planificada para convertir experimentos en investigación revisable.', competencyIds: ['comp-technology-research'], prerequisites: ['module:tomo-01', 'module:tomo-07'], units: [['Pregunta y revisión de fuentes', 'Hipótesis falsable, estado del arte y conflictos de interés'], ['Protocolo y análisis', 'Preregistro, incertidumbre, réplicas y datos negativos'], ['Paper técnico y replicación', 'Paquete reproducible, limitaciones y revisión por pares']] },
];
for (const spec of plannedSpecs) {
  const unitIds: string[] = [];
  const projectId = `project:${spec.id.replace('module:', '')}`;
  spec.units.forEach(([title, subtitle], index) => {
    const unitId = `${spec.id}:unit:${index + 1}`;
    const lessonId = `${unitId}:lesson:planned`;
    const isLast = index === spec.units.length - 1;
    canonical.lessons.push({ id: lessonId, unitId, order: 1, methodStage: 'COMPRENDER', title, objective: subtitle, availability: 'PLANNED', delivery: 'PLANNED', content: null, competencyIds: spec.competencyIds, sourceRefs: [] });
    if (isLast) canonical.projects.push({ id: projectId, unitId, specializationIds: [], methodStage: 'DISEÑAR', title: `Proyecto · ${spec.title}`, brief: spec.summary, availability: 'PLANNED', verification: 'PLANNED', competencyIds: spec.competencyIds, requiredEvidenceIds: [], deliverables: [], rubric: [] });
    canonical.units.push({ id: unitId, moduleId: spec.id, sourceChapterId: null, order: index + 1, title: `${String(index + 1).padStart(2, '0')} · ${title}`, subtitle, estimatedMinutes: null, availability: 'PLANNED', lessonIds: [lessonId], practiceIds: [], assessmentIds: [], projectIds: isLast ? [projectId] : [], competencyIds: spec.competencyIds, sourceRefs: [] });
    unitIds.push(unitId);
  });
  canonical.modules.push({ id: spec.id, title: spec.title, summary: spec.summary, tomeId: null, availability: 'PLANNED', unitIds, assessmentIds: [], projectId, competencyIds: spec.competencyIds, prerequisiteModuleIds: spec.prerequisites, sourceRefs: [] });
}

interface SpecializationSpec {
  id: string; title: string; shortTitle: string; description: string; audience: string; color: string;
  groups: Array<{ title: CurriculumStage['title']; objective: string; modules: string[] }>;
  capstone?: string;
}
const specializationSpecs: SpecializationSpec[] = [
  { id: 'spec-hardware-engineering', title: 'Hardware Engineering', shortTitle: 'Hardware', description: 'Del silicio y la topología al diseño y validación de sistemas completos.', audience: 'Desde cero hasta ingeniería de hardware de PC.', color: '#EAB308', groups: [{ title: 'FUNDAMENTOS', objective: 'Comprender la máquina y la evidencia.', modules: ['module:tomo-01'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Dominar electrónica y conversión de potencia.', modules: ['module:tomo-11'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Diseñar y validar límites de sistema.', modules: ['module:tomo-07'] }] },
  { id: 'spec-pc-notebook-repair', title: 'Reparación de PC y Notebooks', shortTitle: 'Reparación', description: 'Diagnóstico instrumental, reparación de escritorio y portátiles.', audience: 'Futuros técnicos y talleres.', color: '#10B981', groups: [{ title: 'FUNDAMENTOS', objective: 'Hardware y arranque seguros.', modules: ['module:tomo-01', 'module:tomo-08'] }, { title: 'APLICACIÓN Y DIAGNÓSTICO', objective: 'Banco de escritorio.', modules: ['module:tomo-03'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Micromecánica, potencia portátil y electrónica.', modules: ['module:tomo-04', 'module:tomo-11'] }] },
  { id: 'spec-diagnostics-maintenance', title: 'Diagnóstico y Mantenimiento', shortTitle: 'Diagnóstico', description: 'Método deductivo, continuidad operativa y verificación sin cambiar piezas al azar.', audience: 'Soporte técnico y diagnóstico avanzado.', color: '#F59E0B', groups: [{ title: 'FUNDAMENTOS', objective: 'Máquina y secuencia de arranque.', modules: ['module:tomo-01', 'module:tomo-08'] }, { title: 'APLICACIÓN Y DIAGNÓSTICO', objective: 'Casos de hardware y Windows.', modules: ['module:tomo-03', 'module:tomo-02'] }] },
  { id: 'spec-assembly-upgrades', title: 'Armado, Compatibilidad y Upgrades', shortTitle: 'Armado & Upgrades', description: 'Diseño de PCs compatibles, upgrades justificados y retest.', audience: 'Armadores, entusiastas y asesores técnicos.', color: '#38BDF8', groups: [{ title: 'FUNDAMENTOS', objective: 'Componentes y compatibilidad UNKNOWN-safe.', modules: ['module:tomo-01'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Potencia, disipación y electrónica.', modules: ['module:tomo-11'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Balance y validación de carga.', modules: ['module:tomo-07'] }] },
  { id: 'spec-optimization', title: 'Optimización de Sistemas', shortTitle: 'Optimización', description: 'Intervenciones reversibles medidas antes y después, sin placebos.', audience: 'Técnicos y power users.', color: '#A855F7', groups: [{ title: 'FUNDAMENTOS', objective: 'Hardware y método experimental.', modules: ['module:tomo-01'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Windows, servicios y scheduler.', modules: ['module:tomo-02'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Metrología A/B de rendimiento.', modules: ['module:tomo-07'] }] },
  { id: 'spec-performance-bottlenecks', title: 'Rendimiento y Cuellos de Botella', shortTitle: 'Rendimiento', description: 'Frametimes, percentiles, saturación, térmica y causalidad.', audience: 'Analistas de rendimiento y gaming.', color: '#EC4899', groups: [{ title: 'FUNDAMENTOS', objective: 'Topología y límites físicos.', modules: ['module:tomo-01'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Kernel y latencias del sistema.', modules: ['module:tomo-02'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Banco metrológico de rendimiento.', modules: ['module:tomo-07'] }] },
  { id: 'spec-operating-systems', title: 'Sistemas Operativos', shortTitle: 'Sistemas Operativos', description: 'Arranque, kernel NT, memoria, procesos, almacenamiento y operación segura.', audience: 'Administradores y futuros ingenieros de sistemas.', color: '#06B6D4', groups: [{ title: 'FUNDAMENTOS', objective: 'Hardware, firmware y boot.', modules: ['module:tomo-01', 'module:tomo-08'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Windows NT en profundidad.', modules: ['module:tomo-02'] }, { title: 'APLICACIÓN Y DIAGNÓSTICO', objective: 'Redes del sistema y diagnóstico.', modules: ['module:tomo-05'] }] },
  { id: 'spec-networks', title: 'Redes e Infraestructura', shortTitle: 'Redes', description: 'Desde tramas y TCP/IP hasta diagnóstico de paquetes y servicios.', audience: 'Desde cero a infraestructura.', color: '#14B8A6', groups: [{ title: 'FUNDAMENTOS', objective: 'Host y lógica de protocolos.', modules: ['module:tomo-01', 'module:tomo-09'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Redes y análisis de tráfico.', modules: ['module:tomo-05'] }, { title: 'APLICACIÓN Y DIAGNÓSTICO', objective: 'Servicios y seguridad de red.', modules: ['module:tomo-02', 'module:tomo-06'] }] },
  { id: 'spec-programming', title: 'Programación desde Cero', shortTitle: 'Programación', description: 'Pensamiento computacional, TypeScript, Python, APIs y motores.', audience: 'Sin experiencia previa.', color: '#22C55E', groups: [{ title: 'FUNDAMENTOS', objective: 'Lógica y primera automatización.', modules: ['module:tomo-09'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Arquitectura de motores y proyecto completo.', modules: ['module:tomo-12'] }] },
  { id: 'spec-reverse-engineering', title: 'Ingeniería Inversa desde Cero', shortTitle: 'Ing. Inversa', description: 'Fundamentos de hardware/código antes de análisis binario estático y dinámico.', audience: 'Ruta progresiva; bloque avanzado planificado.', color: '#F97316', groups: [{ title: 'FUNDAMENTOS', objective: 'Programación y representación de máquina.', modules: ['module:tomo-09', 'module:tomo-01'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Windows, memoria y seguridad.', modules: ['module:tomo-02', 'module:tomo-06'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Análisis binario controlado (planificado).', modules: ['module:reverse-engineering'] }] },
  { id: 'spec-ethical-hacking', title: 'Hacking Ético desde Cero', shortTitle: 'Hacking Ético', description: 'Redes, programación y defensa antes de práctica ofensiva autorizada.', audience: 'Ruta desde fundamentos con laboratorio aislado.', color: '#EF4444', groups: [{ title: 'FUNDAMENTOS', objective: 'Programación y redes.', modules: ['module:tomo-09', 'module:tomo-05'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Sistemas y defensa.', modules: ['module:tomo-02', 'module:tomo-06'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Laboratorio ofensivo autorizado (planificado).', modules: ['module:ethical-hacking-lab'] }] },
  { id: 'spec-artificial-intelligence', title: 'Inteligencia Artificial Aplicada', shortTitle: 'IA', description: 'De lógica y código a prompts, RAG y evaluación de sistemas de IA.', audience: 'Desarrolladores y técnicos.', color: '#8B5CF6', groups: [{ title: 'FUNDAMENTOS', objective: 'Programación auditable.', modules: ['module:tomo-09'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Sistemas LLM y RAG.', modules: ['module:tomo-10'] }] },
  { id: 'spec-vision-agents', title: 'Visión Artificial y Agentes', shortTitle: 'Visión & Agentes', description: 'Percepción, datasets, herramientas, evaluación y control de agentes.', audience: 'Ruta avanzada con módulo específico planificado.', color: '#D946EF', groups: [{ title: 'FUNDAMENTOS', objective: 'Programación y sistemas de IA.', modules: ['module:tomo-09', 'module:tomo-10'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Visión y agencia herramental (planificado).', modules: ['module:vision-agents'] }] },
  { id: 'spec-applied-electronics', title: 'Electrónica Aplicada', shortTitle: 'Electrónica', description: 'Electricidad, semiconductores, instrumentos, VRM y reparación de placa.', audience: 'Desde fundamentos a diagnóstico de componentes.', color: '#FBBF24', groups: [{ title: 'FUNDAMENTOS', objective: 'Hardware y electricidad.', modules: ['module:tomo-01', 'module:tomo-11'] }, { title: 'APLICACIÓN Y DIAGNÓSTICO', objective: 'Banco ATX y notebook.', modules: ['module:tomo-03', 'module:tomo-04'] }] },
  { id: 'spec-virtualization', title: 'Virtualización y Laboratorios Aislados', shortTitle: 'Virtualización', description: 'Diseño de entornos virtuales, snapshots, redes y recuperación.', audience: 'Sysadmins y seguridad; módulo específico planificado.', color: '#60A5FA', groups: [{ title: 'FUNDAMENTOS', objective: 'Hardware, SO y redes.', modules: ['module:tomo-01', 'module:tomo-02', 'module:tomo-05'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Infraestructura virtual reproducible (planificado).', modules: ['module:virtualization'] }] },
  { id: 'spec-technology-research', title: 'Investigación Tecnológica', shortTitle: 'Investigación', description: 'De una pregunta técnica a evidencia reproducible y publicación.', audience: 'Técnicos, docentes e investigadores.', color: '#94A3B8', groups: [{ title: 'FUNDAMENTOS', objective: 'Método experimental sobre hardware.', modules: ['module:tomo-01'] }, { title: 'NÚCLEO TÉCNICO', objective: 'Metrología y análisis de sistemas.', modules: ['module:tomo-07', 'module:tomo-02'] }, { title: 'INGENIERÍA Y PROYECTO', objective: 'Investigación y réplica (planificado).', modules: ['module:technology-research'] }] },
];

const stages: CurriculumStage[] = [];
const specializations: CurriculumSpecialization[] = specializationSpecs.map(spec => {
  const stageIds: string[] = [];
  spec.groups.forEach((group, index) => {
    const stageId = `${spec.id}:stage:${index + 1}`;
    stageIds.push(stageId);
    stages.push({ id: stageId, specializationId: spec.id, order: index + 1, title: group.title, objective: group.objective, moduleIds: group.modules, prerequisiteStageIds: index > 0 ? [stageIds[index - 1]] : [] });
  });
  const lastModule = canonical.modules.find(module => module.id === spec.groups[spec.groups.length - 1].modules[0]);
  return { id: spec.id, title: spec.title, shortTitle: spec.shortTitle, description: spec.description, audience: spec.audience, accentColor: spec.color, stageIds, capstoneProjectId: spec.capstone || lastModule?.projectId || 'project:hardware-causal-design' };
});
for (const project of canonical.projects) {
  if (project.specializationIds.length) continue;
  project.specializationIds = project.id === TOMO_01_PROJECT_ID
    ? specializations.filter(spec => spec.stageIds.some(stageId => stages.find(stage => stage.id === stageId)?.moduleIds.includes('module:tomo-01'))).map(spec => spec.id)
    : specializations.filter(spec => spec.capstoneProjectId === project.id).map(spec => spec.id);
}

export const EVO_CURRICULUM: EvoCurriculum = {
  schemaVersion: EVO_EDUCATION_SCHEMA_VERSION,
  version: '2.0.0',
  specializations,
  stages,
  modules: canonical.modules,
  units: canonical.units,
  lessons: canonical.lessons,
  practices: canonical.practices,
  assessments: canonical.assessments,
  projects: canonical.projects,
  competencies: EVO_COMPETENCIES,
};

export const HARDWARE_CAUSAL_CYCLE: IntegratedLearningCycle = {
  id: 'cycle:hardware-causal-engineering',
  title: 'Memoria, límites térmicos e investigación causal',
  description: 'Un mismo expediente atraviesa teoría, cálculo, clon, experimento, diagnóstico, restauración, diseño y evaluación.',
  specializationIds: verticalSpecializations,
  competencyIds: ['comp-memory-latency', 'comp-thermal-causal-diagnosis', 'comp-method-evidence'],
  steps: [
    { id: 'cycle-step-understand', methodStage: 'COMPRENDER', nodeKind: 'LESSON', nodeId: 'lesson:hardware-memory-latency', title: 'Comprender MT/s, CL y límites del cálculo', completionEvidenceActivityId: 'lesson:hardware-memory-latency' },
    { id: 'cycle-step-explore', methodStage: 'EXPLORAR', nodeKind: 'LESSON', nodeId: 'lesson:hardware-thermal-causality', title: 'Explorar causalidad térmica y modelo', completionEvidenceActivityId: 'lesson:hardware-thermal-causality' },
    { id: 'cycle-step-apply', methodStage: 'APLICAR', nodeKind: 'PRACTICE', nodeId: 'practice:ram-latency-ab', title: 'Resolver el A/B algebraico de memoria', completionEvidenceActivityId: 'practice:ram-latency-ab' },
    { id: 'cycle-step-experiment', methodStage: 'EXPERIMENTAR', nodeKind: 'PRACTICE', nodeId: 'practice:twin-capture-causal', title: 'Capturar baseline y perturbación en clon', completionEvidenceActivityId: 'practice:twin-capture-causal' },
    { id: 'cycle-step-diagnose', methodStage: 'DIAGNOSTICAR', nodeKind: 'PRACTICE', nodeId: 'practice:twin-diagnose-causal', title: 'Diagnosticar desde deltas y contexto', completionEvidenceActivityId: 'practice:twin-diagnose-causal' },
    { id: 'cycle-step-resolve', methodStage: 'RESOLVER', nodeKind: 'PRACTICE', nodeId: 'practice:twin-verify-restoration', title: 'Restaurar y reproducir el control', completionEvidenceActivityId: 'practice:twin-verify-restoration' },
    { id: 'cycle-step-design', methodStage: 'DISEÑAR', nodeKind: 'PROJECT', nodeId: 'project:hardware-causal-design', title: 'Diseñar intervención y protocolo de retest', completionEvidenceActivityId: 'project:hardware-causal-design' },
    { id: 'cycle-step-master', methodStage: 'DOMINAR', nodeKind: 'ASSESSMENT', nodeId: 'assessment:hardware-causal-integrative', title: 'Demostrar comprensión integradora', completionEvidenceActivityId: 'vertical-hw-causal' },
  ],
};

export const EVO_INTEGRATED_CYCLES = [HARDWARE_CAUSAL_CYCLE];
