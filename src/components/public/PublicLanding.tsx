import React from 'react';
import { Activity, ArrowRight, BookOpen, CheckCircle2, ChevronRight, Cpu, FlaskConical, Layers3, ShieldCheck, Wrench, Zap } from 'lucide-react';
import { EvoHeroInteractiveGrid } from '../home/EvoHeroInteractiveGrid';
import { EvoEyebrow, EvoSectionHeader, EvoStatusPill } from '../system/EvoPrimitives';
import { EvoTomeKeyArt } from '../system/EvoTomeKeyArt';
import { EVO_INDEPENDENT_TOOLS_CATALOG } from '../../data/evoToolsData';
import { VOLUMES_COLLECTION } from '../../data/collections';
import publicHero from '../../assets/evo-platform/public-hero.jpg';

interface PublicLandingProps {
  onExploreClick?: () => void;
  onMethodClick?: () => void;
  onOpenAuthPlaceholder?: (mode: 'login' | 'register') => void;
  onOpenTomo?: (tomoNumber: string) => void;
  onOpenLabs?: () => void;
  onOpenTools?: () => void;
}

const METHOD = [
  ['01', 'OBSERVAR', 'Describí el síntoma sin enamorarte de la primera hipótesis.'],
  ['02', 'MEDIR', 'Definí variable, unidad, instrumento y procedencia del dato.'],
  ['03', 'EXPERIMENTAR', 'Cambiá una variable a la vez en un entorno reversible.'],
  ['04', 'COMPARAR', 'Contrastá contra baseline; una diferencia no siempre es causalidad.'],
  ['05', 'CONCLUIR', 'Guardá evidencia, límites y el próximo paso verificable.'],
];

