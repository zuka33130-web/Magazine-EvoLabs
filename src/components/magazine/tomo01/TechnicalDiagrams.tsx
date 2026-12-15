import React, { useId } from 'react';
import type { DiagramId } from './types';

const Y = '#ffc82e';
const B = '#38a3ff';
const G = '#3ddc97';
const R = '#fb7185';
const W = '#f4f7fb';
const M = '#93a4b8';

function SvgFrame({ title, description, children, viewBox = '0 0 760 300' }: { title: string; description: string; children: React.ReactNode; viewBox?: string }) {
  return (
    <svg className="t01-diagram-svg" viewBox={viewBox} role="img" aria-label={`${title}. ${description}`} preserveAspectRatio="xMidYMid meet">
      <title>{title}</title>
      <desc>{description}</desc>
      {children}
    </svg>
  );
}

const Node: React.FC<{ x: number; y: number; w: number; h: number; title: string; subtitle?: string; color?: string; fill?: string }> = ({ x, y, w, h, title, subtitle, color = Y, fill = '#101722' }) => {
  return (
    <g data-node="true">
      <rect x={x} y={y} width={w} height={h} rx="9" fill={fill} stroke={color} strokeWidth="1.8" />
      <text x={x + w / 2} y={y + (subtitle ? h / 2 - 3 : h / 2 + 5)} textAnchor="middle" fill={W} fontSize="15" fontWeight="800">{title}</text>
      {subtitle && <text x={x + w / 2} y={y + h / 2 + 18} textAnchor="middle" fill={M} fontSize="11.5">{subtitle}</text>}
    </g>
  );
}

function Arrow({ x1, y1, x2, y2, color = Y, dashed = false, label }: { x1: number; y1: number; x2: number; y2: number; color?: string; dashed?: boolean; label?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <g>
      <defs><marker id={`a${id}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill={color} /></marker></defs>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2" strokeDasharray={dashed ? '6 5' : undefined} markerEnd={`url(#a${id})`} />
      {label && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8} textAnchor="middle" fill={color} fontSize="11" fontWeight="700">{label}</text>}
    </g>
  );
}

const Label: React.FC<{ x: number; y: number; children: React.ReactNode; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end' }> = ({ x, y, children, color = M, size = 12, anchor = 'start' }) => (
  <text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} fontFamily="JetBrains Mono, monospace">{children}</text>
);

function MethodDiagram() {
  const items = [['01', 'OBSERVÁ'], ['02', 'IDENTIFICÁ'], ['03', 'ENTENDÉ'], ['04', 'MEDÍ'], ['05', 'COMPARÁ'], ['06', 'DECIDÍ'], ['07', 'REGISTRÁ']];
  return <SvgFrame title="Los siete pasos del método EVO" description="Observar, identificar, entender, medir, comparar, decidir y registrar forman un ciclo trazable." viewBox="0 0 760 170">
    {items.map(([n, t], i) => {
      const x = 16 + i * 106;
      return <g key={n}><circle cx={x + 34} cy={52} r="28" fill={i === 3 ? Y : '#111925'} stroke={Y} strokeWidth="2" /><text x={x + 34} y={58} textAnchor="middle" fontSize="19" fontWeight="900" fill={i === 3 ? '#071019' : Y}>{n}</text><text x={x + 34} y={106} textAnchor="middle" fontSize="12" fontWeight="800" fill={W}>{t}</text>{i < 6 && <line x1={x + 65} y1="52" x2={x + 99} y2="52" stroke={B} strokeWidth="2" />}</g>;
    })}
    <path d="M716 125 C716 155 65 160 50 125" fill="none" stroke={M} strokeDasharray="5 5" />
    <Label x={382} y={153} anchor="middle">UNA HIPÓTESIS NUEVA VUELVE A EMPEZAR EL CICLO</Label>
  </SvgFrame>;
}

