import React from 'react';
import type { DiagramId } from './types';
import { Arrow, B, G, Label, M, Node, R, SvgFrame, W, Y } from './DiagramPrimitives';

type LearningDiagramId = Extract<DiagramId, 'system-learning-loop' | 'binary-hex-nibbles' | 'unit-scale-bridge' | 'cache-locality' | 'memory-training-flow' | 'measurement-chain' | 'abba-timeline' | 'evidence-strength' | 'competency-map' | 'temporal-correlation' | 'upgrade-budget'>;

export const LEARNING_DIAGRAM_META: Record<LearningDiagramId, { title: string; badge: string }> = {
  'system-learning-loop': { title: 'El sistema y su observación', badge: 'DIAGRAMA ORIGINAL EVO' },
  'binary-hex-nibbles': { title: 'Un byte, dos nibbles', badge: 'REPRESENTACIÓN EQUIVALENTE' },
  'unit-scale-bridge': { title: 'Puente dimensional', badge: 'DEFINICIONES SI / IEC' },
  'cache-locality': { title: 'Localidad sobre una grilla', badge: 'MODELO DIDÁCTICO' },
  'memory-training-flow': { title: 'Entrenamiento y retorno JEDEC', badge: 'SECUENCIA CONCEPTUAL' },
  'measurement-chain': { title: 'Cadena metrológica', badge: 'DIAGRAMA ORIGINAL EVO' },
  'abba-timeline': { title: 'Secuencia ABBA ampliada', badge: 'DISEÑO EXPERIMENTAL' },
  'evidence-strength': { title: 'Escalera de evidencia', badge: 'CRITERIO EVO · NO CERTIFICACIÓN' },
  'competency-map': { title: 'Cuatro niveles demostrables', badge: 'LOGRO LOCAL CON EVIDENCIA' },
  'temporal-correlation': { title: 'Coincidencia no es atribución', badge: 'ESCENARIO ILUSTRATIVO' },
  'upgrade-budget': { title: 'Presupuesto integral de upgrade', badge: 'MATRIZ DE DECISIÓN' },
};

function SystemLoop() {
  return <SvgFrame title="PC como sistema observable" description="Entrada, proceso, memoria y salida dentro de límites de energía y calor, con observación que vuelve como retroalimentación.">
    <Node x={25} y={86} w={130} h={76} title="ENTRADA" subtitle="teclas · red · datos" color={B} />
    <Node x={210} y={86} w={145} h={76} title="PROCESO" subtitle="CPU · GPU" />
    <Node x={410} y={86} w={145} h={76} title="MEMORIA" subtitle="caché · RAM · disco" color={G} />
    <Node x={610} y={86} w={125} h={76} title="SALIDA" subtitle="imagen · archivo" color={B} />
    <Arrow x1={155} y1={124} x2={205} y2={124} /><Arrow x1={355} y1={124} x2={405} y2={124} /><Arrow x1={555} y1={124} x2={605} y2={124} />
    <path d="M672 170 C672 250 90 250 90 170" fill="none" stroke={M} strokeWidth="2" strokeDasharray="6 5" />
    <Label x={380} y={228} anchor="middle" color={W}>OBSERVAR: escena · tiempo · variable · evidencia</Label>
    <Label x={380} y={34} anchor="middle" color={Y}>LÍMITES TRANSVERSALES: ENERGÍA · CALOR · SEGURIDAD</Label>
  </SvgFrame>;
}

function BinaryNibbles() {
  const bits = [1, 0, 1, 0, 1, 1, 1, 1];
  return <SvgFrame title="Conversión de 0xAF" description="El byte 10101111 se divide en 1010, hexadecimal A, y 1111, hexadecimal F; suma 175 decimal.">
    <Label x={30} y={32} color={Y}>PESO BINARIO</Label>
    {[128, 64, 32, 16, 8, 4, 2, 1].map((weight, i) => <g key={weight}>
      <Label x={92 + i * 78} y={66} anchor="middle">{weight}</Label>
      <rect x={57 + i * 78} y={82} width={70} height={72} rx="8" fill={bits[i] ? '#17365a' : '#101722'} stroke={bits[i] ? B : M} />
      <Label x={92 + i * 78} y={128} anchor="middle" color={W} size={28}>{bits[i]}</Label>
    </g>)}
    <line x1={352} y1={75} x2={352} y2={170} stroke={Y} strokeWidth="3" />
    <Node x={57} y={190} w={290} h={58} title="1010 = A = 10" subtitle="nibble alto × 16 = 160" color={Y} />
    <Node x={362} y={190} w={290} h={58} title="1111 = F = 15" subtitle="nibble bajo × 1 = 15" color={Y} />
    <Label x={690} y={226} color={G} size={16}>Σ = 175</Label>
  </SvgFrame>;
}

