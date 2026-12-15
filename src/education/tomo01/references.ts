import type { EditorialReference } from '../contracts';

const accessedAtUtc = '2026-12-14';
const magazineAccessedAtUtc = '2026-12-12';
const source = (
  id: string,
  organization: string,
  title: string,
  url: string,
  version: string,
  publishedOrUpdatedUtc: string | null,
  scopeNote: string,
  epistemicClass: EditorialReference['epistemicClass'] = 'OFFICIAL_GUIDE',
): EditorialReference => ({ id, organization, title, url, version, publishedOrUpdatedUtc, accessedAtUtc, scopeNote, epistemicClass });
const magazineSource = (
  id: string, organization: string, title: string, url: string, scopeNote: string,
  epistemicClass: EditorialReference['epistemicClass'] = 'OFFICIAL_GUIDE',
): EditorialReference => ({ id, organization, title, url, version: 'Documentación oficial viva · edición A4', publishedOrUpdatedUtc: null, accessedAtUtc: magazineAccessedAtUtc, scopeNote, epistemicClass });

export const TOMO01_REFERENCES = {
  siUnits: source('BIPM-SI', 'BIPM', 'The International System of Units (SI)', 'https://www.bipm.org/en/publications/si-brochure', 'SI Brochure · 9ª edición v2.01', '2022-12-01', 'Prefijos decimales y unidades coherentes; 1 kB = 1000 bytes.', 'NORMATIVE_FACT'),
  binaryUnits: source('NIST-BINARY', 'NIST', 'Prefixes for binary multiples', 'https://physics.nist.gov/cuu/Units/binary.html', 'Página normativa de referencia NIST', null, 'kibi, mebi y gibi: 1 KiB = 1024 bytes y 1 GiB = 2³⁰ bytes.', 'NORMATIVE_FACT'),
  cimGet: source('MS-CIM-GET', 'Microsoft Learn', 'Get-CimInstance (CimCmdlets)', 'https://learn.microsoft.com/en-us/powershell/module/cimcmdlets/get-ciminstance?view=powershell-7.6', 'PowerShell 7.6 docs', null, 'Devuelve un snapshot de objetos CIM en Windows; no es sondeo eléctrico directo.'),
  cimCollect: source('MS-CIM-COLLECT', 'Microsoft Learn', 'Collecting information about computers', 'https://learn.microsoft.com/en-us/powershell/scripting/samples/collecting-information-about-computers?view=powershell-7.5', 'Actualizado 2022-12-09', '2022-12-09', 'La calidad de la salida depende de datos provistos/configurados por fabricantes.'),
  wmiCpu: source('MS-WMI-CPU', 'Microsoft Learn', 'Win32_Processor class', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-processor', 'Actualizado 2022-04-11', '2022-04-11', 'Propiedades de CPU expuestas por WMI; CpuStatus no certifica condición física.'),
  wmiRam: source('MS-WMI-RAM', 'Microsoft Learn', 'Win32_PhysicalMemory class', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-physicalmemory', 'Actualizado 2021-01-06', '2021-01-06', 'Capacity en bytes y ConfiguredClockSpeed=0 como desconocido.'),
  wmiGpu: source('MS-WMI-GPU', 'Microsoft Learn', 'Win32_VideoController class', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-videocontroller', 'Actualizado 2022-03-29', '2022-03-29', 'AdapterRAM uint32 y valores potencialmente inexactos sin WDDM.'),
  wmiDisk: source('MS-WMI-DISK', 'Microsoft Learn', 'Win32_DiskDrive class', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-diskdrive', 'Actualizado 2021-01-06', '2021-01-06', 'Vista lógica del disco; MediaType no identifica de forma fiable HDD/SSD.'),
  physicalDisk: source('MS-STORAGE-PHYSICAL', 'Microsoft Learn', 'MSFT_PhysicalDisk class', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/storage/msft-physicaldisk', 'Actualizado 2023-01-09', '2023-01-09', 'MediaType 0/3/4/5 y BusType; Unspecified permanece UNKNOWN.'),
  memoryCounters: source('MS-MEMORY', 'Microsoft Learn', 'Memory Performance Information', 'https://learn.microsoft.com/en-us/windows/win32/memory/memory-performance-information', 'Actualizado 2021-01-07', '2021-01-07', 'Working set, commit, available y standby/cache son métricas distintas.'),
  getCounter: source('MS-COUNTER', 'Microsoft Learn', 'Get-Counter', 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.diagnostics/get-counter?view=powershell-7.6', 'PowerShell 7.6 docs', null, 'Muestreo por intervalo; nombres localizados; disponible en Windows.'),
  wddmMemory: source('MS-WDDM-GPUVA', 'Microsoft Learn', 'GPU Virtual Memory in WDDM 2.0', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/display/gpu-virtual-memory-in-wddm-2-0', 'Actualizado 2025-04-24', '2025-04-24', 'GpuMmu e IoMmu; memoria local y del sistema no son equivalentes.'),
  dxgiVrr: source('MS-DXGI-VRR', 'Microsoft Learn', 'Variable refresh rate displays — DXGI 1.5', 'https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/variable-refresh-rate-displays', 'Actualizado 2021-01-06', '2021-01-06', 'Presentación flip-model/tearing y soporte de cadena; no promesa de latencia cero.'),
  windowsReq: source('MS-WIN11-REQ', 'Microsoft Learn', 'Windows 11 requirements', 'https://learn.microsoft.com/en-us/windows/whats-new/windows-11-requirements', 'Actualizado 2026-07-14', '2026-07-14', 'Requisitos mínimos de instalación; no presupuesto recomendado para una carga.'),
  smbios: source('DMTF-SMBIOS', 'DMTF', 'SMBIOS Reference Specification DSP0134', 'https://www.dmtf.org/dsp/DSP0134', '3.10.0', '2026-09-07', 'Información de gestión presentada por firmware; puede estar incompleta o virtualizada.', 'NORMATIVE_FACT'),
  uefi: source('UEFI-SPEC', 'UEFI Forum', 'UEFI Specification y ACPI 6.6', 'https://uefi.org/specifications', 'UEFI 2.11 / ACPI 6.6', '2024-12-01', 'Boot/runtime services, Boot Manager, GPT y configuración/energía ACPI.', 'NORMATIVE_FACT'),
  ddr5: source('JEDEC-DDR5', 'JEDEC', 'DDR5 SDRAM JESD79-5D', 'https://www.jedec.org/standards-documents/docs/jesd79-5d', 'v1.41', '2025-11-01', 'Requisitos DDR5; timings y arquitectura no predicen por sí solos FPS.', 'NORMATIVE_FACT'),
  ddr5Architecture: source('JEDEC-DDR5-ARCH', 'JEDEC', 'JEDEC Publishes New DDR5 Standard', 'https://www.jedec.org/news/pressreleases/jedec-publishes-new-ddr5-standard-advancing-next-generation-high-performance', 'Nota técnica 2020', '2020-07-14', 'BL16, 32 bancos, on-die ECC y dos subcanales de 40 bits por DIMM.'),
  nvme: source('NVME-BASE', 'NVM Express', 'NVM Express Base Specification', 'https://nvmexpress.org/specification/changes-in-nvme-express-revision-2-1/', '2.1', '2024-08-05', 'Comandos y log pages; capacidades opcionales requieren verificación de soporte.', 'NORMATIVE_FACT'),
  nvmeSmart: source('NVME-SMART', 'NVM Express', 'SSD Management, Error Reporting and Logging', 'https://nvmexpress.org/how-ssds-fail-nvme-ssd-management-error-reporting-and-logging-capabilities/', 'Guía oficial 2023', '2023-03-16', 'Critical warning, Percentage Used y errores; no predicen fecha cierta de fallo.'),
  pcie: source('PCIE-7', 'PCI-SIG', 'PCI Express 7.0 Specification 1.0', 'https://pcisig.com/specifications/pcie-70-specification-version-03-now-available-members', '7.0 · 128 GT/s', '2025-06-11', 'Tasa por dirección y escalado de lanes; throughput útil exige codificación/protocolo.', 'NORMATIVE_FACT'),
  pcieRoadmap: source('PCIE-8-ROADMAP', 'PCI-SIG', 'News Releases — PCIe 8.0 announcement', 'https://pcisig.com/newsroom/news-releases', 'Anuncio 2025-08-05', '2025-08-05', 'Roadmap anunciado a 256 GT/s; no se trata como especificación final publicada al corte.'),
  intelPower: source('INTEL-POWER', 'Intel', 'Thermal Design Power (TDP) in Intel Processors', 'https://www.intel.com/content/www/us/en/support/articles/000055611/processors.html', 'Revisado 2023-04-04', '2023-04-04', 'PBP/TDP y turbo en SKU Intel; no generalizar como wattímetro ni a otros fabricantes.', 'MANUFACTURER_SPEC'),
  intelX86: source('INTEL-SDM', 'Intel', 'Intel 64 and IA-32 Architectures Software Developer’s Manual', 'https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html', 'Volumen 1 · edición viva', null, 'Arquitectura básica, registros, pipeline conceptual y modelo de ejecución; no toda CPU implementa igual el pipeline.', 'MANUFACTURER_SPEC'),
  amdSoc: source('AMD-AM5', 'AMD', 'Socket AM5 Platform / Processor specifications', 'https://www.amd.com/en/products/processors/consumer/ryzen.html', 'Especificaciones por SKU · edición viva', null, 'Ejemplo de consulta por SKU/placa; nunca inferir carriles o memoria sólo por el nombre comercial.', 'MANUFACTURER_SPEC'),
  nistStats: source('NIST-SEMATECH', 'NIST/SEMATECH', 'e-Handbook of Statistical Methods — Exploratory Data Analysis', 'https://www.itl.nist.gov/div898/handbook/eda/eda.htm', 'Edición web oficial', null, 'Distribución, mediana, dispersión y análisis exploratorio; CV no aplica igual a valores con media cero.'),

  // Edición Magazine A4 (corte 2026-12-12). Altas aditivas: las claves usadas
  // por las lecciones A–I conservan su fecha y contenido histórico.
  dpc: magazineSource('MS-DPC', 'Microsoft Learn', 'Introduction to DPC Objects', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/kernel/introduction-to-dpc-objects', 'ISR, DPC y DISPATCH_LEVEL; una latencia DPC no se convierte en un umbral universal de FPS.'),
  wpt: magazineSource('MS-WPR', 'Microsoft Learn', 'Windows Performance Toolkit', 'https://learn.microsoft.com/en-us/windows-hardware/test/wpt/', 'WPR/WPA para trazas temporales y atribución; una captura aislada no prueba causalidad.'),
  services: magazineSource('MS-SERVICES', 'Microsoft Learn', 'Services · Service Control Manager', 'https://learn.microsoft.com/en-us/windows/win32/services/services', 'Automatic, Manual, trigger start y dependencias; detenido en una muestra no significa 0% permanente.'),
  tasks: magazineSource('MS-TASKS', 'Microsoft Learn', 'Task Scheduler', 'https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-start-page', 'Acciones, triggers y exportación XML; deshabilitar no equivale a desinstalar.'),
  startup: magazineSource('MS-STARTUP', 'Microsoft Learn', 'Win32_StartupCommand class', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-startupcommand', 'Vista CIM de Run keys y carpetas de inicio; cobertura menor que Autoruns.'),
  autoruns: magazineSource('MS-AUTORUNS', 'Microsoft Sysinternals', 'Autoruns for Windows', 'https://learn.microsoft.com/en-us/sysinternals/downloads/autoruns', 'Inventario amplio de puntos de autoejecución; ocultar entradas Microsoft no vuelve seguro borrar terceros.'),
  restore: magazineSource('MS-RESTORE', 'Microsoft Learn', 'System Restore', 'https://learn.microsoft.com/en-us/windows/win32/sr/system-restore', 'Alcance y límites de puntos de restauración; no reemplaza backup ni deshace cualquier tweak.'),
  dism: magazineSource('MS-DISM', 'Microsoft Learn', 'Clean Up the WinSxS Folder', 'https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/clean-up-the-winsxs-folder', 'AnalyzeComponentStore y cleanup soportado; WinSxS no se borra con Explorer ni scripts.'),
  drivers: magazineSource('MS-DRIVERS', 'Microsoft Learn', 'Device and Driver Installation', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/install/', 'Paquetes, instalación y reversión de drivers; DDU no es requisito universal.'),
  power: magazineSource('MS-POWER', 'Microsoft Learn', 'Power Management', 'https://learn.microsoft.com/en-us/windows/win32/power/power-management', 'Planes y estados dependen de edición, OEM y plataforma; GHz solicitados no son latencia garantizada.'),
  pcieSpecifications: magazineSource('PCIE-SIG', 'PCI-SIG', 'PCI Express Specifications', 'https://pcisig.com/specifications', 'GT/s, lanes y codificación por generación; tasa PHY no equivale a throughput útil.', 'NORMATIVE_FACT'),
  nvidiaReflex: magazineSource('NVIDIA-REFLEX', 'NVIDIA Developer', 'NVIDIA Reflex SDK', 'https://developer.nvidia.com/performance-rendering-tools/reflex', 'Control de cola y métricas de latencia del ecosistema soportado; no es click-to-photon universal.', 'MANUFACTURER_SPEC'),
  presentMon: magazineSource('PRESENTMON', 'Intel / GameTechDev', 'PresentMon documentation and releases', 'https://github.com/GameTechDev/PresentMon', 'Métricas de presentación y GPU busy cuando está disponible; no mide por sí solo latencia física.', 'MANUFACTURER_SPEC'),
  nistEdaMagazine: magazineSource('NIST-EDA', 'NIST/SEMATECH', 'e-Handbook · Exploratory Data Analysis', 'https://www.itl.nist.gov/div898/handbook/eda/eda.htm', 'Alias del ID impreso para mediana, dispersión, distribución y análisis gráfico; no prueba causalidad.'),
} satisfies Record<string, EditorialReference>;

export type Tomo01ReferenceKey = keyof typeof TOMO01_REFERENCES;
export const refs = (...keys: Tomo01ReferenceKey[]): EditorialReference[] => keys.map(key => TOMO01_REFERENCES[key]);