function RamChannelsDiagram() {
  return <SvgFrame title="Canales de memoria y ancho de banda teórico" description="Un módulo DDR4-2133 ofrece 17,1 GB/s teóricos en un canal de 64 bits; dos canales llegan a 34,1 GB/s. DDR5 divide cada módulo en dos subcanales de 32 bits, lo que no equivale a poblar dos canales de placa." viewBox="0 0 760 300">
    <Label x={20} y={25} color={Y}>CÁLCULO DERIVADO · MT/s × 8 BYTES POR CANAL DE 64 BITS</Label>
    <Node x={22} y={55} w={160} h={64} title="CPU · IMC" subtitle="Controlador de memoria" />
    <Arrow x1={182} y1={87} x2={252} y2={87} label="64 bit" />
    <Node x={258} y={55} w={185} h={64} title="1 × DDR4-2133" subtitle="1 canal poblado" />
    <Label x={465} y={81} color={Y} size={16}>≈ 17,1 GB/s</Label><Label x={465} y={103}>teóricos, no benchmark</Label>
    <Node x={22} y={150} w={160} h={90} title="CPU · IMC" subtitle="2 canales independientes" />
    <Arrow x1={182} y1={175} x2={252} y2={160} label="A · 64 bit" /><Arrow x1={182} y1={215} x2={252} y2={225} label="B · 64 bit" />
    <Node x={258} y={135} w={185} h={50} title="DDR4-2133 · A2*" subtitle="*ranura según manual" />
    <Node x={258} y={205} w={185} h={50} title="DDR4-2133 · B2*" subtitle="*ranura según manual" />
    <Label x={465} y={181} color={G} size={16}>≈ 34,1 GB/s</Label><Label x={465} y={203}>51,2 GB/s = 2 × DDR4-3200</Label>
    <rect x="22" y="260" width="716" height="33" rx="5" fill="#0c2233" stroke={B} />
    <Label x={34} y={274} color={W}>DDR5: 2 subcanales de 32 bit por DIMM ≠ dos canales de placa.</Label>
    <Label x={34} y={288} color={W}>Confirmá IMC, manual y modo activo.</Label>
  </SvgFrame>;
}

function TopologyDiagram() {
  return <SvgFrame title="Topología genérica de buses de una PC" description="RAM, GPU y un posible NVMe conectan a la CPU. Otros NVMe, SATA, USB y red pueden pasar por el chipset y compartir su enlace. Las conexiones exactas varían por procesador y placa." viewBox="0 0 760 390">
    <Label x={18} y={24} color={Y}>DIAGRAMA ORIGINAL EVO · EJEMPLO DESKTOP, NO UN MAPA UNIVERSAL</Label>
    <Node x={270} y={50} w={220} h={96} title="CPU / SoC" subtitle="Núcleos · caché · IMC · PCIe" />
    <Node x={20} y={55} w={170} h={82} title="RAM · Canal A/B" subtitle="Directa al IMC" color={Y} />
    <Arrow x1={190} y1={96} x2={264} y2={96} label="DDR" />
    <Node x={270} y={206} w={220} h={80} title="GPU dedicada" subtitle="x16 / x8 según bifurcación" color={G} />
    <Arrow x1={350} y1={146} x2={350} y2={200} color={G} label="PCIe CPU" />
    <Node x={550} y={55} w={185} h={82} title="M.2_1 NVMe" subtitle="x4 CPU si la placa lo cablea" color={B} />
    <Arrow x1={490} y1={96} x2={544} y2={96} color={B} label="PCIe" />
    <Node x={548} y={210} w={188} h={78} title="Chipset / PCH" subtitle="Uplink compartido con CPU" color={Y} />
    <Arrow x1={490} y1={124} x2={568} y2={204} label="DMI / PCIe" />
    <Node x={24} y={323} w={156} h={48} title="SATA / HDD" color={M} />
    <Node x={212} y={323} w={156} h={48} title="M.2 secundarios" color={M} />
    <Node x={400} y={323} w={156} h={48} title="USB / audio" color={M} />
    <Node x={588} y={323} w={148} h={48} title="LAN / Wi‑Fi" color={M} />
    <Arrow x1={570} y1={288} x2={150} y2={317} color={M} /><Arrow x1={600} y1={288} x2={300} y2={317} color={M} /><Arrow x1={640} y1={288} x2={480} y2={317} color={M} /><Arrow x1={655} y1={288} x2={660} y2={317} color={M} />
    <Label x={28} y={178} color={B}>Notebook / Mini PC:</Label><Label x={28} y={197}>el PCH puede estar integrado o no existir</Label><Label x={28} y={215}>como chip separado; iGPU usa memoria</Label><Label x={28} y={233}>compartida. El manual manda.</Label>
  </SvgFrame>;
}

