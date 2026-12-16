import React from 'react';
import { Arrow, B, G, Label, M, Node, R, SvgFrame, W, Y } from './DiagramPrimitives';
import type { DiagramId } from './types';

function CpuPipelineDiagram() {
  return <SvgFrame title="Pipeline conceptual de un núcleo fuera de orden" description="Búsqueda y predicción alimentan decodificación y renombrado; una ventana ROB y el planificador envían microoperaciones a ALU, memoria y SIMD; el retiro conserva orden arquitectural." viewBox="0 0 760 330">
    <Label x={18} y={22} color={Y}>MODELO MICROARQUITECTURAL · ANCHO, PUERTOS Y CACHÉS VARÍAN POR CPU</Label>
    <Node x={18} y={60} w={118} h={64} title="FETCH" subtitle="L1I + predictor" color={B} />
    <Arrow x1={136} y1={92} x2={158} y2={92} color={B} />
    <Node x={164} y={60} w={118} h={64} title="DECODE" subtitle="Instrucción → µops" color={B} />
    <Arrow x1={282} y1={92} x2={304} y2={92} />
    <Node x={310} y={60} w={128} h={64} title="RENAME" subtitle="Registros + ROB" />
    <Arrow x1={438} y1={92} x2={460} y2={92} />
    <Node x={466} y={60} w={128} h={64} title="SCHEDULER" subtitle="Operandos listos" />
    <Arrow x1={530} y1={124} x2={260} y2={161} color={G} /><Arrow x1={530} y1={124} x2={530} y2={161} color={G} /><Arrow x1={560} y1={124} x2={650} y2={161} color={G} />
    <Node x={178} y={168} w={160} h={62} title="INT / ALU" subtitle="Enteros · saltos" color={G} />
    <Node x={450} y={168} w={160} h={62} title="LOAD / STORE" subtitle="AGU · L1D · TLB" color={G} />
    <Node x={592} y={245} w={146} h={52} title="FP / SIMD" subtitle="Vector · matrix" color={G} />
    <Arrow x1={610} y1={199} x2={588} y2={199} color={M} /><Arrow x1={650} y1={230} x2={650} y2={240} color={M} />
    <Node x={345} y={245} w={150} h={52} title="RETIRE" subtitle="Orden visible" color={Y} />
    <Arrow x1={258} y1={230} x2={365} y2={242} color={Y} /><Arrow x1={450} y1={271} x2={500} y2={271} color={Y} /><Arrow x1={586} y1={271} x2={500} y2={271} color={Y} />
    <path d="M75 60 C75 22 360 32 360 58" fill="none" stroke={R} strokeWidth="2" strokeDasharray="6 5" />
    <Label x={92} y={44} color={R}>Fallo de salto → flush + redirect</Label>
    <Label x={18} y={170} color={M}>Stalls:</Label><Label x={18} y={190} color={W}>dependencia</Label><Label x={18} y={210} color={W}>cache/TLB miss</Label><Label x={18} y={230} color={W}>puerto ocupado</Label>
    <Label x={18} y={318} color={B}>Fuera de orden ejecuta; retiro en orden preserva la semántica.</Label>
  </SvgFrame>;
}

function SmtHybridDiagram() {
  return <SvgFrame title="SMT y arquitectura híbrida son mecanismos distintos" description="SMT mantiene dos contextos sobre recursos compartidos de un núcleo. En SKU híbridos, P-cores y E-cores son núcleos distintos; Thread Director informa al planificador del sistema operativo." viewBox="0 0 760 335">
    <Label x={18} y={22} color={Y}>TOPOLOGÍA Y CLASES · NO TODO INTEL ES HÍBRIDO NI TODO AMD USA P/E‑CORES</Label>
    <Label x={18} y={50} color={B} size={14}>SMT · DOS HILOS, UN MOTOR COMPARTIDO</Label>
    <Node x={18} y={70} w={120} h={54} title="HILO 0" subtitle="Estado arqu." color={B} /><Node x={18} y={142} w={120} h={54} title="HILO 1" subtitle="Estado arqu." color={B} />
    <Arrow x1={138} y1={97} x2={176} y2={118} color={B} /><Arrow x1={138} y1={169} x2={176} y2={144} color={B} />
    <Node x={182} y={82} w={150} h={102} title="NÚCLEO" subtitle="Scheduler + caché" />
    <Node x={365} y={82} w={120} h={102} title="PUERTOS" subtitle="ALU · LSU · SIMD" color={G} /><Arrow x1={332} y1={133} x2={359} y2={133} color={G} />
    <Label x={18} y={223} color={W}>2 hilos ≠ 2 núcleos ni +100 % garantizado.</Label>
    <line x1="512" y1="42" x2="512" y2="304" stroke="#314056" />
    <Label x={532} y={50} color={Y} size={14}>HÍBRIDO · CLASES DE NÚCLEO</Label>
    <Node x={532} y={70} w={95} h={60} title="P‑CORE" subtitle="Alto ST" color={Y} /><Node x={642} y={70} w={95} h={60} title="E‑CORE" subtitle="Área/throughput" subtitleSize={9.2} color={G} />
    <Node x={532} y={158} w={205} h={54} title="THREAD DIRECTOR" subtitle="Telemetría + clases" color={B} />
    <Arrow x1={580} y1={130} x2={600} y2={152} /><Arrow x1={690} y1={130} x2={670} y2={152} />
    <Node x={532} y={240} w={205} h={54} title="WINDOWS SCHEDULER" subtitle="Prioridad + afinidad + QoS" color={B} />
    <Arrow x1={635} y1={212} x2={635} y2={234} color={B} />
    <Label x={18} y={276} color={M}>AMD: CCD/CCX + CPPC → preferencias de núcleo.</Label>
    <Label x={18} y={300} color={W}>Verificá SKU, ISA/extensiones, firmware y build del SO antes de fijar afinidades.</Label>
    <Label x={18} y={324} color={R}>Una prueba de afinidad es temporal y reversible; Realtime no es optimización.</Label>
  </SvgFrame>;
}

