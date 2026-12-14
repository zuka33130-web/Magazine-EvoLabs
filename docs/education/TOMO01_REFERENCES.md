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
| NVME-BASE | NVM Express · Base Specification | **2.1**, ratificada 2024-08-05 | https://nvmexpress.org/specification/changes-in-nvme-express-revision-2-1/ | Comandos, log pages, capacidades obligatorias/opcionales; no asumir feature opcional sin Identify/log soporte. |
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
