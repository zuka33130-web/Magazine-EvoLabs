import { useCallback, useEffect, useState } from 'react';

export const TOMO01_EVIDENCE_PREFIX = 'evo.tomo01.magazine.v1.';
export const TOMO01_EVIDENCE_EVENT = 'evo:tomo01-evidence-change';
export const TOMO01_NOTEBOOK_EVENT = 'evo:tomo01-open-notebook';

function readValue(key: string): string {
  try { return window.localStorage.getItem(TOMO01_EVIDENCE_PREFIX + key) || ''; } catch { return ''; }
}

export function writeEvidenceValue(key: string, value: string) {
  try {
    if (value) window.localStorage.setItem(TOMO01_EVIDENCE_PREFIX + key, value);
    else window.localStorage.removeItem(TOMO01_EVIDENCE_PREFIX + key);
  } catch { /* Private mode/quota: field remains usable in memory. */ }
  window.dispatchEvent(new CustomEvent(TOMO01_EVIDENCE_EVENT, { detail: { key, value } }));
}

export function useEvidenceValue(key: string) {
  const [value, setValue] = useState(() => readValue(key));
  useEffect(() => {
    const sync = (event: Event) => {
      const changed = (event as CustomEvent<{ key: string }>).detail?.key;
      if (!changed || changed === key) setValue(readValue(key));
    };
    window.addEventListener(TOMO01_EVIDENCE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(TOMO01_EVIDENCE_EVENT, sync); window.removeEventListener('storage', sync); };
  }, [key]);
  const update = useCallback((next: string) => { setValue(next); writeEvidenceValue(key, next); }, [key]);
  return [value, update] as const;
}

export function useEvidenceValues(keys: string[]) {
  const signature = keys.join('|');
  const readAll = useCallback(() => keys.map(readValue), [signature]); // eslint-disable-line react-hooks/exhaustive-deps
  const [values, setValues] = useState(readAll);
  useEffect(() => {
    setValues(readAll());
    const sync = () => setValues(readAll());
    window.addEventListener(TOMO01_EVIDENCE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(TOMO01_EVIDENCE_EVENT, sync); window.removeEventListener('storage', sync); };
  }, [readAll]);
  return values;
}

export interface EvidenceEntry { key: string; value: string }

export function readEvidenceSnapshot(): EvidenceEntry[] {
  try {
    const entries: EvidenceEntry[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const storageKey = window.localStorage.key(i);
      if (!storageKey?.startsWith(TOMO01_EVIDENCE_PREFIX)) continue;
      const value = window.localStorage.getItem(storageKey);
      if (value) entries.push({ key: storageKey.slice(TOMO01_EVIDENCE_PREFIX.length), value });
    }
    return entries.sort((a, b) => a.key.localeCompare(b.key));
  } catch { return []; }
}

export function clearEvidenceSnapshot() {
  try {
    readEvidenceSnapshot().forEach(({ key }) => window.localStorage.removeItem(TOMO01_EVIDENCE_PREFIX + key));
  } catch { /* no-op */ }
  window.dispatchEvent(new CustomEvent(TOMO01_EVIDENCE_EVENT));
}

function csvCell(value: string) {
  const text = value.replace(/\r?\n/g, ' ');
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadEvidence(format: 'json' | 'csv') {
  const entries = readEvidenceSnapshot();
  const payload = format === 'json'
    ? JSON.stringify({ publication: 'EVO LABS · Tomo 01 · Conocé tu PC', schema: 1, exportedAt: new Date().toISOString(), physicalWindowsHardwareValidated: false, entries }, null, 2)
    : ['campo,valor', ...entries.map(({ key, value }) => `${csvCell(key)},${csvCell(value)}`)].join('\r\n');
  const blob = new Blob([payload], { type: format === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `EVO_TOMO_01_BITACORA_${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return entries.length;
}