function UnitBridge() {
  return <SvgFrame title="Puentes SI IEC bits y tiempos" description="Capacidad decimal y binaria, conversión de ocho bits por byte y escala temporal de mil en mil.">
    <Node x={30} y={60} w={200} h={82} title="SI · 1000ⁿ" subtitle="kB · MB · GB · TB" color={B} />
    <Node x={530} y={60} w={200} h={82} title="IEC · 1024ⁿ" subtitle="KiB · MiB · GiB · TiB" color={G} />
    <Arrow x1={230} y1={88} x2={525} y2={88} label="× 1000ⁿ / 1024ⁿ" />
    <Arrow x1={525} y1={122} x2={230} y2={122} label="× 1024ⁿ / 1000ⁿ" color={B} />
    <Node x={30} y={190} w={200} h={70} title="8 bits = 1 B" subtitle="b minúscula ≠ B mayúscula" />
    <Node x={275} y={190} w={455} h={70} title="1 s = 10³ ms = 10⁶ µs = 10⁹ ns" subtitle="unificá la escala antes de comparar" color={B} />
  </SvgFrame>;
}

function CacheLocality() {
  return <SvgFrame title="Recorrido secuencial y por saltos" description="Una grilla de datos muestra accesos contiguos que aprovechan una línea traída y accesos dispersos que cruzan líneas distintas.">
    <Label x={34} y={34} color={Y}>SECUENCIAL · LOCALIDAD ESPACIAL</Label>
    <Label x={420} y={34} color={B}>SALTOS · MENOS REUSO POR LÍNEA</Label>
    {Array.from({ length: 16 }, (_, i) => <g key={i}>
      <rect x={35 + (i % 8) * 39} y={62 + Math.floor(i / 8) * 62} width={34} height={52} rx="4" fill={i < 4 || (i >= 8 && i < 12) ? '#234b3a' : '#101722'} stroke={i < 4 || (i >= 8 && i < 12) ? G : M} />
      <Label x={52 + (i % 8) * 39} y={94 + Math.floor(i / 8) * 62} anchor="middle" color={W}>{i}</Label>
      <rect x={420 + (i % 8) * 39} y={62 + Math.floor(i / 8) * 62} width={34} height={52} rx="4" fill={[0, 3, 9, 14].includes(i) ? '#17365a' : '#101722'} stroke={[0, 3, 9, 14].includes(i) ? B : M} />
    </g>)}
    <Label x={35} y={220} color={G}>Línea A: 0…3 reutilizada · Línea B: 8…11</Label>
    <Label x={420} y={220} color={B}>0 → 3 → 9 → 14: cuatro regiones</Label>
    <Label x={35} y={268} color={W}>TEMPORAL: volver pronto al mismo dato también puede reutilizar caché.</Label>
  </SvgFrame>;
}

function MemoryTraining() {
  return <SvgFrame title="Perfil y entrenamiento de memoria" description="Al encender, firmware lee SPD, aplica parámetros JEDEC o perfil, entrena y valida POST; si falla, debe existir retorno conocido.">
    {[
      ['1 · SPD', 'datos del módulo'], ['2 · PARÁMETROS', 'JEDEC o XMP/EXPO'], ['3 · TRAINING', 'señal y timings'], ['4 · POST', 'mapa de memoria'],
    ].map(([title, sub], i) => <Node key={title} x={24 + i * 184} y={74} w={158} h={86} title={title} subtitle={sub} color={i === 2 ? Y : B} titleSize={13} />)}
    {[0, 1, 2].map((i) => <g key={i}><Arrow x1={182 + i * 184} y1={117} x2={204 + i * 184} y2={117} /></g>)}
    <path d="M650 166 C650 250 100 250 100 168" fill="none" stroke={R} strokeWidth="2" strokeDasharray="6 5" />
    <Label x={380} y={220} anchor="middle" color={R}>FALLO / BUCLE → Clear CMOS documentado → JEDEC → revisar slots</Label>
    <Label x={380} y={265} anchor="middle" color={M}>Un POST exitoso no equivale a estabilidad demostrada bajo carga.</Label>
  </SvgFrame>;
}