function RamOrganizationDiagram() {
  return <SvgFrame title="Organización jerárquica de memoria DDR" description="El controlador selecciona canal, rango y banco; activar una fila carga el row buffer y luego una columna entrega datos tras CAS. Un conflicto exige precharge y activate adicionales." viewBox="0 0 760 305">
    <Label x={18} y={22} color={Y}>CANAL → RANK → BANCO → FILA / COLUMNA · DOS CARAS FÍSICAS NO CERTIFICAN 2R</Label>
    <Node x={18} y={90} w={120} h={78} title="IMC" subtitle="Controlador" />
    <Arrow x1={138} y1={112} x2={175} y2={86} label="CH A" /><Arrow x1={138} y1={146} x2={175} y2={194} label="CH B" />
    <Node x={182} y={54} w={135} h={66} title="DIMM A" subtitle="Rank 0 / Rank 1" color={B} /><Node x={182} y={176} w={135} h={66} title="DIMM B" subtitle="Rank 0 / Rank 1" color={B} />
    <Arrow x1={317} y1={87} x2={352} y2={87} color={B} />
    <Node x={358} y={48} w={145} h={78} title="BANK GROUP" subtitle="Bancos paralelos" color={G} />
    <Arrow x1={503} y1={87} x2={535} y2={87} color={G} />
    <Node x={541} y={48} w={195} h={78} title="ROW BUFFER" subtitle="Fila activa → columnas" color={Y} />
    <Label x={358} y={158} color={W}>ACT → tRCD → READ → tCL → datos</Label>
    <Label x={358} y={182} color={M}>Otra fila: PRE (tRP) → ACT (tRCD)</Label>
    <rect x="358" y="205" width="378" height="45" rx="6" fill="#0c2233" stroke={B} />
    <Label x={370} y={224} color={B}>DDR5 DIMM: subcanal A 32b + subcanal B 32b</Label><Label x={370} y={241} color={W}>BL16 · on‑die ECC ≠ ECC extremo a extremo</Label>
    <Label x={18} y={282} color={W}>tCL(ns) = CL × 2000 / MT/s · la latencia total incluye banco, controlador y fabric.</Label>
  </SvgFrame>;
}

function GpuArchitectureDiagram() {
  return <SvgFrame title="Bloques funcionales de una GPU" description="El front end distribuye grupos de trabajo entre bloques SM, CU o equivalentes con SIMD, texturas y memoria compartida; fabric y L2 conectan VRAM y backends de raster, RT y video." viewBox="0 0 760 330">
    <Label x={18} y={22} color={Y}>DIAGRAMA VENDOR‑NEUTRAL · SM ≠ CU ≠ XE‑CORE EN CONTEO INTERMARCA</Label>
    <Node x={18} y={55} w={145} h={66} title="FRONT END" subtitle="Work distributor" />
    <Arrow x1={163} y1={88} x2={202} y2={88} />
    {[0, 1, 2].map((i) => <g key={i} data-node="true"><rect x={208 + i * 160} y={48} width={146} height={150} rx="9" fill="#101722" stroke={i === 1 ? G : B} strokeWidth="1.8" />
      <text x={281 + i * 160} y={72} textAnchor="middle" fill={W} fontSize="14" fontWeight="800">{['SM / CU 0', 'SM / CU 1', 'SM / CU N'][i]}</text>
      <Label x={220 + i * 160} y={99} color={G}>SIMD / ALU</Label><Label x={220 + i * 160} y={121} color={W}>Tensor / matrix</Label><Label x={220 + i * 160} y={143} color={B}>TMU + L1/Shared</Label><Label x={220 + i * 160} y={165} color={M}>Registros + warp</Label>
    </g>)}
    <Arrow x1={274} y1={198} x2={335} y2={226} color={M} /><Arrow x1={440} y1={198} x2={440} y2={226} color={M} /><Arrow x1={605} y1={198} x2={540} y2={226} color={M} />
    <Node x={250} y={232} w={380} h={54} title="L2 + FABRIC / COHERENCIA" subtitle="Particionada o unificada según diseño" color={Y} />
    <Node x={18} y={232} w={180} h={54} title="RT / RASTER / ROP" subtitle="BVH · depth · color" color={R} />
    <Node x={660} y={48} w={80} h={150} title="VRAM" subtitle="GDDR" color={G} />
    <Arrow x1={630} y1={258} x2={700} y2={202} color={G} label="BW" />
    <Label x={18} y={314} color={W}>Encode/decode usa motores dedicados ≠ 3D engine · iGPU comparte pool RAM y potencia CPU.</Label>
  </SvgFrame>;
}

