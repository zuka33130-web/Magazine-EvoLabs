import React, { useState } from 'react';
import { X, Printer, FileCheck, AlertTriangle } from 'lucide-react';
import { EvoCase, TechnicalEvidence } from '../types';

interface EvoTechnicianReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  evoCase: EvoCase;
}

function known(value: unknown, suffix = ''): string {
  if (value === null || value === undefined || value === '' || (typeof value === 'number' && !Number.isFinite(value))) return 'UNKNOWN';
  const text = String(value);
  return /^(UNKNOWN|null|undefined)$/i.test(text) ? 'UNKNOWN' : `${text}${suffix}`;
}

export const EvoTechnicianReportModal: React.FC<EvoTechnicianReportModalProps> = ({ isOpen, onClose, evoCase }) => {
  const [clientName, setClientName] = useState('');
  const [orderNumber, setOrderNumber] = useState(`BORRADOR-${evoCase.id}`.slice(0, 96));
  const [technicianNotes, setTechnicianNotes] = useState('');

  if (!isOpen) return null;

  const machine = evoCase.machine;
  const session = evoCase.repairSession;
  const confirmed = session?.hypotheses?.filter(hypothesis => hypothesis.status === 'CONFIRMED') || [];
  const probable = session?.hypotheses?.filter(hypothesis => hypothesis.status === 'PROBABLE') || [];
  const evidence = (session?.evidenceLog || []).filter(item => item && typeof item === 'object') as TechnicalEvidence[];

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 sm:p-6 bg-black/90 backdrop-blur-md animate-in fade-in select-none">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-zinc-700 bg-[#0c1017] shadow-2xl flex flex-col font-mono-tech overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-zinc-800 bg-[#07090f] flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider block">
                EVO LABS // BORRADOR TÉCNICO EDITABLE · NO ES CERTIFICACIÓN
              </span>
              <h3 className="font-display font-black text-white text-base sm:text-lg">
                INFORME DE TRABAJO (A4 · REVISIÓN HUMANA REQUERIDA)
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md">
              <Printer className="w-4 h-4" /><span>IMPRIMIR BORRADOR / PDF</span>
            </button>
            <button type="button" aria-label="Cerrar borrador de informe" onClick={onClose} className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1 bg-white text-zinc-900 print:p-0 print:bg-white print:text-black">
          <div className="border-b-2 border-zinc-900 pb-4 flex items-start justify-between gap-4">
            <div>
              <div className="text-xl sm:text-2xl font-black font-display uppercase tracking-tight">EVO LABS · REGISTRO TÉCNICO</div>
              <p className="text-xs text-zinc-600">Borrador generado desde datos del caso; no acredita peritaje, ensayos ni intervención física.</p>
            </div>
            <div className="text-right text-xs shrink-0">
              <div className="font-bold">CASO: {evoCase.id}</div>
              <div className="text-zinc-600">Impresión: {new Date().toLocaleDateString('es-AR')}</div>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>La referencia BORRADOR no es una orden comercial/fiscal. Completar cliente, orden e intervención sólo con datos reales. Las hipótesis PROBABLES no son diagnósticos confirmados.</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-zinc-50 p-4 rounded-xl border border-zinc-200">
            <label>
              <span className="text-[10px] uppercase font-bold text-zinc-500 block">CLIENTE / TITULAR (NO DECLARADO POR DEFECTO):</span>
              <input type="text" value={clientName} placeholder="Completar si corresponde" onChange={event => setClientName(event.target.value)} className="w-full bg-white border border-zinc-300 rounded px-2 py-1 font-bold outline-none print:border-none print:p-0" />
            </label>
            <label>
              <span className="text-[10px] uppercase font-bold text-zinc-500 block">REFERENCIA LOCAL / N° DE ORDEN REAL (EDITABLE):</span>
              <input type="text" value={orderNumber} onChange={event => setOrderNumber(event.target.value)} className="w-full bg-white border border-zinc-300 rounded px-2 py-1 font-bold outline-none print:border-none print:p-0" />
            </label>
          </div>

          <section className="space-y-2">
            <h4 className="text-xs font-black uppercase border-b border-zinc-300 pb-1">1. Configuración registrada y procedencia</h4>
            <p className="text-[11px] text-zinc-600">
              Registro: <strong>{known(machine?.machineKind)}</strong> · Procedencia global: <strong>{known(machine?.overallProvenance)}</strong> · Fuente: <strong>{known(machine?.source)}</strong>. Un build SIMULATED/USER_RECORD no identifica una unidad física examinada.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2 rounded bg-zinc-50 border border-zinc-200"><span className="text-[10px] text-zinc-500 block">CPU:</span><strong className="break-words">{known(machine?.cpu?.model)}</strong></div>
              <div className="p-2 rounded bg-zinc-50 border border-zinc-200"><span className="text-[10px] text-zinc-500 block">RAM:</span><strong>{machine?.ram?.sizeGb == null ? 'UNKNOWN' : `${machine.ram.sizeGb} GB`} · {machine?.ram?.configuredSpeedMts == null ? 'MT/s UNKNOWN' : `${machine.ram.configuredSpeedMts} MT/s`}</strong></div>
              <div className="p-2 rounded bg-zinc-50 border border-zinc-200"><span className="text-[10px] text-zinc-500 block">GPU:</span><strong className="break-words">{known(machine?.gpu?.model)}</strong></div>
              <div className="p-2 rounded bg-zinc-50 border border-zinc-200"><span className="text-[10px] text-zinc-500 block">PSU (rating, no carga):</span><strong>{machine?.psu?.wattageW == null ? 'UNKNOWN' : `${machine.psu.wattageW} W declarados`}</strong></div>
            </div>
          </section>

          <section className="space-y-3">
            <h4 className="text-xs font-black uppercase border-b border-zinc-300 pb-1">2. Síntoma e hipótesis (sin promover PROBABLE a CONFIRMED)</h4>
            <p className="text-xs"><strong>Observación declarada:</strong> {session?.symptomRaw || 'UNKNOWN'}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                <strong className="block mb-1">CONFIRMED ({confirmed.length})</strong>
                {confirmed.length ? <ul className="list-disc pl-4 space-y-1">{confirmed.map(hypothesis => <li key={hypothesis.id}><strong>{hypothesis.title}:</strong> {hypothesis.rationale}</li>)}</ul> : <span>Ninguna hipótesis figura CONFIRMED. Diagnóstico causal concluyente: NO ACREDITADO.</span>}
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <strong className="block mb-1">PROBABLE · NO CONFIRMADA ({probable.length})</strong>
                {probable.length ? <ul className="list-disc pl-4 space-y-1">{probable.map(hypothesis => <li key={hypothesis.id}><strong>{hypothesis.title}:</strong> {hypothesis.rationale}</li>)}</ul> : <span>Sin hipótesis probables registradas.</span>}
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <h4 className="text-xs font-black uppercase border-b border-zinc-300 pb-1">3. Evidencia registrada (se conserva su procedencia)</h4>
            {evidence.length ? (
              <div className="space-y-1.5 text-xs">
                {evidence.map((item, index) => (
                  <div key={item.id || index} className="p-2 rounded bg-zinc-50 border border-zinc-200">
                    <strong>{known(item.metricName)}:</strong> {known(item.value)} {known(item.unit)} · <strong>{known(item.provenance)}</strong> · fuente: {known(item.source)} · confianza: {item.confidencePct === null || item.confidencePct === undefined ? 'UNKNOWN' : `${item.confidencePct}%`}
                    {item.verdictNote && <div className="text-zinc-600 mt-0.5">{item.verdictNote}</div>}
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-zinc-600">Sin evidencia adjunta. No se afirma telemetría, medición de temperaturas/voltajes ni estabilidad.</p>}
            <p className="text-[11px] text-zinc-600">Retest físico: <strong>{session?.retestVerificationCompleted === true ? 'MARCADO COMO COMPLETADO POR EL USUARIO · requiere evidencia adjunta para validarlo' : 'PENDIENTE / NO ACREDITADO'}</strong>.</p>
          </section>

          <section className="space-y-2">
            <h4 className="text-xs font-black uppercase border-b border-zinc-300 pb-1">4. Intervención efectivamente realizada (carga manual obligatoria)</h4>
            <textarea
              aria-label="Intervención efectivamente realizada"
              rows={4}
              value={technicianNotes}
              placeholder="Sin intervención precargada. Describir únicamente acciones realizadas, instrumentos, condiciones y resultados observados; dejar UNKNOWN lo no comprobado."
              onChange={event => setTechnicianNotes(event.target.value)}
              className="w-full bg-zinc-50 border border-zinc-300 rounded p-2 text-xs outline-none print:border-none print:p-0"
            />
          </section>

          <div className="pt-6 border-t-2 border-zinc-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[10px] text-zinc-600">
            <div><strong>ALCANCE:</strong> borrador informativo. No es certificación forense, conformidad eléctrica ni garantía de reparación. La firma no sustituye evidencia.</div>
            <div className="text-right font-bold shrink-0">Técnico responsable (si corresponde): ____________________</div>
          </div>
        </div>
      </div>
    </div>
  );
};
