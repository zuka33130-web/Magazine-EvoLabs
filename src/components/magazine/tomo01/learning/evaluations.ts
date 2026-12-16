import { TOMO01_COMPETENCY_BY_ID } from './competencies';
import type { ChoiceQuestion, FieldSpec, MultiQuestion, NumericQuestion, NumericVariant, StageAssessmentDefinition } from './types';

function choice(id: string, domain: string, prompt: string, options: Array<[string, string]>, answer: string, explanation: string): ChoiceQuestion {
  return { kind: 'choice', id, prompt: `[${domain}] ${prompt}`, answer, explanation, options: options.map(([text, rationale], index) => ({ id: String(index), text, rationale })) };
}
function multi(id: string, domain: string, prompt: string, options: Array<[string, string]>, answers: string[], explanation: string): MultiQuestion {
  return { kind: 'multi', id, prompt: `[${domain}] ${prompt}`, answers, explanation, options: options.map(([text, rationale], index) => ({ id: String(index), text, rationale })) };
}
function numeric(id: string, domain: string, prompt: string, answer: number, unit: string, detail: { tolerance: number; formula: string; explanation: string }, alternate?: NumericVariant): NumericQuestion {
  const base: NumericVariant = { prompt: `[${domain}] ${prompt}`, answer, tolerance: detail.tolerance, unit, solution: detail.formula };
  return { kind: 'numeric', id, variants: alternate ? [base, alternate] : [base], explanation: detail.explanation };
}

const practicalFields = (scenario: string): FieldSpec[] => [
  { id: 'claim', label: 'Afirmación principal', kind: 'textarea', required: true, placeholder: 'Qué podés sostener y con qué alcance exacto…', minLength: 60 },
  { id: 'calculation', label: 'Desarrollo / evidencia', kind: 'textarea', required: true, placeholder: 'Fórmulas, unidades, runIds o pasos de la prueba…', minLength: 60 },
  { id: 'alternative', label: 'Explicación alternativa o límite', kind: 'textarea', required: true, placeholder: `Qué todavía podría explicar «${scenario.slice(0, 70)}…» y qué probarías…`, minLength: 35 },
  { id: 'reversal', label: 'Retorno / próxima acción', kind: 'textarea', required: true, placeholder: 'Qué cambia, qué no se toca y cómo comprobarías el retorno…', minLength: 35 },
];
const rubric2 = ['Conversión/cálculo con unidades y supuestos', 'Jerarquía de evidencia y selección de prueba', 'Conclusión acotada y alternativa viva', 'Seguridad, reversión y trazabilidad'];
const rubric3 = ['Problema, hipótesis y control de variables', 'Reproducibilidad del procedimiento y guardrails', 'Trazabilidad e integridad raw→derived', 'Cálculo, unidades y coherencia de métricas', 'Conclusión, alternativa, réplica y límites', 'Transferencia y defensa ante objeciones'];

