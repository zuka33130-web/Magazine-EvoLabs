// ============================================================================
// EVO LABS — BROWSER RUNTIME SENSOR SERVICE (PARTIAL, NON-INVENTORY)
// Principle: "NO LO CREAS. COMPRUÉBALO."
// Browser APIs describe a restricted runtime view, never a complete physical PC.
// ============================================================================

import { MachineAdapter } from './machineAdapter';
import type { EpistemicProvenance, Machine } from '../types';

export interface SiliconSensorReport {
  scope: 'BROWSER_RUNTIME_PARTIAL';
  capturedAt: string;
  os: {
    name: string | null;
    version: string | null;
    arch: string | null;
    platform: string | null;
    userAgent: string;
    provenance: EpistemicProvenance;
    architectureProvenance: EpistemicProvenance;
  };
  cpu: {
    logicalCores: number | null;
    /** @deprecated Nombre histórico; representa núcleos físicos y siempre es null en navegador. */
    estimatedCores: number | null;
    physicalCores: number | null;
    inferredModel: string | null;
    model: string | null;
    architecture: string | null;
    provenance: EpistemicProvenance;
    modelProvenance: 'UNKNOWN';
  };
  gpu: {
    rawRenderer: string | null;
    rawVendor: string | null;
    cleanModel: string | null;
    isDedicated: boolean | null;
    estimatedVramGb: number | null;
    provenance: EpistemicProvenance;
    dedicationProvenance: 'UNKNOWN';
    vramProvenance: 'UNKNOWN';
  };
  memory: {
    deviceMemoryGb: number | null;
    estimatedSpeedMts: number | null;
    type: 'UNKNOWN';
    provenance: EpistemicProvenance;
    note: string;
  };
  display: {
    resolution: string | null;
    refreshHz: number | null;
    colorDepth: number | null;
    pixelRatio: number | null;
    resolutionProvenance: EpistemicProvenance;
    refreshProvenance: EpistemicProvenance;
    colorDepthProvenance: EpistemicProvenance;
    pixelRatioProvenance: EpistemicProvenance;
    refreshNote: string;
  };
  network: {
    type: string | null;
    downlinkMbps: number | null;
    rttMs: number | null;
    provenance: EpistemicProvenance;
    downlinkProvenance: EpistemicProvenance;
    rttProvenance: EpistemicProvenance;
  };
  audio: {
    sampleRate: number | null;
    channels: number | null;
    provenance: EpistemicProvenance;
    channelsProvenance: EpistemicProvenance;
  };
  devices: {
    microphonesCount: number | null;
    camerasCount: number | null;
    audioOutputsCount: number | null;
    provenance: EpistemicProvenance;
    note: string;
  };
}

export interface BrowserSensorEnvironment {
  navigator?: any;
  window?: any;
  document?: any;
  requestAnimationFrame?: (callback: (time: number) => void) => number;
}

function finiteNonNegative(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function finitePositive(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function textOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  return clean && clean.toUpperCase() !== 'UNKNOWN' ? clean : null;
}

export function parseBrowserUserAgent(userAgent: string): {
  name: string | null;
  version: string | null;
} {
  const ua = String(userAgent || '');
  if (/Windows/i.test(ua)) {
    const token = ua.match(/Windows NT ([0-9.]+)/i)?.[1] ?? null;
    return {
      name: 'Microsoft Windows',
      // NT 10.0 es compartido por Windows 10 y 11: no se inventa la edición comercial.
      version: token ? `NT ${token}${token === '10.0' ? ' (UA no distingue Windows 10/11)' : ''}` : null,
    };
  }
  if (/Macintosh|Mac OS X/i.test(ua)) {
    const version = ua.match(/Mac OS X ([0-9_]+)/)?.[1]?.replace(/_/g, '.') ?? null;
    return { name: 'Apple macOS', version };
  }
  if (/CrOS/i.test(ua)) return { name: 'ChromeOS', version: null };
  if (/Android/i.test(ua)) {
    return { name: 'Android', version: ua.match(/Android ([0-9.]+)/i)?.[1] ?? null };
  }
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return { name: 'Apple iOS / iPadOS', version: ua.match(/OS ([0-9_]+)/)?.[1]?.replace(/_/g, '.') ?? null };
  }
  if (/Linux/i.test(ua)) return { name: 'Linux', version: null };
  return { name: null, version: null };
}