function DataJourneyDiagram() {
  return <SvgFrame title="Recorrido de datos para renderizar un fotograma" description="El almacenamiento entrega datos a RAM, la CPU prepara trabajo y la GPU recibe recursos por PCIe o usa memoria compartida en una iGPU antes de presentar el cuadro." viewBox="0 0 760 275">
    <Label x={18} y={23} color={Y}>DIAGRAMA ORIGINAL EVO · FLUJO SIMPLIFICADO, NO TRANSFERENCIA EN UN SOLO SENTIDO</Label>
    <Node x={16} y={64} w={125} h={70} title="SSD / HDD" subtitle="Assets + shader data" color={B} /><Arrow x1={141} y1={99} x2={181} y2={99} color={B} label="DMA" />
    <Node x={187} y={64} w={125} h={70} title="RAM" subtitle="Datos residentes" /><Arrow x1={312} y1={99} x2={352} y2={99} label="Lectura" />
    <Node x={358} y={64} w={125} h={70} title="CPU" subtitle="Simula + prepara" /><Arrow x1={483} y1={99} x2={523} y2={99} color={G} label="PCIe" />
    <Node x={529} y={64} w={100} h={70} title="VRAM" subtitle="Texturas / buffers" color={G} /><Arrow x1={629} y1={99} x2={663} y2={99} color={G} />
    <Node x={669} y={64} w={76} h={70} title="GPU" subtitle="Render" color={G} />
    <Arrow x1={707} y1={134} x2={707} y2={183} color={Y} /><Node x={620} y={190} w={125} h={58} title="Pantalla" subtitle="Present / scanout" color={Y} />
    <path d="M250 135 L250 206 L503 206 L503 140" fill="none" stroke={B} strokeWidth="2" strokeDasharray="6 5" />
    <Label x={272} y={196} color={B}>iGPU: memoria del sistema compartida</Label>
    <Label x={18} y={250}>CPU, DMA, PCIe, VRAM y composición: no hay una “entrega directa” de RAM a video.</Label>
  </SvgFrame>;
}

function LatencyHierarchyDiagram() {
  const rows = [
    ['Caché L1', '≈ 0,5–1,5 ns', 1, Y],
    ['Caché L2', '≈ 2–5 ns', 4, Y],
    ['Caché L3', '≈ 8–25 ns', 15, B],
    ['RAM', '≈ 60–120 ns', 80, G],
    ['NVMe · lectura pequeña', '≈ 20.000–100.000 ns', 50000, '#f59e0b'],
    ['HDD · búsqueda + lectura', '≈ 3.000.000–15.000.000 ns', 5000000, R],
  ] as const;
  const xFor = (ns: number) => 235 + (Math.log10(ns) / 7) * 480;
  return <SvgFrame title="Jerarquía de latencias en escala logarítmica" description="Órdenes de magnitud aproximados desde registros de caché en nanosegundos hasta milisegundos de un HDD. No son especificaciones de un modelo concreto." viewBox="0 0 760 310">
    <Label x={18} y={22} color={Y}>APROXIMACIÓN DIDÁCTICA · ESCALA log₁₀ · DEPENDE DE ARQUITECTURA Y CARGA</Label>
    {rows.map(([name, val, ns, color], i) => {
      const y = 48 + i * 36; const x = xFor(ns);
      return <g key={name}><Label x={18} y={y + 14} color={W}>{name}</Label><line x1="235" y1={y + 9} x2="716" y2={y + 9} stroke="#253246" /><rect x="235" y={y + 3} width={Math.max(8, x - 235)} height="12" rx="3" fill={color} opacity="0.85" /><Label x={Math.min(710, x + 8)} y={y + 14} anchor={x > 625 ? 'end' : 'start'} color={color}>{val}</Label></g>;
    })}
    {[0, 1, 2, 3, 4, 5, 6, 7].map((p) => <Label key={p} x={235 + p / 7 * 480} y={282} anchor="middle">{p < 3 ? `${10 ** p} ns` : p === 3 ? '1 µs' : p === 4 ? '10 µs' : p === 5 ? '100 µs' : p === 6 ? '1 ms' : '10 ms'}</Label>)}
  </SvgFrame>;
}