export const TOMO01_EVALUATIONS: StageAssessmentDefinition[] = [
  {
    id: 'E1', stage: 'EXPLORACIÓN', pageId: 't01-e1', kind: 'integrative', title: 'Gate E1 · Explorador', subtitle: 'Lenguaje, identificación y puesta a cero',
    scenario: 'Una PC de escritorio tarda en abrir un proyecto. El usuario propone comprar RAM antes de guardar ninguna salida. Tu tarea es transformar la anécdota en una escena repetible y elegir la primera acción segura.',
    dataset: { title: 'Escena y fotografía inicial', evidence: 'ESCENARIO ILUSTRATIVO', headers: ['Dato', 'Registro'], rows: [
      ['Escena', 'Abrir proyecto.odt tras Restart; 38 s / 35 s / 41 s'], ['RAM', '2 × 8 GB en A1/A2; perfil OFF; DRAM 1,20 V'],
      ['CPU', '4C/8T; turbo nominal 4,5 GHz; Tcase no informado'], ['Disco', 'NVMe 1 TB, 512 GB libres; MediaType CIM = Unspecified'],
      ['Energía', 'PSU 550 W, 80 PLUS Bronze; PC conectado a red'],
    ] },
    questions: [
      numeric('e1-q1', 'Capacidad', 'Un archivo pesa 1,5 GiB. Expresá su tamaño en MiB.', 1536, 'MiB', { tolerance: 0.01, formula: '1 GiB = 1024 MiB → 1,5 × 1024.', explanation: 'Mismo sistema IEC: 1536 MiB; no multiplicar por 1000.' }, { prompt: '[Capacidad] Una textura ocupa 2,25 GiB. Expresá su tamaño en MiB.', answer: 2304, tolerance: 0.01, unit: 'MiB', solution: '2,25 × 1024 = 2304 MiB.' }),
      choice('e1-q2', 'Canales', '¿Qué mapa intentarías primero para 2 DIMM en una placa típica de 4 slots?', [['A1/A2, siempre', 'No: el manual manda.'], ['A2/B2, verificado en el manual de esa revisión', 'Usa la recomendación soportada habitual y la fuente exacta.'], ['A2/B2 aunque el manual indique otra cosa', 'La revisión/documento prevalece sobre el hábito.'], ['Cualquiera que dé 16 GB', 'Capacidad no demuestra canal.']], '1', 'A2/B2 es el mapa habitual soportado, no un axioma. Se apaga/desconecta y se consulta el manual.'),
      numeric('e1-q3', 'Ahorro', 'Cinco cargas con turbo habilitado entregan 4,48 / 4,50 / 4,51 / 4,49 / 4,52 GHz. ¿Qué % de reloj efectivo falta respecto de 4,50 GHz usando la mediana?', 0, '%', { tolerance: 0.001, formula: 'Mediana = 4,50; (4,50−4,50)/4,50×100.', explanation: 'La referencia comparable elegida es 4,50 GHz: 0 %. El techo 4,5 GHz no obliga a sostenerlo en toda carga.' }, { prompt: '[Ahorro] Cinco cargas entregan 4,18 / 4,20 / 4,21 / 4,19 / 4,22 GHz. ¿Qué % falta respecto de 4,50 GHz usando la mediana?', answer: 6.6667, tolerance: 0.01, unit: '%', solution: 'Mediana 4,20; (4,50−4,20)/4,50×100 = 6,67 %.' }),
      choice('e1-q4', 'Primera acción', 'Antes de proponer hardware, ¿qué paquete cierra el inicio?', [['Comprar 32 GB', 'Salta del síntoma a la compra.'], ['Congelar build/driver/plan/ambiente y guardar tres observaciones + inventario original', 'Preserva comparabilidad y deja la causa abierta.'], ['Borrar archivos temporales', 'Cambia el sistema antes de entenderlo.'], ['Desactivar pagefile', 'No prueba RAM y puede crear errores.']], '1', 'L01/L02 son prueba cero: escena, tres capturas, entorno e inventario sin ajustes.'),
      multi('e1-q5', 'Fuentes', 'Seleccioná las dos fuentes aceptables para confirmar controlador/mode del NVMe si CIM dice Unspecified.', [['Nombre comercial de la tienda', 'No observa el controlador activo.'], ['Manual/placa + Device Manager/PCI ID o herramienta con protocolo y controlador', 'Aporta documentación/observación independiente.'], ['SMART Power_On_Hours', 'No identifica protocolo.'], ['Salida msinfo32/PNPID + documentación del OEM', 'Permite contrastar identidad del dispositivo y origen.']], ['1', '3'], 'UNKNOWN se resuelve con fuente independiente, no con el tipo de puerto o velocidad comercial.'),
    ],
    practical: ['Redactá la escena repetible y las tres condiciones de entorno.', 'Escribí los archivos/campos mínimos del baseline L01.', 'Explicá por qué 35/38/41 s no identifica RAM como cuello.', 'Definí qué harías y qué NO tocarías antes de la siguiente observación.'],
    practicalFields: practicalFields('Apertura lenta tras Restart'), rubric: rubric2, rubricScale: 2, minimumScore: 6,
    workedSolution: ['Escena: mismo proyecto y acción tras Restart, tres observaciones y descarte sólo por regla previa.', 'Congelar Windows build, drivers, energía/plan, aplicaciones abiertas y ambiente; guardar CIM/Win32_OperatingSystem.', 'La mediana de 38 s describe el síntoma. RAM, cold start, Defender, disco y app siguen vivos.', 'Comenzar por evidencia sólo lectura y retorno documentado; compra/tweaks no son diagnóstico.'],
    competencyIds: ['C01', 'C02', 'C03', 'C04', 'C05'], passRatio: 0.8,
  },
  {
    id: 'E2', stage: 'COMPRENSIÓN', pageId: 't01-e2', kind: 'integrative', title: 'Gate E2 · Comprender para elegir', subtitle: 'Mecanismos CPU, memoria, GPU, plataforma y energía',
    scenario: 'Un equipo gamer baja de ritmo tras varios minutos. Hay mezcla de anuncios, capturas aislada y cálculos incompletos. Debés seleccionar mecanismos y cantidades comparables antes de medir.',
    dataset: { title: 'Ficha cruzada', evidence: 'ESCENARIO ILUSTRATIVO', headers: ['Componente', 'Escenario'], rows: [
      ['CPU', '2 CCD; 6,0 GHz pico anunciado; sostenido 4,7 GHz; carga multi-hilo'], ['RAM', 'DDR5-6000, CL30, 2×16 GB, 64 bits por canal'],
      ['GPU', '192 bits, GDDR6 18 Gb/s por pin; PCIe 4.0 x16 en slot PEG'], ['Placa', 'M2_CPU PCIe 4.0 x4; M2_PCH comparte SATA5'],
      ['PSU/cooler', '650 W, 92 % a 400 W; Rθ total estimada 0,55 °C/W; Ta 25 °C'],
    ] },
    questions: [
      numeric('e2-q1', 'RAM teórica', 'Calculá el ancho de banda teórico dual-channel de DDR5-6000 en GB/s decimales.', 96, 'GB/s', { tolerance: 0.01, formula: '6000 MT/s × 8 B/canal × 2 canales.', explanation: '96.000 MB/s = 96 GB/s decimales; subcanales no duplican esa cuenta.' }, { prompt: '[RAM teórica] Calculá el ancho de banda teórico dual-channel de DDR5-5600 en GB/s decimales.', answer: 89.6, tolerance: 0.01, unit: 'GB/s', solution: '5600 × 8 × 2 ÷ 1000 = 89,6 GB/s.' }),
      numeric('e2-q2', 'GPU teórica', 'Calculá el ancho de banda teórico de la GPU en GB/s decimales.', 432, 'GB/s', { tolerance: 0.01, formula: '18 Gb/s × 192 bits ÷ 8.', explanation: '18 × 24 = 432 GB/s; techo, no tráfico observado.' }, { prompt: '[GPU teórica] Calculá el techo para bus 256 bits y GDDR6 de 20 Gb/s por pin, en GB/s decimales.', answer: 640, tolerance: 0.01, unit: 'GB/s', solution: '20 × 256 ÷ 8 = 640 GB/s.' }),
      numeric('e2-q3', 'Térmica', 'Si 65 W del paquete atraviesan Rθ=0,55 °C/W y Ta=25 °C, estimá T bajo el modelo lineal.', 60.75, '°C', { tolerance: 0.01, formula: 'T = Ta + P×Rθ = 25 + 65×0,55.', explanation: '60,75 °C es estimación del modelo, no garantía de sensor/junction.' }, { prompt: '[Térmica] Con 80 W, Rθ=0,48 °C/W y Ta=24 °C, estimá T bajo el mismo modelo.', answer: 62.4, tolerance: 0.01, unit: '°C', solution: '24 + 80×0,48 = 62,4 °C.' }),
      choice('e2-q4', 'CCD', 'Un proceso con working set compartido salta de CCD0 a CCD1. ¿Qué costo aparece?', [['Ninguno: todo el LLC es una sola dirección', 'La topología cache importa.'], ['Coherencia/transferencia entre dominios de LLC; la memoria RAM no cambia de bytes por sí sola', 'El inter-CCD añade distancia de caché.'], ['Pierde exactamente la mitad de núcleos físicos', 'Migrar no elimina cores.'], ['El turbo sube siempre al doble', 'No existe esa relación.']], '1', '2 CCD implican dos dominios L3 típicos: compartir datos cruza coherencia/interconnect.'),
      multi('e2-q5', 'No certifica', 'Seleccioná las dos lecturas que NO justifican por sí solas la conclusión indicada.', [['PCIe capability x16 ⇒ GPU saturada por bus', 'Capacidad no observa tráfico.'], ['80 PLUS Gold ⇒ fuente de mejor estabilidad eléctrica', 'La etiqueta certifica eficiencia en condiciones definidas.'], ['SMART Critical Warning ≠ 0 ⇒ investigar de inmediato', 'Es señal que exige atención y backup.'], ['PCIe x4 Gen4 ≈ 7,88 GB/s por dirección antes de overhead', 'Cálculo de techo aproximado coherente.']], ['0', '1'], 'Capacidad, etiqueta y régimen medido deben permanecer separados.'),
    ],
    practical: ['Explicá un mecanismo plausible para la caída sostenida y otro alternativo.', 'Diseñá qué contadores y ventana separarían transitorio de régimen.', 'Calculá pérdida de la PSU a 400 W si η=92 % usando potencia de salida.', 'Marcá qué dato del mapa de placa revisarías antes de mover el NVMe.'],
    practicalFields: practicalFields('Caída sostenida y topología mixta'), rubric: rubric2, rubricScale: 2, minimumScore: 6,
    workedSolution: ['Puede ser límite eléctrico/térmico o scheduler/interconnect: hace falta orden temporal de W/A/clock/flags/T y hilo.', 'Ventanas 0–15 s, rampa y régimen ≥10 min con Ta y ΔT.', 'P_in=400/0,92=434,78 W; pérdida=P_in−400=34,78 W.', 'Leer nota M2_PCH/SATA5, origen CPU/PCH y revisión de placa antes de mover.'],
    competencyIds: ['C06', 'C07', 'C08'], passRatio: 0.8,
  },
  {
    id: 'E3', stage: 'COMPRENSIÓN', pageId: 't01-e3', kind: 'integrative', title: 'Gate E3 · Analista de rendimiento', subtitle: 'Diseño experimental y distribución de frames',
    scenario: 'Una captura anuncia “+8 % de FPS y −12 ms de input lag”. La escena sube de temperatura y el benchmark cambia automáticamente el preset entre A y B.',
    dataset: { title: 'Resumen publicado por el autor del ajuste', evidence: 'ESCENARIO ILUSTRATIVO', headers: ['Corrida', 'Preset', 'msBetweenPresents (resumen)', 'GPU Busy', 'Observación'], rows: [
      ['A1', 'Alto / RT OFF', '16,7 / 16,8 / 18 / 21 / 48 ms', '98 %', 'Ta 23 °C, caché fría'],
      ['B1', 'Medio / RT OFF', '14,5 / 14,8 / 15 / 16 / 26 ms', '89 %', 'Ta 24,5 °C, caché caliente'],
      ['A2', 'No ejecutado', '—', '—', 'No hubo retorno'], ['LDAT', 'No ejecutado', '—', '—', '“−12 ms” estimado por overlay'],
    ] },
    questions: [
      choice('e3-q1', 'Validez', '¿Cuál es el fallo principal antes incluso de calcular porcentajes?', [['Faltan decimales', 'No es el problema causal.'], ['Cambian preset, caché y ambiente; además no hay repetición/retorno', 'No aisla la variable pretendida.'], ['El CSV tiene cinco frames', 'Es insuficiente para colas, pero la confusión ya invalida atribución.'], ['GPU Busy debe ser 100 %', 'Puede ser <100 % en muchos regímenes válidos.']], '1', 'El supuesto ajuste no es la única diferencia: el contraste no es controlado.'),
      numeric('e3-q2', 'Identidad', 'Una ventana dura exactamente 6 s y contiene 360 presentes válidos. Calculá FPS de ventana.', 60, 'FPS', { tolerance: 0.001, formula: 'FPS = frames / Δt.', explanation: '360/6=60 FPS de ventana; no sustituye percentiles ni un Low1.' }, { prompt: '[Identidad] Una ventana dura 8 s y contiene 576 presentes válidos. Calculá FPS de ventana.', answer: 72, tolerance: 0.001, unit: 'FPS', solution: '576 ÷ 8 = 72 FPS.' }),
      choice('e3-q3', 'p99', 'Con los cinco valores A1 [16,7; 16,8; 18; 21; 48] ms, nearest-rank p99 es:', [['18 ms', 'Eso es la mediana.'], ['21 ms', 'Sería un índice inferior.'], ['48 ms', 'ceil(0,99×5)=5: quinto valor.'], ['23,9 ms', 'No es nearest-rank.']], '2', 'p99 nearest-rank selecciona el máximo de esta muestra pequeña; con N=5 no tiene robustez práctica para prometer 1 % low.'),
      multi('e3-q4', 'Atribución', 'Seleccioná las dos afirmaciones válidas sobre “−12 ms de input lag”.', [['GPU Busy menor prueba mejora de cola pero no cuantifica click-to-photon', 'Acota lo que PresentMon observa.'], ['Cualquier overlay mide fotones', 'No: salvo instrumento físico específico.'], ['Se necesita LDAT/cámara y protocolo para afirmar latencia física', 'La frontera instrumental debe cruzarse con sensor.'], ['Una resta de mediana A1−B1 equivale a LDAT', 'Mezcla framing con click-to-photon.']], ['0', '2'], 'PresentMon mide presentación; click y fotón exigen instrumento físico.'),
      choice('e3-q5', 'Rediseño', '¿Qué secuencia mínima repara la comparación dentro de una sesión?', [['B1–B2–B3', 'Sólo repite una condición.'], ['A1–B1–B2–A2–A3–B3 con preset/escena fijos y warm-up previo', 'Cruza orden y repite ambos estados.'], ['A fría una vez y B caliente una vez', 'Confunde shaders y condición.'], ['Promediar 100 juegos distintos', 'No controla esta escena.']], '1', 'Se fija preset/ruta/build, se calienta por separado y se ejecuta ABBA con N≥3.'),
    ],
    practical: ['Reescribí la hipótesis y el umbral de adopción.', 'Listá las variables a congelar y las dos métricas + guardrails.', 'Diseñá ABBA y el tratamiento de una corrida con Windows Update.', 'Reformulá la conclusión sin LDAT y con una alternativa viva.'],
    practicalFields: practicalFields('Captura A/B no controlada'), rubric: rubric2, rubricScale: 2, minimumScore: 6,
    workedSolution: ['Una hipótesis nombra la única intervención y una predicción medible; preset no cambia.', 'ABBA ≥3, mismas build/ruta/cap/VSync, warm-up aparte, ambiente/Update en runId.', 'Contaminación se conserva y marca; se repite el bloque sin reemplazar datos.', '“Cambió frametime/presentación en esta escena; latencia física no medida y explicación térmica/alternativa sigue viva”.'],
    competencyIds: ['C09', 'C10', 'C11'], passRatio: 0.8,
  },
  {
    id: 'E4', stage: 'ANÁLISIS', pageId: 't01-e4', kind: 'integrative', title: 'Gate E4 · Régimen y paredes', subtitle: 'CPU, RAM, GPU, storage y tiempo térmico',
    scenario: 'Tres cambios populares se proponen para una misma PC: activar un perfil RAM, forzar QD32 como prueba única del SSD y subir límites de potencia cuando cae el reloj. El evaluado debe separar experimentos y detener prácticas inseguras.',
    dataset: { title: 'Tres observaciones de régimen', evidence: 'ESCENARIO ILUSTRATIVO', headers: ['Caso', 'Evidencia'], rows: [
      ['CPU/GPU', '1440p 20,0 ms; 720p 19,6 ms; GPU Busy 94→48 %; mismo hilo principal'], ['RAM', 'Perfil B mejora 6 %, pero 1 error WHEA corregido en segunda pasada'],
      ['Storage', 'QD1 7.500 IOPS; QD32 90.000 IOPS; bloque 4 KiB'], ['Térmica', 'A 5 s EDC/current; a 90 s RPM↑; a 150 s Tmax; clock baja desde 5 s'],
    ] },
    questions: [
      choice('e4-q1', 'CPU vs GPU', '¿Qué hipótesis prioriza la manipulación de resolución, antes de excluir cap/waits?', [['Limitación por ALU/shading de GPU', 'Bajar píxeles casi no mejoró.'], ['Régimen condicionado por hilo CPU u otro límite no escalado con píxeles', 'La manipulación separa demanda gráfica del resto.'], ['VRAM defectuosa', 'No hay prueba de errores/residencia.'], ['SSD necesariamente lento', 'Requiere alinear hard I/O con picos.']], '1', 'Bajar resolución descarga GPU pero no cambia casi nada: se investiga hilo CPU/cap/wait, sin borrar alternativas.'),
      choice('e4-q2', 'Estabilidad', '¿Cuál es la decisión correcta para el perfil RAM?', [['Subir voltaje hasta borrar el WHEA', 'Prohibido en esta ruta y arriesga hardware.'], ['Mantenerlo porque ganó 6 %', 'Corrección prima sobre FPS.'], ['Abortar, conservar log y volver JEDEC; la estabilidad no está demostrada', 'Un error domina a la ganancia.'], ['Borrar el visor de eventos y repetir', 'Destruye evidencia.']], '2', 'L11 tiene regla de parada: cualquier error/WHEA nuevo aborta y retorna.'),
      numeric('e4-q3', 'QD32', 'Convertí QD32=90.000 IOPS con bloque 4 KiB a MB/s decimales.', 368.64, 'MB/s', { tolerance: 0.01, formula: '90.000 × 4096 ÷ 1.000.000.', explanation: '368,64 MB/s; QD1 sería 30,72 MB/s. Son puntos de curva, no un ranking.' }, { prompt: '[QD32] Convertí 120.000 IOPS con bloque 4 KiB a MB/s decimales.', answer: 491.52, tolerance: 0.01, unit: 'MB/s', solution: '120.000 × 4096 ÷ 1.000.000 = 491,52 MB/s.' }),
      choice('e4-q4', 'Primera pared', '¿Cuál es la primera pared compatible con la cronología?', [['Temperatura máxima', 'Ocurre a los 150 s, después de la caída.'], ['EDC/corriente', 'Aparece a los 5 s junto con clock↓.'], ['Ventilador', 'La subida RPM a 90 s es compensación.'], ['GPU Busy', 'No pertenece a la cronología dada.']], '1', 'El reloj cae desde el evento EDC: el máximo térmico posterior no explica el inicio.'),
      multi('e4-q5', 'Validez', 'Seleccioná las dos prácticas correctas.', [['DiskSpd apunta sólo a un archivo temporal verificado', 'Protege contra destrucción.'], ['\\Device\\Harddisk0 es equivalente a $file', 'Es ruta cruda: prohibida.'], ['Frío, transitorio y régimen se reportan por separado', 'Evita borrar la primera pared con promedios.'], ['Shaders fríos se concatenan a B caliente', 'Contamina condición.']], ['0', '2'], 'Target seguro y ventanas temporales son condiciones de validez, no detalles cosméticos.'),
    ],
    practical: ['Redactá una prueba adicional para distinguir hilo CPU de cap/VSync en el caso 720p.', 'Definí el plan de estabilidad y alcance antes de rechazar/adoptar RAM.', 'Calculá QD1 en MB/s y estimá latencia media aproximada de QD32.', 'Ordená la línea temporal térmica y proponé una intervención que no eleve límites.'],
    practicalFields: practicalFields('Tres regímenes y una regla de parada'), rubric: rubric2, rubricScale: 2, minimumScore: 6,
    workedSolution: ['Verificar cap/VSync y estudiar tiempos de hilo con GPU ocupado; cambiar una variable por vez.', 'La memoria sólo pasa a performance tras matriz de estabilidad proporcional; aquí retorna JEDEC.', 'QD1=30,72 MB/s. QD32≈32/90.000 s=0,356 ms, aproximación de régimen.', 'EDC→clock↓ (5 s); fan↑ (90 s); Tmax (150 s). Revisar mounting/flujo/modo OEM sin subir PL ni voltaje.'],
    competencyIds: ['C12', 'C13'], passRatio: 0.8,
  },
  {
    id: 'E5', stage: 'ANÁLISIS', pageId: 't01-e5', kind: 'integrative', title: 'Gate E5 · Diagnóstico diferencial', subtitle: 'Trazas, memoria, drivers y privacidad',
    scenario: 'En una PC de soporte hay microcortes de audio y una app que deja de responder. El usuario pide “pasar DDU y borrar temporales”. Debés priorizar evidencia sin perder datos ni privacidad.',
    dataset: { title: 'Ventana sincronizada (offset UTC−03:00)', evidence: 'ESCENARIO ILUSTRATIVO', headers: ['Hora', 'Fuente', 'Evento'], rows: [
      ['14:02:10.100', 'Usuario/audio', 'Reproducción normal; Page Reads 0/s'], ['14:02:10.200', 'WPA', 'DPC 1,84 ms, stack net-example→ndis'],
      ['14:02:10.220', 'WPA', 'DPC 1,62 ms, mismo stack'], ['14:02:10.250', 'Usuario', 'Marca AUDIO_CRACKLE'],
      ['14:02:11.000', 'System', 'WHEA-Logger ID 17, PCIe corrected'], ['14:03:00.000', 'Application', 'Hang editor; latencia disco 210 ms'],
    ] },
    questions: [
      choice('e5-q1', 'Convergencia', '¿Qué sostiene mejor la hipótesis de red en el glitch?', [['El máximo histórico de LatencyMon', 'Sin ventana puede pertenecer a otro momento.'], ['Ráfaga del mismo stack inmediatamente antes de la marca de glitch, repetida bajo carga', 'Une mecanismo, reloj y repetición.'], ['El WHEA de 11 s', 'Es otra hipótesis/evento, no el más próximo.'], ['El nombre del archivo .sys', 'Un nombre no prueba stack/causa.']], '1', 'Se exige convergencia temporal + stack + carga y luego prueba reversible.'),
      choice('e5-q2', 'WHEA', '¿Cómo se trata WHEA-Logger 17 aislado?', [['Se ignora porque es corregido', 'Se conserva como señal y contexto.'], ['Prueba que causó el audio y el hang', 'Un Event ID no asigna causalidad.'], ['Se conserva con contador, dispositivo/Bus-Device-Function y cronología; se busca recurrencia', 'Puede revelar margen de enlace u otro problema.'], ['Se borra el registro', 'Destruye evidencia.']], '2', 'Corregido no es fatal ni irrelevante: se contextualiza sin mezclarlo automáticamente con otro síntoma.'),
      multi('e5-q3', 'Primer paquete', 'Seleccioná las dos acciones iniciales correctas.', [['Exportar eventos/CIM/OS/nota antes de reparar', 'Captura primero.'], ['Ejecutar DDU antes de guardar nada', 'Modifica antes de preservar.'], ['Minimizar PII y excluir seriales/dumps/claves de la copia de soporte', 'Privacidad por diseño.'], ['Incluir MEMORY.DMP completo por WhatsApp', 'Puede contener secretos.']], ['0', '2'], 'L18 preserva y luego minimiza la copia; el original permanece privado.'),
      choice('e5-q4', 'Memoria', 'Application Hang + Page Reads altos + disco 210 ms sugieren investigar primero:', [['Sólo el número total de procesos', 'No explica espera de almacenamiento.'], ['Presión/hard page faults, proceso privado y dispositivo de pagefile/almacenamiento', 'Vincula espera con I/O y carga.'], ['Desactivar pagefile', 'Eliminaría respaldo y puede empeorar commit.'], ['Subir Prioridad a Tiempo real', 'Puede bloquear el sistema.']], '1', 'La convergencia I/O/síntoma orienta a memoria/almacenamiento, no a tweaks ciegos.'),
      choice('e5-q5', 'Árbol driver', '¿Cuándo entra DDU en el árbol?', [['Siempre una vez por mes', 'Es mantenimiento riesgoso sin causa.'], ['Después de agotar vías simples o ante corrupción/residuos documentados, con snapshot/instaladores/retorno', 'Es escalamiento justificado.'], ['Antes de identificar el driver', 'Borra evidencia útil.'], ['Junto con desactivar Defender y pagefile', 'Mezcla cambios y reduce seguridad.']], '1', 'M07 prioriza mínima intervención eficaz; DDU no es actualización rutinaria.'),
    ],
    practical: ['Escribí dos hipótesis para cada síntoma y una prueba que las discrimine.', 'Definí el contenido mínimo del expediente L18 y sus exclusiones.', 'Proponé el cambio reversible para probar red sin perder acceso.', 'Explicá qué afirmación seguiría siendo prematura tras una sola traza.'],
    practicalFields: practicalFields('Audio, WHEA y Application Hang'), rubric: rubric2, rubricScale: 2, minimumScore: 6,
    workedSolution: ['Audio: stack DPC red vs otra ruta IRQ/audio; app: presión/I/O vs deadlock, con contadores/timestamps.', 'L18: OS/drivers/eventos filtrados/nota/manifest; sin seriales/dumps/claves/PII en copia pública.', 'Rollback o dispositivo controlado con acceso local, instalador offline y retorno; ABBA.', 'Una coincidencia orienta; hace falta repetición/reproducción o eliminación controlada antes de atribuir.'],
    competencyIds: ['C14', 'C15'], passRatio: 0.8,
  },
  {
    id: 'E6', stage: 'ANÁLISIS', pageId: 't01-e6', kind: 'integrative', title: 'Gate E6 · Técnico responsable', subtitle: 'Optimización, seguridad funcional y decisión de upgrade',
    scenario: 'Un script promete +20 % en cualquier PC y pide desactivar Update, Defender, pagefile y Store. Además se ofrece una GPU nueva para un equipo que ya cumple su objetivo.',
    dataset: { title: 'Auditoría de propuesta y upgrade', evidence: 'ESCENARIO ILUSTRATIVO', headers: ['Elemento', 'Propuesta / dato'], rows: [
      ['Script', 'Set-MpPreference -DisableRealtimeMonitoring $true; Stop-Service wuauserv; pagefile 0'], ['Resultado VM', '+4 % score sintético; Store no abre; Update falla'],
      ['PC actual', 'Objetivo 1440p/60 FPS; p99 17,2 ms; PSU 550 W con conector legado'], ['GPU ofrecida', '320 W, 12V-2x6; exige PSU/cable y revisión de gabinete'],
      ['Alternativa', 'Mantener + perfil/curva validado + limpieza física'],
    ] },
    questions: [
      choice('e6-q1', 'Seguridad', '¿Cuál es la evaluación del script en VM?', [['Adoptarlo: +4 % compensa fallas', 'Los guardrails mandan.'], ['Rechazar/restaurar snapshot: rompe seguridad/funciones y no prueba host', 'La ganancia aislada no habilita daño.'], ['Copiarlo al host para confirmar', 'Expone datos y funciones reales.'], ['Promediar +4 % con otra web', 'No repara validez.']], '1', 'M06/L08 exigen batería funcional: Update/Defender/Store fallidos invalidan el paquete.'),
      multi('e6-q2', 'Guardrails', 'Seleccioná las dos comprobaciones obligatorias antes de mantener un paquete.', [['Que el autor tenga muchos seguidores', 'Popularidad no es evidencia funcional.'], ['Diff/reversión individual y retorno comprobado', 'Permite deshacer sin perder estado.'], ['Update/Defender/red/audio/sleep y apps reales intactos', 'Mide el costo funcional.'], ['Una sola corrida B más rápida', 'No controla deriva.']], ['1', '2'], 'Trazabilidad + guardrails + ABBA son indivisibles.'),
      choice('e6-q3', 'Upgrade', '¿Qué dato impide recomendar la GPU de inmediato?', [['Sólo el color', 'No es un requisito técnico.'], ['Compatibilidad eléctrica/mecánica y necesidad real: 320 W/12V-2x6 con PSU legado y objetivo ya cumplido', 'Debe verificarse todo el sistema y el beneficio.'], ['La marca del monitor', 'No decide por sí sola.'], ['El número de serie', 'No debe publicarse ni decide compatibilidad.']], '1', 'U70 exige matriz PSU/conectores/case/calor/costo y permite decidir mantener.'),
      numeric('e6-q4', 'Rendimiento/energía', 'Una tarea consume 110 Wh en A y 132 Wh en B. ¿Cuántos % más energía usa B?', 20, '%', { tolerance: 0.01, formula: '(132−110)/110×100.', explanation: 'B consume 20 % más; debe compararse contra tiempo ahorrado/objetivo.' }, { prompt: '[Rendimiento/energía] Una tarea consume 125 Wh en A y 140 Wh en B. ¿Cuántos % más energía usa B?', answer: 12, tolerance: 0.01, unit: '%', solution: '(140−125)/125×100 = 12 %.' }),
      choice('e6-q5', 'Atribución', 'Un paquete de tres cambios mejora 9 % en ABBA. ¿Qué podés atribuir?', [['3 % a cada cambio', 'Las interacciones no son iguales ni aditivas.'], ['9 % al cambio favorito', 'No hay brazos individuales.'], ['El efecto neto al paquete en ese entorno; los efectos individuales requieren brazos propios', 'Respeta la unidad experimental.'], ['9 % a todas las PC', 'Sobregeneraliza.']], '2', 'L08 evalúa el paquete como conjunto; cada componente exige experimento propio.'),
    ],
    practical: ['Redactá la orden de restauración de la VM y el informe de rechazo.', 'Diseñá la batería funcional completa para cualquier paquete.', 'Construí la matriz go/no-go de la GPU incluida la opción mantener.', 'Explicá qué dato adicional falta para juzgar los +20 % Wh.'],
    practicalFields: practicalFields('Paquete invasivo y GPU innecesaria'), rubric: rubric2, rubricScale: 2, minimumScore: 6,
    workedSolution: ['VM: restaurar snapshot, repetir diff y batería; rechazar el script con comandos y fallas citados.', 'Batería Update/Defender/Store/Xbox/red/audio/impresión/sleep/apps + WHEA/eventos.', 'GPU: PSU ATX/conector nativo o solución del OEM, potencia/transitorios, largo/alto, CPU/case/costo y objetivo; mantener es válido.', 'Falta duración/trabajo terminado y umbral: rendimiento/Wh = tarea completada / energía, no Wh aislado.'],
    competencyIds: ['C16', 'C17'], passRatio: 0.8,
  },
  {
    id: 'E7', stage: 'DOMINIO', pageId: 't01-e7', kind: 'capstone', title: 'E7 · Proyecto integrador y defensa', subtitle: 'Investigación autónoma, réplica, auditoría y transferencia',
    scenario: 'Presentás una investigación propia sobre un problema real o un caso completo suministrado. Un auditor recibe los originales, recalcula una métrica y objeta una conclusión. La aprobación exige método, no que B “gane”.',
    dataset: { title: 'Criterio de evaluación del expediente', evidence: 'NORMA / FUENTE', headers: ['Componente', 'Evidencia exigida', 'Criterio crítico'], rows: [
      ['U71 / S0', 'Pregunta, H1/H2, variables, reglas y hash previo', 'Registro anterior a datos'],
      ['U72 / S1', 'Originales inmutables + ABBA + guardrails', 'Raw preservado / target seguro'],
      ['U72 / S2', 'Segunda sesión con réplica/heterogeneidad', 'No borrar discordancia'],
      ['Análisis', 'Script/cálculo raw→derived + unidades', 'Unidades y N correctos'],
      ['U73', 'Defensa 7 respuestas + auditoría + transferencia', 'Alternativa viva / límites'],
    ] },
    questions: [
      choice('e7-q1', 'Registro previo', 'Después de ver B descubrís que convenía otra regla de exclusión. ¿Qué hacés?', [['Editar v1 y mantener su hash', 'Rompe la prueba temporal/hash.'], ['Crear v2 fechado con motivo, conservar v1/datos y marcar análisis primario vs exploratorio', 'Enmienda no destructiva.'], ['Borrar las corridas incómodas', 'Sesgo de selección.'], ['Cambiar la pregunta sin registrarlo', 'HARKing.']], '1', 'El protocolo evoluciona por versiones; originales y decisiones permanecen auditables.'),
      choice('e7-q2', 'Réplica', 'S1 mejora 10 % y S2 mejora 1 % con rangos amplios. La conclusión válida es:', [['Promediar y afirmar +5,5 % estable', 'Oculta heterogeneidad.'], ['Elegir S1 por ser mejor', 'Cherry-picking.'], ['Reportar ambas, investigar qué cambió y abstenerse de afirmar efecto estable', 'La discordancia es resultado.'], ['Repetir hasta obtener 10 %', 'Detención opcional sesgada.']], '2', 'La réplica puede reducir certeza; debe investigarse deriva, caché o interacción antes de concluir.'),
      numeric('e7-q3', 'Unidades', 'En tu defensa, 250 MiB útiles se transfieren en 2,5 s. Expresá tasa en MiB/s.', 100, 'MiB/s', { tolerance: 0.001, formula: '250 MiB ÷ 2,5 s.', explanation: '100 MiB/s; si se informa MB/s decimal se convierte explícitamente, sin mezclar etiquetas.' }, { prompt: '[Unidades] En la réplica, 384 MiB útiles se transfieren en 3 s. Expresá tasa en MiB/s.', answer: 128, tolerance: 0.001, unit: 'MiB/s', solution: '384 MiB ÷ 3 s = 128 MiB/s.' }),
      multi('e7-q4', 'Auditoría', 'Seleccioná las dos evidencias de auditoría suficientemente específicas.', [['“El CSV parece raro”', 'No permite localizar ni corregir.'], ['“derived/summary.csv fila B2: divide por N=1.199 aunque raw tiene 1.200 válidos; recalculado…”', 'Cita archivo/fila/cálculo y efecto.'], ['“manifest.json hash de raw/A2.csv no coincide; original conservado, pedir recaptura”', 'Verifica integridad sin reescribir.'], ['“Confío en el autor”', 'No es auditoría.']], ['1', '2'], 'Un hallazgo auditable tiene ubicación, regla violada, comprobación y severidad.'),
      choice('e7-q5', 'Transferencia', 'Al pasar de CPU a NVMe, ¿qué parte del método se conserva y cuál se reconstruye?', [['Todo, incluidos contadores y umbrales', 'El instrumento cambia.'], ['Nada, empezar sin hipótesis', 'Pierde el método aprendido.'], ['Se conserva falsabilidad/ABBA/retorno; se reconstruyen pila, métrica QD/bloque/latencia y guardrails', 'Transfiere método, no receta.'], ['Sólo se conserva el porcentaje ganador', 'El resultado no es el método.']], '2', 'U73 exige redibujar capas e instrumentos para el nuevo dominio.'),
    ],
    practical: ['Adjuntá protocolo v1, hash, enmiendas, calendario S1/S2 y regla de parada.', 'Entregá expediente completo y un resumen derivado recalculable.', 'Respondé las siete preguntas de defensa y al menos dos objeciones del auditor.', 'Auditá otro expediente/caso con referencias archivo/línea.', 'Diseñá la transferencia a un fenómeno distinto con capas, métricas y guardrails propios.'],
    practicalFields: [
      { id: 'claim', label: 'Pregunta y conclusión defendida', kind: 'textarea', required: true, minLength: 100 },
      { id: 'calculation', label: 'Expediente, hashes y réplica S1/S2', kind: 'textarea', required: true, minLength: 140, placeholder: 'Rutas locales/referencias, hash v1, secuencia, cálculo recalculado, concordancia o heterogeneidad…' },
      { id: 'defense', label: 'Defensa de 7 respuestas y objeciones', kind: 'textarea', required: true, minLength: 180, placeholder: '1…7; objeción del auditor → respuesta → posible refutación…' },
      { id: 'audit', label: 'Auditoría cruzada', kind: 'textarea', required: true, minLength: 100, placeholder: 'Archivo/fila/regla/recalculo/severidad; hash verificado…' },
      { id: 'transfer', label: 'Transferencia a dominio nuevo', kind: 'textarea', required: true, minLength: 100 },
      { id: 'reversal', label: 'Retorno y alcance final', kind: 'textarea', required: true, minLength: 60 },
    ],
    rubric: rubric3, rubricScale: 3, minimumScore: 15, requiresReplica: true, requiresCrossAudit: true,
    workedSolution: ['No hay hardware único ni resultado “correcto”: el desenlace válido puede ser adoptar, revertir o abstenerse.', 'Aprobación: ítems ≥80 % + práctica completa + ≥15/18; sin 0 en reproducibilidad, raw/integridad ni unidades; réplica y auditoría presentes.', 'La auditoría debe poder recalcular al menos una métrica desde originales y señalar cualquier diferencia de entorno entre sesiones.', 'El veredicto del lector queda registrado como logro local fechado, no certificación profesional ni validación automática del PC.'],
    competencyIds: ['C18', 'C19', 'C20'], passRatio: 0.8,
  },
];

