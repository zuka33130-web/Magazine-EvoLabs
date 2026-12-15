import React from 'react';
import { CommandBlock, EvidenceBadge, EvidenceInput, NotebookButton } from './EditorialPrimitives';
import { useEvidenceValue, useEvidenceValues } from './evidenceStore';
import type { Tomo01Lab } from './types';

const RUNS = ['A1', 'B1', 'B2', 'A2', 'A3', 'B3'] as const;

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function parseMetric(raw: string) {
  if (!raw.trim()) return null;
  const normalized = raw.trim().replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function formatNumber(value: number | null) {
  if (value === null) return '—';
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(value);
}

const EvidenceRunTable: React.FC<{ lab: Tomo01Lab }> = ({ lab }) => {
  const keys = RUNS.map((run) => `${lab.id}.run.${run}`);
  const rawValues = useEvidenceValues(keys);
  const [classification, setClassification] = useEvidenceValue(`${lab.id}.classification`);
  const values = rawValues.map(parseMetric);
  const a = values.filter((_, i) => RUNS[i].startsWith('A')).filter((v): v is number => v !== null);
  const b = values.filter((_, i) => RUNS[i].startsWith('B')).filter((v): v is number => v !== null);
  const medianA = median(a); const medianB = median(b);
  const delta = medianA !== null && medianB !== null && medianA !== 0 ? ((medianB - medianA) / Math.abs(medianA)) * 100 : null;
  const range = (list: number[]) => list.length ? `${formatNumber(Math.min(...list))}–${formatNumber(Math.max(...list))}` : '—';
  return (
    <section className="t01-runs" aria-label={`Registro de corridas ${lab.id}`}>
      <div className="t01-runs__head"><div><span>REGISTRO METROLÓGICO · SECUENCIA CRUZADA</span><h3>{lab.metric} <small>({lab.unit}{lab.lowerIsBetter ? ' · menor es mejor' : ''})</small></h3></div><EvidenceBadge kind="MEDICIÓN DEL LECTOR" /></div>
      <div className="t01-runs__inputs">
        {RUNS.map((run) => <EvidenceInput key={run} id={`${lab.id}.run.${run}`} label={`${run} · ${run[0] === 'A' ? 'base' : 'cambio'}`} placeholder="—" inputMode="decimal" />)}
      </div>
      <div className="t01-runs__derived" aria-live="polite">
        <span>Mediana A <strong>{formatNumber(medianA)}</strong> <small>n={a.length}</small></span>
        <span>Rango A <strong>{range(a)}</strong></span>
        <span>Mediana B <strong>{formatNumber(medianB)}</strong> <small>n={b.length}</small></span>
        <span>Rango B <strong>{range(b)}</strong></span>
        <span>Δ medianas <strong>{delta === null ? '—' : `${delta > 0 ? '+' : ''}${formatNumber(delta)}%`}</strong></span>
      </div>
      <p className="t01-runs__caveat">Descriptivo de tus entradas: no corrige deriva ni asigna causalidad. Requiere ≥3 valores por condición para lectura inicial y conserva los archivos originales.</p>
      <div className="t01-runs__decision">
        <label htmlFor={`${lab.id}-class`}><span>Clase de evidencia · decisión manual</span>
          <select id={`${lab.id}-class`} data-evidence-key={`${lab.id}.classification`} value={classification} onChange={(e) => setClassification(e.target.value)}>
            <option value="">Seleccionar tras revisar controles…</option>
            <option value="MEJORA_REAL">MEJORA REAL · repetida + segunda sesión</option>
            <option value="VARIACION">VARIACIÓN · compatible con ruido</option>
            <option value="CASO_AISLADO">CASO AISLADO · válido sólo aquí</option>
            <option value="IRREPRODUCIBLE">IRREPRODUCIBLE · no se repite</option>
            <option value="REGRESION">REGRESIÓN · revertir</option>
            <option value="INCONCLUSO">INCONCLUSO · faltan controles/datos</option>
            <option value="NO_APLICA">NO APLICA · plataforma no soportada</option>
          </select>
        </label>
        <EvidenceInput id={`${lab.id}.replica`} label="Réplica / evidencia" placeholder="Fecha 2 + CSV/captura" />
      </div>
    </section>
  );
};

const ContractItem: React.FC<{ n: string; title: string; children: React.ReactNode }> = ({ n, title, children }) => (
  <section className="t01-contract-item" data-lab-field={n}><h3><span>{n}</span>{title}</h3>{children}</section>
);

const StringList: React.FC<{ items: string[]; ordered?: boolean }> = ({ items, ordered = false }) => {
  const Tag = ordered ? 'ol' : 'ul';
  return <Tag className="t01-compact-list">{items.map((item, i) => <li key={i}>{item}</li>)}</Tag>;
};

export const LabProtocol: React.FC<{ lab: Tomo01Lab }> = ({ lab }) => (
  <div className="t01-lab" data-lab-id={lab.id} data-lab-contract="14">
    <header className="t01-lab__header">
      <div className="t01-lab__id"><span>{lab.kind}</span><strong>{lab.id}</strong><span>PROTOCOLO 14/14 · GUARDRAILS + REVERSIÓN</span></div>
      <h2>{lab.title}</h2>
      <p className="t01-lab__subtitle">{lab.subtitle}</p>
    </header>

    <div className={`t01-lab__thesis ${lab.claim ? 'has-claim' : ''}`}>
      {lab.claim && <blockquote className="t01-myth-claim"><span>LO QUE CIRCULA</span><p>“{lab.claim.replace(/^“|”$/g, '')}”</p></blockquote>}
      <section className="t01-lab__reality"><span>QUÉ DICE LA ARQUITECTURA</span><p>{lab.technicalReality}</p></section>
    </div>

    <div className="t01-contract-segment">
      <ContractItem n="01" title="ID + alcance"><p><strong>{lab.id} · Pág. {String(lab.page).padStart(2, '0')}</strong> · {lab.equipment}</p><p className="t01-contract__sources">Fuentes: {lab.sourceIds.join(' · ')} (pág. 45)</p></ContractItem>
      <ContractItem n="02" title="Objetivo"><p>{lab.objective}</p></ContractItem>
      <ContractItem n="03" title="Hipótesis falsable"><p>{lab.hypothesis}</p></ContractItem>
      <ContractItem n="04" title="Requisitos"><StringList items={lab.requirements} /></ContractItem>
      <ContractItem n="05" title="Baseline / condición A"><p>{lab.baseline}</p></ContractItem>
      <ContractItem n="06" title="Controles obligatorios"><StringList items={lab.controls} /></ContractItem>
      <ContractItem n="07" title="Pasos reproducibles"><StringList items={lab.steps} ordered /></ContractItem>
    </div>

    <section className="t01-contract-command" data-lab-field="08"><span>08 · COMANDO EXPLICADO Y REVISADO</span><CommandBlock command={lab.command} compact /></section>

    <div className="t01-contract-segment t01-contract-segment--second">
      <ContractItem n="09" title="Resultado esperado"><p>{lab.expected}</p></ContractItem>
      <ContractItem n="10" title="Interpretación"><p>{lab.interpretation}</p></ContractItem>
      <ContractItem n="11" title="Errores frecuentes"><StringList items={lab.commonErrors} /></ContractItem>
      <ContractItem n="12" title="Reversión / retorno seguro"><p>{lab.reversal}</p></ContractItem>
      <ContractItem n="13" title="Evidencia a conservar"><StringList items={lab.evidence} /></ContractItem>
      <ContractItem n="14" title="Regla de conclusión"><p>{lab.conclusionRule}</p><p className="t01-guardrail"><strong>Guardrail:</strong> {lab.guardrail}</p></ContractItem>
    </div>

    <EvidenceRunTable lab={lab} />
    <div className="t01-lab__footer no-print"><NotebookButton label="Revisar / exportar toda mi evidencia" /><span>Guardado local en este navegador · nada se envía a EVO</span></div>
  </div>
);