function GraphicsPipelineDiagram() {
  const stages = [['CPU', 'Escena + draws'], ['COMANDOS', 'DX12 / Vulkan'], ['VÉRTICES', 'Transform / cull'], ['RASTER', 'Triángulo → pixel'], ['SHADE / RT', 'Material + BVH'], ['OUTPUT', 'Depth + blend'], ['PRESENT', 'Flip / scanout']];
  return <SvgFrame title="Pipeline de un fotograma rasterizado" description="La CPU envía comandos; geometría, rasterización, shading, salida y presentación transforman la escena. Compute y ray tracing alimentan recursos y barreras sincronizan dependencias." viewBox="0 0 760 285">
    <Label x={18} y={22} color={Y}>FLUJO SIMPLIFICADO · EL MOTOR PUEDE USAR DEFERRED, FORWARD+, COMPUTE O RT</Label>
    {stages.map(([title, sub], i) => <g key={title}><Node x={12 + i * 107} y={62} w={94} h={74} title={title} titleSize={title === 'COMANDOS' ? 11.5 : 15} subtitle={sub} subtitleSize={10} color={i < 2 ? B : i === 4 ? R : G} />{i < stages.length - 1 && <Arrow x1={106 + i * 107} y1={99} x2={116 + i * 107} y2={99} color={M} />}</g>)}
    <Node x={225} y={176} w={150} h={54} title="COMPUTE" subtitle="Culling · particles" color={B} /><Node x={430} y={176} w={150} h={54} title="DENOISE / POST" subtitle="RT · TAA · upscale" color={Y} />
    <path d="M300 176 L300 141" stroke={B} strokeWidth="2" strokeDasharray="5 4" /><path d="M505 176 L505 141" stroke={Y} strokeWidth="2" strokeDasharray="5 4" />
    <Label x={18} y={188} color={R}>Barreras:</Label><Label x={18} y={209} color={W}>demasiadas → serializan</Label><Label x={18} y={229} color={W}>ausentes → carrera</Label>
    <Label x={18} y={264} color={W}>Resolución pesa más en píxeles; objetos/draws pueden limitar CPU; overdraw repite shading.</Label>
  </SvgFrame>;
}

function PcieLinkBudgetDiagram() {
  const rows = [
    ['PCIe 3.0 · 8 GT/s', 0.985, Y], ['PCIe 4.0 · 16 GT/s', 1.969, B], ['PCIe 5.0 · 32 GT/s', 3.938, G],
  ] as const;
  return <SvgFrame title="Ancho de banda teórico PCIe por dirección" description="Con codificación 128b/130b, cada lane entrega aproximadamente 0,985, 1,969 y 3,938 GB/s brutos por dirección en PCIe 3.0, 4.0 y 5.0. El protocolo reduce el útil." viewBox="0 0 760 310">
    <Label x={18} y={22} color={Y}>CÁLCULO DERIVADO · GT/s × 128/130 ÷ 8 × LANES · UNA DIRECCIÓN</Label>
    <Label x={270} y={50} color={M}>x1 / lane</Label><Label x={390} y={50} color={M}>x4</Label><Label x={510} y={50} color={M}>x8</Label><Label x={630} y={50} color={M}>x16</Label>
    {rows.map(([name, perLane, color], i) => <g key={name} data-node="true">
      <Label x={18} y={94 + i * 62} color={W}>{name}</Label>
      {[1, 4, 8, 16].map((lanes, j) => <g key={lanes}><rect x={242 + j * 120} y={68 + i * 62} width={110} height={38} rx="6" fill="#101722" stroke={color} /><text x={297 + j * 120} y={93 + i * 62} textAnchor="middle" fill={color} fontSize="14" fontWeight="800">{(perLane * lanes).toFixed(2).replace('.', ',')} GB/s</text></g>)}
    </g>)}
    <Label x={18} y={263} color={W}>PCIe 1.0/2.0 usan 8b/10b · 6.0/7.0 usan PAM4 + FLIT: no aplicar esta fórmula.</Label>
    <Label x={18} y={288} color={B}>El enlace puede bajar a x1 / Gen1 en idle para ahorrar energía: medí bajo carga.</Label>
  </SvgFrame>;
}