function stepPath(durations: number[]) {
  let t = 0;
  let d = `M 58 ${252 - durations[0] * 2.45}`;
  durations.forEach((ms, index) => {
    t += ms;
    const x = 58 + (t / 1000) * 660;
    d += ` L ${x.toFixed(2)} ${(252 - ms * 2.45).toFixed(2)}`;
    if (index + 1 < durations.length) {
      d += ` L ${x.toFixed(2)} ${(252 - durations[index + 1] * 2.45).toFixed(2)}`;
    }
  });
  return d;
}

function FrametimeDiagram() {
  const a = Array(80).fill(12.5);
  // 117 × 7 ms + 3 × 60,333… ms = 1000 ms exactos.
  const framesB = Array.from({ length: 120 }, (_, i) => ((i + 1) % 40 === 0 ? (1000 - 117 * 7) / 3 : 7));
  return <SvgFrame title="Frametime de dos escenarios ilustrativos de un segundo" description="Escenario A: 80 cuadros de 12,5 ms. Escenario B: 117 cuadros de 7 ms y tres de 60,33 ms. B promedia 120 FPS pero tiene tres pausas grandes; A promedia 80 FPS sin esos picos." viewBox="0 0 760 310">
    <Label x={18} y={22} color={Y}>ESCENARIO ILUSTRATIVO DETERMINISTA · DURACIÓN TOTAL = 1000 ms · NO ES TELEMETRÍA</Label>
    {[0, 20, 40, 60, 80].map((ms) => { const y = 252 - ms * 2.45; return <g key={ms}><line x1="58" y1={y} x2="718" y2={y} stroke="#263348" /><Label x={48} y={y + 4} anchor="end">{ms} ms</Label></g>; })}
    <path d={stepPath(a)} fill="none" stroke={G} strokeWidth="2.2" />
    <path d={stepPath(framesB)} fill="none" stroke={R} strokeWidth="1.8" />
    <line x1="58" y1="252" x2="718" y2="252" stroke={M} />
    {[0, 250, 500, 750, 1000].map((ms) => <Label key={ms} x={58 + ms / 1000 * 660} y={275} anchor="middle">{ms} ms</Label>)}
    <rect x="62" y="38" width="13" height="4" fill={G} /><Label x={82} y={44} color={G}>A · 80 FPS promedio · 80 × 12,5 ms</Label>
    <rect x="385" y="38" width="13" height="4" fill={R} /><Label x={405} y={44} color={R}>B · 120 FPS promedio · P99 ≈ 60,3 ms</Label>
    <Label x={58} y={299} color={W}>Cada tramo = un cuadro. Los tres picos de B consumen tiempo y rompen la cadencia.</Label>
  </SvgFrame>;
}

function RenderQueueDiagram() {
  return <SvgFrame title="Cola de renderizado y control de holgura" description="Esquema conceptual de CPU, cola del controlador, GPU y presentación. Sin control de cola pueden esperar varios cuadros; con baja latencia o límite adecuado se reduce la espera en escenarios GPU-limitados." viewBox="0 0 760 315">
    <Label x={18} y={22} color={Y}>DIAGRAMA CONCEPTUAL · NO MILISEGUNDOS MEDIDOS</Label>
    <Label x={18} y={52} color={R} size={14}>A · GPU saturada + cuadros acumulados</Label>
    {['INPUT', 'CPU', 'COLA 1', 'COLA 2', 'COLA 3', 'GPU', 'PRESENT'].map((t, i) => <Node key={t} x={18 + i * 105} y={68} w={90} h={50} title={t} color={i >= 2 && i <= 4 ? R : M} />)}
    <Arrow x1={108} y1={93} x2={118} y2={93} color={M} /><Arrow x1={213} y1={93} x2={223} y2={93} color={R} /><Arrow x1={528} y1={93} x2={538} y2={93} color={R} />
    <Label x={228} y={139} color={R}>La acción más reciente espera detrás de trabajo anterior.</Label>
    <Label x={18} y={182} color={G} size={14}>B · Reflex / Anti‑Lag / cap bien medido</Label>
    {['INPUT', 'CPU', 'JUST‑IN‑TIME', 'GPU', 'PRESENT'].map((t, i) => <Node key={t} x={18 + i * 147} y={198} w={128} h={54} title={t} color={i === 2 ? Y : G} />)}
    <Label x={18} y={283} color={W}>PresentMon / CapFrameX observan presentación; click‑to‑photon requiere LDAT o Reflex Analyzer.</Label>
    <Label x={18} y={302}>Si el límite es CPU, memoria, shader compilation o red, saturar menos la GPU no resuelve automáticamente ese límite.</Label>
  </SvgFrame>;
}

