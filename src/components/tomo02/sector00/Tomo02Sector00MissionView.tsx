import React, { useEffect, useRef, useState } from 'react';
import {
  Terminal, Fingerprint, Cpu, Layers, HardDrive, User, ShieldCheck, Clock,
  Sparkles, Check, FileText, AlertTriangle,
} from 'lucide-react';
import type { Sector00Passport, ProvenanceType } from '../../../data/tomo02Sector00Data';
import { saveSector00MissionToPassportV2 } from '../../../services/passportCompatibility';

interface Tomo02Sector00MissionViewProps {
  initialPassport: Sector00Passport;
  onSavePassport: (updatedPassport: Sector00Passport) => void;
  onBack: () => void;
}

type MissionFieldKey = 'edition' | 'version' | 'build' | 'architecture' | 'accountType' | 'privilege' | 'systemDrive' | 'windowsPath' | 'userProfile';
const MISSION_KEYS: MissionFieldKey[] = ['edition', 'version', 'build', 'architecture', 'systemDrive', 'windowsPath', 'userProfile', 'accountType', 'privilege'];
const formProjection = (passport: Sector00Passport) => Object.fromEntries(MISSION_KEYS.map(key => [key, passport[key].value])) as Record<MissionFieldKey, string>;
const editableProvenance = (passport: Sector00Passport): Record<MissionFieldKey, ProvenanceType> => Object.fromEntries(MISSION_KEYS.map(key => [
  key, passport[key].provenance === 'SIMULATED' ? 'SIMULATED' : passport[key].provenance === 'SYSTEM_REPORTED' ? 'SYSTEM_REPORTED' : 'USER_DECLARED',
])) as Record<MissionFieldKey, ProvenanceType>;