export const TOMO01_EVALUATION_BY_ID = new Map(TOMO01_EVALUATIONS.map((item) => [item.id, item]));
export const TOMO01_EVALUATION_BY_PAGE = new Map(TOMO01_EVALUATIONS.map((item) => [item.pageId, item]));

export function validateEvaluations(): string[] {
  const errors: string[] = [];
  if (TOMO01_EVALUATIONS.length !== 7) errors.push('Deben existir E1–E7');
  TOMO01_EVALUATIONS.forEach((item, index) => {
    if (item.id !== `E${index + 1}`) errors.push(`Orden inválido ${item.id}`);
    if (item.questions.length !== 5) errors.push(`${item.id}: requiere 5 preguntas`);
    for (const id of item.competencyIds) {
      const competency = TOMO01_COMPETENCY_BY_ID.get(id);
      if (!competency || !competency.requiredEvaluations.includes(item.id)) errors.push(`${item.id}: competencia no enlazada ${id}`);
    }
    if (item.kind === 'integrative' && (item.rubric.length !== 4 || item.minimumScore !== 6)) errors.push(`${item.id}: rúbrica 0–2 incompleta`);
    if (item.kind === 'capstone' && (item.rubric.length !== 6 || item.minimumScore !== 15)) errors.push(`${item.id}: rúbrica capstone incompleta`);
  });
  return errors;
}

export const EVALUATION_VALIDATION_ERRORS = validateEvaluations();
if (EVALUATION_VALIDATION_ERRORS.length) throw new Error(EVALUATION_VALIDATION_ERRORS.join('\n'));