function PowerLimitsDiagram() {
  return <SvgFrame title="Ejemplo Intel de potencia sostenida, turbo y Tau" description="Curva conceptual de potencia en el tiempo. PL1 es un límite sostenido configurable, PL2 un límite turbo y Tau una ventana de promedio. PBP/TDP no equivale al consumo de pared ni es universal." viewBox="0 0 760 300">
    <Label x={18} y={22} color={Y}>EJEMPLO INTEL · VALORES OEM VARIABLES · EJE Y SIN ESCALA NUMÉRICA</Label>
    <line x1="75" y1="245" x2="720" y2="245" stroke={M} /><line x1="75" y1="42" x2="75" y2="245" stroke={M} />
    <line x1="75" y1="180" x2="720" y2="180" stroke={Y} strokeDasharray="7 5" /><Label x={710} y={173} anchor="end" color={Y}>PL1 · límite sostenido configurado</Label>
    <line x1="75" y1="78" x2="720" y2="78" stroke={R} strokeDasharray="7 5" /><Label x={710} y={70} anchor="end" color={R}>PL2 / MTP · límite turbo</Label>
    <path d="M75 225 L145 225 L175 78 L410 78 L460 180 L720 180" fill="none" stroke={B} strokeWidth="4" />
    <path d="M175 78 L410 78 L460 180 L175 180 Z" fill={B} opacity="0.12" />
    <line x1="175" y1="260" x2="460" y2="260" stroke={W} /><Label x={317} y={280} anchor="middle" color={W}>Ventana Tau / comportamiento dependiente de firmware</Label>
    <Label x={18} y={142} color={M}>Potencia</Label><Label x={720} y={270} anchor="end" color={M}>Tiempo →</Label>
    <Label x={85} y={295}>AMD: PPT / TDC / EDC · GPU: TGP/TBP · El OEM puede fijar límites menores.</Label>
  </SvgFrame>;
}

function ThermalChainDiagram() {
  const nodes = [['DIE', 'Tj'], ['TIM', 'Interfaz'], ['BASE', 'Cold plate'], ['ALETAS', 'Disipador'], ['AIRE', 'Caudal'], ['AMBIENTE', 'Ta']];
  return <SvgFrame title="Cadena de resistencia térmica" description="El calor viaja desde la unión del silicio por interfaz, base y aletas hacia el aire del gabinete y la habitación. El delta térmico aproximado es potencia por resistencia térmica total." viewBox="0 0 760 230">
    <Label x={18} y={22} color={Y}>DIAGRAMA ORIGINAL EVO · Tj ≈ Ta + P_disipada × ΣRθ (modelo en régimen)</Label>
    {nodes.map(([t, s], i) => <g key={t}><Node x={14 + i * 124} y={58} w={108} h={72} title={t} subtitle={s} color={i === 0 ? R : i >= 4 ? B : Y} />{i < nodes.length - 1 && <Arrow x1={122 + i * 124} y1={94} x2={134 + i * 124} y2={94} color={M} />}</g>)}
    <Label x={18} y={165} color={W}>Más aire caliente en el chasis → mayor Tj, aun con el mismo cooler y montaje.</Label>
    <Label x={18} y={189}>500 W disipados ≈500 W de calor al ambiente; “TDP 500 W” no mide el consumo instantáneo.</Label>
    <Label x={18} y={213} color={B}>Notebook / Mini PC: heatpipe + blower + chasis comparten presupuesto CPU/GPU/VRM.</Label>
  </SvgFrame>;
}

