import type { SourceReference } from './types';

export const TOMO01_EDITORIAL_CUTOFF = '2026-12-12';

const ref = (id: string, organism: string, title: string, url: string, use: string, group: SourceReference['group']): SourceReference => ({ id, organism, title, url, use, group });

export const TOMO01_SOURCE_GROUPS = {
  1: 'Fundamentos, identidad y arquitectura de plataforma',
  2: 'Memoria, buses, placa, energía y almacenamiento',
  3: 'Windows: memoria, kernel, servicios y mantenimiento',
  4: 'Drivers, gráficos, gaming y análisis de evidencia',
} as const;

export const TOMO01_SOURCE_GROUP_SHORT_TITLES = {
  1: 'Fundamentos e identidad',
  2: 'Memoria, buses, energía y almacenamiento',
  3: 'Windows y mantenimiento',
  4: 'Drivers, gaming y evidencia',
} as const;

export const TOMO01_SOURCES: SourceReference[] = [
  ref('BIPM-SI', 'BIPM', 'The International System of Units · SI Brochure', 'https://www.bipm.org/en/publications/si-brochure', 'Prefijos decimales y unidades coherentes.', 1),
  ref('NIST-BINARY', 'NIST', 'Prefixes for binary multiples', 'https://physics.nist.gov/cuu/Units/binary.html', 'KiB, MiB, GiB y potencias de 1024.', 1),
  ref('MS-CIM-GET', 'Microsoft Learn', 'Get-CimInstance · CimCmdlets', 'https://learn.microsoft.com/en-us/powershell/module/cimcmdlets/get-ciminstance?view=powershell-7.6', 'Consulta CIM: snapshot, no sensor eléctrico.', 1),
  ref('MS-CIM-COLLECT', 'Microsoft Learn', 'Collecting information about computers', 'https://learn.microsoft.com/en-us/powershell/scripting/samples/collecting-information-about-computers?view=powershell-7.5', 'Campos OEM pueden faltar o ser ambiguos.', 1),
  ref('MS-WMI-CPU', 'Microsoft Learn', 'Win32_Processor', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-processor', 'Cores, logical processors y límites WMI.', 1),
  ref('MS-WMI-RAM', 'Microsoft Learn', 'Win32_PhysicalMemory', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-physicalmemory', 'Bytes SMBIOS; clock=0 es desconocido.', 1),
  ref('MS-WMI-GPU', 'Microsoft Learn', 'Win32_VideoController', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-videocontroller', 'AdapterRAM uint32 no certifica VRAM moderna.', 1),
  ref('MS-WMI-DISK', 'Microsoft Learn', 'Win32_DiskDrive', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-diskdrive', 'Vista lógica; MediaType no prueba HDD/SSD.', 1),
  ref('MS-STORAGE-PHYSICAL', 'Microsoft Learn', 'MSFT_PhysicalDisk', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/storage/msft-physicaldisk', 'Medio, bus y Unspecified por separado.', 1),
  ref('DMTF-SMBIOS', 'DMTF', 'SMBIOS Reference Specification DSP0134 · 3.10', 'https://www.dmtf.org/dsp/DSP0134', 'Inventario presentado por firmware.', 1),
  ref('UEFI-SPEC', 'UEFI Forum', 'UEFI 2.11 y ACPI 6.6', 'https://uefi.org/specifications', 'Arranque, descubrimiento ACPI y energía.', 1),
  ref('INTEL-SDM', 'Intel', 'Intel 64 / IA‑32 Software Developer Manuals', 'https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html', 'ISA, registros, ejecución y privilegios x86‑64.', 1),
  ref('INTEL-HYBRID', 'Intel Developer', 'Hybrid Architecture Game Development Guide', 'https://www.intel.com/content/www/us/en/developer/articles/guide/12th-gen-intel-core-processor-gamedev-guide.html', 'P/E-cores, clases y Thread Director; SKU específico.', 1),
  ref('AMD-DEV-GUIDES', 'AMD Developer', 'Processor Programming References & Manuals', 'https://www.amd.com/en/developer/amd-software-development-resources/developer-guides-manuals.html', 'AMD64, guías de optimización y CPPC.', 1),
  ref('MS-WIN11-REQ', 'Microsoft Learn', 'Windows 11 requirements', 'https://learn.microsoft.com/en-us/windows/whats-new/windows-11-requirements', 'Mínimo de instalación ≠ presupuesto de carga.', 1),

  ref('JEDEC-DDR5', 'JEDEC', 'DDR5 SDRAM JESD79-5D', 'https://www.jedec.org/standards-documents/docs/jesd79-5d', 'Requisitos DDR5; no predice FPS por sí solo.', 2),
  ref('JEDEC-DDR5-ARCH', 'JEDEC', 'DDR5 architecture · two independent subchannels', 'https://www.jedec.org/news/pressreleases/jedec-publishes-new-ddr5-standard-advancing-next-generation-high-performance', 'Dos subcanales por DIMM y on-die ECC.', 2),
  ref('INTEL-XMP', 'Intel', 'Extreme Memory Profile · XMP 2.0 / 3.0', 'https://www.intel.com/content/www/us/en/gaming/extreme-memory-profile-xmp.html', 'Perfiles de overclock y certificación condicionada.', 2),
  ref('AMD-EXPO', 'AMD', 'AMD EXPO Technology for Socket AM5', 'https://www.amd.com/en/products/processors/technologies/expo.html', 'Perfil DDR5 OC; soporte y riesgo por plataforma.', 2),
  ref('PCIE-SIG', 'PCI-SIG', 'PCI Express Specifications', 'https://pcisig.com/specifications', 'GT/s, lanes y codificación por generación.', 2),
  ref('PCIE-7', 'PCI-SIG', 'PCI Express 7.0 Specification 1.0', 'https://pcisig.com/specifications/pcie-70-specification-version-03-now-available-members', '128 GT/s PHY; no throughput útil garantizado.', 2),
  ref('USB-IF', 'USB Implementers Forum', 'USB Data Performance Language Guidelines · 2024', 'https://www.usb.org/sites/default/files/usb_data_performance_language_usage_guidelines_jan_2024_0.pdf', '5/10/20/40/80 Gbps ≠ conector ni carga PD.', 2),
  ref('INTEL-ATX', 'Intel', 'ATX Version 3 Multi Rail PSU Design Guide · 2.1a', 'https://www.intel.com/content/www/us/en/content-details/336521/atx-version-3-multi-rail-desktop-platform-power-supply-design-guide.html', 'ATX 3.1, raíles, regulación, ripple y protecciones.', 2),
  ref('CLEAR-80PLUS', 'CLEAResult · 80 PLUS', '80 PLUS certification and test protocol', 'https://www.clearesult.com/80plus/', 'Eficiencia en puntos definidos; no calidad integral.', 2),
  ref('INTEL-POWER', 'Intel', 'TDP / Processor Base Power and Turbo', 'https://www.intel.com/content/www/us/en/support/articles/000055611/processors.html', 'PBP/TDP no es consumo pico ni wattímetro.', 2),
  ref('AMD-AM5', 'AMD', 'Ryzen / Socket AM5 specifications', 'https://www.amd.com/en/products/processors/consumer/ryzen.html', 'SKU, PPT/TDP y soporte según procesador.', 2),
  ref('NVME-BASE', 'NVM Express', 'NVM Express Base Specification', 'https://nvmexpress.org/specification/nvm-express-base-specification/', 'Modelo de comandos/colas; edición vigente al corte.', 2),
  ref('NVME-SMART', 'NVM Express', 'SSD Management, Error Reporting and Log Pages', 'https://nvmexpress.org/how-ssds-fail-nvme-ssd-management-error-reporting-and-logging-capabilities/', 'Percentage Used, warning y logs; no oráculo.', 2),
  ref('SNIA-PTS', 'SNIA', 'Solid State Storage Performance Test Specification · 2.0.1', 'https://www.snia.org/sites/default/files/technical-work/pts/release/SNIA-SSS-PTS-2.0.1.pdf', 'Preacondicionamiento, steady state, IOPS/TP/latencia.', 2),
  ref('MS-DISKSPD', 'Microsoft', 'DiskSpd · command line and test customization', 'https://github.com/microsoft/diskspd/wiki/Command-line-and-parameters', 'Generador I/O; escribir en raw disk destruye datos.', 2),

  ref('MS-MEMORY', 'Microsoft Learn', 'Memory Performance Information', 'https://learn.microsoft.com/en-us/windows/win32/memory/memory-performance-information', 'Available, working set, commit y standby.', 3),
  ref('MS-PAGEFILE', 'Microsoft Learn', 'Introduction to the page file', 'https://learn.microsoft.com/en-us/troubleshoot/windows-client/performance/introduction-to-the-page-file', 'Commit limit, backing privado y crash dumps.', 3),
  ref('MS-COUNTER', 'Microsoft Learn', 'Get-Counter', 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.diagnostics/get-counter?view=powershell-7.6', 'Muestreo temporal y contadores localizados.', 3),
  ref('MS-KERNEL', 'Microsoft Learn', 'Overview of Windows Components', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/kernel/overview-of-windows-components', 'Modo usuario/kernel, ejecutivo, HAL y drivers.', 3),
  ref('MS-SCHEDULER', 'Microsoft Learn', 'Scheduling Priorities', 'https://learn.microsoft.com/en-us/windows/win32/procthread/scheduling-priorities', 'Clases/niveles dinámicos; riesgo de Realtime.', 3),
  ref('MS-DPC', 'Microsoft Learn', 'Introduction to DPC Objects / ISR', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/kernel/introduction-to-dpc-objects', 'ISR, DPC y DISPATCH_LEVEL; sin umbral FPS.', 3),
  ref('MS-WPR', 'Microsoft Learn', 'Windows Performance Toolkit', 'https://learn.microsoft.com/en-us/windows-hardware/test/wpt/', 'WPR/WPA para trazas y atribución temporal.', 3),
  ref('MS-SERVICES', 'Microsoft Learn', 'Services · Service Control Manager', 'https://learn.microsoft.com/en-us/windows/win32/services/services', 'Automatic, Manual, trigger y dependencias.', 3),
  ref('MS-TASKS', 'Microsoft Learn', 'Task Scheduler', 'https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-start-page', 'Acciones, triggers y exportación de tareas.', 3),
  ref('MS-STARTUP', 'Microsoft Learn', 'Win32_StartupCommand', 'https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-startupcommand', 'Run keys y carpetas de autoinicio.', 3),
  ref('MS-AUTORUNS', 'Microsoft Sysinternals', 'Autoruns for Windows', 'https://learn.microsoft.com/en-us/sysinternals/downloads/autoruns', 'Cobertura amplia de puntos de autoejecución.', 3),
  ref('MS-RESTORE', 'Microsoft Learn', 'System Restore', 'https://learn.microsoft.com/en-us/windows/win32/sr/system-restore', 'Alcance y límites de puntos de restauración.', 3),
  ref('MS-DISM', 'Microsoft Learn', 'Clean Up the WinSxS Folder / DISM', 'https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/clean-up-the-winsxs-folder', 'AnalyzeComponentStore y efecto de cleanup.', 3),
  ref('MS-UPDATE', 'Microsoft Learn', 'Windows Update · deployment documentation', 'https://learn.microsoft.com/en-us/windows/deployment/update/', 'Servicio acumulativo, políticas y mantenimiento.', 3),
  ref('MS-POWER', 'Microsoft Learn', 'Power Management / powercfg', 'https://learn.microsoft.com/en-us/windows/win32/power/power-management', 'Planes, estados y dependencia de plataforma.', 3),

  ref('MS-DRIVERS', 'Microsoft Learn', 'Device and Driver Installation', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/install/', 'Paquetes, instalación y reversión de drivers.', 4),
  ref('MS-REGISTRY', 'Microsoft Learn', 'Registry · Windows System Information', 'https://learn.microsoft.com/en-us/windows/win32/sysinfo/registry', 'Hives/claves; exportar una rama no es backup total.', 4),
  ref('MS-EVENTS', 'Microsoft Learn', 'Event Viewer / Windows Event Log', 'https://learn.microsoft.com/en-us/windows/win32/eventlog/event-viewer', 'Proveedor, canal, nivel y contexto temporal.', 4),
  ref('MS-WHEA', 'Microsoft Learn', 'WHEA Hardware Error Events', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/whea/whea-hardware-error-events', 'Errores hardware/corregidos; CPER requiere contexto.', 4),
  ref('MS-WDDM-GPUVA', 'Microsoft Learn', 'GPU Virtual Memory in WDDM 2.0', 'https://learn.microsoft.com/en-us/windows-hardware/drivers/display/gpu-virtual-memory-in-wddm-2-0', 'Memoria local, compartida y mapeo GPU.', 4),
  ref('MS-DXGI-VRR', 'Microsoft Learn', 'Variable refresh rate displays · DXGI', 'https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/variable-refresh-rate-displays', 'Flip model, tearing y soporte VRR.', 4),
  ref('MS-DX12', 'Microsoft Learn', 'Direct3D 12 Graphics / Residency', 'https://learn.microsoft.com/en-us/windows/win32/direct3d12/direct3d-12-graphics', 'Pipeline, comandos, heaps y residencia explícita.', 4),
  ref('KHRONOS-VULKAN', 'Khronos Group', 'Vulkan Specification and Registry', 'https://registry.khronos.org/vulkan/', 'Pipeline gráfico/compute y sincronización explícita.', 4),
  ref('NVIDIA-REFLEX', 'NVIDIA Developer', 'NVIDIA Reflex SDK / low latency', 'https://developer.nvidia.com/performance-rendering-tools/reflex', 'Control de cola y alcance de medición.', 4),
  ref('NVIDIA-DLSS', 'NVIDIA Developer', 'NVIDIA DLSS · Super Resolution & Frame Generation', 'https://developer.nvidia.com/rtx/dlss', 'Reconstrucción y cuadros generados; soporte por juego/GPU.', 4),
  ref('AMD-FSR', 'AMD GPUOpen', 'FidelityFX Super Resolution', 'https://gpuopen.com/fidelityfx-superresolution/', 'Upscaling/frame generation y requisitos de integración.', 4),
  ref('INTEL-XESS', 'Intel', 'XeSS · Super Resolution & Frame Generation Guide', 'https://github.com/intel/xess/blob/main/doc/xess_fg_developer_guide_english.md', 'Frames interpolados, pacing y XeLL; versión/API.', 4),
  ref('PRESENTMON', 'Intel / GameTechDev', 'PresentMon · documentation and releases', 'https://github.com/GameTechDev/PresentMon', 'Métricas de presentación; no click‑to‑photon.', 4),
  ref('NIST-EDA', 'NIST / SEMATECH', 'e‑Handbook · Exploratory Data Analysis', 'https://www.itl.nist.gov/div898/handbook/eda/eda.htm', 'Mediana, dispersión, distribución y gráficos.', 4),
  ref('NIST-HANDBOOK', 'NIST / SEMATECH', 'Engineering Statistics Handbook', 'https://www.itl.nist.gov/div898/handbook/', 'Diseño experimental, incertidumbre y supuestos.', 4),
];
