import type { Tomo01BaseLab } from './types';

const read = (title: string, code: string, explanation: string): Tomo01BaseLab['command'] => ({
  title, code, explanation, privilege: 'Usuario estándar', mode: 'Solo lectura',
});

export const TOMO01_NEW_LABS: Record<string, Tomo01BaseLab> = {
  'EVO-L10': {
    id: 'EVO-L10', page: 0, level: 2, kind: 'Laboratorio', title: 'CPU en régimen · hilo crítico y resolución',
    subtitle: 'Separar uso agregado, espera, reloj efectivo y GPU Busy',
    technicalReality: 'Una CPU al 40 % puede tener un hilo crítico saturado o esperando memoria. Bajar resolución reduce sobre todo píxeles GPU: si el frametime no cambia, el límite está en otra etapa, sin identificarla todavía.',
    concepts: ['IPC y reloj efectivo', 'GPU Busy vs CPU wait', 'Escalabilidad por resolución'], prerequisites: ['Bloque 02 completo', 'EVO-L01 y EVO-L03'],
    objective: 'Determinar si la escena está limitada por píxeles GPU o por trabajo/latencia fuera de ellos, sin confundir % global con saturación de un hilo.',
    hypothesis: 'Al bajar sólo resolución/render scale, una escena GPU-bound reducirá GPU Busy y frametime; una CPU-bound apenas cambiará el tiempo del hilo principal.',
    requirements: ['Juego con benchmark o ruta fija', 'PresentMon 2.x documentado', 'HWiNFO64 log o utilidad OEM', 'Resolución base y una inferior manteniendo aspecto/HUD'],
    tools: [
      { name: 'PresentMon', access: '$0 · MIT open source', purpose: 'CSV de presentación y GPU Busy', limits: 'No identifica función C++ ni click-to-photon.', url: 'https://github.com/GameTechDev/PresentMon' },
      { name: 'HWiNFO64', access: '$0 no comercial · propietario', purpose: 'Reloj efectivo, temperatura y límites por dominio', limits: 'Polling y sensores OEM; no calibración física.', url: 'https://www.hwinfo.com/' },
    ],
    baseline: 'Shaders calientes, preset fijo a resolución A. Tres corridas de 120 s: mediana/p99 frametime, GPU Busy, reloj efectivo por núcleo, temperatura y potencia al inicio/final.',
    controls: ['Misma ruta, build, driver, RAM y energía', 'Sólo cambia resolución/render scale; RT y draw distance fijos', 'Sin FG ni dynamic resolution durante la comparación', 'Esperar igual temperatura inicial entre pares'],
    steps: ['A: capturar tres corridas a resolución objetivo y guardar log de relojes.', 'B: bajar a 50–67 % de escala lineal aproximada manteniendo todo lo demás.', 'Verificar que GPU Busy cayó; si no cayó, investigar presentación u otro límite antes de concluir.', 'Comparar frametime y tiempo CPU si PresentMon/motor lo expone; buscar hilo sostenidamente ocupado.', 'Repetir en segunda sesión y volver a resolución A.'],
    command: read('Uso por procesador lógico · contexto, no atribución de hilo', `1..5 | ForEach-Object {
  Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor |
    Select-Object @{n='Hora';e={(Get-Date).ToString('HH:mm:ss')}},Name,PercentProcessorTime
  Start-Sleep -Seconds 1
}`, 'Entrega cinco muestras cocinadas por CPU lógica. El valor agregado puede ocultar un hilo; esta vista no mide wait, IPC ni frametime. Usar junto con CSV/log temporal.'),
    expected: 'Si B mejora sustancialmente frametime junto con menor GPU Busy, píxeles GPU eran límite relevante. Si queda plano, ampliar hipótesis a CPU/memoria/motor/cap.',
    interpretation: '“CPU-bound en esta escena” no distingue aún ejecución saturada de espera de RAM/I/O. Un reloj bajo con poco trabajo puede ser idle; un hilo 100 % a bajo reloj puede estar detenido por memoria.',
    commonErrors: ['Mirar sólo CPU total', 'Cambiar preset completo junto con resolución', 'Comparar primer run frío con caliente', 'Llamar bottleneck permanente a una escena puntual'],
    reversal: 'Restaurar resolución/render scale y límite de FPS anotados; borrar logs temporales si no se archivan. Ningún comando modifica sistema.',
    evidence: ['CSV A/B originales', 'Log HWiNFO con reloj efectivo y límites', 'Capturas de settings idénticos salvo resolución', 'Tabla de tres+ corridas por condición'],
    conclusionRule: 'Clasificar por escena y resolución. Para afirmar límite CPU sostenido exigir repetición + caída de GPU Busy + frametime sin mejora práctica; mecanismo interno requiere WPA/ETW adicional.',
    metric: 'Frametime mediano / GPU Busy', unit: 'ms · %', lowerIsBetter: true, equipment: 'Desktop/notebook · iGPU/dGPU · CPU monolítica, CCD o híbrida', guardrail: 'Sin dynamic resolution/FG ocultos ni diferencia térmica inicial > criterio del laboratorio.', sourceIds: ['PRESENTMON', 'INTEL-SDM', 'MS-WMI-CPU'],
  },

  'EVO-L11': {
    id: 'EVO-L11', page: 0, level: 2, kind: 'Laboratorio', title: 'RAM · configuración y estabilidad real',
    subtitle: 'JEDEC → perfil XMP/EXPO → cold boots + estrés + WHEA',
    technicalReality: 'XMP y EXPO son overclock con validación condicionada a CPU/IMC, placa, BIOS, kit y cantidad/ranks. Bootear y jugar diez minutos no demuestra ausencia de corrupción; pasar un test tampoco cubre todos los patrones térmicos.',
    concepts: ['SPD y perfiles OC', 'tCL(ns) y topología', 'Criterio cero errores'], prerequisites: ['Bloque 03', 'EVO-L02', 'Backup actualizado'],
    objective: 'Validar o rechazar un perfil de memoria con retorno JEDEC, documentando configuración y tres clases de prueba.',
    hypothesis: 'Un perfil soportado conservará cero errores y funcionalidad; si aumenta MT/s a costa de errores/WHEA o cold-boot fallido, la configuración se rechaza.',
    requirements: ['Manual y QVL de placa/equipo', 'Backup y forma de volver a Load Optimized Defaults', 'MemTest86 + prueba intensiva en Windows', 'Visor de eventos WHEA y checksum de archivos grandes opcional'],
    tools: [
      { name: 'UEFI + SPD/CIM', access: 'Incluido · firmware/Microsoft', purpose: 'Perfil, ranuras, part number y MT/s reportado', limits: 'CIM no certifica canal, ranks ni margen eléctrico.', url: 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-physicalmemory' },
      { name: 'MemTest86', access: 'Edición gratuita · propietario', purpose: 'Patrones antes de cargar Windows', limits: 'No reproduce todos los accesos IMC/SO/calor.', url: 'https://www.memtest86.com/' },
      { name: 'Visor de eventos WHEA', access: 'Incluido · Microsoft', purpose: 'Errores corregidos/fatales durante ensayo', limits: 'Ausencia de evento no prueba estabilidad total.', url: 'https://learn.microsoft.com/en-us/windows-hardware/drivers/whea/whea-hardware-error-events' },
    ],
    baseline: 'Actualizar/justificar BIOS sin cambiarla entre A y B. Cargar JEDEC estable; anotar kit, ranks si constan, ranuras, voltajes visibles, MT/s, timings y tres arranques fríos + pasada completa.',
    controls: ['No cambiar voltaje/frecuencia de fabric junto con perfil', 'Misma versión y duración de tests', 'Incluir cold boot real, no sólo reinicio', 'Cero errores es guarda, no métrica negociable'],
    steps: ['Ejecutar y guardar inventario A JEDEC; completar prueba base.', 'Activar únicamente XMP/EXPO elegido; guardar foto UEFI y perfil anterior.', 'Hacer tres arranques fríos desde apagado con espera definida.', 'Ejecutar test bootable y luego estrés/carga real prolongada mientras se revisan WHEA y checksums.', 'Si aparece cualquier error, abortar, volver a JEDEC y repetir para confirmar retorno.'],
    command: read('Fotografía SPD/SMBIOS antes y después', `Get-CimInstance Win32_PhysicalMemory |
  Select-Object DeviceLocator,Manufacturer,PartNumber,Capacity,
    Speed,ConfiguredClockSpeed,ConfiguredVoltage |
  Sort-Object DeviceLocator | Format-Table -AutoSize`, 'Capacity está en bytes; voltaje está expresado según SMBIOS (habitualmente mV). DeviceLocator depende de firmware. No activa ni valida XMP/EXPO.'),
    expected: 'Perfil aceptado sólo si supera duración y cargas declaradas sin errores, corrupción, cold-boot retry anómalo ni WHEA nuevo. El delta de app puede ser nulo.',
    interpretation: 'Una falla que desaparece al volver a JEDEC apunta al margen de esa configuración completa, no necesariamente a un DIMM defectuoso. Mejorar MT/s no compensa un solo error de datos.',
    commonErrors: ['Probar sólo memtest en caliente tras entrenar', 'Mezclar dos kits como si fueran uno', 'Aceptar WHEA corregidos como “normales”', 'Subir voltaje antes de documentar el fallo'],
    reversal: 'Cargar perfil JEDEC/valores fotografiados en UEFI; si no hay POST, usar Clear CMOS del manual sabiendo que restaura parámetros, no versión BIOS. Restaurar archivos desde backup si hubo corrupción.',
    evidence: ['Inventario CIM/SPD A/B', 'Foto perfil y versión BIOS', 'Logs de tests + duración/temperatura', 'Exportación WHEA y registro cold boot'],
    conclusionRule: 'ESTABLE ACOTADA sólo con cero errores en todas las pruebas declaradas. Ante un error nuevo o arranque no repetible: RECHAZAR B y volver a JEDEC.',
    metric: 'Errores / MT/s y tCL derivado', unit: 'errores · MT/s · ns', lowerIsBetter: true, equipment: 'DDR4/DDR5 UDIMM/SO-DIMM · XMP/EXPO · 1/2/4 DIMM', guardrail: 'Cero errores nuevos; backup previo; ningún aumento manual de voltaje dentro de este nivel.', sourceIds: ['INTEL-XMP', 'AMD-EXPO', 'JEDEC-DDR5', 'MS-WHEA'],
  },

  'EVO-L12': {
    id: 'EVO-L12', page: 0, level: 2, kind: 'Laboratorio', title: 'GPU · residencia, enlace PCIe y escalado',
    subtitle: 'Tres experimentos separados para no confundir VRAM, bus y ALU',
    technicalReality: 'VRAM asignada no equivale a working set residente; enlace x16 en reposo puede negociar x1; upscaling alivia píxeles pero no garantiza menor latencia. Cada subprueba cambia una sola dimensión.',
    concepts: ['Residencia y presupuesto WDDM', 'Link width bajo carga', 'Render scale vs output'], prerequisites: ['Bloque 04', 'EVO-L10', 'EVO-L03'],
    objective: 'Distinguir presión de memoria gráfica, restricción de transporte PCIe y límite de sombreado/resolución en una escena reproducible.',
    hypothesis: 'Texturas altas con migraciones/stutter responderán a bajar texturas; enlace insuficiente sólo importará si hay tráfico; render scale responderá si domina píxeles GPU.',
    requirements: ['GPU-Z o utilidad oficial para bus/ReBAR', 'PresentMon y overlay de presupuesto/uso con versión', 'Escena con streaming y escena estática', 'Driver y juego documentados'],
    tools: [
      { name: 'GPU-Z / panel vendor', access: '$0 · freeware propietario', purpose: 'Bus Interface, ReBAR, memoria y sensores bajo render', limits: 'En idle el link ahorra energía; lectura reportada, no análisis de protocolo.', url: 'https://www.techpowerup.com/gpuz/' },
      { name: 'PresentMon', access: '$0 · MIT open source', purpose: 'Pacing, GPU Busy y métricas de presentación', limits: 'No mide por sí solo bytes evicted ni todas las colas de copia.', url: 'https://github.com/GameTechDev/PresentMon' },
    ],
    baseline: 'Preset nativo, texturas A, enlace confirmado bajo carga. Capturar tres rutas con entrada a zona nueva y tres estáticas; anotar memoria dedicada/compartida, P99 y temperatura.',
    controls: ['Una subprueba por bloque: texturas, enlace soportado o render scale', 'No forzar ReBAR con herramientas de terceros', 'Shaders calientes y misma ruta', 'Mantener salida, VRR y cap constantes salvo variable'],
    steps: ['P1: bajar únicamente texturas; comparar residencia/picos en entrada de zona.', 'P2: confirmar Gen/xN bajo carga y manual; si existe otro modo soportado, comparar tráfico y frametime sin asumir pérdida.', 'P3: aplicar sólo render scale/upscaler; separar resolución interna y salida.', 'Revisar si P1 o P2 alteran picos más que promedio y si P3 cambia GPU Busy.', 'Restaurar preset y enlace A; guardar CSV separados por subprueba.'],
    command: read('Identidad de GPU y driver para cada subprueba', `Get-CimInstance Win32_VideoController |
  Select-Object Name,DriverVersion,DriverDate,PNPDeviceID,
    CurrentHorizontalResolution,CurrentVerticalResolution`, 'Fija GPU, driver y salida; AdapterRAM se omite deliberadamente por su límite uint32. No certifica VRAM física, residencia ni PCIe activo.'),
    expected: 'Resultados diferentes por subprueba: P1 afecta memoria/streaming; P2 sólo si el bus estaba demandado; P3 afecta píxeles/GPU Busy y calidad reconstruida.',
    interpretation: 'Una GPU a Gen4 x4 puede rendir igual si transfiere poco. 8 GB asignados no prueban overflow; stutter + uso compartido/migración + mejora al bajar texturas sí construyen evidencia convergente.',
    commonErrors: ['Leer link en idle', 'Cambiar texturas y resolución juntas', 'Confundir memoria compartida disponible con VRAM física', 'Reportar FPS FG como renderizados'],
    reversal: 'Restaurar calidad de texturas, render mode y slot/BIOS previos; no hay cambios persistentes desde PowerShell.',
    evidence: ['Captura Bus Interface bajo carga', 'Logs dedicada/compartida/presupuesto', 'CSV P1/P2/P3 sin mezclar', 'Settings y versión del upscaler'],
    conclusionRule: 'Concluir por subprueba y nunca fusionarlas en “la GPU no rinde”. Presión de VRAM exige síntoma temporal + telemetría + reversión del síntoma al reducir recursos.',
    metric: 'P99 frametime / enlace activo', unit: 'ms · Gen × lanes', lowerIsBetter: true, equipment: 'iGPU UMA · dGPU x4/x8/x16 · ReBAR · DLSS/FSR/XeSS', guardrail: 'Sin overrides de registro/BIOS no soportados ni OC de VRAM.', sourceIds: ['MS-WDDM-GPUVA', 'PCIE-SIG', 'MS-DX12', 'PRESENTMON'],
  },

  'EVO-L13': {
    id: 'EVO-L13', page: 0, level: 1, kind: 'Laboratorio', title: 'Motherboard · mapa de compatibilidad y lanes',
    subtitle: 'Del manual exacto al inventario poblado, sin desarmar',
    technicalReality: 'El chipset comparte su enlace ascendente; un slot largo puede ser x4 y un M.2 puede desactivar SATA o quitar lanes a otro slot. CIM identifica placa/BIOS, pero no sustituye el diagrama de la revisión física.',
    concepts: ['Socket/revisión/BIOS', 'CPU lanes vs PCH', 'Bifurcación y puertos compartidos'], prerequisites: ['Bloque 05', 'EVO-L02'],
    objective: 'Construir una hoja de compatibilidad y una topología real de la placa, marcando cada dato no confirmado.',
    hypothesis: 'Cruzar manual, BIOS y dispositivos instalados revelará al menos una restricción que no aparece en la ficha comercial resumida.',
    requirements: ['Número de modelo y revisión PCB', 'Manual y CPU Support List oficiales', 'Inventario de GPU/M.2/SATA/USB instalados', 'PC apagada sólo si hace falta leer serigrafía; sin abrir notebook fuera de manual'],
    tools: [
      { name: 'Manual OEM + QVL', access: '$0 · documento del fabricante', purpose: 'Diagrama de bloques, sharing, ranuras y BIOS mínima', limits: 'Verificar revisión y CPU instalada; QVL no es lista exhaustiva.', url: 'https://www.amd.com/en/products/processors/consumer/ryzen.html' },
      { name: 'PowerShell CIM', access: 'Incluido · Windows', purpose: 'BaseBoard, BIOS, CPU y controladores presentes', limits: 'Campos OEM pueden ser genéricos o vacíos.', url: 'https://learn.microsoft.com/en-us/powershell/module/cimcmdlets/get-ciminstance' },
    ],
    baseline: 'Exportar identidad sin número de serie. Fotografiar serigrafía/revisión con equipo desenergizado si es accesible; anotar BIOS actual y poblar cada ranura en tabla.',
    controls: ['No actualizar BIOS durante el inventario', 'No asumir lane desde largo físico', 'Distinguir dato del manual de inferencia', 'UNKNOWN si documentación no cubre la revisión'],
    steps: ['Ejecutar comando y localizar manual de la revisión exacta.', 'Copiar el diagrama de bloques en una hoja propia con IDs de dispositivos instalados.', 'Completar tabla de sharing M.2/PCIe/SATA y condiciones por CPU.', 'Verificar CPU/BIOS, RAM, cooler, GPU, PSU y case en la matriz de compra.', 'Confirmar enlaces bajo carga con EVO-L12 si una restricción afecta GPU/NVMe.'],
    command: read('Identidad de placa, firmware y CPU sin seriales', `Get-CimInstance Win32_BaseBoard |
  Select-Object Manufacturer,Product,Version
Get-CimInstance Win32_BIOS |
  Select-Object Manufacturer,SMBIOSBIOSVersion,ReleaseDate
Get-CimInstance Win32_Processor | Select-Object Name,SocketDesignation
Get-PnpDevice -PresentOnly | Where-Object Class -in @('DISPLAY','SCSIAdapter','HDC','NET') |
  Select-Object Class,FriendlyName,Status`, 'No consulta SerialNumber. La revisión física puede no aparecer en Version; se confirma en serigrafía/caja. Get-PnpDevice enumera, no mide lanes.'),
    expected: 'Un mapa rotulado con cada dispositivo, ruta CPU/PCH, Gen/xN teórico/negociado y una lista explícita de puertos compartidos.',
    interpretation: 'Encontrar sharing no implica problema: sólo importa si el uso concurrente supera la ruta o si desactiva un puerto necesario. El diseño puede ser completamente adecuado.',
    commonErrors: ['Descargar manual de otra revisión', 'Sumar máximos secuenciales como si fueran útiles simultáneos', 'Suponer soporte CPU sólo por socket', 'Comprar bifurcación sin soporte UEFI'],
    reversal: 'Procedimiento de sólo lectura. Si se desconectó alimentación para observar serigrafía, reconectar según fotos previas sin mover tarjetas.',
    evidence: ['Salida CIM/PnP', 'URL y revisión del manual', 'Mapa de lanes anotado', 'Matriz de compatibilidad con UNKNOWNs'],
    conclusionRule: 'COMPATIBLE sólo cuando todas las restricciones aplicables tienen fuente y retorno; un solo requisito desconocido mantiene estado PENDIENTE.',
    metric: 'Restricciones verificadas / UNKNOWN', unit: 'ítems', equipment: 'ATX/mATX/ITX · notebook OEM sólo documental · AM4/AM5/LGA', guardrail: 'No abrir equipos sellados ni actualizar firmware sólo para completar la tabla.', sourceIds: ['DMTF-SMBIOS', 'UEFI-SPEC', 'PCIE-SIG', 'MS-CIM-COLLECT'],
  },

  'EVO-L14': {
    id: 'EVO-L14', page: 0, level: 2, kind: 'Laboratorio', title: 'Almacenamiento · DiskSpd en archivo temporal',
    subtitle: 'QD1 frente a QD32 con guarda anti‑destrucción',
    technicalReality: 'DiskSpd genera patrones sintéticos; no es la velocidad universal del SSD. -c crea/recrea el archivo objetivo y -w>0 destruye datos del target. Un raw disk jamás es un archivo temporal.',
    concepts: ['Bloque/QD/threads', 'Cachés y write-through', 'Ley de Little y régimen'], prerequisites: ['Bloque 06', 'EVO-L01', 'Backup y espacio libre verificados'],
    objective: 'Medir latencia/IOPS/throughput de lectura aleatoria 4 KiB a QD1 y QD32 sobre un archivo desechable, con identidades matemáticas verificadas.',
    hypothesis: 'QD32 elevará concurrencia e IOPS hasta el límite de la ruta, a costa de mayor latencia media/cola; QD1 describirá respuesta aislada.',
    requirements: ['DiskSpd oficial x64 descargado de GitHub Microsoft', 'Volumen no crítico con backup y ≥3× tamaño del archivo libre', 'Ruta explícita .dat, nunca unidad o PhysicalDrive', 'SMART/temperatura antes y después'],
    tools: [
      { name: 'DiskSpd', access: '$0 · MIT open source', purpose: 'Patrón I/O, duración, warm-up, latencia y XML/texto', limits: '-c recrea archivo; -w destruye target; cachés SO/dispositivo alteran alcance.', url: 'https://github.com/microsoft/diskspd' },
      { name: 'SMART / HWiNFO', access: '$0 según herramienta/licencia', purpose: 'Temperatura, escritura host y salud antes/después', limits: 'No mide régimen IOPS ni write amplification completa.', url: 'https://nvmexpress.org/how-ssds-fail-nvme-ssd-management-error-reporting-and-logging-capabilities/' },
    ],
    baseline: 'Cerrar cargas I/O, anotar ocupación, filesystem, caché política, temperatura y firmware. Crear archivo de 8 GiB en carpeta EVO desechable; verificar ruta y espacio.',
    controls: ['Mismo archivo recreado/estado definido para cada bloque', '-w0: sólo lecturas tras crear archivo', 'Documentar -Sh; no asumir que bypassa caché NAND/DRAM', 'Eliminar archivo al terminar y registrar TBW si el ensayo se repite'],
    steps: ['Editar $exe a la ruta oficial de diskspd.exe y $file a un .dat nuevo dentro de EVO_LABS.', 'A/QD1: ejecutar bloque con -t1 -o1; conservar salida texto completa.', 'B/QD32: cambiar únicamente -o32 (y documentar threads); repetir tres pares con pausa térmica.', 'Comprobar MB/s≈IOPS×4096/10⁶ y L≈IOPS×latencia_s.', 'Borrar únicamente $file tras confirmar que termina en EVO_LABS\\diskspd-test.dat.'],
    command: {
      title: 'Lectura aleatoria 4 KiB sobre archivo desechable', privilege: 'Usuario estándar', mode: 'Escribe sólo evidencia local', shell: 'PowerShell 5.1 / 7+',
      code: `$exe = 'C:\\Tools\\DiskSpd\\diskspd.exe'  # EDITAR ruta oficial
$dir = Join-Path $env:TEMP 'EVO_LABS'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$file = Join-Path $dir 'diskspd-test.dat'
& $exe -c8G -d60 -W15 -Sh -L -b4K -r -t1 -o1 -w0 $file |
  Tee-Object (Join-Path $dir 'qd1.txt')`,
      explanation: 'Crea/recrea SOLO diskspd-test.dat (8 GiB), calienta 15 s y lee 60 s a QD1; -L recoge latencia y -w0 evita escrituras de prueba. Para B usar -o32. -Sh fija política DiskSpd; -Suw es otro perfil que debe declararse. Nunca reemplazar $file por C:, \\.\C: o \\.\PhysicalDriveN.',
    },
    expected: 'QD1: menor concurrencia y latencia típica de una solicitud; QD32: más IOPS/throughput y cola. Valores dependen de medio, bloque y ruta.',
    interpretation: 'No declarar B “mejor”: mide otra carga. Si QD32 no escala, revisar CPU single-thread, bridge SATA/USB, throttling o patrón; si latencia p99 explota, la cola domina.',
    commonErrors: ['Apuntar a PhysicalDrive o raíz C:', 'Archivo más chico que RAM/caché sin política válida', 'Comparar QD1 contra caja secuencial', 'Omitir warm-up/ocupación/temperatura'],
    reversal: 'Cerrar DiskSpd y ejecutar Remove-Item -LiteralPath $file sólo tras verificar que la ruta exacta está en $env:TEMP\\EVO_LABS y termina en diskspd-test.dat.',
    evidence: ['qd1.txt / qd32.txt originales', 'Versión y hash de diskspd.exe', 'Espacio libre/SMART/temperatura', 'Cálculo de consistencia IOPS-latencia'],
    conclusionRule: 'VÁLIDO sólo para ese patrón, archivo y régimen. Si el target no fue un archivo temporal verificado o faltan parámetros: ensayo inválido.',
    metric: 'Latencia media/p99 + IOPS', unit: 'ms · IOPS', lowerIsBetter: true, equipment: 'HDD/SATA/NVMe/USB · Windows filesystem · sin raw disk', guardrail: 'Jamás escribir disco raw; -w0; backup; espacio libre; detener si salud/temperatura se degrada.', sourceIds: ['MS-DISKSPD', 'SNIA-PTS', 'NVME-BASE'],
  },

  'EVO-L15': {
    id: 'EVO-L15', page: 0, level: 3, kind: 'Laboratorio', title: 'Primera pared · potencia, corriente o temperatura',
    subtitle: 'Régimen sostenido por ventanas, sin subir límites',
    technicalReality: 'El boost inicial puede terminar por Tau/presupuesto, temperatura, corriente o política OEM. Subir PL/PPT mezcla variable y riesgo: primero se identifica qué flag antecede a la caída de reloj y rendimiento.',
    concepts: ['Régimen vs transitorio', 'Flags PL/EDP/thermal', 'ΔT sobre ambiente'], prerequisites: ['Bloque 07', 'EVO-L01', 'EVO-L10'],
    objective: 'Identificar la primera condición límite durante 30 minutos de carga y medir su efecto sostenido sin modificar límites.',
    hypothesis: 'El primer flag estable de potencia/corriente/temperatura precederá a la reducción sostenida de reloj; mejorar disipación sólo ayudará si la pared era térmica.',
    requirements: ['HWiNFO64 u OEM con flags de límite', 'Carga CPU/GPU controlada y carga combinada aparte', 'Ambiente y plan registrados', 'Supervisión permanente; criterio de aborto por spec OEM'],
    tools: [
      { name: 'HWiNFO64', access: '$0 no comercial · propietario', purpose: 'Temperatura, reloj efectivo, potencia y flags con timestamp', limits: 'Sensores/flags dependen de CPU/placa; polling no captura microtransitorios.', url: 'https://www.hwinfo.com/' },
      { name: 'Wattímetro AC opcional', access: 'Instrumento externo certificado', purpose: 'Potencia/energía total en pared', limits: 'No atribuye dominios ni excursiones rápidas.', url: 'https://www.intel.com/content/www/us/en/content-details/336521/atx-version-3-multi-rail-desktop-platform-power-supply-design-guide.html' },
    ],
    baseline: 'Stock y curva original. Tras idle reproducible, registrar 5 min base + 30 min carga en CSV 1 s; dividir en seis ventanas de 5 min con reloj, temperatura, potencia, flags y score/FPS.',
    controls: ['No tocar PL/PPT/voltaje/Curve Optimizer', 'Misma carga y escena; CPU-only separada de combinada', 'Panel cerrado, superficie y AC consistentes', 'Anotar primer timestamp de cada flag'],
    steps: ['Ejecutar A con cooler/flujo original y guardar CSV completo.', 'Localizar primera ventana donde cae rendimiento > umbral práctico y qué flag cambió antes.', 'Si la pared es térmica, aplicar sólo una mejora física/curva segura B; si es eléctrica de diseño, no forzarla: B puede ser modo ECO.', 'Repetir hasta la misma ventana final y comparar últimos 10 min + ruido/AC.', 'Volver a política original si B no mejora compromiso total.'],
    command: read('Fijar plan y modelo antes de la curva sostenida', `powercfg /getactivescheme
Get-CimInstance Win32_Processor |
  Select-Object Name,MaxClockSpeed,NumberOfCores,NumberOfLogicalProcessors
Get-CimInstance Win32_BIOS | Select-Object SMBIOSBIOSVersion,ReleaseDate`, 'No mide temperatura, potencia ni reloj dinámico. Documenta covariables para que A y B sean comparables.'),
    expected: 'Una cronología: t0 carga → t1 primer límite → t2 nuevo reloj estable. Puede no existir throttling; entonces la conclusión es margen suficiente para esa carga.',
    interpretation: '100 °C sin caída de rendimiento puede ser política de control cerca del límite; 70 °C con PL1 activo puede ser pared eléctrica. Temperatura sola no diagnostica throttling.',
    commonErrors: ['Medir sólo primeros 60 s', 'Mezclar carga CPU+GPU con CPU-only', 'Subir límites para confirmar térmica', 'Comparar Tdie con liquid/VRM'],
    reversal: 'Restaurar curva/modo original; nada se modificó desde PowerShell. Detener carga inmediatamente ante artefactos, apagado o temperatura fuera de spec.',
    evidence: ['CSV 35 min A/B', 'Tabla seis ventanas + primer flag', 'Ambiente, plan y BIOS', 'Potencia pared/ruido si se afirma trade-off'],
    conclusionRule: 'Nombrar primera pared sólo si el flag/contador precede consistentemente a la caída en ≥3 ensayos. Si flags simultáneos no discriminan: INDETERMINADO.',
    metric: 'Reloj efectivo / rendimiento últimos 10 min', unit: 'MHz · pts/FPS', equipment: 'Desktop · notebook · Mini PC · aire/AIO', guardrail: 'Stock de fábrica; supervisión; abortar ante límite OEM, inestabilidad o olor/conector anormal.', sourceIds: ['INTEL-POWER', 'AMD-AM5', 'INTEL-ATX'],
  },

  'EVO-L16': {
    id: 'EVO-L16', page: 0, level: 2, kind: 'Laboratorio', title: 'Windows · presión de memoria y eventos',
    subtitle: 'Commit, Available, page reads y Resource‑Exhaustion en la misma ventana',
    technicalReality: 'Pagefile en uso no prueba falta de RAM. Presión práctica combina poco Available, working set reclamado, hard page reads con I/O y síntoma; commit cerca del límite es otra falla posible.',
    concepts: ['Working set vs commit', 'Hard faults / Page Reads', 'Eventos y timestamp'], prerequisites: ['Bloque 08 · memoria virtual', 'EVO-L01', 'EVO-L05'],
    objective: 'Determinar si la lentitud de una carga proviene de presión física, límite de commit, leak o almacenamiento sin desactivar pagefile.',
    hypothesis: 'Si falta RAM física, Available caerá de forma sostenida y aumentarán Page Reads + latencia disco junto al síntoma; un leak de commit puede acercar Committed al límite con otro patrón.',
    requirements: ['Carga máxima real controlada', 'Carpeta EVO_LABS local', 'Resource Monitor/Task Manager', 'Permisos para leer eventos si se consulta System'],
    tools: [
      { name: 'CIM perf Memory', access: 'Incluido · Windows', purpose: 'Serie temporal de Available/Commit/PageReads', limits: 'Contadores cocinados; PageReads cuenta operaciones, no todas las páginas.', url: 'https://learn.microsoft.com/en-us/windows/win32/memory/memory-performance-information' },
      { name: 'Resource Monitor', access: 'Incluido · Microsoft', purpose: 'Proceso, hard faults y archivo/disco asociado', limits: 'No distingue toda causa de pagefile ni predice capacidad óptima.', url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-client/performance/introduction-to-the-page-file' },
    ],
    baseline: 'Misma sesión tras 10 min de idle: capturar 60 s sin carga y 5–10 min con carga real. Anotar procesos top Private Bytes/Working Set, disco activo/latencia y eventos de la hora.',
    controls: ['No usar RAM cleaner ni cambiar pagefile en A', 'Mismas apps/documentos y tamaño de datos', 'Sincronizar reloj con el síntoma', 'Cerrar una sola app en B o comparar antes/después de ampliación'],
    steps: ['Ejecutar comando durante idle y guardar idle.csv.', 'Repetir durante carga y anotar timestamp de cada congelamiento/error.', 'Calcular Commit %=CommittedBytes/CommitLimit; revisar PageReadsPersec y disco simultáneos.', 'Identificar proceso cuyo Private Bytes crece sin liberar al cerrar/repetir.', 'B: reducir una carga o validar hardware ampliado; repetir y conservar pagefile administrado.'],
    command: {
      title: 'Serie de memoria de 60 segundos', privilege: 'Usuario estándar', mode: 'Escribe sólo evidencia local',
      code: `$dir = Join-Path $env:USERPROFILE 'EVO_LABS\\TOMO_01'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
1..12 | ForEach-Object {
  Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory |
    Select-Object @{n='Time';e={(Get-Date).ToString('o')}},AvailableMBytes,
      CommittedBytes,CommitLimit,PageReadsPersec,PagesInputPersec
  Start-Sleep -Seconds 5
} | Export-Csv (Join-Path $dir 'memory-load.csv') -NoTypeInformation -Encoding UTF8`,
      explanation: 'Doce muestras espaciadas 5 s; no cambia pagefile. PageReadsPersec aproxima operaciones de lectura por hard faults; PagesInputPersec cuenta páginas. CommittedBytes/CommitLimit son bytes.',
    },
    expected: 'Con presión: Available bajo persistente + PageReads/PageInput y espera disco al coincidir con el síntoma. Con leak: Commit/Private Bytes crece entre ciclos.',
    interpretation: 'Un pico aislado de Page Reads al abrir app es normal. RAM disponible alta con Commit 95 % apunta a límite de backing; RAM usada 90 % con Available estable y cero síntoma no exige compra.',
    commonErrors: ['Leer Page Faults/sec como si todos fueran disco', 'Desactivar pagefile antes de medir', 'Ignorar proceso de fondo/backup', 'Comparar bytes con MB sin convertir'],
    reversal: 'El ensayo A es de lectura. Si B cerró una app, reabrirla; nunca fijar pagefile=0 como reversión. Borrar CSV sólo elimina evidencia local.',
    evidence: ['memory-idle.csv y memory-load.csv', 'Captura procesos Private Bytes/Working Set', 'Disco active/latencia coincidente', 'Eventos Resource-Exhaustion/Application si existen'],
    conclusionRule: 'CONFIRMAR PRESIÓN FÍSICA sólo con convergencia temporal de Available + hard I/O + síntoma y mejora B repetida. Commit alto sin hard I/O se clasifica aparte.',
    metric: 'Available / Commit % / Page Reads', unit: 'MiB · % · ops/s', lowerIsBetter: false, equipment: '8/16/32/64 GB · HDD/SATA/NVMe · Windows 10/11', guardrail: 'Mantener pagefile administrado; no borrar standby ni desactivar seguridad para liberar RAM.', sourceIds: ['MS-MEMORY', 'MS-PAGEFILE', 'MS-EVENTS'],
  },

  'EVO-L17': {
    id: 'EVO-L17', page: 0, level: 3, kind: 'Laboratorio', title: 'Metrología · recalcular tus CSV de frames',
    subtitle: 'Mediana, p99, 1 % low EVO y N desde el archivo crudo',
    technicalReality: 'Los overlays y herramientas pueden definir lows de forma distinta. Recalcular desde msBetweenPresents hace visible la fórmula, los datos descartados y el tamaño de muestra.',
    concepts: ['Percentil vs media de cola', 'Autocorrelación y N', 'Separación por corrida'], prerequisites: ['Bloque 09 y 11', 'EVO-L03', 'CSV PresentMon propios'],
    objective: 'Generar un resumen auditable por corrida sin modificar el CSV original ni mezclar condiciones.',
    hypothesis: 'La fórmula explícita revelará diferencias entre promedio, mediana y cola que un único FPS medio oculta.',
    requirements: ['PowerShell 5.1 o 7+', 'CSV con columna msBetweenPresents numérica en formato invariante', 'Un archivo por corrida o columna de corrida añadida externamente sin alterar frames', 'Definición EVO de 1 % low aceptada'],
    tools: [
      { name: 'PresentMon', access: '$0 · MIT open source', purpose: 'Captura cruda de eventos de presentación', limits: 'Columnas dependen de versión/backend; no click-to-photon.', url: 'https://github.com/GameTechDev/PresentMon' },
      { name: 'PowerShell Import-Csv', access: 'Incluido / PS7 MIT', purpose: 'Cálculo local transparente y exportable', limits: 'Separador decimal/columnas deben validarse; no corrige autocorrelación.', url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/import-csv' },
    ],
    baseline: 'Conservar CSV A1–A3 y B1–B3 en carpetas separadas, con SHA-256. Verificar columna, duración y N antes de resumir.',
    controls: ['No concatenar A y B en un percentil', 'Excluir sólo valores no numéricos/<=0 y reportar cuántos', 'Misma columna y definición para todas las corridas', 'Comparar resumen por corrida, no sólo pool de frames'],
    steps: ['Copiar la ruta de un CSV A1 en $Path; ejecutar en consola sin escribir sobre el original.', 'Verificar Frames, descartados, FPS medio, mediana ms, p99 ms y 1 % low EVO.', 'Repetir para cada corrida y construir tabla A/B.', 'Comparar mediana/rango de los resúmenes de corrida; si difiere del overlay, revisar definición.', 'Exportar resumen a otro archivo y calcular hash de los CSV originales.'],
    command: {
      title: 'Resumen EVO reproducible de un CSV', privilege: 'Usuario estándar', mode: 'Solo lectura',
      code: `$Path = '.\\capturas\\A1.csv'; $rows = @(Import-Csv -LiteralPath $Path)  # EDITAR RUTA
$ft = @($rows | ForEach-Object { $v = 0.0
  if ([double]::TryParse($_.msBetweenPresents,[ref]$v) -and $v -gt 0) { $v } })
$s = @($ft | Sort-Object); $n = $s.Count; if ($n -lt 100) { throw 'Se requieren >=100 frames válidos' }
$k = [math]::Max(1,[math]::Ceiling($n * 0.01)); $slow = @($s | Select-Object -Last $k)
$mid = [math]::Floor($n / 2); $med = if ($n % 2) { $s[$mid] } else { ($s[$mid-1] + $s[$mid]) / 2 }
[pscustomobject]@{ Frames=$n; Descartados=$rows.Count-$n
  FPSmedio=[math]::Round(1000/(($ft|Measure-Object -Average).Average),2)
  Mediana_ms=[math]::Round($med,3); P99_ms=$s[[math]::Ceiling(0.99*$n)-1]
  Low1_EVO=[math]::Round(1000/(($slow|Measure-Object -Average).Average),2) }`,
      explanation: 'Lee msBetweenPresents con cultura actual; si el CSV usa otro separador decimal, adaptar TryParse explícitamente. Mediana promedia los dos valores centrales si N es par; p99 usa rango más próximo ceiling(0,99·N).',
    },
    expected: 'Un objeto por corrida con N y descartados; Low1 EVO equivalente a 1000/media de los ceil(N·1 %) frametimes más lentos.',
    interpretation: 'Poolar tres corridas puede ocultar una corrida mala. p99 es umbral ordenado; Low1 promedia la cola. Ambos son útiles y no deben intercambiarse.',
    commonErrors: ['Usar FPS instantáneos para promediar lows', 'No contar descartados', 'Mezclar cold run con corridas calientes', 'Tratar N frames como N réplicas independientes'],
    reversal: 'Sólo lectura; los originales permanecen intactos. Si se exportó resumen, guardarlo junto a la versión del script.',
    evidence: ['CSV + SHA-256', 'Script y versión PowerShell', 'Tabla por corrida con N/descartados', 'Comparación de definición con overlay'],
    conclusionRule: 'Reporte VÁLIDO si otro lector obtiene los mismos valores desde el CSV. Si N por corrida/condición es insuficiente: EXPLORATORIO, no ranking.',
    metric: 'Mediana / p99 / Low1 EVO', unit: 'ms · FPS', lowerIsBetter: false, equipment: 'Cualquier captura PresentMon válida · A/B ≥3 corridas', guardrail: 'Nunca editar silenciosamente frames ni cambiar la métrica después de ver B.', sourceIds: ['PRESENTMON', 'NIST-EDA', 'NIST-HANDBOOK'],
  },

  'EVO-L18': {
    id: 'EVO-L18', page: 0, level: 2, kind: 'Laboratorio', title: 'Paquete forense · capturar sin cambiar nada',
    subtitle: 'Inventario + drivers + eventos + hashes, con revisión de privacidad',
    technicalReality: 'Un screenshot pierde payload y zona horaria; un “limpiador” destruye evidencia. Un paquete forense conserva estado y contexto temporal, pero eventos pueden contener nombres de usuario, rutas o red: se revisan antes de compartir.',
    concepts: ['Cadena de custodia local', 'Proveedor/canal/timestamp', 'Minimización de datos'], prerequisites: ['Bloque 08 y 10', 'EVO-L05'],
    objective: 'Crear un paquete local reproducible del estado del equipo en la ventana del incidente sin alterar configuración ni incluir secretos deliberadamente.',
    hypothesis: 'Un snapshot con timestamp, versión, eventos filtrados y hashes permitirá comparar antes/después sin depender de memoria ni capturas recortadas.',
    requirements: ['Cuenta admin sólo para leer todos los logs/paquetes', 'Carpeta local con permisos adecuados', 'Hora exacta y descripción del incidente', 'Política de privacidad antes de enviar a soporte'],
    tools: [
      { name: 'Get-WinEvent / CIM', access: 'Incluido · Microsoft', purpose: 'Eventos estructurados e inventario sin agentes', limits: 'Logs rotan; admin/política; payload puede contener datos personales.', url: 'https://learn.microsoft.com/en-us/windows/win32/eventlog/event-viewer' },
      { name: 'Get-FileHash + Compress-Archive', access: 'Incluido / PS7 MIT', purpose: 'Integridad y transporte del paquete', limits: 'SHA-256 detecta cambios posteriores, no prueba que el estado previo sea verdad.', url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/get-filehash' },
    ],
    baseline: 'Antes de actualizar/reiniciar si es seguro: anotar hora con zona, síntoma, uptime, cambios recientes y tamaño libre. No borrar logs ni ejecutar SFC/DISM todavía.',
    controls: ['No incluir volcados de memoria, claves BitLocker ni seriales', 'Misma ventana de horas en A/B', 'Nombres de archivo ISO8601 y UTC/local declarado', 'Revisar PII antes de comprimir para terceros'],
    steps: ['Ejecutar bloque en PowerShell elevado sólo si la política lo permite.', 'Agregar nota.txt con síntoma, hora y acciones ya realizadas, sin contraseñas.', 'Abrir CSV/JSON/XML y verificar que no están vacíos ni contienen datos que no querés compartir.', 'Generar hashes después de la revisión y comprimir una copia para soporte.', 'Repetir tras la intervención y comparar mismos proveedores/campos.'],
    command: {
      title: 'Snapshot forense mínimo · sólo archivos locales', privilege: 'Administrador', mode: 'Escribe sólo evidencia local',
      code: `$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'; $dir = Join-Path $env:USERPROFILE "EVO_LABS\\FORENSE_$stamp"
New-Item -ItemType Directory -Force -Path $dir | Out-Null; $since = (Get-Date).AddHours(-24)
Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,BuildNumber,LastBootUpTime |
  ConvertTo-Json | Set-Content (Join-Path $dir 'os.json') -Encoding UTF8
Get-CimInstance Win32_PnPSignedDriver | Select-Object DeviceName,DeviceClass,DriverVersion,InfName |
  Export-Csv (Join-Path $dir 'drivers.csv') -NoTypeInformation -Encoding UTF8
Get-WinEvent -FilterHashtable @{LogName='System';Level=1,2,3;StartTime=$since} -ErrorAction SilentlyContinue |
  Select-Object -First 300 TimeCreated,ProviderName,Id,LevelDisplayName,Message |
  Export-Clixml (Join-Path $dir 'system-events.xml')`,
      explanation: 'Crea sólo una carpeta con snapshot de 24 h y hasta 300 eventos System. Omite seriales, PNPDeviceID y dumps. Antes de compartir, revisar Message por usuarios/rutas; generar luego Get-FileHash $dir\\* y hashes.csv.',
    },
    expected: 'Archivos no vacíos, timestamp coherentes y un manifiesto SHA-256 posterior a la revisión. WHEA puede requerir consulta específica de su canal/proveedor.',
    interpretation: 'Kernel-Power 41 informa apagado inesperado, no prueba PSU. WHEA/Display/disk aportan pistas por payload y coincidencia; conservar eventos previos y posteriores evita cherry-picking.',
    commonErrors: ['Reiniciar/actualizar antes de capturar', 'Compartir XML con usuario/ruta sin revisar', 'Filtrar sólo un Event ID favorito', 'Interpretar hash como certificación del diagnóstico'],
    reversal: 'No modifica configuración. Eliminar la carpeta FORENSE_* si no se necesita; conservar una copia cifrada si soporte la solicita.',
    evidence: ['os.json y drivers.csv', 'system-events.xml + WHEA específico', 'nota.txt con zona horaria', 'hashes.csv generado tras revisión'],
    conclusionRule: 'Paquete COMPLETO sólo con hora/síntoma, archivos legibles, privacidad revisada y hashes. Diagnóstico causal requiere correlación y, si procede, EVO-L04/L16.',
    metric: 'Eventos coincidentes / cobertura paquete', unit: 'eventos · %', equipment: 'Windows 10/11 · desktop/notebook · administrado con autorización', guardrail: 'Sin cambios de sistema, sin secretos/dumps/seriales y sin compartir PII sin revisión.', sourceIds: ['MS-EVENTS', 'MS-WHEA', 'MS-DRIVERS'],
  },
};