export const PublicLanding: React.FC<PublicLandingProps> = ({ onExploreClick, onMethodClick, onOpenAuthPlaceholder, onOpenTomo, onOpenLabs, onOpenTools }) => {
  const scrollToMethod = () => {
    if (onMethodClick) onMethodClick();
    document.getElementById('metodo-evo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return (
    <div className="evo-public-landing">
      <EvoHeroInteractiveGrid />
      <section className="evo-public-hero" aria-labelledby="public-hero-title">
        <div className="evo-public-hero__copy">
          <EvoEyebrow tone="yellow">Ingeniería aplicada · Aprender comprobando</EvoEyebrow>
          <h1 id="public-hero-title">NO LO CREAS.<br /><span>COMPROBALO.</span></h1>
          <p className="evo-public-hero__lead">Entendé cómo funciona una PC, experimentá sin adivinar y diagnosticá con evidencia. Una plataforma donde la teoría termina en una medición.</p>
          <div className="evo-public-hero__actions">
            <button type="button" className="evo-button evo-button--yellow" onClick={onExploreClick}>Explorar EVO<ArrowRight /></button>
            <button type="button" className="evo-button evo-button--secondary" onClick={onExploreClick}>Ver los 12 tomos<BookOpen /></button>
          </div>
          <button type="button" className="evo-public-hero__method-link" onClick={scrollToMethod}>Conocé el método en 90 segundos<ChevronRight /></button>
          <dl className="evo-public-hero__stats">
            <div><dt>COLECCIÓN</dt><dd>{VOLUMES_COLLECTION.length} tomos</dd><small>De silicio a motores 3D</small></div>
            <div><dt>INSTRUMENTAL</dt><dd>{EVO_INDEPENDENT_TOOLS_CATALOG.length} herramientas</dd><small>Utilidades autónomas · alcance declarado</small></div>
            <div><dt>CRITERIO</dt><dd>Procedencia visible</dd><small>REAL · SIMULATED · UNKNOWN</small></div>
          </dl>
        </div>
        <div className="evo-public-hero__visual">
          <div className="evo-public-hero__image-wrap">
            <img src={publicHero} alt="Banco de ingeniería EVO con motherboard expuesta e instrumental de medición" fetchPriority="high" />
            <div className="evo-public-hero__image-top"><EvoStatusPill tone="yellow" dot>EVO LAB / 001</EvoStatusPill><span>ENTORNO DIDÁCTICO</span></div>
            <div className="evo-public-hero__readout">
              <div><span>01 · EXPLORAR</span><strong>Modelo determinista</strong><small>Variables controladas y repetibles</small></div>
              <div><span>02 · VERIFICAR</span><strong>Hardware físico</strong><small>Sólo con agente Windows emparejado</small></div>
              <div><span>03 · DECLARAR</span><strong>UNKNOWN ≠ cero</strong><small>Lo no medido nunca se inventa</small></div>
            </div>
          </div>
          <div className="evo-public-hero__orbit" aria-hidden="true"><Cpu /><span /></div>
        </div>
      </section>

      <section className="evo-public-section" aria-labelledby="start-path-title">
        <EvoSectionHeader id="start-path-title" eyebrow="Tu punto de entrada" title="Elegí qué querés resolver hoy" description="Cada recorrido conecta concepto, práctica y comprobación. No necesitás recorrer la plataforma entera para empezar." aside={<EvoStatusPill tone="blue">TOMO 01 · ACCESO GRATUITO</EvoStatusPill>} />
        <div className="evo-public-path-grid">
          <button type="button" className="evo-public-path-card" onClick={() => onOpenTomo?.('01')}>
            <span className="evo-public-path-card__icon"><BookOpen /></span><span className="evo-public-path-card__step">RUTA 01 · APRENDER</span><h3>Entender mi PC desde adentro</h3><p>Componentes, buses, memoria y límites explicados con lectura gradual y estaciones prácticas.</p><span className="evo-public-path-card__action">Empezar Tomo 01<ArrowRight /></span>
          </button>
          <button type="button" className="evo-public-path-card evo-public-path-card--blue" onClick={onOpenLabs}>
            <span className="evo-public-path-card__icon"><FlaskConical /></span><span className="evo-public-path-card__step">RUTA 02 · EXPERIMENTAR</span><h3>Probar una hipótesis sin riesgo</h3><p>Simuladores y bancos reversibles para aislar variables antes de tocar una máquina real.</p><span className="evo-public-path-card__action">Explorar laboratorios<ArrowRight /></span>
          </button>
          <button type="button" className="evo-public-path-card evo-public-path-card--green" onClick={onOpenTools}>
            <span className="evo-public-path-card__icon"><Wrench /></span><span className="evo-public-path-card__step">RUTA 03 · RESOLVER</span><h3>Diagnosticar con instrumental</h3><p>Herramientas de latencia, eventos, BSOD y arquitectura con entradas y límites explícitos.</p><span className="evo-public-path-card__action">Abrir herramientas<ArrowRight /></span>
          </button>
        </div>
      </section>

      <section className="evo-public-section evo-public-featured" aria-labelledby="featured-title">
        <EvoSectionHeader id="featured-title" eyebrow="Tres territorios · una misma disciplina" title="Del electron a la experiencia completa" description="Cada tomo tiene identidad, instrumental y criterio de evidencia propios." aside={<button type="button" className="evo-button evo-button--ghost evo-button--small" onClick={onExploreClick}>Ver catálogo completo<ArrowRight /></button>} />
        <div className="evo-public-featured__grid">
          {[
            { n: '01', title: 'CONOCÉ TU PC', subtitle: 'Hardware & arquitectura', tag: 'FUNDAMENTOS', text: 'Leé la máquina como un sistema causal, no como una lista de piezas.' },
            { n: '05', title: 'REDES', subtitle: 'Tráfico & protocolos', tag: 'INFRAESTRUCTURA', text: 'Seguí un paquete, medí la ruta y separá latencia de ancho de banda.' },
            { n: '07', title: 'RENDIMIENTO', subtitle: 'Frame pacing & latencia', tag: 'METROLOGÍA', text: 'Pasá de “se siente fluido” a una distribución de frametimes comprobable.' },
          ].map(item => <article key={item.n} className="evo-public-feature-card">
            <button type="button" onClick={() => onOpenTomo?.(item.n)} aria-label={`Abrir Tomo ${item.n}: ${item.title}`}><EvoTomeKeyArt tomeNumber={item.n} title={item.title} subtitle={item.subtitle} /></button>
            <div><EvoStatusPill tone="domain">{item.tag}</EvoStatusPill><p>{item.text}</p><button type="button" className="evo-public-feature-card__link" onClick={() => onOpenTomo?.(item.n)}>Explorar Tomo {item.n}<ArrowRight /></button></div>
          </article>)}
        </div>
      </section>

      <section id="metodo-evo" className="evo-public-section evo-public-method" aria-labelledby="method-title">
        <div className="evo-public-method__intro"><EvoEyebrow tone="blue">Método científico aplicado</EvoEyebrow><h2 id="method-title">Una hipótesis no es un diagnóstico.</h2><p>EVO convierte cada práctica en un ciclo trazable. La interfaz siempre te muestra qué estás observando, de dónde sale el dato y qué falta comprobar.</p><div className="evo-public-method__badges"><span><ShieldCheck />Operaciones reversibles</span><span><Layers3 />Lectura por capas</span><span><CheckCircle2 />Evidencia exportable</span></div></div>
        <ol className="evo-public-method__steps">{METHOD.map(([number, title, text]) => <li key={number}><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
      </section>

      <section className="evo-public-truth" aria-label="Compromiso de procedencia de datos">
        <div><Activity /><span><strong>SIMULATED</strong> enseña el modelo y lo dice explícitamente.</span></div>
        <div><Zap /><span><strong>REAL</strong> exige máquina física y agente emparejado.</span></div>
        <div><ShieldCheck /><span><strong>UNKNOWN</strong> protege la conclusión cuando falta evidencia.</span></div>
      </section>

      <section className="evo-public-final-cta">
        <div><EvoEyebrow>Tu primera medición empieza acá</EvoEyebrow><h2>Menos suposiciones.<br />Más criterio técnico.</h2></div>
        <div><p>Creá tu espacio EVO, empezá por el Tomo 01 gratuito y conservá tus prácticas y evidencias en un mismo expediente.</p><button type="button" className="evo-button evo-button--yellow" onClick={() => onOpenAuthPlaceholder ? onOpenAuthPlaceholder('register') : onExploreClick?.()}>Entrar a EVO Labs<ArrowRight /></button></div>
      </section>
    </div>
  );
};