function IsrDpcDiagram() {
  return <SvgFrame title="Secuencia ISR y DPC en Windows" description="Un dispositivo emite IRQ; la ISR hace trabajo urgente breve y encola una DPC; la DPC completa trabajo a DISPATCH_LEVEL y luego continúan los hilos. Una DPC prolongada puede retrasar audio o presentación en ese procesador." viewBox="0 0 760 300">
    <Label x={18} y={22} color={Y}>DIAGRAMA ORIGINAL EVO · TIEMPO CONCEPTUAL EN UN MISMO LOGICAL PROCESSOR</Label>
    <Node x={18} y={54} w={110} h={60} title="Hardware" subtitle="IRQ" color={B} /><Arrow x1={128} y1={84} x2={166} y2={84} color={B} />
    <Node x={172} y={54} w={110} h={60} title="ISR" subtitle="DIRQL · urgente" color={R} /><Arrow x1={282} y1={84} x2={320} y2={84} color={Y} label="encola" />
    <Node x={326} y={54} w={140} h={60} title="DPC" subtitle="DISPATCH_LEVEL" color={Y} /><Arrow x1={466} y1={84} x2={504} y2={84} color={G} />
    <Node x={510} y={54} w={225} h={60} title="Hilos de audio / render" subtitle="Prioridad de hilo · Ring 3 / kernel" color={G} />
    <Label x={18} y={158} color={M}>CPU 0</Label><rect x="75" y="142" width="70" height="22" fill={R} /><rect x="145" y="142" width="300" height="22" fill={Y} /><rect x="445" y="142" width="260" height="22" fill={G} opacity="0.65" />
    <Label x={295} y={185} anchor="middle" color={Y}>DPC extensa o frecuente → posterga trabajo posterior</Label>
    <line x1="445" y1="132" x2="445" y2="205" stroke={R} strokeDasharray="4 4" />
    <Label x={18} y={230} color={W}>LatencyMon = screening por ventana; no prueba un frame perdido ni fija un umbral universal.</Label>
    <Label x={18} y={253}>Correlacioná timestamp + driver + ISR/DPC + PresentMon/audio; repetí A/B.</Label>
    <Label x={18} y={279} color={B}>WPR/WPA profundiza la traza; escribe evidencia local, no cambia drivers.</Label>
  </SvgFrame>;
}

function BootMapDiagram() {
  const stages = [
    ['01', ['UEFI /', 'POST'], 'Tiempo BIOS'], ['02', ['BOOT', 'MANAGER'], 'winload · BCD'], ['03', ['KERNEL +', 'DRIVERS'], 'boot / system'],
    ['04', ['SERVICIOS'], 'Auto + trigger'], ['05', ['INICIO DE', 'SESIÓN'], 'Winlogon'], ['06', ['USUARIO'], 'Run · tareas'],
  ] as const;
  return <SvgFrame title="Secuencia de arranque y ubicaciones de autoejecución" description="El arranque es secuencial con actividades superpuestas, no seis puertas paralelas. El tiempo BIOS es anterior al inicio de sesión y no baja por desactivar Spotify." viewBox="0 0 760 295">
    <Label x={18} y={22} color={Y}>DIAGRAMA ORIGINAL EVO · SEPARÁ TIEMPO UEFI, BOOT Y LOGON‑TO‑RESPONSIVE</Label>
    {stages.map(([n, lines, subtitle], i) => {
      const x = 14 + i * 124;
      const color = i < 3 ? B : Y;
      return <g key={n} data-node="true">
        <rect x={x} y={55} width={110} height={90} rx={9} fill="#101722" stroke={color} strokeWidth={1.8} />
        <text x={x + 55} y={75} textAnchor="middle" fill={color} fontSize={11} fontWeight={800}>{n}</text>
        {lines.map((line, lineIndex) => <text key={line} x={x + 55} y={94 + lineIndex * 14} textAnchor="middle" fill={W} fontSize={11.5} fontWeight={800}>{line}</text>)}
        <text x={x + 55} y={132} textAnchor="middle" fill={M} fontSize={9.5}>{subtitle}</text>
        {i < stages.length - 1 && <Arrow x1={x + 110} y1={100} x2={x + 122} y2={100} color={M} />}
      </g>;
    })}
    <rect x="390" y="175" width="350" height="93" rx="8" fill="#101722" stroke={Y} />
    <Label x={405} y={198} color={Y}>DÓNDE AUDITAR AUTOINICIO</Label>
    <Label x={405} y={220} color={W}>HKCU/HKLM Run + RunOnce · shell:startup</Label>
    <Label x={405} y={240} color={W}>Tasks · servicios · updaters · drivers</Label>
    <Label x={18} y={198} color={B}>No visible todo en una pestaña:</Label><Label x={18} y={220}>Administrador de tareas resume;</Label><Label x={18} y={240}>Autoruns amplía categorías;</Label><Label x={18} y={260}>WPA mide fases reales.</Label>
  </SvgFrame>;
}