function FrameGenerationDiagram() {
  return <SvgFrame title="Separación entre simulación, render y cuadros generados" description="La simulación y entrada avanzan en cuadros reales R0, R1 y R2. Frame generation interpola G0 y G1 entre vecinos renderizados y duplica presentaciones en este ejemplo, sin duplicar actualizaciones de input." viewBox="0 0 760 310">
    <Label x={18} y={22} color={Y}>ESCENARIO ILUSTRATIVO · BASE 60 FPS → 120 PRESENTADOS · LA LATENCIA NO SE REDUCE A LA MITAD</Label>
    <Label x={18} y={65} color={W}>Simulación / input</Label>
    {[0, 1, 2, 3].map((i) => <g key={i} data-node="true"><circle cx={185 + i * 170} cy={60} r="17" fill={B} /><text x={185 + i * 170} y={65} textAnchor="middle" fill="#071019" fontWeight="900">I{i}</text></g>)}
    <Label x={18} y={137} color={W}>Render real</Label>
    {[0, 1, 2, 3].map((i) => <Node key={i} x={157 + i * 170} y={110} w={56} h={46} title={`R${i}`} color={G} />)}
    <Label x={18} y={215} color={W}>Presentado</Label>
    {[0, 1, 2].map((i) => <g key={i}><g data-node="true"><rect x={157 + i * 170} y={190} width={56} height={44} rx="7" fill="#101722" stroke={G} strokeWidth="2" /><text x={185 + i * 170} y={218} textAnchor="middle" fill={G} fontWeight="800">R{i}</text></g>
      <g data-node="true"><rect x={242 + i * 170} y={190} width={56} height={44} rx="7" fill="#101722" stroke={Y} strokeDasharray="5 3" strokeWidth="2" /><text x={270 + i * 170} y={218} textAnchor="middle" fill={Y} fontWeight="800">G{i}</text></g></g>)}
    <Arrow x1={185} y1={252} x2={355} y2={252} color={B} label="nueva entrada simulada → R1" />
    <Label x={18} y={288} color={W}>Reportá FPS base/renderizados y presentados · pacing + artefactos + versión + modo baja latencia.</Label>
  </SvgFrame>;
}

function MotherboardVrmDiagram() {
  return <SvgFrame title="Etapa VRM síncrona de motherboard" description="Doce volt alimentan power stages controlados por PWM; inductor y capacitores filtran hacia Vcore. El controlador ajusta por realimentación y el disipador retira las pérdidas de conversión." viewBox="0 0 760 290">
    <Label x={18} y={22} color={Y}>MODELO DC‑DC BUCK · FASES EN PARALELO REPARTEN CORRIENTE Y RIZADO</Label>
    <Node x={18} y={70} w={118} h={70} title="EPS 12 V" subtitle="Desde PSU" color={B} /><Arrow x1={136} y1={105} x2={169} y2={105} color={B} />
    <Node x={175} y={70} w={150} h={70} title="POWER STAGE" subtitle="High + low side" color={R} /><Arrow x1={325} y1={105} x2={357} y2={105} />
    <Node x={363} y={70} w={115} h={70} title="INDUCTOR" subtitle="Corriente media" /><Arrow x1={478} y1={105} x2={510} y2={105} />
    <Node x={516} y={70} w={105} h={70} title="CAPS" subtitle="Transitorios" /><Arrow x1={621} y1={105} x2={650} y2={105} color={G} />
    <Node x={656} y={70} w={86} h={70} title="VCORE" subtitle="p.ej. 1,1 V" color={G} />
    <Node x={175} y={185} w={150} h={54} title="PWM CONTROLLER" titleSize={12.2} subtitle="Feedback + OCP" color={Y} />
    <path d="M250 185 L250 144" stroke={Y} strokeWidth="2" /><path d="M700 140 L700 212 L330 212" fill="none" stroke={Y} strokeDasharray="5 4" />
    <rect x="175" y="47" width="150" height="15" rx="4" fill={R} opacity="0.65" /><Label x={338} y={58} color={R}>Disipador VR: pérdidas ≈ calor</Label>
    <Label x={363} y={196} color={W}>90 W / 1,1 V ≈ 82 A (derivado)</Label><Label x={363} y={220} color={M}>η=90 % → ~10 W de pérdida total</Label>
    <Label x={18} y={270} color={B}>“8+2 fases” no basta: componentes, PCB, firmware, airflow y carga sostenida deciden.</Label>
  </SvgFrame>;
}

function PcieLaneMapDiagram() {
  return <SvgFrame title="Ejemplo ilustrativo de lanes directos y chipset" description="La CPU alimenta GPU x16 bifurcable y un M.2 x4; otro enlace x4 conecta el PCH que comparte M.2, SATA, USB y red. Poblar M.2_3 puede desactivar SATA según el manual." viewBox="0 0 760 355">
    <Label x={18} y={22} color={Y}>TOPOLOGÍA ILUSTRATIVA · NO CORRESPONDE A UN MODELO: EL MANUAL MANDA</Label>
    <Node x={270} y={45} w={220} h={72} title="CPU / SoC" subtitle="PCIe root + IMC" />
    <Node x={18} y={182} w={155} h={58} title="SLOT x16 físico" subtitle="x16 o x8/x8 CPU" color={G} />
    <Node x={202} y={182} w={150} h={58} title="M.2_1" subtitle="PCIe x4 CPU" color={G} />
    <Node x={480} y={160} w={250} h={64} title="CHIPSET / PCH" subtitle="Uplink compartido · ejemplo x4" color={Y} />
    <Arrow x1={320} y1={117} x2={125} y2={176} color={G} label="16 lanes" /><Arrow x1={380} y1={117} x2={300} y2={176} color={G} label="4 lanes" /><Arrow x1={450} y1={117} x2={565} y2={154} color={Y} label="uplink x4" />
    <Node x={390} y={270} w={100} h={48} title="M.2_2" color={B} /><Node x={505} y={270} w={100} h={48} title="SATA" color={B} /><Node x={620} y={270} w={110} h={48} title="USB + LAN" color={B} />
    <Arrow x1={540} y1={224} x2={455} y2={264} color={B} /><Arrow x1={600} y1={224} x2={555} y2={264} color={B} /><Arrow x1={650} y1={224} x2={675} y2={264} color={B} />
    <rect x="18" y="270" width="334" height="56" rx="7" fill="#1d1319" stroke={R} />
    <Label x={30} y={291} color={R}>CONDICIÓN DE EJEMPLO</Label><Label x={30} y={312} color={W}>M.2_3 poblado → SATA_5/6 off o slot pasa x8</Label>
    <Label x={18} y={344} color={W}>Suma tráfico concurrente detrás del PCH; no confundir largo del slot con ancho eléctrico.</Label>
  </SvgFrame>;
}

