import React, { useMemo, useState } from 'react';
import { Activity, ArrowRight, Award, BookOpen, Boxes, CheckCircle2, Compass, Cpu, FileSearch, FlaskConical, Gauge, GraduationCap, HelpCircle, Layers3, MonitorCog, Play, ShieldCheck, Sparkles, Wrench, Zap } from 'lucide-react';
import { getTomo01CompletedCount, isChapter01Complete, isChapter02Complete, isChapter03Complete, isChapter04Complete, isChapter05Complete, isChapter06Complete, isChapter07Complete, isTomo01ExamPassed } from '../../utils/tomo01Progress';
import { EvoCaseRepository } from '../evoLabCore/services/caseRepository';
import { VOLUMES_COLLECTION } from '../../data/collections';
import { EVO_MASTER_TOOLS_CATALOG, EvoToolDefinition } from '../../data/evoToolsData';
import { UserHardwarePassport } from '../../types';
import { useEvoOperating } from '../../evoLab/EvoOperatingContext';
import { useOptionalEvoLearning } from '../../education/EvoLearningContext';
import { EvoDialog, EvoEyebrow, EvoProgress, EvoSectionHeader, EvoStatusPill } from '../system/EvoPrimitives';
import { EvoTomeKeyArt } from '../system/EvoTomeKeyArt';
import heroSilicon from '../../assets/images/evo_silicon_hero_1789530430709.jpg';

export interface EvoHomeExperienceProps {
  onNavigateAprender: () => void;
  onOpenLearning?: () => void;
  onNavigatePracticar: () => void;
  onNavigateAnalizar: () => void;
  onNavigateHerramientas: () => void;
  onNavigateComoUsar: () => void;
  onNavigatePlanes: () => void;
  onNavigateEntrar: () => void;
  onOpenIntroPresentation?: () => void;
  onOpenLevel0Intro?: () => void;
  onOpenCaseResolver?: () => void;
  onOpenTomo?: (tomoNumber: string) => void;
  onNavigateBootLab?: () => void;
  onNavigateWindowsMatrixLab?: (scenario?: string) => void;
  onNavigateLabCore?: () => void;
  onNavigateHotSwapLab?: (panel?: 'sandbox' | 'hardware' | 'software' | 'telemetry' | 'matrix' | 'all') => void;
  onOpenDigitalTwin?: () => void;
  onExecuteTool?: (tool: EvoToolDefinition) => void;
  passport?: UserHardwarePassport | null;
}

const METHOD_STEPS = [
  ['01', 'OBSERVAR', 'Identificá el síntoma sin dar por cierta una causa.'],
  ['02', 'ENTENDER', 'Reconocé dependencias, buses y variables involucradas.'],
  ['03', 'HIPOTETIZAR', 'Formulá una causa falsable y una señal esperada.'],
  ['04', 'INTERVENIR', 'Cambiá una sola variable de forma reversible.'],
  ['05', 'MEDIR', 'Registrá instrumento, unidad y procedencia.'],
  ['06', 'COMPARAR', 'Contrastá contra una línea de base equivalente.'],
  ['07', 'COMPROBAR', 'Aceptá o refutá la hipótesis con la evidencia.'],
  ['08', 'DOCUMENTAR', 'Guardá condiciones, resultado y límites.'],
  ['09', 'TRANSFERIR', 'Aplicá el criterio a un escenario nuevo.'],
];

