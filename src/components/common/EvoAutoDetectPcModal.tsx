import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Activity, AlertTriangle, ArrowRight, Check, CheckCircle2, ChevronDown, Copy,
  Cpu, Download, FileArchive, FileJson2, Globe2, HardDrive, HelpCircle, Info,
  Loader2, Lock, MonitorCog, Radio, ShieldCheck, Sparkles, Terminal, Usb, X, Zap,
} from 'lucide-react';
import type { UserHardwarePassport } from '../../types';
import { HardwareSensorService } from '../evoLabCore/services/hardwareSensorService';
import { WindowsDetectionService } from '../evoLabCore/services/windowsDetectionService';
import { MachineAdapter } from '../evoLabCore/services/machineAdapter';
import { EvoDataCore, useEvoData } from '../../evoDataCore';
import { useEvoAccess } from '../../auth/EvoAccessContext';
import {
  loadImportedHardwareRecord,
  loadPhysicalHardwarePassport,
  saveImportedHardwareRecord,
  savePhysicalHardwarePassport,
  sanitizeHardwarePassport,
} from '../../services/hardwareRecordStorage';
import { EvoAutoDetectPreview, type AutoDetectPreviewData, type AutoDetectPreviewMode } from './EvoAutoDetectPreview';
import hardwareAsset from '../../assets/images/hardware_sculpture_hero_1789530888503.jpg';
import pcbAsset from '../../assets/images/pcb_traces_detail_1789530447414.jpg';
import './evoAutoDetectPc.css';

type AcquisitionSource = 'AGENT' | 'BROWSER' | 'SCRIPT';

interface EvoAutoDetectPcModalProps {
  isOpen: boolean;
  onClose: () => void;
  onHardwareDetected?: (hardware: UserHardwarePassport) => void;
}