export const Tomo02Sector00MissionView: React.FC<Tomo02Sector00MissionViewProps> = ({ initialPassport, onSavePassport, onBack }) => {
  const [formData, setFormData] = useState<Record<MissionFieldKey, string>>(() => formProjection(initialPassport));
  const [provenanceMap, setProvenanceMap] = useState<Record<MissionFieldKey, ProvenanceType>>(() => editableProvenance(initialPassport));
  const [showCaptureGuide, setShowCaptureGuide] = useState(false);
  const [formError, setFormError] = useState('');
  const [authorityNotice, setAuthorityNotice] = useState<string[]>([]);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const previousInitial = useRef(initialPassport);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Refresh only untouched fields when Academy/C01 updates V2 while this mission is open.
  useEffect(() => {
    const previous = previousInitial.current;
    setFormData(current => Object.fromEntries(MISSION_KEYS.map(key => [
      key, current[key] === previous[key].value ? initialPassport[key].value : current[key],
    ])) as Record<MissionFieldKey, string>);
    setProvenanceMap(current => {
      const nextProjection = editableProvenance(initialPassport);
      const previousProjection = editableProvenance(previous);
      return Object.fromEntries(MISSION_KEYS.map(key => [
        key, current[key] === previousProjection[key] ? nextProjection[key] : current[key],
      ])) as Record<MissionFieldKey, ProvenanceType>;
    });
    previousInitial.current = initialPassport;
  }, [initialPassport]);

  useEffect(() => () => { if (exitTimer.current) clearTimeout(exitTimer.current); }, []);

  const handleSave = () => {
    if (MISSION_KEYS.some(key => !formData[key].trim())) {
      setFormError('Completá los nueve datos de forma manual; no se generará información ficticia.');
      return;
    }
    setFormError('');
    const nowUtc = new Date().toISOString();
    const edited: Sector00Passport = {
      ...initialPassport,
      baseline: initialPassport.baseline,
      statusTag: 'NO DISPONIBLE',
    };
    for (const key of MISSION_KEYS) {
      const value = formData[key].trim();
      const provenance = provenanceMap[key] === 'SIMULATED' ? 'SIMULATED' : provenanceMap[key] === 'SYSTEM_REPORTED' ? 'SYSTEM_REPORTED' : 'USER_DECLARED';
      if (value === initialPassport[key].value && provenance === initialPassport[key].provenance) {
        edited[key] = initialPassport[key];
        continue;
      }
      edited[key] = {
        ...initialPassport[key], value, provenance,
        source: provenance === 'SYSTEM_REPORTED' ? initialPassport[key].source : provenance === 'SIMULATED' ? 'Práctica SIMULATED · no es inventario V2' : 'Entrada manual · sin lectura WMI/CIM',
        confidence: provenance === 'SYSTEM_REPORTED' ? initialPassport[key].confidence : 'DECLARED_ONLY',
        timestamp: provenance === 'SYSTEM_REPORTED' ? initialPassport[key].timestamp : nowUtc,
      };
    }
    const result = saveSector00MissionToPassportV2(initialPassport, edited);
    onSavePassport(result.passport);
    setAuthorityNotice(result.retainedByAuthority);
    setSavedSuccess(true);
    if (!result.retainedByAuthority.length) exitTimer.current = setTimeout(onBack, 1500);
  };

  const fieldsConfig: Array<{ key: MissionFieldKey; label: string; placeholder: string; icon: typeof Layers; helper: string }> = [
    { key: 'edition', label: '1. EDICIÓN DE WINDOWS', placeholder: 'Ej: Windows 11 Pro / Home', icon: Layers, helper: 'Win+R → winver (Línea 2)' },
    { key: 'version', label: '2. VERSIÓN DEL SISTEMA', placeholder: 'Ej: 24H2 / 23H2', icon: Clock, helper: 'Win+R → winver (Línea 3)' },
    { key: 'build', label: '3. COMPILACIÓN DEL SO (BUILD)', placeholder: 'Ej: 26100.2033', icon: Fingerprint, helper: 'Win+R → winver (Número entre paréntesis)' },
    { key: 'architecture', label: '4. ARQUITECTURA DEL SISTEMA', placeholder: 'Ej: x64-based PC / ARM64', icon: Cpu, helper: 'Win+R → msinfo32 (Tipo de sistema)' },
    { key: 'systemDrive', label: '5. UNIDAD DEL SISTEMA', placeholder: 'Ej: C:', icon: HardDrive, helper: 'CMD: echo %SYSTEMDRIVE%' },
    { key: 'windowsPath', label: '6. RUTA DE WINDOWS (%WINDIR%)', placeholder: 'Ej: C:\\Windows', icon: FileText, helper: 'CMD: echo %WINDIR%' },
    { key: 'userProfile', label: '7. RUTA DE PERFIL (%USERPROFILE%)', placeholder: 'Ej: C:\\Users\\Lucas', icon: User, helper: 'CMD: echo %USERPROFILE%' },
    { key: 'accountType', label: '8. TIPO DE CUENTA', placeholder: 'Ej: Cuenta Local / Cuenta Microsoft', icon: User, helper: 'Configuración > Cuentas' },
    { key: 'privilege', label: '9. CONTEXTO DE PRIVILEGIO', placeholder: 'Ej: Administrador (Split Token)', icon: ShieldCheck, helper: 'CMD: whoami /priv' },
  ];
  const inheritedCount = (['edition', 'version', 'build', 'architecture'] as MissionFieldKey[]).filter(key => initialPassport[key].provenance === 'SYSTEM_REPORTED').length;

  return (
    <div className="max-w-4xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-fadeIn">
      <div className="p-6 rounded-2xl bg-[#090c12] border border-cyan-500/30 shadow-xl space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono-tech text-cyan-400 font-bold uppercase tracking-widest">
            <Fingerprint className="w-4 h-4" /> MISIÓN OFICIAL DE SECTOR 00
          </div>
          <span className="px-2 py-0.5 rounded bg-yellow-500/10 border border-yellow-500/30 text-[10px] font-mono-tech text-yellow-300 font-bold">PASAPORTE 001</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-display font-black text-white uppercase tracking-tight">IDENTIFICÁ WINDOWS CON EVIDENCIA</h1>
        <p className="text-xs sm:text-sm text-zinc-300 font-sans-editorial leading-relaxed">
          Completá los 9 campos canónicos de identidad técnica. Edición, versión, build y arquitectura se sincronizan con Pasaporte V2 sin rebajar evidencia del agente; cuenta, privilegios y rutas permanecen en este registro local.
        </p>
        {inheritedCount > 0 && (
          <p className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3 text-xs text-cyan-100" data-testid="sector00-mission-v2-handoff">
            {inheritedCount}/4 campos Windows provienen de Pasaporte V2 como <strong>SYSTEM_REPORTED</strong>. Si los editás, tu texto se registrará como declaración y discrepancia, no como telemetría.
          </p>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
          <button type="button" onClick={() => setShowCaptureGuide(true)} className="px-4 py-2 rounded-xl bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-xs font-mono-tech text-cyan-300 font-bold flex items-center justify-center gap-2 transition-colors">
            <Terminal className="w-4 h-4 text-cyan-400" /><span>GUÍA PARA OBTENER DATOS REALES</span>
          </button>
          {showCaptureGuide && <p className="text-xs text-amber-300">El navegador no consulta WMI ni Winver. Transcribí winver, msinfo32 y whoami /priv: quedarán como declaración manual, no como telemetría verificada.</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {fieldsConfig.map(({ key, label, placeholder, icon: Icon, helper }) => {
          const prov = provenanceMap[key];
          const inputId = `sector00-mission-${key}`;
          return (
            <div key={key} className="p-4 rounded-xl bg-[#0b0f17] border border-zinc-800 hover:border-cyan-500/40 transition-all space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor={inputId} className="text-[11px] font-mono-tech font-bold text-zinc-300 flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-cyan-400" /><span>{label}</span>
                </label>
              </div>
              <input
                id={inputId} type="text" value={formData[key]}
                onChange={event => {
                  setFormData(current => ({ ...current, [key]: event.target.value }));
                  if (prov === 'SYSTEM_REPORTED') setProvenanceMap(current => ({ ...current, [key]: 'USER_DECLARED' }));
                  setSavedSuccess(false);
                }}
                placeholder={placeholder}
                className="w-full px-3 py-2 rounded-lg bg-black/60 border border-zinc-700 text-xs font-mono-tech text-white focus:border-cyan-400 focus:outline-none"
              />
              <div className="flex flex-col gap-1.5 text-[10px] font-mono-tech pt-1 border-t border-zinc-800/80">
                <span className="text-zinc-400">{helper}</span>
                <select
                  aria-label={`Procedencia de ${label}`} value={prov} disabled={prov === 'SYSTEM_REPORTED'}
                  onChange={event => setProvenanceMap(current => ({ ...current, [key]: event.target.value as ProvenanceType }))}
                  className="self-end bg-black text-[9px] font-mono-tech text-cyan-300 border border-zinc-700 rounded px-1.5 py-0.5 focus:outline-none disabled:opacity-80"
                >
                  {prov === 'SYSTEM_REPORTED' && <option value="SYSTEM_REPORTED">SYSTEM_REPORTED · V2</option>}
                  <option value="USER_DECLARED">USER_DECLARED</option>
                  <option value="SIMULATED">SIMULATED (práctica)</option>
                </select>
              </div>
            </div>
          );
        })}
      </div>

      {formError && <p role="alert" className="text-xs text-red-400">{formError}</p>}
      {authorityNotice.length > 0 && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-400/40 bg-amber-400/5 p-4 text-xs text-amber-100">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
          <p><strong>Pasaporte guardado con discrepancia:</strong> V2 conservó AGENT_REPORTED en {authorityNotice.join(', ')}. Tu declaración quedó en el historial de discrepancias y no reemplazó la observación física.</p>
        </div>
      )}

      <div className="p-4 rounded-2xl bg-[#090c12] border border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <button type="button" onClick={onBack} className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-mono-tech text-zinc-300 hover:text-white">VOLVER AL SECTOR</button>
        <button type="button" onClick={handleSave} className="w-full sm:w-auto px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-mono-tech font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2">
          {savedSuccess ? <><Check className="w-4 h-4" /><span>GUARDADO CON PROCEDENCIA</span></> : <><Sparkles className="w-4 h-4" /><span>GUARDAR PASAPORTE WINDOWS EVO 001</span></>}
        </button>
      </div>
    </div>
  );
};