export const EvoHomeExperience: React.FC<EvoHomeExperienceProps> = (props) => {
  const { onNavigateAprender, onOpenLearning, onNavigatePracticar, onNavigateAnalizar, onNavigateHerramientas, onNavigateComoUsar, onNavigatePlanes, onNavigateEntrar, onOpenIntroPresentation, onOpenLevel0Intro, onOpenCaseResolver, onOpenTomo, onNavigateBootLab, onNavigateWindowsMatrixLab, onNavigateLabCore, onNavigateHotSwapLab, onOpenDigitalTwin, onExecuteTool, passport } = props;
  const [methodOpen, setMethodOpen] = useState(false);
  const operating = useEvoOperating();
  const learning = useOptionalEvoLearning();
  const academyPassed = Boolean(learning?.tomo01Progress.tomo02Unlocked);

  const mission = useMemo(() => {
    const checks = [isChapter01Complete, isChapter02Complete, isChapter03Complete, isChapter04Complete, isChapter05Complete, isChapter06Complete, isChapter07Complete];
    const chapters = checks.map((check, index) => ({ id: String(index + 1).padStart(2, '0'), done: check() }));
    const completed = getTomo01CompletedCount();
    const examPassed = isTomo01ExamPassed();
    let bootLabDone = false;
    let lastLocation: { tomoNumber?: string; chapterTitle?: string } | null = null;
    let localPassport: UserHardwarePassport | null = passport || null;
    let cases: ReturnType<typeof EvoCaseRepository.getAllCases> = [];
    try {
      bootLabDone = localStorage.getItem('evo_boot_lab_completed') === 'true';
      lastLocation = JSON.parse(localStorage.getItem('evo_tutor_last_location_v1') || 'null');
      if (!localPassport) localPassport = JSON.parse(localStorage.getItem('evo_user_hardware_passport') || 'null');
      cases = EvoCaseRepository.getAllCases();
    } catch { /* El estado parcial sigue siendo válido y explícito. */ }
    const nextChapter = chapters.find(chapter => !chapter.done);
    const hasPassport = Boolean(localPassport && (localPassport.cpuModel || (localPassport as UserHardwarePassport & { cpu?: string }).cpu));
    const hasProgress = completed > 0 || examPassed || bootLabDone || hasPassport || cases.some(item => item.isClosed);
    return { completed, examPassed, academyPassed, bootLabDone, hasPassport, localPassport, hasProgress, resolvedCases: cases.filter(item => item.isClosed).length, totalCases: cases.length, lastLocation, nextLabel: academyPassed ? 'Academy V2 validada en simulación · Tomo 02 habilitado' : examPassed ? 'Examen V2 aprobado · completá los gates de Academy' : nextChapter ? `Capítulo ${nextChapter.id} de 07 · ${nextChapter.id === '01' ? 'El silicio y los componentes de tu PC' : 'Continuar recorrido de hardware'}` : 'Examen final de comprobación pendiente' };
  }, [passport, academyPassed]);

  const continueMission = () => mission.examPassed && !mission.academyPassed && onOpenLearning ? onOpenLearning() : onOpenTomo ? onOpenTomo(mission.academyPassed ? '02' : mission.lastLocation?.tomoNumber || '01') : onNavigateAprender();
  const fieldTools = useMemo(() => ['diag-autodetect-pc', 'diag-bottleneck-calc', 'med-frametime-analyzer', 'diag-bsod-decoder'].map(id => EVO_MASTER_TOOLS_CATALOG.find(tool => tool.id === id)).filter((tool): tool is EvoToolDefinition => Boolean(tool)), []);
  const labs = [
    { id: '01', name: 'Hot-Swap de hardware', tag: 'TOMO 01 · SIMULACIÓN', description: 'Intercambiá componentes y observá el efecto sobre el escenario.', icon: Cpu, action: () => onNavigateHotSwapLab ? onNavigateHotSwapLab('hardware') : onNavigatePracticar() },
    { id: '02', name: 'Windows Matrix', tag: 'TOMO 02 · BANCO NT', description: 'Aislá procesos, servicios y escenarios de kernel.', icon: MonitorCog, action: () => onNavigateWindowsMatrixLab ? onNavigateWindowsMatrixLab() : onNavigatePracticar() },
    { id: '03', name: 'Boot Lab', tag: 'TOMO 08 · SECUENCIA POST', description: 'Seguí el arranque y localizá en qué etapa se interrumpe.', icon: Zap, action: () => onNavigateBootLab ? onNavigateBootLab() : onNavigatePracticar() },
    { id: '04', name: 'Lab Core', tag: 'MULTITOMO · CASOS', description: `${mission.resolvedCases} casos cerrados en tu repositorio local.`, icon: Boxes, action: () => onNavigateLabCore ? onNavigateLabCore() : onNavigatePracticar() },
    { id: '05', name: 'Digital Twin', tag: 'HARDWARE · MODELO', description: 'Explorá topología, buses y dependencias de la placa.', icon: Layers3, action: () => onOpenDigitalTwin ? onOpenDigitalTwin() : onNavigatePracticar() },
  ];
  const intents = [
    { title: 'Aprender un fundamento', text: 'Tomos con lectura gradual, estaciones y evaluación.', label: 'Abrir biblioteca', icon: BookOpen, action: onNavigateAprender, tone: 'yellow' },
    { title: 'Probar una hipótesis', text: 'Bancos reversibles con escenario y variables visibles.', label: 'Ir a laboratorios', icon: FlaskConical, action: onNavigatePracticar, tone: 'blue' },
    { title: 'Analizar un síntoma', text: 'Construí un expediente antes de cambiar tu sistema.', label: 'Analizar mi PC', icon: Activity, action: onNavigateAnalizar, tone: 'violet' },
    { title: 'Usar un instrumento', text: 'Herramientas independientes con alcance declarado.', label: 'Ver herramientas', icon: Wrench, action: onNavigateHerramientas, tone: 'green' },
  ];

  return (
    <div className="evo-campus-home">
      <section className="evo-campus-hero" aria-labelledby="campus-hero-title">
        <div className="evo-campus-hero__copy">
          <div className="flex flex-wrap items-center gap-2"><EvoEyebrow>Mundo EVO · Centro de operaciones</EvoEyebrow><EvoStatusPill tone={operating.mode === 'REAL' ? 'success' : 'warning'} dot>{operating.mode === 'REAL' ? 'CONTEXTO FÍSICO' : 'ESCENARIO SIMULADO'}</EvoStatusPill></div>
          <h1 id="campus-hero-title">¿Qué querés<br /><span>comprobar hoy?</span></h1>
          <p>Tu campus conecta teoría, banco e instrumental. Elegí una tarea; el contexto de máquina y tus evidencias te acompañan.</p>
          <div className="evo-campus-hero__actions">
            <button type="button" className="evo-button evo-button--yellow" onClick={continueMission}>{mission.hasProgress ? 'CONTINUAR MISIÓN' : 'INICIAR EN TOMO 01'}<ArrowRight /></button>
            <button type="button" className="evo-button evo-button--secondary" onClick={() => setMethodOpen(true)}><Compass />MÉTODO EVO · 9 PASOS</button>
          </div>
          <div className="evo-campus-hero__links">
            {onOpenLearning && <button type="button" onClick={onOpenLearning}><GraduationCap />Explorar rutas y ciclo integrado<ArrowRight /></button>}
            {onOpenIntroPresentation && <button type="button" onClick={onOpenIntroPresentation}><Play />Ver presentación</button>}
          </div>
        </div>
        <div className="evo-campus-hero__context">
          <img src={heroSilicon} alt="Vista técnica de silicio y pistas del banco EVO" />
          <div className="evo-campus-hero__context-shade" />
          <div className="evo-campus-hero__context-head"><span><i />CONTEXTO OPERATIVO</span><strong>{operating.mode}</strong></div>
          <div className="evo-campus-hero__context-body">
            <span>MÁQUINA ACTIVA</span><h2>{operating.activeMachine.alias || 'Estación sin alias'}</h2>
            <dl><div><dt>Escenario</dt><dd>{operating.scenario.scenarioId}</dd></div><div><dt>Semilla</dt><dd>{operating.scenario.seed}</dd></div><div><dt>Lecturas físicas</dt><dd>{operating.mode === 'REAL' ? 'Agente emparejado' : 'No disponibles'}</dd></div></dl>
            <p><ShieldCheck />{operating.mode === 'SIMULATED' ? 'Modelo determinista para aprender. No equivale a sensores de tu PC.' : 'Las métricas dependen de la validez de cada muestra del agente.'}</p>
          </div>
        </div>
      </section>

      <section className="evo-campus-mission" aria-labelledby="mission-title">
        <div className="evo-campus-mission__main"><EvoEyebrow tone={mission.hasProgress ? 'green' : 'yellow'}>{mission.hasProgress ? 'Recorrido en curso' : 'Tu primera misión'}</EvoEyebrow><h2 id="mission-title">TOMO 01 — CONOCÉ TU PC</h2><p>{mission.nextLabel}</p><small>{mission.hasProgress ? `${mission.completed} de 7 capítulos registrados · Examen ${mission.examPassed ? 'aprobado' : 'pendiente'}` : 'Empezá por la arquitectura básica y llegá a tu primera comprobación guiada.'}</small></div>
        <div className="evo-campus-mission__progress"><EvoProgress value={mission.completed} max={7} label="LECTURA CLÁSICA TOMO 01" tone="yellow" showValue={false} /><div><span>{mission.completed}/7 capítulos</span><strong>{Math.round(mission.completed / 7 * 100)}%</strong></div></div>
        <button type="button" className="evo-button evo-button--yellow" onClick={continueMission}>{mission.hasProgress ? 'CONTINUAR' : 'INICIAR MISIÓN'}<ArrowRight /></button>
      </section>

      <section className="evo-campus-section" aria-labelledby="campus-intents-title">
        <EvoSectionHeader id="campus-intents-title" eyebrow="Elegí por intención" title="Cuatro maneras de trabajar" description="No hace falta saber el nombre de un módulo: empezá por lo que querés lograr." />
        <div className="evo-campus-intents">{intents.map(item => { const Icon = item.icon; return <button type="button" key={item.title} onClick={item.action} className={`evo-campus-intent evo-campus-intent--${item.tone}`}><span className="evo-campus-intent__icon"><Icon /></span><h3>{item.title}</h3><p>{item.text}</p><span className="evo-campus-intent__action">{item.label}<ArrowRight /></span></button>; })}</div>
      </section>

      <section className="evo-campus-section" aria-labelledby="campus-tomes-title">
        <EvoSectionHeader id="campus-tomes-title" eyebrow={`${VOLUMES_COLLECTION.length} territorios técnicos`} title="Seguí explorando la colección" description="Del hardware al software, cada tomo conecta fundamentos con una estación de comprobación." aside={<button type="button" className="evo-button evo-button--ghost evo-button--small" onClick={onNavigateAprender}>Ver los 12 tomos<ArrowRight /></button>} />
        <div className="evo-campus-tomes">{[
          ['01', 'CONOCÉ TU PC', 'Hardware & arquitectura'], ['02', 'LA BIBLIA NEGRA DE WINDOWS', 'Kernel & diagnóstico NT'], ['07', 'RENDIMIENTO', 'Metrología & frame pacing'],
        ].map(([number, title, subtitle]) => <button type="button" key={number} onClick={() => onOpenTomo ? onOpenTomo(number) : onNavigateAprender()}><EvoTomeKeyArt tomeNumber={number} title={title} subtitle={subtitle} /></button>)}</div>
      </section>

      <section className="evo-campus-section" aria-labelledby="campus-labs-title">
        <EvoSectionHeader id="campus-labs-title" eyebrow="Bancos disponibles" title="Pasá del modelo a la observación" description="Las etiquetas describen la experiencia; la procedencia de cada valor se consulta en su estación." aside={<button type="button" className="evo-button evo-button--ghost evo-button--small" onClick={onNavigatePracticar}>Catálogo completo<ArrowRight /></button>} />
        <div className="evo-campus-labs">{labs.map(lab => { const Icon = lab.icon; return <article key={lab.id} className="evo-campus-lab"><div className="evo-campus-lab__head"><span>{lab.tag}</span><Icon /></div><h3>{lab.name}</h3><p>{lab.description}</p><button type="button" onClick={lab.action} className="evo-button evo-button--secondary evo-button--small">Abrir estación<ArrowRight /></button></article>; })}</div>
      </section>

      <section className="evo-campus-section evo-campus-bottom-grid">
        <div>
          <EvoSectionHeader eyebrow="Instrumental frecuente" title="Herramientas de campo" aside={<button type="button" className="evo-button evo-button--ghost evo-button--small" onClick={onNavigateHerramientas}>Ver todas<ArrowRight /></button>} />
          <div className="evo-campus-tools">{fieldTools.map(tool => <button type="button" key={tool.id} onClick={() => onExecuteTool ? onExecuteTool(tool) : onNavigateHerramientas()}><span><Gauge />{tool.category}</span><strong>{tool.name}</strong><small>{tool.whatItDoes}</small><span className="evo-campus-tools__open">Abrir herramienta<ArrowRight /></span></button>)}</div>
        </div>
        <aside className="evo-campus-passport" aria-labelledby="passport-card-title">
          <div className="flex items-center justify-between gap-3"><EvoEyebrow tone="blue">Mi EVO · Pasaporte</EvoEyebrow><Award /></div>
          <h2 id="passport-card-title">{mission.hasPassport ? 'Hardware vinculado' : 'Todavía sin PC vinculada'}</h2>
          <p>{mission.hasPassport ? String(mission.localPassport?.cpuModel || 'Inventario registrado en tu pasaporte') : 'La autodetección requiere Windows y EVO Local Agent. También podés cargar un reporte con procedencia declarada.'}</p>
          <ul><li><CheckCircle2 />Capítulos Tomo 01<strong>{mission.completed}/7</strong></li><li><CheckCircle2 />Examen V2 · comprensión<strong>{mission.examPassed ? 'Aprobado ≥80%' : 'Pendiente'}</strong></li><li><CheckCircle2 />Academy V2<strong>{mission.academyPassed ? 'SIMULATION_VALIDATED' : 'Gates pendientes'}</strong></li><li><CheckCircle2 />Boot Lab<strong>{mission.bootLabDone ? 'Registrado' : 'Pendiente'}</strong></li></ul>
          <div className="grid gap-2"><button type="button" className="evo-button evo-button--yellow" onClick={onNavigateEntrar}>Abrir Mi EVO<ArrowRight /></button><button type="button" className="evo-button evo-button--secondary" onClick={onNavigateAnalizar}><FileSearch />Analizar mi PC</button></div>
        </aside>
      </section>

      <nav className="evo-campus-utilities" aria-label="Orientación y acceso">
        <span><Sparkles />¿Primera vez en EVO?</span>
        {onOpenLevel0Intro && <button type="button" onClick={onOpenLevel0Intro}><Compass />Nivel 0 · Empezar desde cero</button>}
        <button type="button" onClick={onNavigateComoUsar}><HelpCircle />Cómo usar la plataforma</button>
        {onOpenCaseResolver && <button type="button" onClick={onOpenCaseResolver}><FileSearch />Resolver un caso guiado</button>}
        <button type="button" onClick={onNavigatePlanes}><Award />Planes y accesos</button>
      </nav>

      <EvoDialog open={methodOpen} onClose={() => setMethodOpen(false)} eyebrow="Metodología científica EVO" title="El método EVO · 9 pasos" description="Una secuencia para convertir una sospecha en una conclusión defendible." size="lg" footer={<button type="button" className="evo-button evo-button--yellow" onClick={() => setMethodOpen(false)}>Entendido<CheckCircle2 /></button>}>
        <div className="grid gap-2 sm:grid-cols-3">{METHOD_STEPS.map(([number, title, text]) => <div key={number} className="rounded-xl border border-white/10 bg-black/20 p-4"><span className="font-mono-tech text-[10px] text-amber-300">{number}</span><h3 className="mt-1 text-xs font-bold text-white">{title}</h3><p className="mt-2 text-xs leading-relaxed text-zinc-400">{text}</p></div>)}</div>
      </EvoDialog>
    </div>
  );
};
