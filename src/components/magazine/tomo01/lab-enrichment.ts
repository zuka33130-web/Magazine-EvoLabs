import type { Tomo01Lab, Tomo01LabTool } from './types';

const tool = (name: string, access: string, purpose: string, limits: string, url: string): Tomo01LabTool => ({ name, access, purpose, limits, url });
const cim = tool('PowerShell / CIM', 'Incluido · Windows; PS7 MIT', 'Inventario y contadores exportables', 'Datos OEM/contadores localizados; no sensor físico.', 'https://learn.microsoft.com/en-us/powershell/module/cimcmdlets/get-ciminstance');
const presentmon = tool('PresentMon', '$0 · MIT open source', 'Pacing, GPU Busy y presentación', 'No mide clic físico; métricas dependen de versión/API.', 'https://github.com/GameTechDev/PresentMon');
const hwinfo = tool('HWiNFO64', '$0 no comercial · propietario', 'Sensores, relojes y límites con CSV', 'Polling/sensores OEM; no instrumento calibrado.', 'https://www.hwinfo.com/');

export type Tomo01LabEnrichment = Pick<Tomo01Lab, 'level' | 'concepts' | 'prerequisites' | 'tools'>;

export const TOMO01_LAB_ENRICHMENT: Record<string, Tomo01LabEnrichment> = {
  'EVO-L01': {
    level: 1, concepts: ['Baseline y variables de control', 'Repetición y dispersión', 'Guardrails'],
    prerequisites: ['Leer el pacto de evidencia', 'Definir una carga o escena repetible'],
    tools: [cim, hwinfo],
  },
  'EVO-M01': {
    level: 3, concepts: ['Canales y ranks', 'Daisy chain vs T‑topology', 'Entrenamiento DDR'],
    prerequisites: ['Bloque 03', 'Manual de placa y equipo apagado/desconectado'],
    tools: [cim, tool('MemTest86', 'Edición gratuita · propietario', 'Patrones de memoria fuera de Windows', 'No cubre todo perfil térmico/controlador.', 'https://www.memtest86.com/')],
  },
  'EVO-L02': {
    level: 1, concepts: ['SMBIOS/CIM', 'Bytes SI vs IEC', 'UNKNOWN explícito'],
    prerequisites: ['Bloque 01 · capas y unidades'],
    tools: [cim, tool('GPU‑Z / MSFT_PhysicalDisk', '$0 · freeware / incluido', 'Enlace GPU bajo carga y medio/bus físico', 'No mezclar identidad con benchmark ni salud predictiva.', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/storage/msft-physicaldisk')],
  },
  'EVO-M02': {
    level: 2, concepts: ['BCD numproc', 'Cores vs logical processors', 'Planificador y afinidad'],
    prerequisites: ['Bloque 02 · SMT e híbridos', 'EVO-L05 retorno BCD/arranque'],
    tools: [cim, tool('Cinebench / carga fija', 'Edición gratuita · propietario', 'Throughput CPU repetible', 'Score sintético no equivale a todos los juegos.', 'https://www.maxon.net/en/cinebench')],
  },
  'EVO-M03': {
    level: 3, concepts: ['BAR y mapeo VRAM', 'Above 4G Decoding', 'Perfil por título'],
    prerequisites: ['Bloque 04 · PCIe/VRAM', 'EVO-L09'],
    tools: [presentmon, tool('GPU‑Z / panel oficial', '$0 · freeware propietario', 'Estado ReBAR y bus bajo carga', 'No predice ganancia ni reemplaza CSV por juego.', 'https://www.techpowerup.com/gpuz/')],
  },
  'EVO-L03': {
    level: 2, concepts: ['Cola render', 'Present latency vs click‑to‑photon', 'GPU Busy'],
    prerequisites: ['Bloque 09 · frametime', 'EVO-L01'],
    tools: [presentmon, tool('LDAT / cámara rápida opcional', 'Instrumento físico externo', 'Click‑to‑photon extremo a extremo', 'Requiere calibración y muchas muestras; no lo sustituye overlay.', 'https://developer.nvidia.com/performance-rendering-tools/reflex')],
  },
  'EVO-M04': {
    level: 2, concepts: ['V‑Sync y flip model', 'Rango VRR', 'Limitador y saturación'],
    prerequisites: ['EVO-L03', 'Bloque 09 · cadena de latencia'],
    tools: [presentmon, tool('OSD monitor + panel driver', 'Incluido · fabricante', 'Rango VRR, refresco y switches reales', 'CIM CurrentRefreshRate no prueba VRR activo.', 'https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/variable-refresh-rate-displays')],
  },
  'EVO-M05': {
    level: 3, concepts: ['Curva P‑Q e histéresis', 'ΔT sobre ambiente', 'Potencia vs pared térmica'],
    prerequisites: ['Bloque 07 · refrigeración', 'EVO-L15 recomendado'],
    tools: [hwinfo, tool('Sonómetro / teléfono fijo', 'Clase 2 / proxy relativo', 'Nivel acústico o delta en posición idéntica', 'Teléfono no certifica dBA absolutos ni sonoridad.', 'https://www.bipm.org/en/publications/si-brochure')],
  },
  'EVO-L04': {
    level: 3, concepts: ['ISR y DPC', 'Correlación temporal', 'Stacks ETW'],
    prerequisites: ['Bloque 08 · arquitectura', 'Timestamp de glitch reproducible'],
    tools: [tool('LatencyMon', '$0 edición hogar · propietario', 'Screening ISR/DPC y timers', 'No atribuye solo un stutter de juego.', 'https://www.resplendence.com/latencymon'), tool('WPR / WPA', '$0 · propietario Microsoft', 'Traza ETW con stacks y CPU', 'Símbolos/overhead; no click‑to‑photon.', 'https://learn.microsoft.com/en-us/windows-hardware/test/wpt/')],
  },
  'EVO-M06': {
    level: 4, concepts: ['Trigger Start y svchost', 'Superficie funcional', 'VM/snapshot y hash'],
    prerequisites: ['Bloque 08 completo', 'VM descartable y auditoría del script'],
    tools: [tool('Hyper‑V / VM oficial', 'Según edición · Microsoft', 'Aislar snapshot A/B y recuperación', 'Virtualización cambia GPU/latencia: no extrapolar sin ensayo físico.', 'https://learn.microsoft.com/en-us/virtualization/hyper-v-on-windows/'), cim],
  },
  'EVO-L05': {
    level: 1, concepts: ['Alcance de backup', 'Punto de restauración vs copia', 'Minimización de secretos'],
    prerequisites: ['Apertura · soberanía de datos', 'Acceso a recuperación OEM'],
    tools: [cim, tool('Autoruns / Export‑ScheduledTask', '$0 · Sysinternals / incluido', 'Inventario de autoejecución y tareas', 'Exportar no prueba restauración; revisar rutas/PII.', 'https://learn.microsoft.com/en-us/sysinternals/downloads/autoruns')],
  },
  'EVO-L06': {
    level: 1, concepts: ['Run keys y Startup', 'Logon‑to‑responsive', 'Función vs conteo procesos'],
    prerequisites: ['EVO-L05', 'Bloque 08 · boot y procesos'],
    tools: [cim, tool('Autoruns + Task Manager', '$0 · Microsoft', 'Puntos de inicio e impacto agregado', 'Startup Impact no es segundos ni FPS; Autoruns requiere criterio.', 'https://learn.microsoft.com/en-us/sysinternals/downloads/autoruns')],
  },
  'EVO-L07': {
    level: 3, concepts: ['Standby/prefetch', 'Cold vs warm cache', 'I/O activo vs latencia'],
    prerequisites: ['EVO-L05', 'EVO-L16 recomendado', 'Bloque 06'],
    tools: [cim, tool('Resource Monitor / WPA', 'Incluido · Microsoft', 'Hard faults, archivo y latencia I/O', '100 % active time no identifica proceso ni MB/s.', 'https://learn.microsoft.com/en-us/windows-hardware/test/wpt/')],
  },
  'EVO-L08': {
    level: 2, concepts: ['Paquete vs variable única', 'Métricas por subsistema', 'Regresión funcional'],
    prerequisites: ['EVO-L01, L05, L06 y cambios documentados', 'EVO-L09'],
    tools: [cim, presentmon],
  },
  'EVO-M07': {
    level: 3, concepts: ['Driver Store e INF', 'Shader cache fría/caliente', 'Perfiles ICC y multi‑GPU'],
    prerequisites: ['Bloque 04 · drivers', 'EVO-L05 y motivo diagnóstico'],
    tools: [presentmon, tool('Instalador oficial / DDU excepcional', '$0 · vendor / freeware Wagnardsoft', 'Instalación reversible; limpieza ante conflicto', 'DDU borra perfiles/cachés; no usar por calendario.', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/install/')],
  },
  'EVO-L09': {
    level: 2, concepts: ['Secuencia ABBA', 'Mediana/rango y unidad de réplica', 'Umbral práctico previo'],
    prerequisites: ['EVO-L01', 'Lectura Bloque 11'],
    tools: [cim, tool('PowerShell Import-Csv', 'Incluido / PS7 MIT', 'Resumen transparente por condición', 'Descriptivo: no prueba causalidad ni independencia de frames.', 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/import-csv')],
  },
  'EVO-M08': {
    level: 2, concepts: ['Planes y Modern Standby', 'Reloj efectivo', 'Rendimiento por watt'],
    prerequisites: ['Bloque 07 y 08 · energía', 'GUID original anotado'],
    tools: [hwinfo, tool('powercfg + wattímetro opcional', 'Incluido / instrumento externo', 'Plan activo y potencia total/energía', 'Package power no equivale a pared; wattímetro lento no ve excursiones.', 'https://learn.microsoft.com/en-us/windows/win32/power/power-management')],
  },
};
