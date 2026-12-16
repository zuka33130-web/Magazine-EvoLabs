# Tomo 01 — Registro de fuentes primarias y alcance

**Consulta editorial:** 2026-12-14. Las fechas de publicación/actualización son las mostradas por el organismo; la versión de una página web viva se registra por su fecha visible y vista de documentación. Ninguna referencia certifica una PC concreta: las observaciones de hardware siguen dependiendo de procedencia y frescura.

| ID | Organismo / documento | Versión y fecha | URL oficial | Uso y límite en el Tomo 01 |
|---|---|---|---|---|
| MS-CIM-GET | Microsoft Learn · `Get-CimInstance` | Documentación vista PowerShell 7.6; consulta 2026-12-14 | https://learn.microsoft.com/en-us/powershell/module/cimcmdlets/get-ciminstance?view=powershell-7.6 | Snapshot de instancias CIM, namespace `root/CIMV2`, cmdlet Windows; no implica medición eléctrica directa. |
| MS-CIM-COLLECT | Microsoft Learn · Collecting information about computers | Actualizado 2022-12-09; vista 7.5 | https://learn.microsoft.com/en-us/powershell/scripting/samples/collecting-information-about-computers?view=powershell-7.5 | Advertencia explícita: la salida depende de datos configurados por fabricantes y puede faltar. |
| MS-WMI-CPU | Microsoft Learn · `Win32_Processor` | Actualizado 2022-04-11 | https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-processor | Cores vs logical processors y límites de propiedades; `CpuStatus` no certifica salud física. |
| MS-WMI-RAM | Microsoft Learn · `Win32_PhysicalMemory` | Actualizado 2021-01-06 | https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-physicalmemory | Capacity en bytes; `ConfiguredClockSpeed=0` significa desconocido; no deducir canales sólo por DIMMs. |
| MS-WMI-GPU | Microsoft Learn · `Win32_VideoController` | Actualizado 2022-03-29 | https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-videocontroller | `AdapterRAM` uint32 y advertencia de valores inexactos sin WDDM; no afirmar VRAM moderna con esa propiedad. |
| MS-STORAGE-DISK | Microsoft Learn · `Win32_DiskDrive` | Actualizado 2021-01-06 | https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-diskdrive | Vista lógica/de administración; `MediaType` no equivale a detección fiable HDD/SSD/NVMe. |
| MS-STORAGE-PHYSICAL | Microsoft Learn · `MSFT_PhysicalDisk` | Actualizado 2023-01-09 | https://learn.microsoft.com/en-us/windows-hardware/drivers/storage/msft-physicaldisk | MediaType 0/3/4/5 y BusType; Unspecified sigue siendo UNKNOWN, especialmente virtual/RAID. |
| MS-MEMORY | Microsoft Learn · Memory Performance Information | Actualizado 2021-01-07 | https://learn.microsoft.com/en-us/windows/win32/memory/memory-performance-information | Available, committed, working set, private bytes y standby/cache: conceptos distintos. |
| MS-COUNTER | Microsoft Learn · `Get-Counter` | Vista PowerShell 7.6; consulta 2026-12-14 | https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.diagnostics/get-counter?view=powershell-7.6 | Intervalo y número de muestras; nombres localizados; Windows only. |
| MS-WDDM-GPUVA | Microsoft Learn · GPU Virtual Memory in WDDM 2.0 | Actualizado 2025-04-24 | https://learn.microsoft.com/en-us/windows-hardware/drivers/display/gpu-virtual-memory-in-wddm-2-0 | GpuMmu puede mapear memoria local o de sistema; IoMmu comparte espacio en iGPU. |
| MS-DXGI-VRR | Microsoft Learn · Variable refresh rate displays / DXGI 1.5 | Actualizado 2021-01-06 | https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/variable-refresh-rate-displays | Flags flip-model/tearing y soporte de cadena; no prometer latencia cero ni compatibilidad universal. |
| MS-WIN11-REQ | Microsoft Learn · Windows 11 requirements | Actualizado 2026-07-14 | https://learn.microsoft.com/en-us/windows/whats-new/windows-11-requirements | Mínimos oficiales y UEFI Secure Boot capable/TPM 2.0; mínimo de instalación no es recomendación de carga. |
| DMTF-SMBIOS | DMTF · SMBIOS Reference Specification DSP0134 | **3.10.0**, publicada 2026-09-07 (documento 2026-07-30) | https://www.dmtf.org/dsp/DSP0134 | Estructuras de inventario presentadas por firmware; no sustituye inspección física ni garantiza campos OEM completos. |
| UEFI-SPEC | UEFI Forum · UEFI Specification | **2.11**, diciembre 2024 | https://uefi.org/specifications | Boot/runtime services, Boot Manager y GPT; PI 1.10 (julio 2026) es especificación separada. |
| UEFI-ACPI | UEFI Forum · ACPI Specification | **6.6**, mayo 2025 | https://uefi.org/specifications | Descubrimiento/configuración, energía, gestión térmica y RAS dirigidos por SO. |
| JEDEC-DDR5 | JEDEC · DDR5 SDRAM JESD79-5D | **v1.41**, noviembre 2025 | https://www.jedec.org/standards-documents/docs/jesd79-5d | Requisitos DDR5; junto a nota JEDEC 2020: BL16, 32 banks y dos subcanales independientes de 40 bits (32 datos + ECC) por DIMM. |
| JEDEC-DDR5-NOTE | JEDEC · Publishes New DDR5 Standard | 2020-07-14; contexto histórico de arquitectura | https://www.jedec.org/news/pressreleases/jedec-publishes-new-ddr5-standard-advancing-next-generation-high-performance | Arquitectura de subcanales y on-die ECC; on-die ECC no equivale a ECC de plataforma extremo a extremo. |
| NVME-BASE | NVM Express · Base Specification | **2.4**, publicada 2026-08-04 | https://nvmexpress.org/specification/nvm-express-base-specification/ | Comandos, log pages, capacidades obligatorias/opcionales; no asumir feature opcional sin Identify/log soporte. |
| NVME-SMART | NVM Express · Error Reporting, SMART and Log Pages | 2023-03-16; guía técnica oficial | https://nvmexpress.org/how-ssds-fail-nvme-ssd-management-error-reporting-and-logging-capabilities/ | Critical warning, error log, unsafe shutdowns y Percentage Used; estimación de desgaste, no fecha cierta de fallo. |
| PCIE-7 | PCI-SIG · PCIe 7.0 Specification 1.0 | Publicada 2025-06-11, 128.0 GT/s | https://pcisig.com/specifications/pcie-70-specification-version-03-now-available-members | Tasa PHY y escalado xN; PAM4/FLIT y overhead impiden tratar GT/s como GB/s útiles sin codificación. |
| PCIE-8-NEWS | PCI-SIG · News Releases | Anuncio PCIe 8.0, 2025-08-05 | https://pcisig.com/newsroom/news-releases | Se enseña como roadmap anunciado a 256 GT/s, **no** como especificación final publicada al corte. |
| INTEL-POWER | Intel · Thermal Design Power FAQ / ARK terminology | Revisado 2023-04-04 | https://www.intel.com/content/www/us/en/support/articles/000055611/processors.html | PBP/TDP como objetivo de diseño térmico y turbo que puede excederlo; consultar SKU concreto, no generalizar a AMD/GPU. |