function MeasurementChain() {
  return <SvgFrame title="De la pregunta a la afirmación" description="La medición válida conserva fenómeno, sensor, unidad, ventana, archivo crudo, cálculo y alcance; cada eslabón puede limitar la conclusión.">
    {['FENÓMENO', 'INSTRUMENTO', 'SERIE CRUDA', 'CÁLCULO', 'ALCANCE'].map((title, i) => <Node key={title} x={15 + i * 150} y={80} w={130} h={74} title={title} subtitle={['evento definido', 'muestreo/límite', 'CSV + hash', 'fórmula visible', 'qué no prueba'][i]} color={i === 4 ? G : B} titleSize={12} />)}
    {[0, 1, 2, 3].map((i) => <g key={i}><Arrow x1={145 + i * 150} y1={117} x2={162 + i * 150} y2={117} /></g>)}
    <Label x={380} y={215} anchor="middle" color={Y}>Misma escena · reloj común · unidad explícita · originales intactos</Label>
    <Label x={380} y={252} anchor="middle" color={M}>Una captura aislada no reemplaza la cadena completa.</Label>
  </SvgFrame>;
}

function AbbaTimeline() {
  const runs = [['A1', B], ['B1', Y], ['B2', Y], ['A2', B], ['A3', B], ['B3', Y]];
  return <SvgFrame title="ABBA con seis corridas" description="Warm-up precede A1 B1 B2 A2 A3 B3 para compensar deriva y replicar ambos estados sin mezclar condiciones.">
    <Node x={22} y={95} w={90} h={64} title="WARM" subtitle="descartar" color={M} />
    {runs.map(([name, color], i) => <g key={name}>
      <Arrow x1={112 + i * 103} y1={127} x2={130 + i * 103} y2={127} color={M} />
      <Node x={132 + i * 103} y={95} w={82} h={64} title={name} subtitle={`t${i + 1}`} color={color as string} />
    </g>)}
    <line x1={132} y1={194} x2={748} y2={194} stroke={M} />
    <Label x={275} y={226} anchor="middle" color={W}>B1+B2 → A2: compensa deriva lineal</Label>
    <Label x={570} y={226} anchor="middle" color={G}>A3+B3: réplica cruzada</Label>
    <Label x={380} y={270} anchor="middle" color={Y}>Misma escena · misma duración · umbral y guardrails fijados antes</Label>
  </SvgFrame>;
}

function EvidenceStrength() {
  const steps = [
    ['1 · RELATO', 'orienta; no atribuye', M], ['2 · CAPTURA', 'instante y contexto', B], ['3 · SERIE', 'distribución y tiempo', Y], ['4 · A/B CONTROLADO', 'variable aislada + réplica', G], ['5 · RÉPLICA EXTERNA', 'otro entorno / auditoría', W],
  ];
  return <SvgFrame title="Progresión de fuerza probatoria" description="Cinco peldaños desde relato hasta réplica independiente; subir no vuelve universal la conclusión.">
    {steps.map(([title, sub, color], i) => <g key={title}>
      <rect x={28 + i * 136} y={190 - i * 30} width={126} height={60 + i * 30} rx="7" fill="#101722" stroke={color as string} strokeWidth="1.8" />
      <Label x={91 + i * 136} y={214 - i * 30} anchor="middle" color={color as string} size={11}>{title}</Label>
      <Label x={91 + i * 136} y={234 - i * 30} anchor="middle" color={W} size={10}>{sub}</Label>
    </g>)}
    <Label x={30} y={285} color={M}>Más fuerza ≠ certeza absoluta: declarar población, escena, sensor y fecha.</Label>
  </SvgFrame>;
}

