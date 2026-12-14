import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  FileJson2,
  HardDrive,
  History,
  MonitorCog,
  ShieldCheck,
  Tv,
} from 'lucide-react';
import type { UserHardwarePassport } from '../../types';
import type { EvoEventLogEntry } from '../../evoDataCore/types/system.types';

export type AutoDetectPreviewMode = 'AGENT' | 'BROWSER' | 'SCRIPT' | null;
export interface AutoDetectPreviewData {
  CPU?: string;
  Cores?: number;
  Threads?: number;
  GPU?: string;
  VRAM_GB?: number;
  RAM_GB?: number;
  RAM_Speed?: number;
  RAM_Spd_Speed?: number;
  Provenance?: string;
}

type CoverageKey = 'CPU' | 'Cores' | 'Threads' | 'GPU' | 'VRAM_GB' | 'RAM_GB' | 'RAM_Speed';
const COVERAGE_FIELDS: { key: CoverageKey; label: string; format: (value: unknown) => string }[] = [
  { key: 'CPU', label: 'Modelo de CPU', format: String },
  { key: 'Cores', label: 'Núcleos físicos', format: value => `${value} núcleos` },
  { key: 'Threads', label: 'Hilos lógicos', format: value => `${value} hilos` },
  { key: 'GPU', label: 'Procesador gráfico', format: String },
  { key: 'VRAM_GB', label: 'Memoria de video', format: value => `${value} GB VRAM` },
  { key: 'RAM_GB', label: 'Memoria RAM', format: value => `${value} GB` },
  { key: 'RAM_Speed', label: 'Velocidad configurada', format: value => `${value} MT/s` },
];

export function isReportedValueKnown(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0;
  if (typeof value !== 'string') return false;
  const normalized = value.trim();
  return Boolean(normalized) && !/^UNKNOWN\b/i.test(normalized) && normalized.toUpperCase() !== 'N/A';
}

export function summarizeAutoDetectCoverage(data: AutoDetectPreviewData | null) {
  const fields = COVERAGE_FIELDS.map(field => ({ ...field, known: isReportedValueKnown(data?.[field.key]), value: data?.[field.key] }));
  const knownCount = fields.filter(field => field.known).length;
  return { fields, knownCount, totalCount: fields.length, percentage: Math.round((knownCount / fields.length) * 100) };
}

const modeCopy = (mode: AutoDetectPreviewMode) => {
  if (mode === 'AGENT') return {
    code: 'SYSTEM_REPORTED', title: 'Inventario del agente Windows', tone: 'verified',
    boundary: 'CIM/WMI reporta configuración del sistema; no certifica estabilidad, temperaturas ni salud física.',
  };
  if (mode === 'BROWSER') return {
    code: 'BROWSER_REPORTED', title: 'Muestreo parcial del navegador', tone: 'partial',
    boundary: 'Vista web limitada. Puede exponer un renderer virtualizado; no modificó el Passport ni la máquina activa.',
  };
  return {
    code: 'USER_RECORD · IMPORTADO', title: 'Registro normalizado desde JSON', tone: 'imported',
    boundary: 'El Passport importado queda USER_ENTERED y no verificado; no reemplaza la identidad física del agente.',
  };
};

const formatEventTime = (iso: string) => {
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) ? date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : iso;
};

const StoredRecordRow: React.FC<{ origin: 'PHYSICAL_AGENT' | 'USER_RECORD'; record: UserHardwarePassport | null }> = ({ origin, record }) => (
  <div className={`autodetect-stored-record ${record ? 'is-present' : ''}`}>
    <span className="autodetect-record-dot" aria-hidden="true" />
    <div>
      <strong>{origin === 'PHYSICAL_AGENT' ? 'Passport físico' : 'Registro importado'}</strong>
      <span>{record ? `${origin} · ${record.cpuModel || record.gpuModel || 'Registro disponible'}` : 'Sin registro guardado'}</span>
    </div>
    <small>{record ? (origin === 'PHYSICAL_AGENT' ? 'ACTIVO' : 'FALLBACK') : 'VACÍO'}</small>
  </div>
);

