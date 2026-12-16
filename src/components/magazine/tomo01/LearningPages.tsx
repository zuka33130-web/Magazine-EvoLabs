import React, { useMemo, useState } from 'react';
import { Accessibility, ArrowRight, BookOpen, Check, CheckCircle2, Eye, Keyboard, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { TOMO01_ASSETS } from './assets';
import { resolveTomo01PageReference } from './curriculum';
import { TOMO01_PAGES } from './content';
import { EvidenceBadge } from './EditorialPrimitives';
import { TOMO01_LABS } from './labs';
import { TOMO01_COMPETENCIES } from './learning/competencies';
import { TOMO01_CONCEPTS, TOMO01_GLOSSARY_GROUPS, TOMO01_SYMPTOM_ROUTES, searchConcepts } from './learning/concepts';
import { TOMO01_LAB_PEDAGOGY } from './learning/labPedagogy';
import { getLevelProgress } from './learning/progression';
import { TOMO01_MODULES } from './learning/modules';
import { TOMO01_UNITS } from './learning/units';
import { useLearningStore } from './learning/learningStore';
import { TOMO01_DIAGRAM_META, TechnicalDiagram } from './TechnicalDiagrams';
import type { Tomo01PageDefinition } from './types';
import './apparatus.css';

const pad3 = (value: number) => String(value).padStart(3, '0');
const Link: React.FC<{ target: string | number; onSelectPage?: (page: number) => void; children: React.ReactNode; className?: string }> = ({ target, onSelectPage, children, className = '' }) => {
  const page = resolveTomo01PageReference(target)!;
  return <a className={className} href={`#magazine-page-${pad3(page)}`} data-page-target={page} onClick={(event) => { if (onSelectPage) { event.preventDefault(); onSelectPage(page); } }}>{children}</a>;
};

const OrientationHeading: React.FC<{ page: Tomo01PageDefinition }> = ({ page }) => <header className="t01-orientation-heading"><span>{page.eyebrow}</span><h2>{page.title}</h2><p>{page.subtitle}</p></header>;

const entryItems = [
  'Convierto GiB↔MiB y Gb/s↔GB/s escribiendo la fórmula.',
  'Ubico hardware, firmware, driver, Windows y aplicación en orden.',
  'Explico canal, rank, MT/s y CAS sin usar sólo “GHz de RAM”.',
  'Distinguo FPS de ventana, p99, Low1 y click-to-photon.',
  'Diseño A1–B1–B2–A2–A3–B3 con umbral y retorno previos.',
];

export const OrientationPageView: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => {
  const [checks, setChecks] = useState<boolean[]>(Array(entryItems.length).fill(false));
  const [routeSuggested, setRouteSuggested] = useState(false);
  const score = checks.filter(Boolean).length;
  const suggested = score >= 4 ? 'U44' : score >= 2 ? 'U10' : 'U01';
  if (page.orientationId === 'entry') return <div className="t01-orientation t01-orientation-entry"><OrientationHeading page={page} />
    <div className="t01-entry-grid">
      <section className="t01-reading-pact"><span>PACTO EVO</span><h3>Acá un “no sé” es un dato de partida.</h3><ul><li><Check size={13} />No necesito romper mi PC para aprender diagnóstico.</li><li><Check size={13} />Puedo abrir cualquier página; la ruta de preparación me avisa qué conviene repasar.</li><li><Check size={13} />Las pistas y los reintentos no restan vidas ni puntos.</li><li><Check size={13} />Mi bitácora queda en este navegador hasta que yo la exporte.</li><li><Check size={13} />Un logro local no es certificación profesional ni prueba física automática.</li></ul></section>
      <section className="t01-entry-check"><span>CHEQUEO DE ENTRADA · AUTODIAGNÓSTICO, NO EXAMEN</span><h3>Marcá sólo lo que hoy podés explicar con un ejemplo.</h3><div className="no-print">{entryItems.map((item, index) => <label key={item}><input type="checkbox" checked={checks[index]} onChange={() => setChecks((current) => current.map((value, i) => i === index ? !value : value))} /><span>{item}</span></label>)}<button type="button" onClick={() => setRouteSuggested(true)}>Sugerir mi punto de partida <ArrowRight size={14} /></button>{routeSuggested && <p role="status"><strong>Ruta sugerida: {suggested}.</strong> No bloquea ninguna unidad; para demostrar competencias vas a conservar práctica y evidencia.</p>}</div><ol className="print-only">{entryItems.map((item) => <li key={item}>□ Sí, con ejemplo &nbsp; □ Todavía no — {item}</li>)}</ol></section>
    </div>
    <div className="t01-route-cards">
      <Link target="U01" onSelectPage={onSelectPage}><b>RUTA CERO</b><strong>Quiero entender desde la base</strong><span>U01 → U73 · una práctica por unidad · sesiones de 20–30 min.</span></Link>
      <Link target="U10" onSelectPage={onSelectPage}><b>REPASO ACTIVO</b><strong>Ya identifico piezas y unidades</strong><span>Chequeo técnico + desafíos; conservá los criterios de evaluación.</span></Link>
      <Link target="t01-concepts-2" onSelectPage={onSelectPage}><b>RESCATE POR SÍNTOMA</b><strong>Vengo con un problema concreto</strong><span>Síntoma → concepto → preparación → prueba segura. Capturá antes de cambiar.</span></Link>
    </div>
    <footer className="t01-orientation-foot"><EvidenceBadge kind="RECOMENDACIÓN EVO" /><p>Si ya dominás una unidad, resolvé su demostración técnica y transferencia. Saltar lectura no elimina evidencia de competencia.</p></footer>
  </div>;

  if (page.orientationId === 'method') return <div className="t01-orientation t01-orientation-method"><OrientationHeading page={page} />
    <TechnicalDiagram id="system-learning-loop" caption="El ciclo se repite con autonomía creciente: una operación delicada vuelve a modo guiado." />
    <div className="t01-anatomy"><header><span>ANATOMÍA A–M</span><h3>Una misma arquitectura semántica; seis ritmos editoriales.</h3></header><div>{[
      ['A', 'Meta observable'], ['B', 'Prerrequisitos y preparación'], ['C', 'Explicación desde cero'], ['D', 'Ejemplo reconocible'], ['E', 'Foto, SVG o tabla'], ['F', 'Mecanismo y límites'], ['G', 'Demostración modelada'], ['H', 'Práctica guiada'], ['I', 'Check + pistas + feedback'], ['J', 'Transferencia / repaso'], ['K', 'Desafío opcional'], ['L', 'Habilidad + evidencia'], ['M', 'Siguiente conexión'],
    ].map(([letter, text]) => <span key={letter}><b>{letter}</b>{text}</span>)}</div></div>
    <div className="t01-session-cards"><section><b>20–30 MIN</b><h3>Una sesión realista</h3><p>1–2 unidades o una cara de laboratorio. Lectura y práctica se estiman por separado; no prometemos “recorrer hardware en 90 min”.</p></section><section><b>2 · 7 · 21 DÍAS</b><h3>Repaso sin notificaciones externas</h3><p>La bitácora sugiere recuperación espaciada. “Necesita refuerzo” recomienda una acción; nunca borra lo aprendido.</p></section><section><b>3 PISTAS</b><h3>Representar → recordar → primer paso</h3><p>Primero intentás; después pedís ayuda gradual; finalmente comparás con la solución razonada y reintentás con variante.</p></section></div>
  </div>;

  if (page.orientationId === 'safety') return <div className="t01-orientation t01-orientation-safety"><OrientationHeading page={page} />
    <div className="t01-safety-banner"><ShieldAlert size={28} /><div><b>REGLA DE PARADA</b><p>Ante olor, chispa, batería hinchada, calor anormal, error de memoria/WHEA nuevo, pérdida de función o target ambiguo: <strong>detener, preservar evidencia y volver al estado seguro.</strong></p></div></div>
    <div className="t01-safety-grid">
      <section><span>01 · NUNCA ABRIR PARA ESTE CURSO</span><h3>Fuentes PSU y baterías dañadas</h3><p>La PSU conserva energía peligrosa y una batería hinchada es riesgo químico/incendio. Se inspecciona exterior/etiqueta o se escala a servicio.</p></section>
      <section><span>02 · DATOS ANTES QUE CAMBIOS</span><h3>BitLocker, backup y privacidad</h3><p>UEFI/TPM pueden pedir recuperación. Verificá acceso a la clave fuera del expediente; no exportes seriales, dumps, contraseñas ni rutas personales.</p></section>
      <section><span>03 · TARGET EXPLÍCITO</span><h3>DiskSpd: archivo .dat temporal</h3><p><code>%TEMP%\EVO_LABS\diskspd-test.dat</code>, espacio ≥3× y backup. Jamás <code>\\.\PhysicalDriveN</code> ni <code>\\?\Device\Harddisk…</code>.</p></section>
      <section><span>04 · AISLAMIENTO</span><h3>Debloater sólo en VM descartable</h3><p>ISO oficial con hash, snapshot, script leído y batería Update/Defender/Store/red/audio. Nada de <code>irm … | iex</code> ciego ni copia al host.</p></section>
      <section><span>05 · MARGEN DE HARDWARE</span><h3>Cero voltaje manual</h3><p>RAM/CPU se investigan con perfiles soportados y retorno JEDEC/OEM. No se elevan PL/PPT/voltajes para “hacer pasar” una prueba.</p></section>
      <section><span>06 · REVERSIÓN PRACTICADA</span><h3>Volver también se demuestra</h3><p>Exportá estado y prepará retorno antes. Después del ensayo, ejecutá control A y batería funcional; cualquier residual queda abierto.</p></section>
    </div>
    <div className="t01-safety-bottom"><span>Antes de tu primer cambio:</span><Link target="EVO-L05" onSelectPage={onSelectPage}>Practicá checkpoint y retorno en EVO-L05 · P084–085 <ArrowRight size={13} /></Link></div>
  </div>;

  return <div className="t01-orientation t01-orientation-platforms"><OrientationHeading page={page} />
    <div className="t01-platform-table t01-table-wrap is-compact"><table><thead><tr><th>Plataforma</th><th>Ruta válida</th><th>Qué cambia / qué NO se afirma</th></tr></thead><tbody>
      <tr><th>Desktop ATX / ITX</th><td>Mapa físico documentado, slots/lanes, PSU/case, ABBA.</td><td>Apagado y desconexión; revisión exacta. ITX 2 DIMM ≠ ATX 4 DIMM.</td></tr>
      <tr><th>Notebook</th><td>Manual OEM, AC/batería separados, MUX/salida, régimen térmico.</td><td>RAM soldada o un slot → modo documental. No desarmar fuera de manual.</td></tr>
      <tr><th>Mini PC</th><td>SO-DIMM/soldada, límite OEM, flujo específico, sensor disponible.</td><td>No trasplantar umbrales/planes de desktop; UNKNOWN se mantiene.</td></tr>
      <tr><th>iGPU / UMA</th><td>Working set, reserva/reporte WDDM, BW compartido y resolución.</td><td>“VRAM dedicada” reportada no prueba memoria física separada.</td></tr>
      <tr><th>Sin falla / sin acceso admin</th><td>Datasets DS-* y expedientes rotulados ESCENARIO ILUSTRATIVO.</td><td>Aprendés análisis; la bitácora marca <i>provided-case</i>, no ejecución física.</td></tr>
      <tr><th>Windows 10 / 11</th><td>Build/edición registradas; CIM/PowerShell/contadores comunes.</td><td>BitLocker, Modern Standby, VRR y herramientas varían por edición/versión.</td></tr>
    </tbody></table></div>
    <div className="t01-access-grid"><section><Keyboard size={20} /><h3>Teclado y foco</h3><p>←/→ o PageUp/PageDown cambian página fuera de campos. Tab recorre controles; Escape cierra paneles; todos los SVG tienen título y descripción.</p></section><section><Eye size={20} /><h3>Sin depender del color</h3><p>Estado, riesgo y evidencia combinan texto, símbolo y forma. Alto contraste de texto; enlaces y foco visibles.</p></section><section><Accessibility size={20} /><h3>Movimiento y pantalla chica</h3><p>Respeta <code>prefers-reduced-motion</code>. En móvil el A4 se refluida: texto completo, campos de 44 px y diagramas desplazables.</p></section></div>
    <div className="t01-platform-bottom"><BookOpen size={17} /><p><strong>Tiempo honesto:</strong> cada unidad muestra minutos de lectura + práctica. Podés estudiar en pantalla o imprimir el A4 vacío; el PDF público nunca incluye tus datos.</p></div>
  </div>;
};

const STATUS_COMPETENCY = { 'not-started': 'Sin iniciar', 'in-progress': 'En construcción', 'demonstrated-local': 'Demostrada local', 'review-recommended': 'Repaso sugerido' } as const;

export const PassportPageView: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => {
  const { profile } = useLearningStore();
  const levels = getLevelProgress(profile);
  const overview = page.id === 't01-passport-overview';
  const list = overview ? [] : page.passportPart === 1 ? TOMO01_COMPETENCIES.slice(0, 11) : TOMO01_COMPETENCIES.slice(11);
  return <div className={`t01-passport-page ${overview ? 'is-overview' : 'is-printable'}`} data-passport-part={page.passportPart}>
    {overview && <><div className="t01-passport-levels">{[
      ['EXPLORADOR', 'E1 + C01–C05', 'Identifico, registro y trabajo sin dañar.'], ['ANALISTA', 'E1–E3 + C01–C11', 'Instrumento, comparo y analizo frames.'], ['TÉCNICO', 'E1–E6 + C01–C17', 'Diagnostico, investigo y optimizo con retorno.'], ['ESPECIALISTA', 'E1–E7 + C01–C20', 'Investigo, replico, audito y transfiero.'],
    ].map(([level, rule, text]) => <section key={level} className={levels.level === level ? 'is-achieved' : ''}><span>{levels.level === level ? 'NIVEL LOCAL ACTUAL' : 'REGLA ACUMULATIVA'}</span><h3>{level}</h3><b>{rule}</b><p>{text}</p></section>)}</div><div className="t01-passport-diagram"><TechnicalDiagram id="competency-map" /></div><div className="t01-passport-rules"><p><b>Leído ≠ practicado ≠ evaluado ≠ demostrado.</b> Una competencia local exige unidades previas, práctica registrada, check con transferencia y —cuando corresponde— laboratorio con retorno y evaluación de etapa.</p><p><b>Transparencia:</b> cada estado conserva evidencias, nivel de ayuda, fecha de primera demostración y última réplica. Un “repaso sugerido” no borra logros.</p><Link target="t01-passport-print-1" onSelectPage={onSelectPage}>Abrir registro imprimible C01–C20 · P182–183 <ArrowRight size={13} /></Link></div></>}
    <div className="t01-passport-summary"><span>Nivel local: <b>{levels.level}</b></span><span>Competencias: <b>{levels.demonstrated}/20</b></span><span>Evaluaciones: <b>{levels.evaluationsPassed.join(', ') || '—'}</b></span><span>Revisión perfil: <b>r{profile.revision}</b></span></div>
    <div className="t01-competency-register">{list.map((item) => { const record = profile.competencies[item.id]; return <article key={item.id} data-competency-id={item.id} className={`is-${record?.status || 'not-started'}`}>
      <header><b>{item.id}</b><div><h3>{item.title}</h3><span>{item.level} · previo: {item.prerequisiteCompetencies.join(', ') || 'ninguno'}</span></div><strong>{record ? STATUS_COMPETENCY[record.status] : 'Sin iniciar'}</strong></header>
      <p>{item.description}</p><div className="t01-competency-evidence"><span><b>Demostración:</b> {item.practicalActivity}</span><span><b>Criterios:</b> {item.approvalCriteria.join(' · ')}</span><span><b>Evidencia:</b> {item.evidence.join(' · ')}</span></div>
      <footer><span>Ayuda: {record?.supportLevel || '—'} · refs: {record?.evidenceIds.length || 0} · réplica: {record?.lastReplicaAt ? new Date(record.lastReplicaAt).toLocaleDateString('es-AR') : '—'}</span><span>{record?.demonstratedAt ? `Local: ${new Date(record.demonstratedAt).toLocaleDateString('es-AR')}` : 'Fecha: ____ / ____ / ______'}</span></footer>
    </article>; })}</div>
    {!overview && page.passportPart === 2 && <div className="t01-review-calendar"><h3>CALENDARIO DE REPASO Y RÉPLICAS</h3><div>{Array.from({ length: 5 }, (_, index) => <span key={index}><b>{index + 1}</b>ID/unidad: __________ · +2d: ______ · +7d: ______ · +21d: ______ · S2: ______</span>)}</div><p>Disparadores: cambio de build/driver/BIOS/hardware/ambiente; réplica discordante; retorno incompleto; nuevo formato de instrumento.</p></div>}
    <footer className="t01-passport-legal"><ShieldCheck size={12} />{overview ? <>Seguimiento completo en <b>Mi ruta</b>; versión imprimible P182–183. </> : null}Los estados y fechas salen de tu bitácora local. Completar casillas no acredita formación externa ni verifica físicamente el hardware.</footer>
  </div>;
};

export const LabIndexPageView: React.FC<{ onSelectPage?: (page: number) => void }> = ({ onSelectPage }) => {
  const labs = Object.values(TOMO01_LABS).sort((a, b) => a.page - b.page);
  return <div className="t01-pedagogical-lab-index"><div className="t01-lab-modality-legend"><span><b>GUIADO · 10</b> acción + propósito + salida + retorno</span><span><b>INVESTIGACIÓN · 10</b> pregunta + controles + defensa</span><span><b>DESAFÍO · 6</b> ambigüedad + restricciones + diseño propio</span></div><div className="t01-pedagogical-lab-grid">{labs.map((lab) => { const pedagogy = TOMO01_LAB_PEDAGOGY[lab.id]; return <Link key={lab.id} target={lab.id} onSelectPage={onSelectPage} className="t01-pedagogical-lab-row"><b>{pad3(lab.page)}–{pad3(lab.page + 1)}</b><span><strong>{lab.id} · {lab.title.replace(/^Mito \d+ · /, '')}</strong><small>{pedagogy.modality} · dificultad {pedagogy.difficulty}/4 · {pedagogy.estimatedMinutes} min · {pedagogy.competencyIds.join('/')}</small><em>{pedagogy.risk} · {pedagogy.platformNotes}</em></span><ArrowRight size={10} /></Link>; })}</div><p className="t01-lab-index-note">18 protocolos usan ABBA cuando hay contraste A/B; 8 registros documentales/metrológicos no lo exigen. Toda ejecución propia exige guardrails y retorno aunque no haya tabla A1–B3.</p></div>;
};

export const ConceptIndexPageView: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => {
  const [query, setQuery] = useState('');
  const subset = page.conceptPart === 1 ? TOMO01_CONCEPTS.slice(0, 127) : TOMO01_CONCEPTS.slice(127);
  const filtered = useMemo(() => query.trim() ? searchConcepts(query) : subset, [query, subset]);
  return <div className="t01-concept-index-page"><label className="t01-concept-search no-print"><span>Buscar en los 253 conceptos y alias</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ej.: commit, cola, WHEA, canal…" /><b>{filtered.length}</b></label><div className="t01-concept-index-grid">{filtered.map((concept) => <Link key={concept.id} target={concept.pageId} onSelectPage={onSelectPage}><strong>{concept.term}</strong><span>{concept.unitId} · P{pad3(concept.page)}</span></Link>)}</div>{page.conceptPart === 2 && !query && <section className="t01-symptom-routes"><header><span>RESCATE POR SÍNTOMA</span><h3>Primero observación y preparación; después prueba.</h3></header><div>{TOMO01_SYMPTOM_ROUTES.map((route) => <article key={route.id}><Link target={route.firstUnitId} onSelectPage={onSelectPage}><b>{route.title}</b><ArrowRight size={11} /></Link><small>{route.platform}</small><p>{route.observation}</p><em>{route.caution}</em><footer>{route.conceptIds.join(' · ')}{route.labId ? ` → ${route.labId}` : ''}</footer></article>)}</div></section>}</div>;
};

export const GlossaryPageView: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => {
  const list = page.glossaryPart === 1 ? TOMO01_GLOSSARY_GROUPS.AM : TOMO01_GLOSSARY_GROUPS.NZ;
  return <div className="t01-glossary-page"><div className="t01-glossary-columns">{list.map((concept) => <p key={concept.id} id={`glossary-${concept.id}`}><b>{concept.term}</b> <Link target={concept.pageId} onSelectPage={onSelectPage}>[{concept.unitId}·{pad3(concept.page)}]</Link> — {concept.definition}</p>)}</div><footer><span>{list.length} términos en esta cara · 253 en total</span><span>Las definiciones se introducen primero en contexto; esta sección es una remisión, no sustituye la unidad.</span></footer></div>;
};

export const PhotoCreditsPageView: React.FC = () => <div className="t01-photo-credits-page"><p className="t01-credit-intro">Se conservan autor, fuente y licencia de cada obra. Los derivados WebP corrigen orientación y reducen peso sin upscale. “Ancho máx. 150/300 PPP” es un cálculo derivado del máster: orienta cajas de impresión, no afirma la caja de cada uso.</p><div className="t01-photo-credit-grid">{Object.values(TOMO01_ASSETS).map((asset) => <a key={asset.id} href={asset.sourceUrl} target="_blank" rel="noopener noreferrer"><img src={asset.thumb} width="130" height="84" alt="" loading="lazy" /><span><strong>{asset.id} · {asset.author}</strong><b>{asset.license}</b><small>{asset.alt}</small><code>{asset.width}×{asset.height}px · máx. {(asset.width / 150 * 25.4).toFixed(0)} mm @150 PPP / {(asset.width / 300 * 25.4).toFixed(0)} mm @300 PPP</code></span></a>)}</div><footer>Manifiesto SHA-256 y dimensiones: <code>src/assets/images/tomo01/image-manifest.json</code> · Atribución completa: <code>ATTRIBUTION.md</code>.</footer></div>;

export const VectorColophonPageView: React.FC = () => <div className="t01-vector-colophon"><section><h3>DIAGRAMACIÓN VECTORIAL · 40 SVG EVO · 29 ESTRUCTURALES + 11 PEDAGÓGICOS</h3><div className="t01-vector-grid">{Object.entries(TOMO01_DIAGRAM_META).map(([id, meta], index) => <span key={id}><b>{String(index + 1).padStart(2, '0')}</b><strong>{meta.title}</strong><code>{id}</code></span>)}</div></section><section className="t01-editorial-history"><h3>CONTROL DE CAMBIOS Y LICENCIAS</h3><div><p><b>v1.0 · 46 A4</b> Edición pública baseline: identidad EVO, 18 labs/8 mitos, bitácora v1 y pipeline transaccional.</p><p><b>v3.0 · 140 A4 · borrador archivado</b> Expansión editorial y trazabilidad fuente; sus IDs se conservan como aliases, no como segunda matriz activa.</p><p><b>v4.0 · 196 A4 · edición educativa</b> 7 etapas, 15 módulos, 73 unidades A–M, 26 pliegos con modalidad, E1–E7, C01–C20, grafo de 253 conceptos e IndexedDB v2.</p></div></section><footer className="t01-colophon-final"><span><b>TIPOGRAFÍAS</b> Epilogue, Plus Jakarta Sans y JetBrains Mono · Fontsource local · SIL OFL 1.1.</span><span><b>FECHA DE CORTE</b> 12 diciembre 2026 · español rioplatense · A4 210×297 mm · cero fuentes/CDN de red en lectura offline.</span><span><b>ALCANCE</b> Logro local auditable; no certificación externa ni validación física automática de Windows/hardware.</span></footer></div>;

export const ModuleOpeningPedagogy: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => {
  const module = TOMO01_MODULES.find((item) => item.id === page.blockId);
  if (!module) return null;
  const units = TOMO01_UNITS.filter((unit) => unit.moduleId === Number(module.id));
  const competencies = TOMO01_COMPETENCIES.filter((competency) => units.some((unit) => competency.requiredUnits.includes(unit.id)));
  return <section className="t01-module-pedagogy"><div><span>META DEL MÓDULO</span><p>{module.outcome}</p></div><div><span>EVIDENCIA FINAL</span><p>{competencies.length ? competencies.map((item) => `${item.id} ${item.title}`).join(' · ') : 'Unidad demostrada + laboratorio con evidencia y retorno verificables.'}</p></div><footer><b>DEPENDENCIAS</b>{module.coverage.map((item, index) => <span key={item}>{index + 1}. {item}</span>)}</footer></section>;
};

export const ModuleDependencyStrip: React.FC<{ onSelectPage?: (page: number) => void }> = ({ onSelectPage }) => <div className="t01-module-dependency-strip">{TOMO01_MODULES.map((module) => { const target = TOMO01_PAGES.find((item) => item.kind === 'chapter' && item.blockId === module.id); return <Link key={module.id} target={target?.id || `U${String(module.unitRange[0]).padStart(2, '0')}`} onSelectPage={onSelectPage}><b>M{module.id}</b><span>{module.shortTitle.replace(/^M\d+ · /, '')}</span><small>U{String(module.unitRange[0]).padStart(2, '0')}–{String(module.unitRange[1]).padStart(2, '0')}</small></Link>; })}</div>;