function SsdArchitectureDiagram() {
  return <SvgFrame title="Cadena interna de un SSD NVMe" description="Las colas NVMe llegan al controlador con DRAM o HMB, ECC y FTL; canales NAND almacenan páginas y una caché SLC absorbe ráfagas. Garbage collection recicla bloques y puede elevar escritura interna." viewBox="0 0 760 320">
    <Label x={18} y={22} color={Y}>NAND PROGRAMA POR PÁGINA Y BORRA POR BLOQUE · FOB ≠ ESTADO ESTABLE</Label>
    <Node x={18} y={72} w={115} h={66} title="NVMe" subtitle="Colas + comandos" color={B} /><Arrow x1={133} y1={105} x2={163} y2={105} color={B} />
    <Node x={169} y={56} w={195} h={98} title="CONTROLADOR" subtitle="FTL · ECC · wear leveling" />
    <Node x={405} y={48} w={145} h={50} title="DRAM / HMB" subtitle="Mapas + metadata" color={B} /><Arrow x1={364} y1={78} x2={399} y2={78} color={B} />
    <Node x={405} y={116} w={145} h={50} title="SLC CACHE" subtitle="Ráfaga → plegado" color={G} /><Arrow x1={364} y1={130} x2={399} y2={130} color={G} />
    {[0, 1, 2].map((i) => <Node key={i} x={594} y={38 + i * 74} w={145} h={56} title={`NAND CH ${i}`} subtitle="TLC / QLC · bloques" color={G} />)}
    <Arrow x1={550} y1={141} x2={588} y2={74} color={G} /><Arrow x1={550} y1={141} x2={588} y2={141} color={G} /><Arrow x1={550} y1={141} x2={588} y2={208} color={G} />
    <Node x={169} y={204} w={381} h={60} title="GARBAGE COLLECTION + WEAR LEVELING" subtitle="Válidas → bloque nuevo → erase bloque viejo" color={Y} />
    <path d="M594 222 L555 234" stroke={Y} strokeWidth="2" strokeDasharray="6 4" /><path d="M364 178 L364 199" stroke={Y} strokeWidth="2" strokeDasharray="6 4" />
    <Label x={18} y={213} color={R}>Agotar SLC:</Label><Label x={18} y={235} color={W}>cae tasa sostenida</Label><Label x={18} y={255} color={M}>Write amplification</Label>
    <Label x={18} y={300} color={W}>SNIA PTS: preacondicionar + declarar steady state, bloque, R/W, QD, TC y latencia.</Label>
  </SvgFrame>;
}

function StorageQdLatencyDiagram() {
  return <SvgFrame title="Concurrencia, throughput y latencia de cola" description="Curvas conceptuales normalizadas: al aumentar profundidad de cola, IOPS crecen hasta saturación mientras la latencia permanece acotada al principio y luego escala con la espera de cola." viewBox="0 0 760 310">
    <Label x={18} y={22} color={Y}>CURVAS CONCEPTUALES NORMALIZADAS · NO SON MEDICIÓN DE UN SSD</Label>
    <line x1="80" y1="245" x2="710" y2="245" stroke={M} /><line x1="80" y1="48" x2="80" y2="245" stroke={M} />
    <path d="M80 238 C160 190 240 125 330 92 C430 70 550 64 705 62" fill="none" stroke={G} strokeWidth="4" />
    <path d="M80 231 C250 226 380 216 470 190 C560 155 620 88 705 48" fill="none" stroke={R} strokeWidth="3" />
    {[1, 2, 4, 8, 16, 32].map((qd, i) => <Label key={qd} x={80 + i * 125} y={270} anchor="middle">QD {qd}</Label>)}
    <Label x={18} y={62} color={M}>Escala</Label><Label x={18} y={82} color={M}>relativa</Label>
    <rect x="100" y="45" width="16" height="4" fill={G} /><Label x={125} y={51} color={G}>IOPS / throughput → satura el dispositivo/ruta</Label>
    <rect x="100" y="292" width="16" height="4" fill={R} /><Label x={125} y={298} color={R}>Latencia → espera de servicio + espera en cola</Label>
    <Label x={465} y={182} color={W}>Ley de Little:</Label><Label x={465} y={204} color={Y}>L = λ × W</Label><Label x={465} y={226}>IOPS × segundos</Label>
  </SvgFrame>;
}

