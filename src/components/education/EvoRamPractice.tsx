import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, CheckCircle2, ExternalLink, Info, XCircle } from 'lucide-react';
import { evaluateRamLatencyPractice } from '../../education/practiceEngine';
import { useEvoLearning } from '../../education/EvoLearningContext';
import { useEvoOperating } from '../../evoLab/EvoOperatingContext';
import { calculateRamLatency } from '../../utils/ramLatencyUtils';
import { bestEvidence, formatMetric } from './learningUi';

const Field: React.FC<{ label: string; value: string; onChange: (value: string) => void; suffix: string }> = ({ label, value, onChange, suffix }) => (
  <label className="block"><span className="mb-1.5 block font-mono-tech text-[10px] uppercase text-zinc-500">{label}</span><div className="flex rounded-lg border border-zinc-700 bg-zinc-950 focus-within:border-amber-400/60"><input type="number" min="1" step="1" value={value} onChange={event => onChange(event.target.value)} className="w-full bg-transparent px-3 py-2 font-mono text-sm text-white outline-none" /><span className="px-3 py-2 text-xs text-zinc-500">{suffix}</span></div></label>
);

export const EvoRamPractice: React.FC<{ onContinue: () => void; onOpenLab: (labId: string) => void }> = ({ onContinue, onOpenLab }) => {
  const { recordEvidence, getActivityEvidence } = useEvoLearning();
  const operating = useEvoOperating();
  const [aMts, setAMts] = useState('3600'); const [aCl, setACl] = useState('18');
  const [bMts, setBMts] = useState('4800'); const [bCl, setBCl] = useState('40');
  const [selected, setSelected] = useState<'A' | 'B' | 'EQUAL' | ''>('');
  const [accepted, setAccepted] = useState(false);
  const a = useMemo(() => calculateRamLatency({ frequencyMhz: Number(aMts), cl: Number(aCl) }), [aMts, aCl]);
  const b = useMemo(() => calculateRamLatency({ frequencyMhz: Number(bMts), cl: Number(bCl) }), [bMts, bCl]);
  const previous = bestEvidence(getActivityEvidence('practice:ram-latency-ab'));
  const [resultId, setResultId] = useState<string | null>(null);
  const result = resultId ? getActivityEvidence('practice:ram-latency-ab').find(item => item.id === resultId) : previous;

  const submit = () => {
    const evidence = evaluateRamLatencyPractice({
      a: { mtS: Number(aMts), cl: Number(aCl) }, b: { mtS: Number(bMts), cl: Number(bCl) },
      selectedLower: selected, acceptsTheoreticalLimit: accepted,
    }, { nowUtc: new Date().toISOString(), workspaceSessionId: operating.session.workspaceSessionId, attemptId: globalThis.crypto?.randomUUID?.() || `${Date.now()}` });
    if (recordEvidence(evidence)) setResultId(evidence.id);
  };

  return (
    <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-6 sm:p-8" data-testid="ram-practice">
      <div className="flex items-start justify-between gap-4">
        <div><span className="font-mono-tech text-[10px] uppercase tracking-widest text-amber-400">APLICAR · PRÁCTICA DERIVED</span><h2 className="mt-2 font-display text-2xl font-black text-white">A/B algebraico de memoria</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">Modificá las entradas, observá el cálculo en vivo y respondé antes de enviar. La calificación usa el mismo <code>calculateRamLatency</code> del laboratorio.</p></div>
        <Calculator className="shrink-0 text-amber-400" size={28} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {([{ key: 'A', mts: aMts, cl: aCl, setMts: setAMts, setCl: setACl, result: a, color: 'amber' }, { key: 'B', mts: bMts, cl: bCl, setMts: setBMts, setCl: setBCl, result: b, color: 'cyan' }] as const).map(item => (
          <div key={item.key} className={`rounded-2xl border p-5 ${item.key === 'A' ? 'border-amber-400/25 bg-amber-400/[0.03]' : 'border-cyan-400/25 bg-cyan-400/[0.03]'}`}>
            <div className="mb-4 flex items-center justify-between"><span className="font-display text-lg font-black text-white">CONFIGURACIÓN {item.key}</span><span className="font-mono-tech text-[10px] text-zinc-500">ENTRADA USER_ENTERED</span></div>
            <div className="grid grid-cols-2 gap-3"><Field label="Tasa de transferencia" value={item.mts} onChange={item.setMts} suffix="MT/s" /><Field label="CAS Latency" value={item.cl} onChange={item.setCl} suffix="CL" /></div>
            <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-950/80 p-4"><div className="font-mono-tech text-[10px] uppercase text-zinc-500">tCL teórico calculado</div><div className={`mt-1 font-mono text-3xl font-bold ${item.key === 'A' ? 'text-amber-300' : 'text-cyan-300'}`}>{formatMetric(item.result.absoluteLatencyNs, ' ns', 2)}</div><div className="mt-1 text-[11px] text-zinc-500">tCK {formatMetric(item.result.tCkNs, ' ns', 3)} · PHY {formatMetric(item.result.bandwidthGBs, ' GB/s', 1)} (canales no declarados)</div></div>
          </div>
        ))}
      </div>
      <fieldset className="mt-6"><legend className="mb-3 text-sm font-bold text-zinc-200">¿Cuál tiene menor tCL teórico?</legend><div className="grid gap-2 sm:grid-cols-3">{(['A', 'B', 'EQUAL'] as const).map(option => <label key={option} className={`cursor-pointer rounded-xl border p-3 text-center text-xs font-bold ${selected === option ? 'border-amber-400 bg-amber-400/10 text-amber-200' : 'border-zinc-800 bg-zinc-950 text-zinc-400'}`}><input type="radio" name="ram-lower" value={option} checked={selected === option} onChange={() => setSelected(option)} className="sr-only" />{option === 'EQUAL' ? 'EMPATAN' : `CONFIGURACIÓN ${option}`}</label>)}</div></fieldset>
      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-xs leading-5 text-zinc-300"><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} className="mt-0.5 accent-amber-400" /><span>Declaro que este cálculo <strong>sólo compara tCL teórico</strong>: no mide latencia total, estabilidad, FPS ni prueba un cuello de botella físico.</span></label>
      {result && <div role="status" className={`mt-5 rounded-xl border p-4 ${result.status === 'PASSED' ? 'border-emerald-400/30 bg-emerald-400/[0.06]' : 'border-amber-400/30 bg-amber-400/[0.06]'}`}><div className={`flex items-center gap-2 text-sm font-bold ${result.status === 'PASSED' ? 'text-emerald-300' : 'text-amber-300'}`}>{result.status === 'PASSED' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}{result.status === 'PASSED' ? 'PRÁCTICA APROBADA · 100/100' : result.status === 'INCONCLUSIVE' ? 'ENTRADAS INSUFICIENTES · UNKNOWN' : `REVISAR RESPUESTA · ${result.scorePct ?? 'UNKNOWN'}/100`}</div><p className="mt-1 text-xs text-zinc-400">Esperado: {String(result.artifact.expectedLower || 'UNKNOWN')} · Evidencia {evidenceIdShort(result.id)} · DERIVED</p></div>}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><button type="button" onClick={() => onOpenLab('lab-hardware-latency')} className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-cyan-300"><ExternalLink size={14} /> Abrir HotSwap completo</button><div className="flex gap-2"><button type="button" onClick={submit} disabled={!selected} className="rounded-xl border border-amber-400/50 bg-amber-400/10 px-4 py-2.5 text-xs font-black text-amber-300 disabled:opacity-30">EVALUAR Y GUARDAR EVIDENCIA</button>{result?.status === 'PASSED' && <button type="button" onClick={onContinue} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black text-zinc-950">CONTINUAR <ArrowRight size={15} /></button>}</div></div>
      <div className="mt-4 flex items-start gap-2 text-[11px] text-zinc-500"><Info size={13} className="mt-0.5 shrink-0" />Los reintentos quedan en el historial, pero cuentan como una sola actividad de práctica para dominio.</div>
    </section>
  );
};
function evidenceIdShort(id: string) { return id.length > 28 ? `${id.slice(0, 18)}…${id.slice(-6)}` : id; }
