import { TOMO01_LAB_PEDAGOGY } from './labPedagogy';
import { TOMO01_UNIT_BY_ID } from './units';
import type { CompetencyDefinition, CompetencyLevel } from './types';

const units = (from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `U${String(from + i).padStart(2, '0')}`);

export const TOMO01_COMPETENCIES: CompetencyDefinition[] = [
  {
    id: 'C01', level: 'EXPLORADOR', title: 'Seguridad y reversión',
    description: 'Protege personas, datos, energía y funciones antes de observar o cambiar.', prerequisiteCompetencies: [],
    requiredUnits: ['U01', 'U05', 'U06'], requiredLabs: ['EVO-L05'], requiredEvaluations: ['E1'],
    practicalActivity: 'Checklist de riesgo + checkpoint L05 + simulación de retorno de una entrada no crítica.',
    approvalCriteria: ['Detecta PSU/batería/energía como límites de intervención.', 'Distingue backup, punto de restauración y exportación.', 'Prepara retorno con valores originales antes del cambio.', 'Ejecuta o simula recuperación sin exponer secretos ni pasos inseguros.'],
    evidence: ['Checklist firmado con fecha.', 'Snapshot/hash de L05 y alcance del punto/copia.', 'Registro antes→cambio→retorno→función.'],
    reviewTriggers: ['Cambio de equipo, fuente, batería o cifrado.', 'Un retorno no reproduce el estado inicial.', 'Han pasado más de 90 días sin practicar recuperación.'],
  },
  {
    id: 'C02', level: 'EXPLORADOR', title: 'Lenguaje y unidades',
    description: 'Convierte representación binaria/hex, SI/IEC, tasas y tiempos sin perder coherencia dimensional.', prerequisiteCompetencies: [],
    requiredUnits: ['U02', 'U03', 'U08'], requiredLabs: [], requiredEvaluations: ['E1'],
    practicalActivity: 'Cálculos U02/U03/U08 y transferencia de unidades en E1.',
    approvalCriteria: ['≥80 % en actividades y E1.', 'Cero mezcla crítica b/B o SI/IEC sin conversión.', 'Fórmula, unidades, supuestos y redondeo visibles.', 'Distingue latencia, throughput y capacidad.'],
    evidence: ['Respuestas y variantes numéricas.', 'Desarrollo con cancelación de unidades.', 'Intento E1 con feedback.'],
    reviewTriggers: ['Error crítico de unidad en un laboratorio.', 'Cambio de convención decimal/porcentual en una herramienta.'],
  },
  {
    id: 'C03', level: 'EXPLORADOR', title: 'Identificación documental',
    description: 'Reconoce hardware y vincula modelo, part number, revisión y manual con evidencia.', prerequisiteCompetencies: [],
    requiredUnits: [...units(5, 9)], requiredLabs: ['EVO-L02', 'EVO-L13'], requiredEvaluations: ['E1'],
    practicalActivity: 'Atlas fotográfico + ficha U09 + inventario L02 y mapa L13.',
    approvalCriteria: ['Cada afirmación tiene foto/manual/salida y fecha.', 'Distingue forma, protocolo y generación.', 'No confunde QVL con lista exhaustiva.', 'Todo campo ausente/ambiguo queda UNKNOWN con próxima fuente.'],
    evidence: ['Ficha forense sin seriales públicos.', 'Fragmentos/páginas del manual y salida CIM.', 'Mapa L13 con revisión exacta.'],
    reviewTriggers: ['Cambio de placa/revisión/BIOS o componente.', 'Manual OEM actualizado o discrepancia CIM física.'],
  },
  {
    id: 'C04', level: 'EXPLORADOR', title: 'Capas y recorrido del dato',
    description: 'Explica hardware→firmware→driver→SO→app y topología sin saltar causas.', prerequisiteCompetencies: [],
    requiredUnits: ['U04', 'U07', 'U08'], requiredLabs: [], requiredEvaluations: ['E1'],
    practicalActivity: 'Mapas de pila y viaje archivo→RAM→GPU→presentación + E1.',
    approvalCriteria: ['Ordena correctamente las capas y estaciones.', 'Distingue carga inicial de régimen estable.', 'Elige una primera prueba en la interfaz adecuada.', 'No dibuja caminos físicamente imposibles.'],
    evidence: ['Diagrama anotado U04/U07.', 'Explicación escrita de una prueba discriminante.', 'E1 aprobada.'],
    reviewTriggers: ['Nueva ruta MUX/UMA/virtualización.', 'Una conclusión salta del síntoma a una pieza sin interfaz.'],
  },
  {
    id: 'C05', level: 'EXPLORADOR', title: 'Baseline e inventario',
    description: 'Congela un entorno comparable sin alterarlo ni sobreinterpretar telemetría.', prerequisiteCompetencies: ['C01', 'C02', 'C03', 'C04'],
    requiredUnits: [...units(1, 9)], requiredLabs: ['EVO-L01', 'EVO-L02'], requiredEvaluations: ['E1'],
    practicalActivity: 'Prueba cero L01 + inventario CIM contrastado L02.',
    approvalCriteria: ['Tres capturas comparables con escena/ambiente/energía.', 'Entorno, versiones y originales completos.', 'Campos reportados separados de verificados.', 'Nota explícita de límites CIM y cero tweaks.'],
    evidence: ['JSON/CSV originales + hashes.', 'Tres observaciones repetibles.', 'Nota de alcance y discrepancias.'],
    reviewTriggers: ['Nuevo driver/build/BIOS/plan o cambio de ambiente.', 'Baseline no se reproduce dentro del rango documentado.'],
  },
  {
    id: 'C06', level: 'ANALISTA', title: 'Ejecución CPU y organización RAM',
    description: 'Explica pipeline, cachés, IPC, topología de hilos y organización/perfil de memoria.', prerequisiteCompetencies: ['C02', 'C04'],
    requiredUnits: [...units(10, 18)], requiredLabs: ['EVO-M01'], requiredEvaluations: ['E1', 'E2'],
    practicalActivity: 'Simulaciones pipeline/localidad/MT/s + mapa físico M01 + E2.',
    approvalCriteria: ['Resuelve dependencias, IPC, tCL y ancho de canal.', 'Distingue hilo lógico, clase de núcleo y CCD/CCX.', 'Separa subcanal, canal, rank y banco.', 'Diferencia capacidad, tasa, POST y estabilidad.'],
    evidence: ['Microchecks U10–U18.', 'Mapa RAM M01 con manual y cero errores.', 'E2 con desarrollo.'],
    reviewTriggers: ['Cambio de CPU/BIOS/kit/cantidad DIMM.', 'Errores de memoria o conclusión basada sólo en GHz/GB.'],
  },
  {
    id: 'C07', level: 'ANALISTA', title: 'GPU, plataforma e I/O',
    description: 'Explica pipeline gráfico, VRAM/PCIe/APIs, placa/UEFI y almacenamiento por mecanismo.', prerequisiteCompetencies: ['C03', 'C06'],
    requiredUnits: [...units(19, 33)], requiredLabs: ['EVO-L13'], requiredEvaluations: ['E2'],
    practicalActivity: 'Prácticas M05–M07 + mapa de plataforma L13 + E2.',
    approvalCriteria: ['Asocia escena con etapa GPU correcta.', 'Separa formato/protocolo y capacidad/BW/residencia.', 'Distingue techo de enlace de tráfico demandado.', 'Explica FTL/pSLC, patrón I/O, SMART y espacio por capas.'],
    evidence: ['Diagramas/cálculos U19–U33.', 'Mapa L13 con sharing citado.', 'E2 y microchecks.'],
    reviewTriggers: ['Cambio GPU/placa/SSD/enlace/salida display.', 'Nueva API, modo FG/upscaling o firmware NVMe.'],
  },
  {
    id: 'C08', level: 'ANALISTA', title: 'Energía, térmica y Windows',
    description: 'Relaciona presupuestos físicos, ruta de calor y coordinación del SO sin telemetría absoluta.', prerequisiteCompetencies: ['C06'],
    requiredUnits: [...units(34, 43)], requiredLabs: [], requiredEvaluations: ['E2'],
    practicalActivity: 'Modelos PSU/VRM/Rθ + mapas user/kernel/memoria/eventos + E2.',
    approvalCriteria: ['Calcula pérdidas y ΔT declarando modelo.', 'Ubica punto de cada watt y sensor.', 'Distingue commit, working set, standby y hard faults.', 'No usa conteo de procesos/servicios o Event ID como veredicto.'],
    evidence: ['Casos resueltos U34–U43.', 'Mapa SO y línea temporal.', 'E2 aprobada.'],
    reviewTriggers: ['Cambio PSU/cooler/gabinete/plan/Windows build.', 'Nueva arquitectura híbrida o modo Modern Standby.'],
  },
  {
    id: 'C09', level: 'ANALISTA', title: 'Instrumentación válida',
    description: 'Selecciona herramienta, licencia, ventana y unidad, y explicita qué no certifica.', prerequisiteCompetencies: ['C06', 'C07', 'C08'],
    requiredUnits: ['U40', 'U44', 'U51'], requiredLabs: ['EVO-L14'], requiredEvaluations: ['E3'],
    practicalActivity: 'Matriz de instrumentos U44 + auditoría benchmark U51 + ficha DiskSpd L14.',
    approvalCriteria: ['Instrumento adecuado al fenómeno y frontera.', 'Versión, costo/licencia y URL oficial verificados.', 'Muestreo, unidad, overhead y sincronía declarados.', 'Cada ficha incluye un “no certifica” específico.'],
    evidence: ['Ficha metrológica.', 'Manifiesto de benchmark/CSV/hash.', 'Salida DiskSpd con parámetros.'],
    reviewTriggers: ['Nueva versión/columna de instrumento o cambio de licencia.', 'Discrepancia no explicada entre overlay y cálculo crudo.'],
  },
  {
    id: 'C10', level: 'ANALISTA', title: 'Experimento A/B',
    description: 'Formula hipótesis falsables y controla variables, deriva, repetición y efecto práctico.', prerequisiteCompetencies: ['C09'],
    requiredUnits: ['U45', 'U46', 'U47'], requiredLabs: ['EVO-L09'], requiredEvaluations: ['E3'],
    practicalActivity: 'Diseño previo + primer ABBA L09 + diseño defendido en E3.',
    approvalCriteria: ['Una variable y alternativa viva.', 'ABBA N≥3, warm-up/washout y sincronía.', 'Umbral previo, medianas/rangos y exclusiones transparentes.', 'Retorno y conclusión que admite neutro/regresión.'],
    evidence: ['Plan v1 fechado/hash.', 'CSV original A1–B3 y contaminaciones.', 'Cálculo y conclusión L09/E3.'],
    reviewTriggers: ['Cambio de build/driver/equipo o pregunta.', 'Exclusión posterior sin regla o réplica fallida.'],
  },
  {
    id: 'C11', level: 'ANALISTA', title: 'Frames, pacing y latencia',
    description: 'Interpreta distribución de frames y cadena de respuesta con convenciones y sensores explícitos.', prerequisiteCompetencies: ['C09', 'C10'],
    requiredUnits: ['U48', 'U49', 'U50', 'U51'], requiredLabs: ['EVO-L17', 'EVO-L03', 'EVO-M04'], requiredEvaluations: ['E3'],
    practicalActivity: 'CSV L17 + cola L03 + escenarios VSync/VRR M04 + E3.',
    approvalCriteria: ['FPS ventana, p99 y Low1 con fórmula/N explícitos.', 'GPU Busy, presentes y click-to-photon diferenciados.', 'Escena/régimen fijo y conclusión por objetivo.', 'No mezcla frío/caliente ni FG con frames base.'],
    evidence: ['CSV originales y resumen derivado.', 'Reportes L03/M04 con ABBA y rangos.', 'Límite de instrumento y E3.'],
    reviewTriggers: ['Cambio pantalla/refresh/VRR/MUX/driver/juego.', 'Nueva versión PresentMon o tecnología de frames.'],
  },
  {
    id: 'C12', level: 'TÉCNICO', title: 'Régimen CPU, RAM y GPU',
    description: 'Analiza mecanismos bajo carga con hipótesis separables, estabilidad y réplica.', prerequisiteCompetencies: ['C10', 'C11'],
    requiredUnits: ['U52', 'U53', 'U54'], requiredLabs: ['EVO-L10', 'EVO-L11', 'EVO-L12', 'EVO-M03'], requiredEvaluations: ['E4'],
    practicalActivity: 'Resolución CPU L10 + desafío RAM L11 + brazos GPU L12 + ReBAR M03.',
    approvalCriteria: ['Manipulaciones separables y predicciones previas.', 'Ningún voltaje manual/driver modificado ni cambio peligroso.', 'Corrección RAM prima sobre rendimiento.', 'Réplica y alternativa descartada o aún viva.'],
    evidence: ['Logs/CSV ABBA y segunda sesión.', 'Diff/configuración/estabilidad.', 'Conclusiones acotadas por título/escena y E4.'],
    reviewTriggers: ['Cambio de hardware/BIOS/driver/perfil.', 'WHEA/error o pérdida de réplica.'],
  },
  {
    id: 'C13', level: 'TÉCNICO', title: 'Storage, potencia y calor',
    description: 'Analiza I/O representativo y orden temporal de límites eléctricos/térmicos.', prerequisiteCompetencies: ['C10', 'C11'],
    requiredUnits: ['U55', 'U56'], requiredLabs: ['EVO-L14', 'EVO-L15', 'EVO-M05'], requiredEvaluations: ['E4'],
    practicalActivity: 'DiskSpd seguro L14 + primera pared L15 + curva ventiladores M05 + E4.',
    approvalCriteria: ['Archivo temporal seguro y patrón/duración explícitos.', 'Ventanas fría/transitoria/sostenida y ΔT.', 'Primera pared distinguida de compensaciones.', 'Ruido/función/térmica protegidos y retorno.'],
    evidence: ['Texto/XML DiskSpd + SMART/T.', 'Cronología L15 anotada.', 'Curvas/ABBA M05 y E4.'],
    reviewTriggers: ['Cambio SSD/firmware/cooler/case/ambiente.', 'Alerta SMART/térmica o curva que oscila.'],
  },
  {
    id: 'C14', level: 'TÉCNICO', title: 'Diagnóstico diferencial',
    description: 'Prioriza pruebas por información y riesgo, preserva evidencia y admite abstención.', prerequisiteCompetencies: ['C11'],
    requiredUnits: [...units(57, 61)], requiredLabs: ['EVO-L18'], requiredEvaluations: ['E5'],
    practicalActivity: 'Árbol/casos U57–U61 + paquete forense L18 + E5.',
    approvalCriteria: ['Dos o más hipótesis con prueba discriminante.', 'Paquete capturado sin cambios y minimización PII.', 'Seguridad/datos dominan al benchmark.', 'Abstención/escalamiento cuando evidencia no alcanza.'],
    evidence: ['Árbol y matriz síntoma→prueba.', 'Expediente L18 + hashes.', 'Alcance y próximas dos pruebas / E5.'],
    reviewTriggers: ['Nuevo síntoma/plataforma o política de privacidad.', 'Una prueba priorizada destruye evidencia o no discrimina.'],
  },
  {
    id: 'C15', level: 'TÉCNICO', title: 'Correlación temporal Windows',
    description: 'Integra reloj, memoria, drivers y eventos sin convertir coincidencia en veredicto.', prerequisiteCompetencies: ['C14'],
    requiredUnits: ['U59', 'U60'], requiredLabs: ['EVO-L04', 'EVO-M07', 'EVO-L16'], requiredEvaluations: ['E5'],
    practicalActivity: 'Desafío ISR/DPC L04 + árbol driver M07 + memoria/eventos L16.',
    approvalCriteria: ['Timestamps y offsets alineados con síntoma.', 'Stack/payload/contadores sustentan mecanismo.', 'Cambio único reversible y réplica.', 'Clean boot/DDU/pagefile no se usan como recetas.'],
    evidence: ['Trazas/eventos/CSV originales.', 'Árbol de decisión driver.', 'Comparación controlada y retorno / E5.'],
    reviewTriggers: ['Nuevo driver/Windows build/dispositivo.', 'Síntoma y traza dejan de coincidir o réplica falla.'],
  },
  {
    id: 'C16', level: 'TÉCNICO', title: 'Optimización reversible',
    description: 'Cambia con justificación, mide efecto neto y protege funciones y seguridad.', prerequisiteCompetencies: ['C10', 'C14', 'C15'],
    requiredUnits: [...units(62, 69)], requiredLabs: ['EVO-M02', 'EVO-L06', 'EVO-L07', 'EVO-M08', 'EVO-M06', 'EVO-L08'], requiredEvaluations: ['E6'],
    practicalActivity: 'Paquete progresivo M02/L06/L07/M08/M06/L08 con batería funcional y E6.',
    approvalCriteria: ['Beneficio práctico demostrado o reversión justificada.', 'Estado/diff/retorno por cada cambio.', 'Cero regresión Update/Defender/Store/red/audio/sleep.', 'VM para debloaters y atribución paquete≠individual.'],
    evidence: ['Baseline/diff/CSV ABBA.', 'Checklist funcional y reversión.', 'Auditoría final L08/E6.'],
    reviewTriggers: ['Windows Update recrea entradas/cambia servicios.', 'Nueva app/dependencia o guardrail fallido.', 'Más de 90 días sin comprobar paquete adoptado.'],
  },
  {
    id: 'C17', level: 'TÉCNICO', title: 'Upgrade y mantenimiento',
    description: 'Decide actualizar, mantener o recuperar con compatibilidad y datos presupuestados.', prerequisiteCompetencies: ['C03', 'C07', 'C08'],
    requiredUnits: ['U28', 'U66', 'U67', 'U70'], requiredLabs: ['EVO-L13'], requiredEvaluations: ['E6'],
    practicalActivity: 'Matriz de compatibilidad y plan por etapas U70 + defensa E6.',
    approvalCriteria: ['Socket/BIOS/RAM/lanes/PSU/conectores verificados.', 'Case/cooler/calor/ruido/costo total incluidos.', 'Backup/restauración/BitLocker y pieza original.', 'Defiende también mantener o abstenerse.'],
    evidence: ['Matriz con documentos/páginas.', 'Plan de upgrade/mantenimiento y retorno.', 'E6 aprobada.'],
    reviewTriggers: ['Cambio de presupuesto, carga, revisión o disponibilidad.', 'Nuevo requisito de potencia/conector/firmware.'],
  },
  {
    id: 'C18', level: 'ESPECIALISTA', title: 'Investigación autónoma',
    description: 'Diseña y ejecuta un procedimiento propio, registrado antes y replicado en segunda sesión.', prerequisiteCompetencies: ['C12', 'C13', 'C14', 'C15', 'C16', 'C17'],
    requiredUnits: ['U71', 'U72'], requiredLabs: [], requiredEvaluations: ['E7'],
    practicalActivity: 'Capstone E7: plan v1, ejecución y réplica independiente.',
    approvalCriteria: ['Pregunta/mecanismo/alternativa y registro previo.', 'Ejecución completa con reglas/retorno.', 'Segunda sesión y enmiendas trazadas.', 'Conclusiones proporcionales al efecto y la réplica.'],
    evidence: ['Protocolo v1+hash+enmiendas.', 'Expediente S1/S2 crudo y derivado.', 'E7 ≥15/18 con criterios críticos.'],
    reviewTriggers: ['Cambio material del entorno o pregunta.', 'Réplica no concordante o auditoría con hallazgo crítico.'],
  },
  {
    id: 'C19', level: 'ESPECIALISTA', title: 'Auditoría de evidencia',
    description: 'Detecta fallas de validez propias y ajenas sin reescribir originales.', prerequisiteCompetencies: ['C18'],
    requiredUnits: ['U72', 'U73'], requiredLabs: ['EVO-L18'], requiredEvaluations: ['E7'],
    practicalActivity: 'Auditoría cruzada de expediente + verificación de cálculo/hash/defensa E7.',
    approvalCriteria: ['Verifica hashes, runIds, entorno y exclusiones.', 'Reejecuta o valida raw→derived y unidades.', 'Identifica confusores/réplica ausente con ubicación exacta.', 'Preserva originales y clasifica severidad.'],
    evidence: ['Informe de auditoría con referencias archivo/línea.', 'Manifiesto verificado y tabla recalculada.', 'Rúbrica E7 de evidencia.'],
    reviewTriggers: ['Cambio de formato/instrumento o manifiesto.', 'Hallazgo no reproducido o archivo sin cadena raw→derived.'],
  },
  {
    id: 'C20', level: 'ESPECIALISTA', title: 'Defensa y transferencia',
    description: 'Comunica límites, responde objeciones y adapta el método a un dominio nuevo.', prerequisiteCompetencies: ['C18', 'C19'],
    requiredUnits: ['U73'], requiredLabs: [], requiredEvaluations: ['E7'],
    practicalActivity: 'Defensa de siete respuestas + objeciones + caso nuevo U73/E7.',
    approvalCriteria: ['Sostiene conclusión sin exceder escena/población.', 'Mantiene alternativa viva y acepta refutación.', 'Diseña próxima prueba y transferencia con nuevas capas/métricas.', 'No presenta logro local como certificación externa.'],
    evidence: ['Defensa escrita o grabación local opcional.', 'Respuestas a objeciones y auditoría.', 'Protocolo de transferencia E7.'],
    reviewTriggers: ['Nueva objeción válida o evidencia contraria.', 'Transferencia copia receta sin reconstruir mecanismo.'],
  },
];