function DiagnosticTreeDiagram() {
  return <SvgFrame title="Árbol de aislamiento forense" description="Preservar evidencia, reproducir el síntoma, reducir variables con entorno o carga, correlacionar registros, intervenir una sola cosa y repetir. Event 41 registra apagado no limpio, no la causa." viewBox="0 0 760 330">
    <Label x={18} y={22} color={Y}>DIAGRAMA ORIGINAL EVO · HIPÓTESIS ≠ CAUSA CONFIRMADA</Label>
    <Node x={255} y={42} w={250} h={48} title="1 · Síntoma + hora + contexto" color={Y} />
    <Arrow x1={380} y1={90} x2={380} y2={111} /><Node x={255} y={117} w={250} h={48} title="2 · Preservar dump + logs" color={B} />
    <Arrow x1={330} y1={165} x2={195} y2={190} color={B} /><Arrow x1={430} y1={165} x2={565} y2={190} color={B} />
    <Node x={60} y={196} w={270} h={58} title="3A · Entorno reducido" subtitle="Safe Mode / clean boot" color={B} />
    <Node x={430} y={196} w={270} h={58} title="3B · Carga focalizada" subtitle="CPU / RAM / GPU / E‑S" color={B} />
    <Arrow x1={195} y1={254} x2={325} y2={275} /><Arrow x1={565} y1={254} x2={435} y2={275} />
    <Node x={245} y={273} w={270} h={44} title="4 · Una intervención → re-test" color={G} />
    <rect x="18" y="52" width="190" height="104" rx="8" fill="#1d1319" stroke={R} />
    <Label x={30} y={75} color={R}>KERNEL‑POWER 41</Label><Label x={30} y={96} color={W}>= apagado no limpio</Label><Label x={30} y={115} color={W}>≠ PSU culpable</Label><Label x={30} y={136} color={M}>Mirá BugcheckCode</Label>
    <Label x={542} y={76} color={M}>Descarte cruzado:</Label><Label x={542} y={96} color={W}>WHEA · dump · temps</Label><Label x={542} y={115} color={W}>drivers · PSU · RAM</Label><Label x={542} y={136} color={W}>pieza conocida buena</Label>
  </SvgFrame>;
}

function DotRow({ y, values, color, label }: { y: number; values: number[]; color: string; label: string }) {
  return <g><Label x={18} y={y + 5} color={W}>{label}</Label>{values.map((v, i) => <circle key={i} cx={245 + (v - 94) * 22 + (i % 2 ? 4 : -4)} cy={y + (i % 3 - 1) * 4} r="6" fill={color} opacity="0.88" />)}</g>;
}