function PsuPowerChainDiagram() {
  return <SvgFrame title="Cadena funcional de una fuente ATX" description="La red AC atraviesa protecciones, EMI, corrección de factor de potencia y conversión DC-DC para entregar raíles de 12, 5 y 3,3 volt. Las pérdidas salen como calor y las protecciones supervisan fallas." viewBox="0 0 760 310">
    <Label x={18} y={22} color={R}>CARCASA CERRADA · ALTA TENSIÓN INTERNA · NO ABRIR PARA UNA PRÁCTICA</Label>
    <Node x={18} y={70} w={100} h={68} title="RED AC" subtitle="115 / 230 V" color={R} /><Arrow x1={118} y1={104} x2={147} y2={104} color={R} />
    <Node x={153} y={70} w={120} h={68} title="EMI + PROT." subtitle="Fusible · trans." color={Y} /><Arrow x1={273} y1={104} x2={302} y2={104} />
    <Node x={308} y={70} w={115} h={68} title="PFC + BUS" subtitle="DC alta tensión" color={Y} /><Arrow x1={423} y1={104} x2={452} y2={104} />
    <Node x={458} y={70} w={120} h={68} title="DC / DC" subtitle="Aislación + regul." color={G} />
    <Node x={628} y={42} w={110} h={50} title="+12 V" subtitle="CPU / GPU" color={G} /><Node x={628} y={108} w={110} h={50} title="5 V / 3,3 V" subtitle="Lógica / SATA" color={B} />
    <Arrow x1={578} y1={90} x2={622} y2={70} color={G} /><Arrow x1={578} y1={120} x2={622} y2={132} color={B} />
    <Node x={153} y={190} w={270} h={56} title="SUPERVISOR · OCP / OVP / SCP / OTP" titleSize={10.5} subtitle="Protección requiere ensayo, no sólo logo" color={Y} />
    <Node x={458} y={190} w={280} h={56} title="PÉRDIDAS = CALOR" subtitle="P_AC = P_DC / eficiencia" color={R} />
    <Label x={18} y={279} color={W}>80 PLUS = eficiencia en protocolo · ATX 3.1 = diseño eléctrico/conectores: ejes complementarios.</Label>
  </SvgFrame>;
}

function CaseAirflowDiagram() {
  return <SvgFrame title="Ruta de aire en un gabinete desktop" description="Entradas frontales e inferiores llevan aire fresco a GPU, CPU y VRM; salidas traseras y superiores expulsan aire caliente. Un atajo de recirculación devuelve exhaust al intake y reduce enfriamiento útil." viewBox="0 0 760 335">
    <Label x={18} y={22} color={Y}>PRESIÓN = RESULTADO DE FANS + FILTROS + RESTRICCIÓN · MEDIR CON PANEL CERRADO</Label>
    <rect x="150" y="45" width="485" height="245" rx="10" fill="#0b111b" stroke={M} strokeWidth="2" />
    <rect x="195" y="195" width="390" height="52" rx="6" fill="#101722" stroke={G} /><Label x={212} y={226} color={G}>GPU + PSU shroud</Label>
    <Node x={290} y={82} w={145} h={80} title="CPU + COOLER" subtitle="VRM arriba/izq." color={Y} />
    <rect x="152" y="75" width="18" height="65" fill={B} /><rect x="152" y="154" width="18" height="65" fill={B} /><rect x="152" y="230" width="18" height="45" fill={B} />
    <rect x="615" y="65" width="18" height="65" fill={R} /><rect x="480" y="45" width="95" height="12" fill={R} />
    <Arrow x1={48} y1={105} x2={140} y2={105} color={B} label="INTAKE" /><Arrow x1={48} y1={185} x2={140} y2={185} color={B} /><Arrow x1={300} y1={318} x2={300} y2={255} color={B} label="FRESCO" />
    <Arrow x1={440} y1={120} x2={610} y2={98} color={R} label="EXHAUST" /><Arrow x1={390} y1={82} x2={510} y2={58} color={R} />
    <path d="M610 145 C710 160 700 250 585 238" fill="none" stroke={R} strokeDasharray="6 5" strokeWidth="2" />
    <Label x={635} y={205} color={R}>Recirculación</Label><Label x={650} y={224} color={M}>evitar atajo</Label>
    <Label x={18} y={315} color={W}>Notebook/Mini PC: despejá rejillas; blower + heatpipe comparten presupuesto térmico.</Label>
  </SvgFrame>;
}