function CompetencyMap() {
  const levels = [
    ['EXPLORADOR', 'C01–C05 · E1', B], ['ANALISTA', '+ C06–C11 · E2/E3', Y], ['TÉCNICO', '+ C12–C17 · E4–E6', G], ['ESPECIALISTA', '+ C18–C20 · E7', W],
  ];
  return <SvgFrame title="Pasaporte de competencias acumulativas" description="Los niveles acumulan evaluaciones y competencias demostradas con evidencia local, no puntos por tiempo de lectura.">
    {levels.map(([name, detail, color], i) => <g key={name}>
      <Node x={25 + i * 184} y={82 + (3 - i) * 12} w={160} h={96} title={name} subtitle={detail} color={color as string} titleSize={13} />
      {i < 3 && <Arrow x1={185 + i * 184} y1={142 + (3 - i) * 12} x2={205 + i * 184} y2={142 + (2 - i) * 12} color={M} />}
    </g>)}
    <Label x={380} y={258} anchor="middle" color={Y}>LEÍDO ≠ PRACTICADO ≠ EVALUADO ≠ DEMOSTRADO</Label>
    <Label x={380} y={284} anchor="middle" color={M}>Sin certificación externa ni validación automática de hardware físico.</Label>
  </SvgFrame>;
}

function TemporalCorrelation() {
  return <SvgFrame title="Alinear eventos y síntomas" description="Tres canales comparten reloj: síntoma, DPC y evento. La coincidencia orienta una hipótesis que aún exige prueba controlada.">
    <Label x={25} y={45} color={Y}>TIEMPO COMÚN (ms)</Label>
    {[0, 1, 2, 3].map((i) => <g key={i}><line x1={160 + i * 145} y1={55} x2={160 + i * 145} y2={225} stroke="#263348" /><Label x={160 + i * 145} y={250} anchor="middle">{i * 1000}</Label></g>)}
    <Label x={25} y={95} color={W}>GLITCH</Label><rect x={420} y={72} width={40} height={28} rx="4" fill={R} />
    <Label x={25} y={145} color={W}>DPC</Label><path d="M160 150 L420 150 L430 112 L440 150 L740 150" fill="none" stroke={Y} strokeWidth="3" />
    <Label x={25} y={195} color={W}>EVENTO</Label><circle cx="432" cy="190" r="8" fill={B} />
    <line x1="432" y1="55" x2="432" y2="225" stroke={R} strokeDasharray="5 4" />
    <Label x={380} y={285} anchor="middle" color={G}>Coincidencia → hipótesis → cambio único reversible → réplica</Label>
  </SvgFrame>;
}

function UpgradeBudget() {
  const rows = [['CPU / placa', 'socket · BIOS · VRM'], ['RAM', 'DDR · slots · QVL'], ['GPU', 'PCIe · W · cables'], ['Físico / calor', 'largo · alto · airflow'], ['Datos / retorno', 'backup · pieza previa']];
  return <SvgFrame title="Cinco restricciones antes de comprar" description="La mejora propuesta cruza compatibilidad eléctrica, lógica, física, térmica y recuperación antes de comparar beneficio y costo.">
    <Node x={26} y={92} w={170} h={100} title="OBJETIVO" subtitle="escena + métrica + umbral" color={Y} />
    {rows.map(([title, sub], i) => <g key={title}>
      <Arrow x1={196} y1={142} x2={252} y2={48 + i * 47} color={M} dashed />
      <Node x={256} y={20 + i * 47} w={190} h={39} title={title} color={i === 4 ? G : B} titleSize={12} />
      <Label x={460} y={45 + i * 47} color={W}>{sub}</Label>
    </g>)}
    <Node x={590} y={102} w={145} h={82} title="DECISIÓN" subtitle="comprar / mantener / medir" subtitleSize={10} color={G} titleSize={12} />
  </SvgFrame>;
}

export const LearningDiagramBody: React.FC<{ id: LearningDiagramId }> = ({ id }) => {
  switch (id) {
    case 'system-learning-loop': return <SystemLoop />;
    case 'binary-hex-nibbles': return <BinaryNibbles />;
    case 'unit-scale-bridge': return <UnitBridge />;
    case 'cache-locality': return <CacheLocality />;
    case 'memory-training-flow': return <MemoryTraining />;
    case 'measurement-chain': return <MeasurementChain />;
    case 'abba-timeline': return <AbbaTimeline />;
    case 'evidence-strength': return <EvidenceStrength />;
    case 'competency-map': return <CompetencyMap />;
    case 'temporal-correlation': return <TemporalCorrelation />;
    case 'upgrade-budget': return <UpgradeBudget />;
  }
};

export const isLearningDiagram = (id: DiagramId): id is LearningDiagramId => id in LEARNING_DIAGRAM_META;
