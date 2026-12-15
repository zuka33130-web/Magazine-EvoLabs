import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  SERVICE_TRANSACTION_STORAGE_KEY,
  type ServiceReconciliationResult,
  type ServiceTransactionAdapter,
  type ServiceTransactionJournal,
  type ServiceTransactionRecord,
} from './serviceTransactionJournal';

interface Props {
  journal: ServiceTransactionJournal;
  adapter: ServiceTransactionAdapter;
  onReconciled?: (result: ServiceReconciliationResult) => void | Promise<void>;
  onPendingChange?: (pending: boolean) => void;
  compact?: boolean;
}

function readPending(journal: ServiceTransactionJournal): ServiceTransactionRecord[] {
  try { return journal.getPending(); } catch { return []; }
}

/** Shared REAL-service recovery surface. Read-only when idle; never fabricates a restored state. */
export default function ServiceTransactionRecoveryPanel({ journal, adapter, onReconciled, onPendingChange, compact = false }: Props) {
  const [pending, setPending] = useState<ServiceTransactionRecord[]>(() => readPending(journal));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  const adapterRef = useRef(adapter);
  const reconciledRef = useRef(onReconciled);
  const pendingChangeRef = useRef(onPendingChange);
  adapterRef.current = adapter;
  reconciledRef.current = onReconciled;
  pendingChangeRef.current = onPendingChange;

  const refresh = useCallback(() => {
    try {
      const next = journal.getPending();
      if (!mounted.current) return next;
      setPending(next);
      pendingChangeRef.current?.(next.length > 0);
      return next;
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : String(cause));
      return [];
    }
  }, [journal]);

  const reconcile = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError(null); setMessage(null);
    try {
      const result = await journal.reconcile(adapterRef.current);
      await reconciledRef.current?.(result);
      if (!mounted.current) return;
      refresh();
      if (result.snapshot.serviceJournal === 'UNVERIFIED') {
        setError(`Journal del agente UNVERIFIED: ${result.snapshot.serviceJournalError || 'recuperación bloqueada; revisá el agente local.'}`);
      } else if (result.unverified.length) {
        setError('Hay una restauración aún NO VERIFICADA. El agente mantiene/reintenta su lease; no se habilita otra mutación.');
      } else if (result.deferred.length) {
        setMessage('Otra pestaña tiene una transacción REAL viva. Esperá su rollback; EVO no la cancela desde aquí.');
      } else if (result.restored.length) {
        const unknownStartMode = result.restored.some(record => record.initialStartMode === 'UNKNOWN');
        setMessage(`${result.restored.length} transacción(es) reconciliada(s) y verificada(s) por CIM (${unknownStartMode ? 'State; StartMode inicial UNKNOWN no verificable' : 'State + StartMode'}).`);
      } else {
        setMessage('Journal REAL reconciliado: sin cambios pendientes.');
      }
    } catch (cause) {
      refresh();
      if (mounted.current) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }, [journal, refresh]);

  useEffect(() => {
    mounted.current = true;
    refresh();
    void reconcile();
    const onStorage = (event: StorageEvent) => { if (event.key === SERVICE_TRANSACTION_STORAGE_KEY) refresh(); };
    window.addEventListener('storage', onStorage);
    const heartbeat = window.setInterval(() => {
      for (const record of readPending(journal)) {
        if (record.ownerInstanceId === journal.ownerInstanceId) journal.touch(record.clientTransactionId);
      }
    }, 5000);
    return () => {
      mounted.current = false;
      window.clearInterval(heartbeat);
      window.removeEventListener('storage', onStorage);
    };
    // Reconcile only on mount for this journal instance; adapters are held in a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journal]);

  const hasUnverified = pending.some(item => item.phase === 'UNVERIFIED');
  if (compact && !pending.length && !error && !message) return null;
  return <section aria-label="Journal transaccional de servicios REAL" className={`rounded-lg border px-3 py-2 text-[11px] ${hasUnverified || error ? 'border-rose-500/45 bg-rose-950/20 text-rose-100' : pending.length ? 'border-amber-500/45 bg-amber-950/20 text-amber-100' : 'border-emerald-500/25 bg-emerald-950/10 text-emerald-100'}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-bold">
        {hasUnverified || error ? <AlertTriangle size={14} /> : pending.length ? <RefreshCw size={14} /> : <ShieldCheck size={14} />}
        <span>JOURNAL REAL · {pending.length ? `${pending.length} pendiente(s)` : 'SIN CAMBIOS PENDIENTES'}</span>
      </div>
      <button type="button" disabled={busy} onClick={() => { void reconcile(); }} className="inline-flex items-center gap-1 rounded border border-current/40 px-2 py-1 font-bold disabled:opacity-50">
        <RefreshCw size={12} className={busy ? 'animate-spin' : ''} /> Reconciliar y restaurar
      </button>
    </div>
    {pending.map(record => <div key={record.clientTransactionId} className="mt-2 border-t border-current/20 pt-2 font-mono text-[10px]">
      <strong>{record.serviceName}</strong> · {record.phase} · {record.initialState}/{record.initialStartMode} → {record.action === 'STOP' ? 'Stopped' : 'Running'}
      <div>TX {record.clientTransactionId.slice(0, 22)}… · lease {record.experimentId || 'aún no confirmado'}{record.autoRollbackAtUtc ? ` · auto-rollback ${new Date(record.autoRollbackAtUtc).toLocaleTimeString('es-AR')}` : ''}</div>
      {record.lastError && <div className="mt-1 opacity-90">{record.lastError}</div>}
    </div>)}
    {message && <p className="mt-1 flex items-center gap-1 opacity-90"><CheckCircle2 size={12} /> {message}</p>}
    {error && <p role="alert" className="mt-1 font-bold">{error}</p>}
  </section>;
}