function WindowsArchitectureDiagram() {
  return <SvgFrame title="Capas principales de arquitectura Windows" description="Aplicaciones y servicios ejecutan en modo usuario; DWM compone escritorio. Interfaces controladas cruzan al ejecutivo y kernel, drivers y HAL para llegar a hardware. Un driver comparte privilegios de kernel." viewBox="0 0 760 345">
    <Label x={18} y={22} color={Y}>MODELO CONCEPTUAL · ADMINISTRADOR SIGUE EN USER MODE</Label>
    <rect x="18" y="42" width="724" height="100" rx="9" fill="#0c2233" stroke={B} />
    <Label x={30} y={62} color={B}>MODO USUARIO · RING 3</Label>
    <Node x={35} y={76} w={145} h={48} title="APLICACIONES" color={B} /><Node x={200} y={76} w={145} h={48} title="SERVICIOS" subtitle="SCM · svchost" color={B} /><Node x={365} y={76} w={145} h={48} title="DWM / SHELL" color={B} /><Node x={530} y={76} w={190} h={48} title="RUNTIME / API" color={B} />
    <line x1="18" y1="161" x2="742" y2="161" stroke={Y} strokeWidth="2" strokeDasharray="8 5" /><Label x={380} y={156} anchor="middle" color={Y}>SYSTEM CALLS / RPC / ALPC · FRONTERA DE PRIVILEGIO</Label>
    <rect x="18" y="176" width="724" height="112" rx="9" fill="#101722" stroke={Y} />
    <Label x={30} y={196} color={Y}>MODO KERNEL · RING 0</Label>
    <Node x={35} y={210} w={200} h={56} title="EXECUTIVO" subtitle="Memory · I/O · Objetos" /><Node x={255} y={210} w={140} h={56} title="KERNEL" subtitle="Scheduler · DPC" /><Node x={415} y={210} w={145} h={56} title="DRIVERS" subtitle="WDDM · stor · USB" color={R} /><Node x={580} y={210} w={140} h={56} title="HAL" subtitle="Plataforma" color={G} />
    <Arrow x1={380} y1={288} x2={380} y2={306} color={G} />
    <Label x={380} y={332} anchor="middle" color={G}>HARDWARE · CPU · RAM · PCIe · INTERRUPCIONES</Label>
  </SvgFrame>;
}

function VirtualMemoryDiagram() {
  return <SvgFrame title="Memoria virtual, working set, standby y pagefile" description="Cada proceso ve direcciones virtuales traducidas a páginas RAM. Páginas limpias de archivos pueden re-leerse del archivo; páginas privadas modificadas necesitan pagefile si se desalojan. Commit mide backing comprometido." viewBox="0 0 760 282">
    <Label x={18} y={20} color={Y}>PAGEFILE USADO ≠ RAM INSUFICIENTE · HARD FAULT + PRESIÓN + SÍNTOMA</Label>
    <g data-node="true"><rect x="18" y="46" width="145" height="112" rx="9" fill="#101722" stroke={B} strokeWidth="1.8" /><text x="90.5" y="70" textAnchor="middle" fill={W} fontSize="15" fontWeight="800">PROCESO</text><Label x={32} y={90} size={10.5}>Espacio virtual</Label><Label x={32} y={112} color={W}>Código / DLL</Label><Label x={32} y={132} color={W}>Heap privado</Label><Label x={32} y={151} color={W}>Mapped file</Label></g>
    <Arrow x1={163} y1={102} x2={204} y2={102} color={B} label="PTE/TLB" />
    <g data-node="true"><rect x="210" y="46" width="195" height="112" rx="9" fill="#101722" stroke={G} strokeWidth="1.8" /><text x="307.5" y="70" textAnchor="middle" fill={W} fontSize="15" fontWeight="800">RAM FÍSICA</text><Label x={226} y={90} size={10.5}>Working sets</Label><Label x={226} y={112} color={G}>Active · Modified</Label><Label x={226} y={132} color={B}>Standby / caché</Label><Label x={226} y={151} color={M}>Free / Zeroed</Label></g>
    <Node x={540} y={36} w={195} h={56} title="ARCHIVO / IMAGEN" titleSize={13.5} subtitle="Releer página limpia" color={B} />
    <Node x={540} y={116} w={195} h={56} title="PAGEFILE.SYS" subtitle="Privada modificada" color={Y} />
    <Arrow x1={405} y1={76} x2={534} y2={64} color={B} label="hard fault" /><Arrow x1={405} y1={132} x2={534} y2={144} color={Y} label="page out/in" />
    <rect x="210" y="192" width="525" height="70" rx="8" fill="#101722" stroke={R} />
    <Label x={226} y={212} color={R}>COMMIT CHARGE / LIMIT</Label><Label x={226} y={234} color={W}>Private bytes comprometidos / backing RAM + pagefile</Label><Label x={226} y={254} color={M}>Commit alto ≠ working set alto · dump y OOM importan</Label>
    <Label x={18} y={190} color={W}>Available =</Label><Label x={18} y={210} color={W}>Standby + Free</Label><Label x={18} y={230} color={W}>+ Zeroed</Label><Label x={18} y={258} color={M}>No confundir con “Free”</Label>
  </SvgFrame>;
}