function ABEvidenceDiagram() {
  const a = [98, 100, 101, 99, 102, 100];
  const overlap = [100, 101, 99, 102, 101, 100];
  const shift = [108, 110, 109, 111, 108, 110];
  return <SvgFrame title="Dispersión A/B y clasificación de evidencia" description="Valores simulados: en el panel superior A y B se superponen, compatible con variación. Abajo B queda fuera de la dispersión observada de A en esa sesión; aún requiere controles y réplica para sostener mejora real." viewBox="0 0 760 315">
    <Label x={18} y={22} color={Y}>DATOS SIMULADOS PARA ENSEÑAR LECTURA · PUNTOS = MAYOR ES MEJOR</Label>
    {[94, 98, 102, 106, 110, 112].map((v) => { const x = 245 + (v - 94) * 22; return <g key={v}><line x1={x} y1="45" x2={x} y2="250" stroke="#263348" /><Label x={x} y={272} anchor="middle">{v}</Label></g>; })}
    <Label x={18} y={54} color={M}>RANGOS SUPERPUESTOS → VARIACIÓN</Label>
    <DotRow y={90} values={a} color={B} label="A · baseline" /><DotRow y={126} values={overlap} color={Y} label="B · ajuste" />
    <line x1="18" y1="153" x2="735" y2="153" stroke={M} />
    <Label x={18} y={178} color={M}>SEÑAL REPETIDA EN ESTA SESIÓN → REPLICAR</Label>
    <DotRow y={207} values={a} color={B} label="A · baseline" /><DotRow y={237} values={shift} color={G} label="B · ajuste" />
    <Label x={18} y={298} color={W}>A₁→B₁→B₂→A₂→A₃→B₃ · conservá corridas, ambiente y guardrails.</Label>
  </SvgFrame>;
}

export const TOMO01_DIAGRAM_META: Record<DiagramId, { title: string; badge: string }> = {
  method: { title: 'Método EVO', badge: 'DIAGRAMA ORIGINAL EVO' },
  'ram-channels': { title: 'Canales y ancho de banda', badge: 'CÁLCULO DERIVADO' },
  topology: { title: 'Mapa CPU · RAM · PCIe · PCH', badge: 'DIAGRAMA ORIGINAL EVO' },
  'data-journey': { title: 'El dato antes del píxel', badge: 'DIAGRAMA ORIGINAL EVO' },
  'latency-hierarchy': { title: 'Órdenes de magnitud', badge: 'APROXIMACIÓN DIDÁCTICA' },
  frametime: { title: 'Un segundo, dos experiencias', badge: 'ESCENARIO ILUSTRATIVO' },
  'render-queue': { title: 'La espera antes de GPU', badge: 'DIAGRAMA ORIGINAL EVO' },
  'power-limits': { title: 'Potencia sostenida y turbo', badge: 'DIAGRAMA CONCEPTUAL' },
  'thermal-chain': { title: 'Del die a la habitación', badge: 'MODELO TÉRMICO SIMPLIFICADO' },
  'isr-dpc': { title: 'IRQ → ISR → DPC → hilo', badge: 'DIAGRAMA ORIGINAL EVO' },
  'boot-map': { title: 'Arranque en fases', badge: 'DIAGRAMA ORIGINAL EVO' },
  'diagnostic-tree': { title: 'Aislar antes de reemplazar', badge: 'DIAGRAMA ORIGINAL EVO' },
  'ab-evidence': { title: 'Señal, ruido y réplica', badge: 'DATOS SIMULADOS · NO BENCHMARK' },
};

export const TechnicalDiagram: React.FC<{ id: DiagramId; caption?: string }> = ({ id, caption }) => {
  const meta = TOMO01_DIAGRAM_META[id];
  const body = (() => {
    switch (id) {
      case 'method': return <MethodDiagram />;
      case 'ram-channels': return <RamChannelsDiagram />;
      case 'topology': return <TopologyDiagram />;
      case 'data-journey': return <DataJourneyDiagram />;
      case 'latency-hierarchy': return <LatencyHierarchyDiagram />;
      case 'frametime': return <FrametimeDiagram />;
      case 'render-queue': return <RenderQueueDiagram />;
      case 'power-limits': return <PowerLimitsDiagram />;
      case 'thermal-chain': return <ThermalChainDiagram />;
      case 'isr-dpc': return <IsrDpcDiagram />;
      case 'boot-map': return <BootMapDiagram />;
      case 'diagnostic-tree': return <DiagnosticTreeDiagram />;
      case 'ab-evidence': return <ABEvidenceDiagram />;
    }
  })();
  return <figure className="t01-diagram"><div className="t01-diagram__meta"><span>{meta.badge}</span><strong>{meta.title}</strong></div><div className="t01-diagram__canvas" tabIndex={0} aria-label={`${meta.title}; en pantalla pequeña se puede desplazar horizontalmente`}>{body}</div>{caption && <figcaption>{caption}</figcaption>}</figure>;
};