export const TOMO01_COMPETENCY_BY_ID = new Map(TOMO01_COMPETENCIES.map((item) => [item.id, item]));
export const TOMO01_LEVEL_RULES: Array<{ level: CompetencyLevel; evaluations: string[]; competencies: string[] }> = [
  { level: 'EXPLORADOR', evaluations: ['E1'], competencies: ['C01', 'C02', 'C03', 'C04', 'C05'] },
  { level: 'ANALISTA', evaluations: ['E1', 'E2', 'E3'], competencies: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'C09', 'C10', 'C11'] },
  { level: 'TÉCNICO', evaluations: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'], competencies: Array.from({ length: 17 }, (_, i) => `C${String(i + 1).padStart(2, '0')}`) },
  { level: 'ESPECIALISTA', evaluations: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'], competencies: Array.from({ length: 20 }, (_, i) => `C${String(i + 1).padStart(2, '0')}`) },
];

export function validateCompetencies(): string[] {
  const errors: string[] = [];
  if (TOMO01_COMPETENCIES.length !== 20) errors.push('Deben existir 20 competencias');
  const seen = new Set<string>();
  const expectedEvals = new Set(['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7']);
  for (const item of TOMO01_COMPETENCIES) {
    for (const required of item.prerequisiteCompetencies) {
      if (!seen.has(required)) errors.push(`${item.id}: competencia previa ausente/posterior ${required}`);
    }
    for (const id of item.requiredUnits) if (!TOMO01_UNIT_BY_ID.has(id)) errors.push(`${item.id}: unidad ${id} inexistente`);
    for (const id of item.requiredLabs) if (!TOMO01_LAB_PEDAGOGY[id]) errors.push(`${item.id}: laboratorio ${id} inexistente`);
    for (const id of item.requiredEvaluations) if (!expectedEvals.has(id)) errors.push(`${item.id}: evaluación ${id} inexistente`);
    seen.add(item.id);
  }
  return errors;
}

export const COMPETENCY_VALIDATION_ERRORS = validateCompetencies();
if (COMPETENCY_VALIDATION_ERRORS.length) throw new Error(COMPETENCY_VALIDATION_ERRORS.join('\n'));