export const EvoAutoDetectPcModal: React.FC<EvoAutoDetectPcModalProps> = ({
  isOpen,
  onClose,
  onHardwareDetected,
}) => {
  const { openUpgradeModal, isFreeUser } = useEvoAccess();
  const evoData = useEvoData();
  const [copied, setCopied] = useState(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [zipDownloaded, setZipDownloaded] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [isAgentSyncing, setIsAgentSyncing] = useState(false);
  const [agentNotice, setAgentNotice] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<AutoDetectPreviewData | null>(null);
  const [successNotice, setSuccessNotice] = useState(false);
  const [previewMode, setPreviewMode] = useState<AutoDetectPreviewMode>(null);
  const [activeSource, setActiveSource] = useState<AcquisitionSource>('AGENT');
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [isSamplingLive, setIsSamplingLive] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = window.requestAnimationFrame(() => dialogRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable: HTMLElement[] = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), summary, [href], [tabindex]:not([tabindex="-1"])')]
        .filter((element: HTMLElement) => element.getClientRects().length > 0);
      if (focusable.length === 0) { event.preventDefault(); dialogRef.current.focus(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const dialog = dialogRef.current;
      const activeElement = document.activeElement;
      if (activeElement === dialog || !dialog.contains(activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [isOpen]);

  const storedRecords = useMemo(() => ({
    physical: loadPhysicalHardwarePassport(),
    imported: loadImportedHardwareRecord(),
  }), [isOpen, parsedData, successNotice]);

  const handleAgentDetect = async () => {
    setIsAgentSyncing(true);
    setSuccessNotice(false);
    setParseError(null);
    setAgentNotice(null);
    try {
      if (pairingCode.trim()) {
        const status = await evoData.pairAgent(pairingCode.trim());
        if (status !== 'CONNECTED_PAIRED') {
          setParseError('No se pudo emparejar con EVO Local Agent (verificá el código de 6 dígitos o que el agente esté corriendo en 127.0.0.1:43921).');
          return;
        }
      } else {
        await evoData.checkConnection();
      }

      const hwSnap = await evoData.getHardware({ forceRefresh: true });
      if (hwSnap.error || !hwSnap.canonicalMachine) {
        setParseError(
          hwSnap.error
            ? `EVO Local Agent respondió con error (${hwSnap.error}). Ejecutá START-EVO-AGENT.cmd en Windows e ingresá el código de emparejamiento si es necesario.`
            : 'EVO Local Agent no devolvió un inventario de hardware válido.'
        );
        return;
      }

      const machine = hwSnap.canonicalMachine;
      const candidatePassport = MachineAdapter.toHardwarePassport(machine);
      const newPassport = sanitizeHardwarePassport(candidatePassport, 'PHYSICAL_AGENT');
      if (!newPassport) throw new Error('PHYSICAL_PASSPORT_STALE_OR_INVALID: repetí la captura desde EVO Local Agent; no se aceptó un pasaporte vencido o incompleto.');

      setPreviewMode('AGENT');
      setParsedData({
        CPU: newPassport.cpuModel || 'UNKNOWN',
        Cores: newPassport.cores,
        Threads: newPassport.logicalProcessors,
        GPU: newPassport.gpuModel || 'UNKNOWN',
        VRAM_GB: newPassport.gpuVramGB,
        RAM_GB: newPassport.ramTotalGB,
        RAM_Speed: newPassport.ramConfiguredClockMhz,
        RAM_Spd_Speed: newPassport.ramSpdSpeedMhz,
        Provenance: newPassport.provenance || 'SYSTEM_REPORTED',
      });

      MachineAdapter.saveActiveMachine(machine);
      savePhysicalHardwarePassport(newPassport);

      if (onHardwareDetected) {
        onHardwareDetected(newPassport);
      }
      setAgentNotice('Hardware capturado directamente desde EVO Local Agent (WMI/CIM real).');
      setSuccessNotice(true);
    } catch (err: any) {
      setParseError(err?.message || 'No se pudo consultar EVO Local Agent en 127.0.0.1:43921.');
    } finally {
      setIsAgentSyncing(false);
    }
  };

  const handleLiveBrowserDetect = async () => {
    setIsSamplingLive(true);
    setSuccessNotice(false);
    setParseError(null);
    setAgentNotice(null);
    try {
      const { report } = await HardwareSensorService.sampleLiveSilicon();
      setPreviewMode('BROWSER');
      setParsedData({
        CPU: report.cpu.model ?? 'UNKNOWN (modelo no expuesto)',
        Cores: report.cpu.physicalCores ?? undefined,
        Threads: report.cpu.logicalCores ?? undefined,
        GPU: report.gpu.cleanModel ?? 'UNKNOWN',
        VRAM_GB: report.gpu.estimatedVramGb ?? undefined,
        RAM_GB: report.memory.deviceMemoryGb ?? undefined,
        RAM_Speed: undefined,
        Provenance: 'BROWSER_REPORTED',
      });
      // La vista web es parcial: no reemplaza la Machine ni el passport del agente.
      setAgentNotice(
        `Diagnóstico parcial del navegador: no modificó tu inventario principal. Pantalla ${report.display.resolution ?? 'UNKNOWN'} · cadencia rAF ${report.display.refreshHz ?? 'UNKNOWN'} Hz (${report.display.refreshProvenance}) · audio ${report.audio.sampleRate ?? 'UNKNOWN'} Hz / ${report.audio.channels ?? 'UNKNOWN'} canales máx.`
      );
      setSuccessNotice(false);
    } catch (err: any) {
      console.error('Error auto-detecting hardware:', err);
      setParseError('No se pudo completar la telemetría del navegador. Usá EVO Local Agent o el script PowerShell abajo.');
    } finally {
      setIsSamplingLive(false);
    }
  };

  if (!isOpen) return null;

  const powershellCommand = WindowsDetectionService.POWERSHELL_COMMAND;

  const handleCopy = () => {
    navigator.clipboard.writeText(powershellCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadZip = async () => {
    try {
      setIsDownloadingZip(true);
      const zip = new JSZip();

      const cmdScriptContent = WindowsDetectionService.generateBatchScript();

      zip.file('EVO_Telemetria.cmd', cmdScriptContent);
      const blobContent = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 9 },
      });

      const blobUrl = URL.createObjectURL(blobContent);
      const downloadLink = document.createElement('a');
      downloadLink.href = blobUrl;
      downloadLink.download = 'EVO_Telemetria_Script.zip';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      URL.revokeObjectURL(blobUrl);

      setZipDownloaded(true);
      setTimeout(() => setZipDownloaded(false), 3500);
    } catch (err) {
      console.error('Error generando paquete ZIP:', err);
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const handleParseAndIngest = () => {
    setSuccessNotice(false);
    setParseError(null);
    if (!jsonInput.trim()) {
      setParseError('Por favor pega el texto JSON generado por el comando de PowerShell.');
      return;
    }

    try {
      const parsed = WindowsDetectionService.parsePayload(jsonInput);
      const snapshot = EvoDataCore.normalizeImportedHardwarePayload(parsed);
      if (snapshot.error || !snapshot.canonicalMachine) {
        throw new Error(snapshot.error || 'CAPTURE_FAILED: no se pudo normalizar el inventario.');
      }
      const machine = snapshot.canonicalMachine;
      setPreviewMode('SCRIPT');
      setAgentNotice(null);
      setParsedData({
        CPU: machine.cpu.model,
        Cores: machine.cpu.cores ?? undefined,
        Threads: machine.cpu.threads ?? undefined,
        GPU: machine.gpu.model,
        VRAM_GB: machine.gpu.vramGb ?? undefined,
        RAM_GB: machine.ram.sizeGb ?? undefined,
        RAM_Speed: machine.ram.configuredSpeedMts ?? undefined,
        Provenance: machine.overallProvenance,
      });

      // Pasted JSON is USER_RECORD: never persist as the PHYSICAL active machine.
      const newPassport = saveImportedHardwareRecord(MachineAdapter.toHardwarePassport(machine));
      if (onHardwareDetected) onHardwareDetected(newPassport);

      setSuccessNotice(true);
      setTimeout(() => {
        setSuccessNotice(false);
      }, 4000);
    } catch (err: any) {
      setParseError(err.message || 'Error al procesar el JSON. Verificá que hayas copiado la salida completa.');
    }
  };

  const sources: {
    id: AcquisitionSource;
    index: string;
    title: string;
    shortTitle: string;
    provenance: string;
    detail: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'AGENT', index: '01', title: 'Agente Windows', shortTitle: 'Agente', provenance: 'SYSTEM_REPORTED', detail: 'CIM/WMI · host autenticado', icon: <Radio aria-hidden="true" /> },
    { id: 'BROWSER', index: '02', title: 'Navegador', shortTitle: 'Navegador', provenance: 'BROWSER_REPORTED', detail: 'APIs web · cobertura parcial', icon: <Globe2 aria-hidden="true" /> },
    { id: 'SCRIPT', index: '03', title: 'PowerShell + JSON', shortTitle: 'Script / JSON', provenance: 'USER_RECORD', detail: 'Sin agente · importación local', icon: <FileJson2 aria-hidden="true" /> },
  ];
  const agentStatus = evoData.monitorState.agentStatus;
  const isPaired = agentStatus === 'CONNECTED_PAIRED';
  const agentStatusLabel = isPaired ? 'AGENTE EMPAREJADO'
    : agentStatus === 'CONNECTED_UNPAIRED' ? 'REQUIERE EMPAREJAMIENTO'
    : agentStatus === 'PLATFORM_UNSUPPORTED' ? 'PLATAFORMA NO SOPORTADA'
    : agentStatus === 'ERROR' ? 'ERROR DE CONEXIÓN' : 'AGENTE DESCONECTADO';
  const activeSourceIndex = sources.findIndex(source => source.id === activeSource);
  const activeSourceMeta = sources[activeSourceIndex];
  const isPrimaryBusy = activeSource === 'AGENT' ? isAgentSyncing : activeSource === 'BROWSER' ? isSamplingLive : false;
  const primaryLabel = activeSource === 'AGENT'
    ? (isAgentSyncing ? 'CONSULTANDO AGENTE LOCAL…' : pairingCode.trim() ? 'EMPAREJAR Y DETECTAR' : 'CAPTURAR DESDE AGENTE')
    : activeSource === 'BROWSER'
    ? (isSamplingLive ? 'LEYENDO APIS DEL NAVEGADOR…' : 'DETECTAR DESDE NAVEGADOR (BROWSER_REPORTED)')
    : 'INGESTAR Y SINCRONIZAR CON EL LABORATORIO';
  const lastCapture = evoData.monitorState.lastCaptureUtc;
  const lastCaptureDate = lastCapture ? new Date(lastCapture) : null;
  const lastCaptureLabel = lastCaptureDate && Number.isFinite(lastCaptureDate.getTime())
    ? lastCaptureDate.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    : 'SIN CAPTURA';

  const selectSource = (source: AcquisitionSource) => {
    setActiveSource(source);
    setParseError(null);
  };
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % sources.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + sources.length) % sources.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = sources.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const next = sources[nextIndex].id;
    selectSource(next);
    window.requestAnimationFrame(() => document.getElementById(`autodetect-tab-${next}`)?.focus());
  };
  const submitActiveOperation = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (isPrimaryBusy) return;
    if (activeSource === 'AGENT') void handleAgentDetect();
    else if (activeSource === 'BROWSER') void handleLiveBrowserDetect();
    else handleParseAndIngest();
  };
  const agentStages = [
    { label: 'Servicio local', detail: '127.0.0.1:43921', state: isPaired || agentStatus === 'CONNECTED_UNPAIRED' ? 'ENLACE OK' : 'SIN ENLACE', done: isPaired || agentStatus === 'CONNECTED_UNPAIRED' },
    { label: 'Emparejamiento', detail: 'Código de 6 dígitos', state: isPaired ? 'VINCULADO' : pairingCode.trim() ? 'CÓDIGO LISTO' : 'PENDIENTE', done: isPaired },
    { label: 'Consulta CIM/WMI', detail: 'Inventario read-only', state: isAgentSyncing ? 'LEYENDO…' : previewMode === 'AGENT' && parsedData ? 'CAPTURADO' : 'EN ESPERA', done: previewMode === 'AGENT' && Boolean(parsedData) },
    { label: 'DataCore + Passport', detail: 'Máquina física activa', state: previewMode === 'AGENT' && successNotice ? 'SINCRONIZADO' : 'EN ESPERA', done: previewMode === 'AGENT' && successNotice },
  ];

  return (
    <div className="autodetect-backdrop">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="autodetect-title"
        aria-describedby="autodetect-subtitle"
        tabIndex={-1}
        data-ux-root="autodetect-console"
        className={`autodetect-console ${parsedData ? 'has-preview' : ''}`}
      >
        <header className="autodetect-header">
          <img src={hardwareAsset} alt="" aria-hidden="true" className="autodetect-header-media" />
          <div className="autodetect-header-identity">
            <div className="autodetect-header-mark"><Zap aria-hidden="true" /></div>
            <div>
              <div className="autodetect-eyebrow"><span>EVO DIAGNOSTICS</span><i aria-hidden="true" />ACQUISITION CONSOLE / 01</div>
              <h2 id="autodetect-title">DETECTAR MI PC</h2>
              <p id="autodetect-subtitle">Adquisición de inventario con procedencia explícita · EVO Local Agent + DataCore</p>
            </div>
          </div>
          <div className="autodetect-header-actions">
            <span className={`autodetect-agent-pill ${isPaired ? 'is-connected' : ''}`}><span aria-hidden="true" />{agentStatusLabel}</span>
            <button type="button" onClick={onClose} className="autodetect-icon-button" aria-label="Cerrar Detección de PC" title="Cerrar (Escape)"><X aria-hidden="true" /></button>
          </div>
        </header>

        <div className="autodetect-status-strip" aria-label="Estado operativo">
          <div><span>CORE</span><strong>{evoData.monitorState.coreStatus}</strong></div>
          <div><span>ÚLTIMA CAPTURA</span><strong>{lastCaptureLabel}</strong></div>
          <div className="autodetect-mobile-agent-status"><span>AGENTE</span><strong>{agentStatusLabel}</strong></div>
          <div><span>AGENT HEALTH</span><strong>{evoData.monitorState.agentHealth ? `${evoData.monitorState.agentHealth.platform} · v${evoData.monitorState.agentHealth.version}` : 'NO DISPONIBLE'}</strong></div>
          <div className="is-readonly"><ShieldCheck aria-hidden="true" /><strong>OPERACIÓN READ-ONLY</strong></div>
        </div>

        <div className={`autodetect-body source-${activeSource.toLowerCase()}`}>
          <nav className="autodetect-source-rail" aria-label="Fuentes de adquisición">
            <div className="autodetect-rail-label"><span>FUENTE DE DATOS</span><small>3 MÉTODOS</small></div>
            <div className="autodetect-source-tabs" role="tablist" aria-label="Elegir método de detección">
              {sources.map((source, index) => {
                const selected = activeSource === source.id;
                return (
                  <button
                    key={source.id}
                    id={`autodetect-tab-${source.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls="autodetect-operation-panel"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectSource(source.id)}
                    onKeyDown={event => handleTabKeyDown(event, index)}
                    className={`autodetect-source-tab ${selected ? 'is-active' : ''}`}
                  >
                    <span className="autodetect-source-index">{source.index}</span>
                    <span className="autodetect-source-icon">{source.icon}</span>
                    <span className="autodetect-source-copy"><strong>{source.title}</strong><small>{source.detail}</small><em>{source.provenance}</em></span>
                    <ArrowRight className="autodetect-source-arrow" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
            <div className="autodetect-rail-assurance">
              <ShieldCheck aria-hidden="true" />
              <div><strong>PRINCIPIO DE NO INVENCIÓN</strong><p>Los campos ausentes permanecen <code>UNKNOWN</code>. Ninguna fuente se presenta como otra.</p></div>
            </div>
            <details className="autodetect-context-help">
              <summary><HelpCircle aria-hidden="true" /><span>¿Qué fuente conviene?</span><ChevronDown aria-hidden="true" /></summary>
              <div>
                <p><strong>Agente:</strong> inventario Windows más completo y máquina física activa.</p>
                <p><strong>Navegador:</strong> diagnóstico web inmediato; no reemplaza el inventario.</p>
                <p><strong>Script:</strong> alternativa CIM/WMI sin servicio local; guarda un USER_RECORD importado.</p>
              </div>
            </details>
          </nav>

          <main
            id="autodetect-operation-panel"
            role="tabpanel"
            aria-labelledby={`autodetect-tab-${activeSource}`}
            className="autodetect-workspace"
          >
            <form id="evo-autodetect-form" onSubmit={submitActiveOperation}>
              <div className="autodetect-operation-heading">
                <span className="autodetect-operation-number" aria-hidden="true">{activeSourceMeta.index}</span>
                <div>
                  <span className="autodetect-operation-kicker">OPERACIÓN / {activeSourceMeta.provenance}</span>
                  <h3>{activeSource === 'AGENT' ? 'Captura autenticada del host' : activeSource === 'BROWSER' ? 'Muestreo de capacidades web' : 'Adquisición CIM/WMI sin servicio local'}</h3>
                  <p>{activeSource === 'AGENT'
                    ? 'Consultá el inventario que Windows reporta mediante EVO Local Agent y vinculalo con DataCore.'
                    : activeSource === 'BROWSER'
                    ? 'Relevá sólo lo que este navegador expone. Es una vista parcial y no cambia tu máquina activa.'
                    : 'Ejecutá la consulta nativa en tu Windows, pegá la respuesta y normalizala como registro importado.'}</p>
                </div>
              </div>

              {parseError && <div className="autodetect-alert is-error" role="alert"><AlertTriangle aria-hidden="true" /><div><strong>LA OPERACIÓN NO SE COMPLETÓ</strong><p>{parseError}</p></div></div>}

              {activeSource === 'AGENT' && (
                <div className="autodetect-agent-operation">
                  <ol className="autodetect-connection-flow" aria-label="Estado del pipeline de adquisición">
                    {agentStages.map((stage, index) => (
                      <li key={stage.label} className={stage.done ? 'is-done' : ''}>
                        <span className="autodetect-flow-node">{stage.done ? <Check aria-hidden="true" /> : String(index + 1).padStart(2, '0')}</span>
                        <div><strong>{stage.label}</strong><small>{stage.detail}</small><em>{stage.state}</em></div>
                      </li>
                    ))}
                  </ol>

                  <section className="autodetect-pairing-panel" aria-labelledby="autodetect-pairing-title">
                    <div className="autodetect-panel-title"><Usb aria-hidden="true" /><div><h4 id="autodetect-pairing-title">Emparejamiento de sesión</h4><p>Opcional si el agente ya está vinculado en este navegador.</p></div><span>{isPaired ? 'PAIRED' : 'LOCAL ONLY'}</span></div>
                    <label htmlFor="autodetect-pairing-code">Código de 6 dígitos que muestra EVO Local Agent</label>
                    <div className="autodetect-pairing-input-wrap">
                      <input
                        id="autodetect-pairing-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={12}
                        value={pairingCode}
                        onChange={event => setPairingCode(event.target.value)}
                        placeholder="Ej. 483920"
                        aria-describedby="autodetect-pairing-help"
                      />
                      <span>{pairingCode.trim().length}/6</span>
                    </div>
                    <p id="autodetect-pairing-help" className="autodetect-field-help">El código se envía únicamente al servicio local de tu PC para emparejar esta sesión.</p>
                  </section>

                  <div className="autodetect-agent-scope">
                    <div><Cpu aria-hidden="true" /><span>CPU + núcleos físicos</span></div>
                    <div><HardDrive aria-hidden="true" /><span>RAM + SPD + discos</span></div>
                    <div><MonitorCog aria-hidden="true" /><span>GPU + VRAM + display</span></div>
                    <div><Terminal aria-hidden="true" /><span>Motherboard + BIOS + NT</span></div>
                  </div>
                  <details className="autodetect-inline-help">
                    <summary><Info aria-hidden="true" />¿Dónde obtengo el código y qué modifica esta captura?<ChevronDown aria-hidden="true" /></summary>
                    <p>Ejecutá <code>START-EVO-AGENT.cmd</code> en Windows y copiá el código visible en su ventana. La captura lee CIM/WMI; al completarse actualiza la máquina activa y el Passport físico. No aplica tweaks ni cambia la configuración del sistema.</p>
                  </details>
                </div>
              )}

              {activeSource === 'BROWSER' && (
                <div className="autodetect-browser-operation">
                  <div className="autodetect-web-notice"><Globe2 aria-hidden="true" /><div><strong>Lectura inmediata, alcance deliberadamente limitado</strong><p>Los permisos y la privacidad del navegador determinan qué campos pueden conocerse. Lo no expuesto queda <code>UNKNOWN</code>.</p></div><span>NO PERSISTE</span></div>
                  <section className="autodetect-capability-matrix" aria-label="Capacidades consultables desde el navegador">
                    <div className="autodetect-matrix-head"><span>CAPACIDAD / API</span><span>ALCANCE DECLARADO</span></div>
                    <div><span><strong>GPU / renderer</strong><code>WebGL_debug_renderer_info</code></span><em>SI EL NAVEGADOR LO EXPONE</em></div>
                    <div><span><strong>Hilos lógicos</strong><code>navigator.hardwareConcurrency</code></span><em>CONTEO LÓGICO, NO NÚCLEOS FÍSICOS</em></div>
                    <div><span><strong>Memoria aproximada</strong><code>navigator.deviceMemory</code></span><em>REDONDEADA · TOPE WEB 8 GB</em></div>
                    <div><span><strong>Pantalla y cadencia</strong><code>screen + requestAnimationFrame</code></span><em>RESOLUCIÓN + rAF ESTIMADO</em></div>
                    <div className="is-unavailable"><span><strong>CPU física · motherboard · SPD</strong><code>Sin API web estándar</code></span><em>UNKNOWN</em></div>
                  </section>
                  <div className="autodetect-browser-ready">
                    <div className="autodetect-scan-symbol" aria-hidden="true"><Globe2 /><span /></div>
                    <div><strong>{isSamplingLive ? 'Muestreando APIs del navegador…' : parsedData && previewMode === 'BROWSER' ? 'Muestreo web disponible en el inspector' : 'Listo para una lectura parcial'}</strong><p>{parsedData && previewMode === 'BROWSER' ? 'Podés repetir la lectura o continuar con Agente / PowerShell para mayor cobertura.' : 'La operación no escribe Passport ni desplaza un inventario físico previo.'}</p></div>
                  </div>
                </div>
              )}

              {activeSource === 'SCRIPT' && (
                <div className="autodetect-script-operation">
                  <div className="autodetect-zero-admin"><ShieldCheck aria-hidden="true" /><div><strong>CERO HUELLA · ZERO-ADMIN · ZERO-INSTALL</strong><p>Consultas nativas CIM/WMI de sólo lectura. No modifica el Registro ni instala ejecutables de terceros.</p></div></div>

                  <section className="autodetect-script-step" aria-labelledby="autodetect-step-copy">
                    <div className="autodetect-step-title"><span>01</span><div><h4 id="autodetect-step-copy">Obtené la respuesta en Windows</h4><p>Abrí Terminal o PowerShell con <kbd>Win</kbd> + <kbd>X</kbd>, pegá el comando y presioná <kbd>Enter</kbd>.</p></div></div>
                    <div className="autodetect-command-box">
                      <div className="autodetect-command-preview"><Terminal aria-hidden="true" /><code>{powershellCommand.slice(0, 138)}…</code></div>
                      <button type="button" onClick={handleCopy} className={`autodetect-copy-button ${copied ? 'is-copied' : ''}`}>{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}<span>{copied ? '¡COPIADO!' : 'COPIAR COMANDO'}</span></button>
                      <details className="autodetect-full-command"><summary>Inspeccionar comando completo<ChevronDown aria-hidden="true" /></summary><pre tabIndex={0}>{powershellCommand}</pre></details>
                    </div>
                    <div className="autodetect-zip-option">
                      <img src={pcbAsset} alt="Detalle editorial de pistas y componentes de una placa de circuito" />
                      <div><strong><FileArchive aria-hidden="true" />PAQUETE .CMD CON AUTO-COPIADO</strong><p>Descargá el ZIP, extraé el archivo y ejecutalo. La telemetría se copiará al portapapeles.</p></div>
                      <button
                        type="button"
                        onClick={() => { if (isFreeUser) { openUpgradeModal('Descarga de Paquetes y Scripts de Telemetría Nativa (.ZIP)'); return; } void handleDownloadZip(); }}
                        disabled={isDownloadingZip}
                        className={isFreeUser ? 'is-locked' : zipDownloaded ? 'is-done' : ''}
                        title={isFreeUser ? 'Requiere Plan Complete para descargar scripts empaquetados' : 'Descargar EVO_Telemetria_Script.zip para ejecutar directamente'}
                      >
                        {isDownloadingZip ? <><Loader2 className="animate-spin" aria-hidden="true" /><span>EMPAQUETANDO…</span></>
                          : isFreeUser ? <><Lock aria-hidden="true" /><span>DESCARGAR .ZIP · PLAN</span></>
                          : zipDownloaded ? <><Check aria-hidden="true" /><span>¡ZIP DESCARGADO!</span></>
                          : <><Download aria-hidden="true" /><span>DESCARGAR .ZIP</span></>}
                      </button>
                    </div>
                  </section>

                  <section className="autodetect-script-step is-ingest" aria-labelledby="autodetect-step-json">
                    <div className="autodetect-step-title"><span>02</span><div><h4 id="autodetect-step-json">Pegá y normalizá el JSON</h4><p>Se valida el protocolo y se guarda como <code>USER_RECORD</code>; nunca como host físico autenticado.</p></div><small>{jsonInput.length} CARACTERES</small></div>
                    <label htmlFor="autodetect-json-input" className="sr-only">Respuesta JSON generada por PowerShell</label>
                    <textarea
                      id="autodetect-json-input"
                      value={jsonInput}
                      onChange={event => setJsonInput(event.target.value)}
                      onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); handleParseAndIngest(); } }}
                      placeholder='{"Protocol":"EVO_WINDOWS_TELEMETRY_V2","CPU":{"Model":"…","Cores":8,"LogicalProcessors":16}}'
                      rows={5}
                      spellCheck={false}
                    />
                    <div className="autodetect-json-hint"><span>Formato esperado: <code>EVO_WINDOWS_TELEMETRY_V2</code></span><span><kbd>Ctrl</kbd> + <kbd>Enter</kbd> para ingestar</span></div>
                  </section>
                </div>
              )}
            </form>
          </main>

          <EvoAutoDetectPreview
            data={parsedData}
            mode={previewMode}
            notice={agentNotice}
            success={successNotice}
            recentEvents={evoData.monitorState.recentEvents}
            physicalRecord={storedRecords.physical}
            importedRecord={storedRecords.imported}
          />
        </div>

        <footer className="autodetect-footer">
          <div className="autodetect-footer-provenance"><span className={`is-${activeSource.toLowerCase()}`} aria-hidden="true" /><div><strong>DESTINO / {activeSourceMeta.provenance}</strong><small>{activeSource === 'AGENT' ? 'Máquina activa + Passport físico' : activeSource === 'BROWSER' ? 'Sólo preview de sesión · sin escritura' : 'Registro importado · no desplaza PHYSICAL_AGENT'}</small></div></div>
          <button type="button" onClick={onClose} className="autodetect-close-button">CERRAR</button>
          <button type="submit" form="evo-autodetect-form" disabled={isPrimaryBusy} className={`autodetect-primary-action is-${activeSource.toLowerCase()}`}>
            {isPrimaryBusy ? <Loader2 className="animate-spin" aria-hidden="true" /> : activeSource === 'SCRIPT' ? <Sparkles aria-hidden="true" /> : activeSource === 'BROWSER' ? <Globe2 aria-hidden="true" /> : <Activity aria-hidden="true" />}
            <span>{primaryLabel}</span><ArrowRight aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>
  );
};