function PercentileDistributionDiagram() {
  const a = [0, 0, 30, 45, 20, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const b = [0, 54, 38, 1, 0, 0, 2, 0, 0, 0, 2, 1, 2, 0, 0, 0];
  return <SvgFrame title="Distribuciones de frametime con el mismo promedio" description="Escenario ilustrativo de 100 frames por condición y media aritmética de frametime de 12 ms en ambas. A llega hasta 24 ms; B concentra 92 frames en 8–12 ms y tiene una cola hasta 52 ms." viewBox="0 0 760 320">
    <Label x={18} y={22} color={Y}>ESCENARIO ILUSTRATIVO · N=100 CADA UNA · MEDIA ARITMÉTICA = 12 ms EN A Y B</Label>
    {[0, 1].map((row) => {
      const data = row ? b : a; const base = row ? 262 : 122; const color = row ? R : G;
      return <g key={row}><Label x={18} y={base - 50} color={color} size={15}>{row ? 'B · media igual, cola pesada' : 'A · cadencia concentrada'}</Label>
        <line x1="175" y1={base} x2="728" y2={base} stroke={M} />
        {data.map((v, i) => <rect key={i} x={180 + i * 33} y={base - (v ? Math.max(4, v * 1.5) : 0)} width="23" height={v ? Math.max(4, v * 1.5) : 0} rx="2" fill={color} opacity={i > 11 && row ? 0.65 : 0.9} />)}
      </g>;
    })}
    {[4, 8, 12, 16, 24, 40, 60].map((ms) => <Label key={ms} x={180 + ms / 64 * 528} y={284} size={10.5} anchor="middle">{ms} ms</Label>)}
    <line x1="175" y1="145" x2="728" y2="155" stroke="#314056" strokeDasharray="4 5" />
    <Label x={18} y={312} color={W}>Low 1 % EVO = 1000 / media del 1 % de frametimes más lentos · k = ceil(N×0,01)</Label>
  </SvgFrame>;
}

export const TOMO01_EXPANSION_DIAGRAM_META = {
  'cpu-pipeline': { title: 'Dentro del núcleo', badge: 'DIAGRAMA ORIGINAL EVO' },
  'smt-hybrid': { title: 'Hilos, motores y clases', badge: 'DIAGRAMA ORIGINAL EVO' },
  'ram-organization': { title: 'Del canal a la columna', badge: 'MODELO JERÁRQUICO DDR' },
  'gpu-architecture': { title: 'Bloques de cómputo gráfico', badge: 'DIAGRAMA ORIGINAL EVO' },
  'graphics-pipeline': { title: 'Del draw call al present', badge: 'DIAGRAMA ORIGINAL EVO' },
  'pcie-link-budget': { title: 'Presupuesto PCIe por lanes', badge: 'CÁLCULO DERIVADO' },
  'frame-generation': { title: 'Renderizado vs presentado', badge: 'ESCENARIO ILUSTRATIVO' },
  'motherboard-vrm': { title: 'Conversión y realimentación', badge: 'CÁLCULO + MODELO EVO' },
  'pcie-lane-map': { title: 'CPU directa y PCH compartido', badge: 'TOPOLOGÍA ILUSTRATIVA' },
  'ssd-architecture': { title: 'FTL, caché y NAND', badge: 'DIAGRAMA ORIGINAL EVO' },
  'storage-qd-latency': { title: 'Cola, IOPS y espera', badge: 'MODELO CONCEPTUAL' },
  'psu-power-chain': { title: 'De AC a raíles protegidos', badge: 'DIAGRAMA ORIGINAL EVO' },
  'case-airflow': { title: 'Ruta útil del aire', badge: 'DIAGRAMA ORIGINAL EVO' },
  'windows-architecture': { title: 'User mode y kernel mode', badge: 'DIAGRAMA ORIGINAL EVO' },
  'virtual-memory': { title: 'Páginas, RAM y backing', badge: 'MODELO WDDM / WINDOWS' },
  'percentile-distribution': { title: 'La cola que el promedio oculta', badge: 'ESCENARIO ILUSTRATIVO' },
} satisfies Record<string, { title: string; badge: string }>;

export const ExpansionDiagramBody: React.FC<{ id: DiagramId }> = ({ id }) => {
  switch (id) {
    case 'cpu-pipeline': return <CpuPipelineDiagram />;
    case 'smt-hybrid': return <SmtHybridDiagram />;
    case 'ram-organization': return <RamOrganizationDiagram />;
    case 'gpu-architecture': return <GpuArchitectureDiagram />;
    case 'graphics-pipeline': return <GraphicsPipelineDiagram />;
    case 'pcie-link-budget': return <PcieLinkBudgetDiagram />;
    case 'frame-generation': return <FrameGenerationDiagram />;
    case 'motherboard-vrm': return <MotherboardVrmDiagram />;
    case 'pcie-lane-map': return <PcieLaneMapDiagram />;
    case 'ssd-architecture': return <SsdArchitectureDiagram />;
    case 'storage-qd-latency': return <StorageQdLatencyDiagram />;
    case 'psu-power-chain': return <PsuPowerChainDiagram />;
    case 'case-airflow': return <CaseAirflowDiagram />;
    case 'windows-architecture': return <WindowsArchitectureDiagram />;
    case 'virtual-memory': return <VirtualMemoryDiagram />;
    case 'percentile-distribution': return <PercentileDistributionDiagram />;
    default: return null;
  }
};