function parseReportedArchitecture(ua: string): string | null {
  // WOW64 describe la arquitectura del proceso del navegador, no un inventario de CPU.
  if (/\b(?:Win64|x86_64|x64)\b/i.test(ua)) return 'x86_64 (token UA)';
  if (/\b(?:ARM64|aarch64)\b/i.test(ua)) return 'ARM64 (token UA)';
  if (/\b(?:i686|i386|x86)\b/i.test(ua)) return 'x86 (token UA)';
  return null;
}

export class HardwareSensorService {
  /**
   * Devuelve exclusivamente evidencia disponible en el navegador. La Machine de
   * compatibilidad queda INCOMPLETE/isDetected=false y no debe reemplazar el
   * inventario principal obtenido por EVO Local Agent mediante EvoDataCore.
   */
  static async sampleLiveSilicon(
    environment?: BrowserSensorEnvironment
  ): Promise<{ report: SiliconSensorReport; machine: Machine }> {
    const nav = environment?.navigator ?? (typeof navigator !== 'undefined' ? navigator : undefined);
    const win = environment?.window ?? (typeof window !== 'undefined' ? window : undefined);
    const doc = environment?.document ?? (typeof document !== 'undefined' ? document : undefined);
    const raf = environment?.requestAnimationFrame ??
      (typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame.bind(globalThis) : undefined);
    const ua = String(nav?.userAgent || '');
    const parsedOs = parseBrowserUserAgent(ua);

    let architecture = parseReportedArchitecture(ua);
    let architectureProvenance: EpistemicProvenance = architecture ? 'BROWSER_REPORTED' : 'UNKNOWN';
    try {
      if (nav?.userAgentData?.getHighEntropyValues) {
        const highEntropy = await nav.userAgentData.getHighEntropyValues(['architecture', 'bitness']);
        const arch = textOrNull(highEntropy?.architecture);
        const bitness = textOrNull(highEntropy?.bitness);
        if (arch) {
          architecture = `${arch}${bitness ? ` (${bitness}-bit)` : ''}`;
          architectureProvenance = 'BROWSER_REPORTED';
        }
      }
    } catch {
      // Conserva únicamente el token UA si existía; nunca aplica 64-bit por defecto.
    }

    const logicalCores = finiteNonNegative(nav?.hardwareConcurrency);
    const cpuProvenance: EpistemicProvenance = logicalCores !== null ? 'BROWSER_REPORTED' : 'UNKNOWN';

    let rawRenderer: string | null = null;
    let rawVendor: string | null = null;
    let cleanGpuModel: string | null = null;
    try {
      const canvas = doc?.createElement?.('canvas');
      const gl = canvas?.getContext?.('webgl2') || canvas?.getContext?.('webgl');
      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          rawRenderer = textOrNull(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL));
          rawVendor = textOrNull(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL));
          // Verbatim: no se recorta ni se infiere un SKU comercial distinto.
          cleanGpuModel = rawRenderer;
        } else {
          // RENDERER suele ser "WebKit WebGL"/"ANGLE" y no identifica hardware físico.
          rawRenderer = textOrNull(gl.getParameter(gl.RENDERER));
        }
        gl.getExtension('WEBGL_lose_context')?.loseContext?.();
      }
    } catch {
      // WebGL bloqueado/no disponible => null + UNKNOWN.
    }
    const gpuProvenance: EpistemicProvenance = cleanGpuModel ? 'BROWSER_REPORTED' : 'UNKNOWN';

    const deviceMemoryGb = finiteNonNegative(nav?.deviceMemory);
    const width = finitePositive(win?.screen?.width);
    const height = finitePositive(win?.screen?.height);
    const resolution = width !== null && height !== null ? `${width}x${height}` : null;
    const colorDepth = finiteNonNegative(win?.screen?.colorDepth);
    const pixelRatio = finitePositive(win?.devicePixelRatio);
    const refreshHz = await this.sampleDisplayRefreshRate(raf);

    const connection = nav?.connection || nav?.mozConnection || nav?.webkitConnection || null;
    const networkType = textOrNull(connection?.effectiveType) ?? textOrNull(connection?.type);
    const downlinkMbps = finiteNonNegative(connection?.downlink);
    const rttMs = finiteNonNegative(connection?.rtt);

    let sampleRate: number | null = null;
    let audioChannels: number | null = null;
    let audioContext: any = null;
    try {
      const AudioContextCtor = win?.AudioContext || win?.webkitAudioContext;
      if (AudioContextCtor) {
        audioContext = new AudioContextCtor();
        sampleRate = finitePositive(audioContext.sampleRate);
        audioChannels = finiteNonNegative(audioContext.destination?.maxChannelCount);
      }
    } catch {
      // Autoplay/permiso/política del navegador: desconocido, no 48000/2.
    } finally {
      if (audioContext?.close) await Promise.resolve(audioContext.close()).catch(() => undefined);
    }

    let microphonesCount: number | null = null;
    let camerasCount: number | null = null;
    let audioOutputsCount: number | null = null;
    let devicesProvenance: EpistemicProvenance = 'UNKNOWN';
    try {
      if (nav?.mediaDevices?.enumerateDevices) {
        const devices = await nav.mediaDevices.enumerateDevices();
        if (Array.isArray(devices)) {
          // Un 0 devuelto por una enumeración exitosa se conserva como dato real.
          microphonesCount = devices.filter((device) => device?.kind === 'audioinput').length;
          camerasCount = devices.filter((device) => device?.kind === 'videoinput').length;
          audioOutputsCount = devices.filter((device) => device?.kind === 'audiooutput').length;
          devicesProvenance = 'BROWSER_REPORTED';
        }
      }
    } catch {
      // Permisos/política: los contadores quedan null, nunca mínimos 1/0/1.
    }

    const capturedAt = new Date().toISOString();
    const osProvenance: EpistemicProvenance = parsedOs.name ? 'BROWSER_REPORTED' : 'UNKNOWN';
    const report: SiliconSensorReport = {
      scope: 'BROWSER_RUNTIME_PARTIAL',
      capturedAt,
      os: {
        name: parsedOs.name,
        version: parsedOs.version,
        arch: architecture,
        platform: textOrNull(nav?.platform),
        userAgent: ua,
        provenance: osProvenance,
        architectureProvenance,
      },
      cpu: {
        logicalCores,
        estimatedCores: null,
        physicalCores: null,
        inferredModel: null,
        model: null,
        architecture,
        provenance: cpuProvenance,
        modelProvenance: 'UNKNOWN',
      },
      gpu: {
        rawRenderer,
        rawVendor,
        cleanModel: cleanGpuModel,
        isDedicated: null,
        estimatedVramGb: null,
        provenance: gpuProvenance,
        dedicationProvenance: 'UNKNOWN',
        vramProvenance: 'UNKNOWN',
      },
      memory: {
        deviceMemoryGb,
        estimatedSpeedMts: null,
        type: 'UNKNOWN',
        provenance: deviceMemoryGb !== null ? 'BROWSER_REPORTED' : 'UNKNOWN',
        note: 'navigator.deviceMemory es una aproximación limitada/capada por el navegador; no censita módulos físicos.',
      },
      display: {
        resolution,
        refreshHz,
        colorDepth,
        pixelRatio,
        resolutionProvenance: resolution ? 'BROWSER_REPORTED' : 'UNKNOWN',
        refreshProvenance: refreshHz !== null ? 'MEASURED' : 'UNKNOWN',
        colorDepthProvenance: colorDepth !== null ? 'BROWSER_REPORTED' : 'UNKNOWN',
        pixelRatioProvenance: pixelRatio !== null ? 'BROWSER_REPORTED' : 'UNKNOWN',
        refreshNote: 'Cadencia de callbacks requestAnimationFrame durante la muestra; no equivale a la frecuencia máxima del panel.',
      },
      network: {
        type: networkType,
        downlinkMbps,
        rttMs,
        provenance: networkType || downlinkMbps !== null || rttMs !== null ? 'BROWSER_REPORTED' : 'UNKNOWN',
        // Network Information API calcula valores efectivos, no un speedtest medido por EVO.
        downlinkProvenance: downlinkMbps !== null ? 'ESTIMATED' : 'UNKNOWN',
        rttProvenance: rttMs !== null ? 'ESTIMATED' : 'UNKNOWN',
      },
      audio: {
        sampleRate,
        channels: audioChannels,
        provenance: sampleRate !== null || audioChannels !== null ? 'BROWSER_REPORTED' : 'UNKNOWN',
        channelsProvenance: audioChannels !== null ? 'BROWSER_REPORTED' : 'UNKNOWN',
      },
      devices: {
        microphonesCount,
        camerasCount,
        audioOutputsCount,
        provenance: devicesProvenance,
        note: 'Cantidad de dispositivos visibles para el origen y sus permisos; no inventario USB/PCI completo.',
      },
    };

    const machine = MachineAdapter.createBlankMachine('Diagnóstico parcial del navegador');
    const hasBrowserEvidence = Boolean(logicalCores !== null || cleanGpuModel || parsedOs.name || resolution);
    machine.id = `MCH-BROWSER-${Date.now()}`;
    machine.createdAt = capturedAt;
    machine.updatedAt = capturedAt;
    machine.source = 'AUTODETECT';
    machine.isDetected = false;
    machine.readyState = 'INCOMPLETE';
    machine.overallProvenance = hasBrowserEvidence ? 'BROWSER_REPORTED' : 'UNKNOWN';
    machine.notes =
      'Vista parcial BROWSER_REPORTED: no es un inventario físico completo. EVO Local Agent sigue siendo la fuente principal. Modelo de CPU, núcleos físicos, VRAM, canales RAM, placa, PSU, cooler, gabinete y almacenamiento permanecen UNKNOWN/null.';
    machine.cpu = {
      ...machine.cpu,
      threads: logicalCores,
      provenance: cpuProvenance,
      source: logicalCores !== null ? 'browser:navigator.hardwareConcurrency' : 'UNKNOWN',
    };
    machine.ram = {
      ...machine.ram,
      sizeGb: deviceMemoryGb,
      provenance: report.memory.provenance,
      source: deviceMemoryGb !== null ? 'browser:navigator.deviceMemory (aproximado)' : 'UNKNOWN',
    };
    machine.gpu = {
      ...machine.gpu,
      model: cleanGpuModel ?? 'UNKNOWN',
      provenance: gpuProvenance,
      source: cleanGpuModel ? 'browser:WEBGL_debug_renderer_info' : 'UNKNOWN',
    };
    machine.display = {
      resolution: resolution ?? 'UNKNOWN',
      refreshHz,
      refreshProvenance: report.display.refreshProvenance,
      provenance: resolution ? 'BROWSER_REPORTED' : refreshHz !== null ? 'MEASURED' : 'UNKNOWN',
      source: 'browser:window.screen + requestAnimationFrame',
    };
    machine.os = {
      name: parsedOs.name ? `${parsedOs.name}${parsedOs.version ? ` (${parsedOs.version})` : ''}` : 'UNKNOWN',
      version: parsedOs.version ?? 'UNKNOWN',
      build: architecture ?? 'UNKNOWN',
      provenance: osProvenance,
      source: 'browser:userAgent/userAgentData',
    };

    const monitorParts = [resolution, refreshHz !== null ? `${refreshHz} Hz (rAF medido)` : null].filter(Boolean);
    machine.peripherals = {
      ...(monitorParts.length ? { monitor: monitorParts.join(' @ ') } : {}),
      ...(microphonesCount !== null ? { microphone: `${microphonesCount} entrada(s) visibles` } : {}),
      ...(camerasCount !== null ? { webcam: `${camerasCount} cámara(s) visibles` } : {}),
      ...(sampleRate !== null || audioChannels !== null
        ? { speakers: `${audioChannels ?? 'UNKNOWN'} canales máx. · ${sampleRate ?? 'UNKNOWN'} Hz (AudioContext)` }
        : {}),
      ...(networkType ? { networkAdapter: `${networkType} (Network Information API; no identifica placa de red)` } : {}),
    };

    return { report, machine };
  }

  /** Mide cadencia rAF real; no ajusta el resultado a 60/120/144 Hz ni usa fallback. */
  private static sampleDisplayRefreshRate(
    raf?: (callback: (time: number) => void) => number
  ): Promise<number | null> {
    if (typeof raf !== 'function') return Promise.resolve(null);
    return new Promise((resolve) => {
      let first: number | null = null;
      let previous: number | null = null;
      let intervals = 0;
      let settled = false;
      const finish = (value: number | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      };
      const timer = setTimeout(() => finish(null), 1200);
      const step = (now: number) => {
        if (settled || !Number.isFinite(now)) return finish(null);
        if (first === null) {
          first = now;
          previous = now;
        } else if (now > previous!) {
          intervals++;
          previous = now;
        }
        const elapsed = first !== null ? now - first : 0;
        if (intervals >= 19 && elapsed >= 200) {
          const hz = (intervals * 1000) / elapsed;
          // Filtro de validez de la medición, no tabla de frecuencias comerciales.
          return finish(hz >= 5 && hz <= 500 ? Number(hz.toFixed(2)) : null);
        }
        try {
          raf(step);
        } catch {
          finish(null);
        }
      };
      try {
        raf(step);
      } catch {
        finish(null);
      }
    });
  }
}