## Política de clasificación epistémica en las lecciones

- **HECHO NORMATIVO:** definición o requisito explícito del documento citado.
- **CÁLCULO DERIVED:** fórmula reproducible con entradas y unidades visibles; no es medición.
- **APROXIMACIÓN DIDÁCTICA:** orden de magnitud o modelo simplificado, siempre rotulado y sin precisión falsa.
- **SIMULATED:** salida de escenario EVO determinista; demuestra comprensión del modelo, no hardware físico.
- **RECOMENDACIÓN EVO:** procedimiento operativo prudente; no se presenta como obligación de un estándar salvo cita expresa.
- **UNKNOWN:** dato ausente, no soportado, stale o contradictorio; nunca se sustituye por cero.

## Índice cruzado de la edición Magazine A4 integral — corte 2026-12-12

Las páginas de fuentes I–IV citan estos **60 IDs** en cuatro dominios. Esta tabla es el cruce canónico con `src/education/tomo01/references.ts`. Las claves históricas se conservan; las altas de la edición integral usan consulta **2026-12-12**. Ninguna URL se sustituye por un agregador.

| ID impreso | Documento primario y organismo | Uso y límite editorial | Clave en el registro TS |
|---|---|---|---|
| BIPM-SI | [The International System of Units · SI Brochure](https://www.bipm.org/en/publications/si-brochure) · BIPM | Prefijos decimales y unidades coherentes. | `siUnits` |
| NIST-BINARY | [Prefixes for binary multiples](https://physics.nist.gov/cuu/Units/binary.html) · NIST | KiB, MiB, GiB y potencias de 1024. | `binaryUnits` |
| MS-CIM-GET | [Get-CimInstance · CimCmdlets](https://learn.microsoft.com/en-us/powershell/module/cimcmdlets/get-ciminstance?view=powershell-7.6) · Microsoft Learn | Consulta CIM: snapshot, no sensor eléctrico. | `cimGet` |
| MS-CIM-COLLECT | [Collecting information about computers](https://learn.microsoft.com/en-us/powershell/scripting/samples/collecting-information-about-computers?view=powershell-7.5) · Microsoft Learn | Campos OEM pueden faltar o ser ambiguos. | `cimCollect` |
| MS-WMI-CPU | [Win32_Processor](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-processor) · Microsoft Learn | Cores, logical processors y límites WMI. | `wmiCpu` |
| MS-WMI-RAM | [Win32_PhysicalMemory](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-physicalmemory) · Microsoft Learn | Bytes SMBIOS; clock=0 es desconocido. | `wmiRam` |
| MS-WMI-GPU | [Win32_VideoController](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-videocontroller) · Microsoft Learn | AdapterRAM uint32 no certifica VRAM moderna. | `wmiGpu` |
| MS-WMI-DISK | [Win32_DiskDrive](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-diskdrive) · Microsoft Learn | Vista lógica; MediaType no prueba HDD/SSD. | `wmiDisk` |
| MS-STORAGE-PHYSICAL | [MSFT_PhysicalDisk](https://learn.microsoft.com/en-us/windows-hardware/drivers/storage/msft-physicaldisk) · Microsoft Learn | Medio, bus y Unspecified por separado. | `physicalDisk` |
| DMTF-SMBIOS | [SMBIOS Reference Specification DSP0134 · 3.10](https://www.dmtf.org/dsp/DSP0134) · DMTF | Inventario presentado por firmware. | `smbios` |
| UEFI-SPEC | [UEFI 2.11 y ACPI 6.6](https://uefi.org/specifications) · UEFI Forum | Arranque, descubrimiento ACPI y energía. | `uefi` |
| INTEL-SDM | [Intel 64 / IA‑32 Software Developer Manuals](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · Intel | ISA, registros, ejecución y privilegios x86‑64. | `intelX86` |
| INTEL-HYBRID | [Hybrid Architecture Game Development Guide](https://www.intel.com/content/www/us/en/developer/articles/guide/12th-gen-intel-core-processor-gamedev-guide.html) · Intel Developer | P/E-cores, clases y Thread Director; SKU específico. | `magazineIntelHybrid` |
| AMD-DEV-GUIDES | [Processor Programming References & Manuals](https://www.amd.com/en/developer/amd-software-development-resources/developer-guides-manuals.html) · AMD Developer | AMD64, guías de optimización y CPPC. | `magazineAmdGuides` |
| MS-WIN11-REQ | [Windows 11 requirements](https://learn.microsoft.com/en-us/windows/whats-new/windows-11-requirements) · Microsoft Learn | Mínimo de instalación ≠ presupuesto de carga. | `windowsReq` |
| JEDEC-DDR5 | [DDR5 SDRAM JESD79-5D](https://www.jedec.org/standards-documents/docs/jesd79-5d) · JEDEC | Requisitos DDR5; no predice FPS por sí solo. | `ddr5` |
| JEDEC-DDR5-ARCH | [DDR5 architecture · two independent subchannels](https://www.jedec.org/news/pressreleases/jedec-publishes-new-ddr5-standard-advancing-next-generation-high-performance) · JEDEC | Dos subcanales por DIMM y on-die ECC. | `ddr5Architecture` |
| INTEL-XMP | [Extreme Memory Profile · XMP 2.0 / 3.0](https://www.intel.com/content/www/us/en/gaming/extreme-memory-profile-xmp.html) · Intel | Perfiles de overclock y certificación condicionada. | `magazineIntelXmp` |
| AMD-EXPO | [AMD EXPO Technology for Socket AM5](https://www.amd.com/en/products/processors/technologies/expo.html) · AMD | Perfil DDR5 OC; soporte y riesgo por plataforma. | `magazineAmdExpo` |
| PCIE-SIG | [PCI Express Specifications](https://pcisig.com/specifications) · PCI-SIG | GT/s, lanes y codificación por generación. | `pcieSpecifications` |
| PCIE-7 | [PCI Express 7.0 Specification 1.0](https://pcisig.com/specifications/pcie-70-specification-version-03-now-available-members) · PCI-SIG | 128 GT/s PHY; no throughput útil garantizado. | `pcie` |
| USB-IF | [USB Data Performance Language Guidelines · 2024](https://www.usb.org/sites/default/files/usb_data_performance_language_usage_guidelines_jan_2024_0.pdf) · USB Implementers Forum | 5/10/20/40/80 Gbps ≠ conector ni carga PD. | `magazineUsbNaming` |
| INTEL-ATX | [ATX Version 3 Multi Rail PSU Design Guide · 2.1a](https://www.intel.com/content/www/us/en/content-details/336521/atx-version-3-multi-rail-desktop-platform-power-supply-design-guide.html) · Intel | ATX 3.1, raíles, regulación, ripple y protecciones. | `magazineIntelAtx` |
| CLEAR-80PLUS | [80 PLUS certification and test protocol](https://www.clearesult.com/80plus/) · CLEAResult · 80 PLUS | Eficiencia en puntos definidos; no calidad integral. | `magazine80Plus` |
| INTEL-POWER | [TDP / Processor Base Power and Turbo](https://www.intel.com/content/www/us/en/support/articles/000055611/processors.html) · Intel | PBP/TDP no es consumo pico ni wattímetro. | `intelPower` |
| AMD-AM5 | [Ryzen / Socket AM5 specifications](https://www.amd.com/en/products/processors/consumer/ryzen.html) · AMD | SKU, PPT/TDP y soporte según procesador. | `amdSoc` |
| NVME-BASE | [NVM Express Base Specification](https://nvmexpress.org/specification/nvm-express-base-specification/) · NVM Express | Modelo de comandos/colas; edición vigente al corte. | `nvme` |
| NVME-SMART | [SSD Management, Error Reporting and Log Pages](https://nvmexpress.org/how-ssds-fail-nvme-ssd-management-error-reporting-and-logging-capabilities/) · NVM Express | Percentage Used, warning y logs; no oráculo. | `nvmeSmart` |
| SNIA-PTS | [Solid State Storage Performance Test Specification · 2.0.1](https://www.snia.org/sites/default/files/technical-work/pts/release/SNIA-SSS-PTS-2.0.1.pdf) · SNIA | Preacondicionamiento, steady state, IOPS/TP/latencia. | `magazineSniaPts` |
| MS-DISKSPD | [DiskSpd · command line and test customization](https://github.com/microsoft/diskspd/wiki/Command-line-and-parameters) · Microsoft | Generador I/O; escribir en raw disk destruye datos. | `magazineDiskSpd` |
| MS-MEMORY | [Memory Performance Information](https://learn.microsoft.com/en-us/windows/win32/memory/memory-performance-information) · Microsoft Learn | Available, working set, commit y standby. | `memoryCounters` |
| MS-PAGEFILE | [Introduction to the page file](https://learn.microsoft.com/en-us/troubleshoot/windows-client/performance/introduction-to-the-page-file) · Microsoft Learn | Commit limit, backing privado y crash dumps. | `magazinePagefile` |
| MS-COUNTER | [Get-Counter](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.diagnostics/get-counter?view=powershell-7.6) · Microsoft Learn | Muestreo temporal y contadores localizados. | `getCounter` |
| MS-KERNEL | [Overview of Windows Components](https://learn.microsoft.com/en-us/windows-hardware/drivers/kernel/overview-of-windows-components) · Microsoft Learn | Modo usuario/kernel, ejecutivo, HAL y drivers. | `magazineKernel` |
| MS-SCHEDULER | [Scheduling Priorities](https://learn.microsoft.com/en-us/windows/win32/procthread/scheduling-priorities) · Microsoft Learn | Clases/niveles dinámicos; riesgo de Realtime. | `magazineScheduler` |
| MS-DPC | [Introduction to DPC Objects / ISR](https://learn.microsoft.com/en-us/windows-hardware/drivers/kernel/introduction-to-dpc-objects) · Microsoft Learn | ISR, DPC y DISPATCH_LEVEL; sin umbral FPS. | `dpc` |
| MS-WPR | [Windows Performance Toolkit](https://learn.microsoft.com/en-us/windows-hardware/test/wpt/) · Microsoft Learn | WPR/WPA para trazas y atribución temporal. | `wpt` |
| MS-SERVICES | [Services · Service Control Manager](https://learn.microsoft.com/en-us/windows/win32/services/services) · Microsoft Learn | Automatic, Manual, trigger y dependencias. | `services` |
| MS-TASKS | [Task Scheduler](https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-start-page) · Microsoft Learn | Acciones, triggers y exportación de tareas. | `tasks` |
| MS-STARTUP | [Win32_StartupCommand](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-startupcommand) · Microsoft Learn | Run keys y carpetas de autoinicio. | `startup` |
| MS-AUTORUNS | [Autoruns for Windows](https://learn.microsoft.com/en-us/sysinternals/downloads/autoruns) · Microsoft Sysinternals | Cobertura amplia de puntos de autoejecución. | `autoruns` |
| MS-RESTORE | [System Restore](https://learn.microsoft.com/en-us/windows/win32/sr/system-restore) · Microsoft Learn | Alcance y límites de puntos de restauración. | `restore` |
| MS-DISM | [Clean Up the WinSxS Folder / DISM](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/clean-up-the-winsxs-folder) · Microsoft Learn | AnalyzeComponentStore y efecto de cleanup. | `dism` |
| MS-UPDATE | [Windows Update · deployment documentation](https://learn.microsoft.com/en-us/windows/deployment/update/) · Microsoft Learn | Servicio acumulativo, políticas y mantenimiento. | `magazineUpdate` |
| MS-POWER | [Power Management / powercfg](https://learn.microsoft.com/en-us/windows/win32/power/power-management) · Microsoft Learn | Planes, estados y dependencia de plataforma. | `power` |
| MS-DRIVERS | [Device and Driver Installation](https://learn.microsoft.com/en-us/windows-hardware/drivers/install/) · Microsoft Learn | Paquetes, instalación y reversión de drivers. | `drivers` |
| MS-REGISTRY | [Registry · Windows System Information](https://learn.microsoft.com/en-us/windows/win32/sysinfo/registry) · Microsoft Learn | Hives/claves; exportar una rama no es backup total. | `magazineRegistry` |
| MS-EVENTS | [Event Viewer / Windows Event Log](https://learn.microsoft.com/en-us/windows/win32/eventlog/event-viewer) · Microsoft Learn | Proveedor, canal, nivel y contexto temporal. | `magazineEvents` |
| MS-WHEA | [WHEA Hardware Error Events](https://learn.microsoft.com/en-us/windows-hardware/drivers/whea/whea-hardware-error-events) · Microsoft Learn | Errores hardware/corregidos; CPER requiere contexto. | `magazineWhea` |
| MS-WDDM-GPUVA | [GPU Virtual Memory in WDDM 2.0](https://learn.microsoft.com/en-us/windows-hardware/drivers/display/gpu-virtual-memory-in-wddm-2-0) · Microsoft Learn | Memoria local, compartida y mapeo GPU. | `wddmMemory` |
| MS-DXGI-VRR | [Variable refresh rate displays · DXGI](https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/variable-refresh-rate-displays) · Microsoft Learn | Flip model, tearing y soporte VRR. | `dxgiVrr` |
| MS-DX12 | [Direct3D 12 Graphics / Residency](https://learn.microsoft.com/en-us/windows/win32/direct3d12/direct3d-12-graphics) · Microsoft Learn | Pipeline, comandos, heaps y residencia explícita. | `magazineDx12` |
| KHRONOS-VULKAN | [Vulkan Specification and Registry](https://registry.khronos.org/vulkan/) · Khronos Group | Pipeline gráfico/compute y sincronización explícita. | `magazineVulkan` |
| NVIDIA-REFLEX | [NVIDIA Reflex SDK / low latency](https://developer.nvidia.com/performance-rendering-tools/reflex) · NVIDIA Developer | Control de cola y alcance de medición. | `nvidiaReflex` |
| NVIDIA-DLSS | [NVIDIA DLSS · Super Resolution & Frame Generation](https://developer.nvidia.com/rtx/dlss) · NVIDIA Developer | Reconstrucción y cuadros generados; soporte por juego/GPU. | `magazineDlss` |
| AMD-FSR | [FidelityFX Super Resolution](https://gpuopen.com/fidelityfx-superresolution/) · AMD GPUOpen | Upscaling/frame generation y requisitos de integración. | `magazineFsr` |
| INTEL-XESS | [XeSS · Super Resolution & Frame Generation Guide](https://github.com/intel/xess/blob/main/doc/xess_fg_developer_guide_english.md) · Intel | Frames interpolados, pacing y XeLL; versión/API. | `magazineXess` |
| PRESENTMON | [PresentMon · documentation and releases](https://github.com/GameTechDev/PresentMon) · Intel / GameTechDev | Métricas de presentación; no click‑to‑photon. | `presentMon` |
| NIST-EDA | [e‑Handbook · Exploratory Data Analysis](https://www.itl.nist.gov/div898/handbook/eda/eda.htm) · NIST / SEMATECH | Mediana, dispersión, distribución y gráficos. | `nistEdaMagazine` |
| NIST-HANDBOOK | [Engineering Statistics Handbook](https://www.itl.nist.gov/div898/handbook/) · NIST / SEMATECH | Diseño experimental, incertidumbre y supuestos. | `magazineNistHandbook` |

### Derivados, fotografías y artefactos de la edición A4

- **Fotografías documentales:** trece obras reutilizables de Wikimedia Commons/Flickr con licencia verificada, optimizadas localmente y registradas con SHA-256 en `src/assets/images/tomo01/image-manifest.json`. Documentan piezas concretas, no benchmarks.
- **Diagramas y escenarios EVO:** veintinueve SVG originales; valores calculados y escenarios llevan etiqueta explícita.
- **Bitácora del lector:** claves `evo.tomo01.magazine.v1.*` preservadas, exportación JSON/CSV y HTML offline de sólo lectura; `physicalWindowsHardwareValidated: false`.
- **Release auditable:** manifiesto y SHA-256 vinculan PDF, planilla en blanco, portada, bookmarks y preflight. La paginación se deriva de `curriculum.ts`.