export const EvoAutoDetectPreview: React.FC<{
  data: AutoDetectPreviewData | null;
  mode: AutoDetectPreviewMode;
  notice: string | null;
  success: boolean;
  recentEvents: EvoEventLogEntry[];
  physicalRecord: UserHardwarePassport | null;
  importedRecord: UserHardwarePassport | null;
}> = ({ data, mode, notice, success, recentEvents, physicalRecord, importedRecord }) => {
  const coverage = summarizeAutoDetectCoverage(data);
  const copy = modeCopy(mode);
  const unknownFields = coverage.fields.filter(field => !field.known);
  const display = (key: CoverageKey, fallback = 'UNKNOWN') => {
    const field = coverage.fields.find(item => item.key === key)!;
    return field.known ? field.format(field.value) : fallback;
  };
  return (
    <aside className={`autodetect-inspector ${data ? 'has-result' : ''}`} aria-label="Resultado, procedencia y actividad" data-testid="autodetect-preview">
      <section className="autodetect-result-section" aria-labelledby="autodetect-result-title">
        <div className="autodetect-section-kicker"><Activity aria-hidden="true" /><span id="autodetect-result-title">RESULTADO DE ADQUISICIÓN</span>{data && <small>{copy.code}</small>}</div>
        {!data || !mode ? (
          <div className="autodetect-empty-result">
            <div className="autodetect-empty-reticle" aria-hidden="true"><MonitorCog /><span /></div>
            <h3>Sin captura en esta sesión</h3>
            <p>Elegí una fuente y ejecutá la operación. Cada resultado conservará su origen y sus campos ausentes.</p>
            <div className="autodetect-provenance-legend">
              <span><i className="is-system" />SYSTEM_REPORTED · agente</span>
              <span><i className="is-browser" />BROWSER_REPORTED · web parcial</span>
              <span><i className="is-user" />USER_RECORD · JSON importado</span>
            </div>
          </div>
        ) : (
          <div className={`autodetect-result tone-${copy.tone}`}>
            <div className="autodetect-provenance-banner">
              {mode === 'AGENT' ? <ShieldCheck aria-hidden="true" /> : mode === 'BROWSER' ? <AlertTriangle aria-hidden="true" /> : <FileJson2 aria-hidden="true" />}
              <div><span>{copy.code}</span><h3>{copy.title}</h3></div>
            </div>

            <div className="autodetect-coverage" role="img" aria-label={`Cobertura de campos visibles: ${coverage.knownCount} de ${coverage.totalCount} conocidos, ${coverage.percentage} por ciento`}>
              <div className="autodetect-coverage-number"><strong>{coverage.knownCount}<span>/{coverage.totalCount}</span></strong><small>CAMPOS CONOCIDOS</small></div>
              <div className="autodetect-coverage-track" aria-hidden="true">{coverage.fields.map(field => <span key={field.key} className={field.known ? 'is-known' : ''} />)}</div>
              <p>La cobertura cuenta sólo valores reportados; UNKNOWN nunca se completa con supuestos.</p>
            </div>

            <div className="autodetect-hardware-ledger">
              <div className="autodetect-hardware-row">
                <Cpu aria-hidden="true" />
                <div><span>PROCESADOR</span><strong title={display('CPU')}>{display('CPU')}</strong><small>Núcleos físicos: {display('Cores')} · Hilos: {display('Threads')}</small></div>
              </div>
              <div className="autodetect-hardware-row">
                <Tv aria-hidden="true" />
                <div><span>GRÁFICA / RENDERER</span><strong title={display('GPU')}>{display('GPU')}</strong><small>Memoria de video: {display('VRAM_GB')}</small></div>
              </div>
              <div className="autodetect-hardware-row">
                <HardDrive aria-hidden="true" />
                <div><span>MEMORIA DEL SISTEMA</span><strong>{display('RAM_GB')}</strong><small>Velocidad configurada: {display('RAM_Speed')}</small></div>
              </div>
            </div>

            {unknownFields.length > 0 && (
              <details className="autodetect-unknown-details">
                <summary><span>Diagnóstico de cobertura</span><strong>{unknownFields.length} UNKNOWN</strong></summary>
                <ul>{unknownFields.map(field => <li key={field.key}><span>{field.label}</span><code>UNKNOWN</code></li>)}</ul>
                <p>{mode === 'BROWSER' ? 'Esta fuente no expone esos campos o el navegador restringió la API.' : mode === 'SCRIPT' ? 'El JSON no aportó un valor numérico/textual válido para esos campos.' : 'CIM/WMI no devolvió un valor válido en esta captura.'}</p>
              </details>
            )}

            <p className="autodetect-result-boundary">{copy.boundary}</p>
          </div>
        )}
        <div aria-live="polite" aria-atomic="true">
          {notice && data && <div className={`autodetect-operation-notice ${mode === 'BROWSER' ? 'is-partial' : ''}`}><Activity aria-hidden="true" /><span>{notice}</span></div>}
          {success && data && (
            <div className="autodetect-operation-notice is-success" role="status"><CheckCircle2 aria-hidden="true" /><span>{mode === 'AGENT' ? 'Passport físico actualizado desde EVO Local Agent y máquina activa sincronizada.' : 'Registro USER_RECORD normalizado y guardado como importado. No reemplazó el inventario físico activo.'}</span></div>
          )}
        </div>
      </section>

      <section className="autodetect-records-section" aria-labelledby="autodetect-records-title">
        <div className="autodetect-section-kicker"><Database aria-hidden="true" /><span id="autodetect-records-title">REGISTROS DISPONIBLES</span></div>
        <StoredRecordRow origin="PHYSICAL_AGENT" record={physicalRecord} />
        <StoredRecordRow origin="USER_RECORD" record={importedRecord} />
      </section>

      <details className="autodetect-activity" open={recentEvents.length > 0}>
        <summary><span><History aria-hidden="true" />ACTIVIDAD DATACORE</span><small>{recentEvents.length} eventos</small></summary>
        {recentEvents.length > 0 ? (
          <ol>{recentEvents.slice(0, 5).map(event => (
            <li key={event.id} className={event.error ? 'has-error' : ''}>
              <time dateTime={event.timestampUtc}>{formatEventTime(event.timestampUtc)}</time>
              <div><strong>{event.event}</strong>{event.summary !== event.event && <p>{event.summary}</p>}{event.error && <code>{event.error}</code>}</div>
            </li>
          ))}</ol>
        ) : <p className="autodetect-no-events">Sin eventos de DataCore en esta sesión. Los intentos de conexión y capturas aparecerán aquí.</p>}
      </details>
    </aside>
  );
};
