import React, { useState } from 'react';
import JSZip from 'jszip';
import {
  Zap,
  Terminal,
  Copy,
  Check,
  Cpu,
  Tv,
  HardDrive,
  Activity,
  CheckCircle2,
  AlertTriangle,
  X,
  ArrowRight,
  Sparkles,
  Info,
  ShieldCheck,
  Download,
  FileArchive,
  Loader2,
} from 'lucide-react';
import { UserHardwarePassport } from '../../types';
import { HardwareSensorService } from '../evoLabCore/services/hardwareSensorService';
import { WindowsDetectionService } from '../evoLabCore/services/windowsDetectionService';
import { MachineAdapter } from '../evoLabCore/services/machineAdapter';
import { EvoDataCore, useEvoData } from '../../evoDataCore';
import { useEvoAccess } from '../../auth/EvoAccessContext';
import { Lock } from 'lucide-react';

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
  const [parsedData, setParsedData] = useState<{
    CPU?: string;
    Cores?: number;
    Threads?: number;
    GPU?: string;
    VRAM_GB?: number;
    RAM_GB?: number;
    RAM_Speed?: number;
    RAM_Spd_Speed?: number;
    Provenance?: string;
  } | null>(null);
  const [successNotice, setSuccessNotice] = useState(false);
  const [previewMode, setPreviewMode] = useState<'AGENT' | 'BROWSER' | 'SCRIPT' | null>(null);
  const [isSamplingLive, setIsSamplingLive] = useState(false);

  const handleAgentDetect = async () => {
    setIsAgentSyncing(true);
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

      setPreviewMode('AGENT');
      const machine = hwSnap.canonicalMachine;
      const newPassport = MachineAdapter.toHardwarePassport(machine);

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
      localStorage.setItem('evo_c01_specs', JSON.stringify(newPassport));
      window.dispatchEvent(new Event('evo_hardware_updated'));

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
    setParseError(null);
    if (!jsonInput.trim()) {
      setParseError('Por favor pega el texto JSON generado por el comando de PowerShell.');
      return;
    }

    try {
      setPreviewMode('SCRIPT');
      const parsed = WindowsDetectionService.parsePayload(jsonInput);
      const snapshot = EvoDataCore.ingestHardwarePayload(parsed);
      if (snapshot.error || !snapshot.canonicalMachine) {
        throw new Error(snapshot.error || 'CAPTURE_FAILED: no se pudo normalizar el inventario.');
      }
      const machine = snapshot.canonicalMachine;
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

      const newPassport = MachineAdapter.toHardwarePassport(machine);
      MachineAdapter.saveActiveMachine(machine);
      try {
        localStorage.setItem('evo_c01_specs', JSON.stringify(newPassport));
      } catch (err) {
        console.error(err);
      }

      if (onHardwareDetected) {
        onHardwareDetected(newPassport);
      }

      setSuccessNotice(true);
      setTimeout(() => {
        setSuccessNotice(false);
      }, 4000);
    } catch (err: any) {
      setParseError(err.message || 'Error al procesar el JSON. Verificá que hayas copiado la salida completa.');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div
        className="w-full max-w-3xl rounded-2xl border border-white/10 shadow-2xl overflow-hidden font-mono-tech relative flex flex-col max-h-[92vh]"
        style={{
          background: 'rgba(14, 18, 25, 0.94)',
          backdropFilter: 'blur(20px)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 40px rgba(245, 158, 11, 0.15)',
        }}
      >
        {/* Top Header Bar */}
        <div className="p-4 sm:p-5 border-b border-zinc-800/80 bg-[#080a0d]/90 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/40 flex items-center justify-center text-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.25)]">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  TELEMETRÍA NATIVA EN 1 CLIC
                </span>
                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  CIM/WMI READ-ONLY
                </span>
              </div>
              <h2 className="font-display font-black text-lg sm:text-xl text-white tracking-tight uppercase">
                DETECTAR MI PC // EVO LOCAL AGENT + EVO DATA CORE
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-xs text-zinc-300">
          {/* OPTION 0: EVO LOCAL AGENT LIVE SYNC */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-[#0e1219] border border-purple-500/40 shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <span className="text-[10px] font-bold text-purple-300 uppercase tracking-wider block">
                  OPCIÓN PRO // EVO LOCAL AGENT (127.0.0.1:43921)
                </span>
                <h3 className="font-display font-black text-sm sm:text-base text-white uppercase">
                  SINCRONIZAR CON AGENTE LOCAL WINDOWS (WMI + TELEMETRÍA)
                </h3>
              </div>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                evoData.monitorState.agentStatus === 'CONNECTED_PAIRED'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-700'
              }`}>
                {evoData.monitorState.agentStatus === 'CONNECTED_PAIRED' ? 'AGENTE CONECTADO' : 'AGENTE DESCONECTADO'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-300 font-sans-editorial leading-relaxed">
              Lee inventario WMI/CIM real (CPU, núcleos físicos, placa madre, velocidad RAM, VRAM, discos y SO) con procedencia <code className="text-purple-300 font-mono">SYSTEM_REPORTED</code>. Si aún no emparejaste la sesión, ingresá el código de 6 dígitos que muestra el agente.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={pairingCode}
                onChange={(e) => setPairingCode(e.target.value)}
                placeholder="Código de emparejamiento (opcional si ya conectaste)"
                className="flex-1 px-3 py-2 rounded-xl bg-[#080a0d] border border-zinc-800 focus:border-purple-400 text-xs text-white placeholder-zinc-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAgentDetect}
                disabled={isAgentSyncing}
                className="px-4 py-2 rounded-xl bg-purple-500 hover:bg-purple-400 text-black font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isAgentSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
                <span>{pairingCode.trim() ? 'EMPAREJAR Y DETECTAR' : 'CAPTURAR DESDE AGENTE'}</span>
              </button>
            </div>
            {agentNotice && (
              <div className={`text-[11px] font-mono ${previewMode === 'BROWSER' ? 'text-amber-300' : 'text-emerald-300'}`}>{agentNotice}</div>
            )}
          </div>

          {/* OPTION 1: INSTANT LIVE BROWSER SILICON SENSOR (LIMITADO) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-cyan-950/30 to-[#0e1219] border border-emerald-500/50 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <Zap className="w-4 h-4 fill-current" />
                </div>
                <div>
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                    OPCIÓN INMEDIATA // NAVEGADOR (BROWSER_REPORTED)
                  </span>
                  <h3 className="font-display font-black text-sm sm:text-base text-white uppercase">
                    DETECTAR LO EXPUESTO POR ESTE NAVEGADOR
                  </h3>
                </div>
              </div>

              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                DATOS PARCIALES WEB
              </span>
            </div>

            <p className="text-[11px] text-zinc-300 font-sans-editorial leading-relaxed">
              Lee GPU via WebGL (<code className="text-emerald-300 font-mono">WEBGL_debug_renderer_info</code>), hilos lógicos (<code className="text-emerald-300 font-mono">hardwareConcurrency</code>), <code className="text-emerald-300 font-mono">deviceMemory</code> (tope del navegador 8 GB) y pantalla. Los campos no expuestos por el navegador quedan marcados como <code className="text-amber-300 font-mono">UNKNOWN</code>.
            </p>

            <button
              type="button"
              onClick={handleLiveBrowserDetect}
              disabled={isSamplingLive}
              className="w-full py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(16,185,129,0.3)] disabled:opacity-50"
            >
              {isSamplingLive ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>LEYENDO APIS DEL NAVEGADOR...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-current" />
                  <span>DETECTAR DESDE NAVEGADOR (BROWSER_REPORTED)</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-zinc-800" />
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
              O SI QUERÉS TELEMETRÍA PROFUNDA WMI/POWERSHELL (PLACAS BASE Y SPD)
            </span>
            <div className="h-px flex-1 bg-zinc-800" />
          </div>

          {/* Aerospace Security Assurance Banner */}
          <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5 font-sans-editorial">
              <div className="font-mono-tech font-bold text-emerald-400 text-xs uppercase tracking-wide">
                Protocolo Seguro de Cero Huella (Zero-Admin, Zero-Install)
              </div>
              <p className="text-zinc-300 text-[11px] leading-relaxed">
                Este comando utiliza únicamente consultas nativas de Windows WMI/CIM de solo lectura.
                No modifica el Registro, no descarga ejecutables de terceros y no requiere privilegios de Administrador.
              </p>
            </div>
          </div>

          {/* STEP 1: Copy Command */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center gap-2 text-xs uppercase">
                <span className="w-5 h-5 rounded-full bg-amber-400 text-black font-black flex items-center justify-center text-[10px]">
                  1
                </span>
                <span>COPIÁ ESTE COMANDO NATIVO DE POWERSHELL</span>
              </span>
              <span className="text-[10px] text-zinc-500">Un clic copia la línea completa</span>
            </div>

            <div className="relative rounded-xl bg-[#080a0d] border border-zinc-800 p-3.5 font-mono text-[11px] text-amber-200/90 overflow-x-auto">
              <pre className="whitespace-pre-wrap break-all pr-24 font-mono leading-relaxed">
                {powershellCommand}
              </pre>
              <button
                type="button"
                onClick={handleCopy}
                className={`absolute top-2.5 right-2.5 px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-md ${
                  copied
                    ? 'bg-emerald-500 text-black border border-emerald-400'
                    : 'bg-amber-400 hover:bg-amber-300 text-black border border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>¡COPIADO!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>COPIAR</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-[11px] text-zinc-400 font-sans-editorial">
              Abrí PowerShell en tu PC (presioná <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-zinc-700">Win</kbd> + <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-zinc-700">X</kbd> y elegí <em>Terminal</em> o <em>PowerShell</em>), pegá el comando y dale <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-zinc-700">Enter</kbd>.
            </p>

            {/* Alternativa: Descarga directa en ZIP empaquetado (Sin falsos positivos del navegador) */}
            <div className="p-3.5 rounded-xl bg-[#0a0d14] border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-inner">
              <div className="space-y-0.5 font-sans-editorial">
                <div className="font-mono-tech font-bold text-xs text-amber-300 uppercase flex items-center gap-2">
                  <FileArchive className="w-4 h-4 text-amber-400" />
                  <span>¿PREFERÍS EJECUTARLO EN 1 CLIC? (AUTO-COPIADO)</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Descargá el .zip, extraé el archivo y ejecutalo. Tu telemetría se copiará sola al portapapeles de forma segura (Zero-Install).
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (isFreeUser) {
                    openUpgradeModal('Descarga de Paquetes y Scripts de Telemetría Nativa (.ZIP)');
                    return;
                  }
                  handleDownloadZip();
                }}
                disabled={isDownloadingZip}
                className={`px-4 py-2.5 rounded-xl font-mono-tech font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 shadow-md ${
                  isFreeUser
                    ? 'bg-amber-400/20 text-amber-300 hover:bg-amber-400/30 border border-amber-400/50'
                    : zipDownloaded
                    ? 'bg-emerald-500 text-black border border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                    : 'bg-amber-400/15 hover:bg-amber-400 text-amber-300 hover:text-black border border-amber-400/40 hover:border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.15)]'
                }`}
                title={isFreeUser ? 'Requiere Plan Complete para descargar scripts empaquetados' : 'Descargar EVO_Telemetria_Script.zip para ejecutar directamente'}
              >
                {isDownloadingZip ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>EMPAQUETANDO...</span>
                  </>
                ) : isFreeUser ? (
                  <>
                    <Lock className="w-4 h-4 text-amber-400" />
                    <span>DESCARGAR .ZIP (REQUIERE PLAN)</span>
                  </>
                ) : zipDownloaded ? (
                  <>
                    <Check className="w-4 h-4 text-black stroke-[3]" />
                    <span>¡ZIP DESCARGADO!</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>DESCARGAR SCRIPT (.ZIP)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* STEP 2: Paste JSON */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center gap-2 text-xs uppercase">
                <span className="w-5 h-5 rounded-full bg-cyan-400 text-black font-black flex items-center justify-center text-[10px]">
                  2
                </span>
                <span>PEGÁ ACÁ LA RESPUESTA JSON OBTENIDA</span>
              </span>
              <span className="text-[10px] text-zinc-500">Formato: {"{ \"CPU\": ... }"}</span>
            </div>

            <div className="relative">
              <textarea
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='Ejemplo: {"CPU":"AMD Ryzen 7 7800X3D","Cores":8,"Threads":16,"GPU":"NVIDIA GeForce RTX 4080","VRAM_GB":16,"RAM_GB":32,"RAM_Speed":6000}'
                rows={3}
                className="w-full rounded-xl bg-[#080a0d] border border-zinc-800 focus:border-cyan-400 p-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-cyan-400/50 transition-all resize-none"
              />
            </div>

            {parseError && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {successNotice && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/50 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  <strong>¡Hardware Sincronizado Exitosamente!</strong> EVO Data Core distribuyó los campos reportados por tu PC. Los datos no expuestos permanecen UNKNOWN; no se completaron con supuestos.
                </span>
              </div>
            )}
          </div>

          {/* Parsed Live Cards Preview */}
          {parsedData && (
            <div className="p-4 rounded-xl bg-[#080a0d] border border-zinc-800 space-y-3 animate-in fade-in duration-300">
              <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
                <span className="text-[11px] font-bold text-amber-400 uppercase flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  {previewMode === 'BROWSER' ? 'DIAGNÓSTICO PARCIAL DEL NAVEGADOR:' : 'MÁQUINA DETECTADA DESDE FUENTE LOCAL:'}
                </span>
                <span className={`text-[10px] font-bold ${previewMode === 'BROWSER' ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {previewMode === 'BROWSER' ? 'NO REEMPLAZA AL AGENTE' : 'SYSTEM_REPORTED'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono-tech">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="flex items-center gap-1.5 text-zinc-500 text-[10px] uppercase">
                    <Cpu className="w-3 h-3 text-amber-400" />
                    <span>PROCESADOR</span>
                  </div>
                  <div className="font-bold text-white text-xs truncate mt-0.5" title={parsedData.CPU}>
                    {parsedData.CPU || 'N/A'}
                  </div>
                  <div className="text-[10px] text-amber-400 mt-0.5">
                    {parsedData.Cores ? `${parsedData.Cores}c / ${parsedData.Threads || parsedData.Cores}t` : parsedData.Threads ? `Físicos: UNKNOWN / ${parsedData.Threads}t` : 'Cores/Threads: UNKNOWN'}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="flex items-center gap-1.5 text-zinc-500 text-[10px] uppercase">
                    <Tv className="w-3 h-3 text-cyan-400" />
                    <span>GRÁFICA (GPU)</span>
                  </div>
                  <div className="font-bold text-white text-xs truncate mt-0.5" title={parsedData.GPU}>
                    {parsedData.GPU || 'UNKNOWN'}
                  </div>
                  <div className="text-[10px] text-cyan-400 mt-0.5">
                    {parsedData.VRAM_GB ? `${parsedData.VRAM_GB} GB VRAM` : 'VRAM: UNKNOWN'}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="flex items-center gap-1.5 text-zinc-500 text-[10px] uppercase">
                    <HardDrive className="w-3 h-3 text-emerald-400" />
                    <span>MEMORIA RAM</span>
                  </div>
                  <div className="font-bold text-white text-xs truncate mt-0.5">
                    {parsedData.RAM_GB ? `${parsedData.RAM_GB} GB Total` : 'UNKNOWN'}
                  </div>
                  <div className="text-[10px] text-emerald-400 mt-0.5">
                    {parsedData.RAM_Speed ? `${parsedData.RAM_Speed} MT/s` : 'Frecuencia: UNKNOWN'}
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-zinc-800/80 bg-[#080a0d]/90 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-zinc-800 hover:border-zinc-700 bg-zinc-900/60 text-zinc-400 hover:text-white font-mono-tech text-xs transition-colors cursor-pointer"
          >
            CERRAR
          </button>

          <button
            type="button"
            onClick={handleParseAndIngest}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-display font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(251,191,36,0.35)]"
          >
            <Sparkles className="w-4 h-4" />
            <span>INGESTAR Y SINCRONIZAR CON EL LABORATORIO</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
