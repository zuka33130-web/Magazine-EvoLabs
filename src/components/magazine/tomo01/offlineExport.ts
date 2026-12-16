function mimeFor(url: string, response: Response) {
  const header = response.headers.get('content-type')?.split(';')[0];
  if (header && header !== 'application/octet-stream') return header;
  const ext = new URL(url).pathname.split('.').pop()?.toLowerCase();
  return ({ woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml' } as Record<string, string>)[ext || ''] || 'application/octet-stream';
}

async function toDataUrl(url: string, cache: Map<string, Promise<string>>) {
  const existing = cache.get(url);
  if (existing) return existing;
  const job = (async () => {
    const response = await fetch(url, { credentials: 'same-origin' });
    if (!response.ok) throw new Error(`No se pudo embebir ${url} (${response.status})`);
    const mime = mimeFor(url, response);
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    return `data:${mime};base64,${btoa(binary)}`;
  })();
  cache.set(url, job);
  return job;
}

async function inlineCssUrls(css: string, baseUrl: string, cache: Map<string, Promise<string>>) {
  const pattern = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;
  const matches = [...css.matchAll(pattern)];
  let output = css;
  for (const match of matches) {
    const raw = match[2].trim();
    if (!raw || /^(data:|blob:|#)/i.test(raw)) continue;
    const resolved = new URL(raw, baseUrl);
    if (resolved.origin !== window.location.origin) throw new Error(`Recurso CSS externo no admitido en copia offline: ${resolved.hostname}`);
    resolved.hash = '';
    const data = await toDataUrl(resolved.href, cache);
    output = output.replace(match[0], `url("${data}")`);
  }
  return output.replace(/\/\*# sourceMappingURL=.*?\*\//g, '');
}

export async function buildOfflineMagazineHtml(source: HTMLElement) {
  const cache = new Map<string, Promise<string>>();
  const cssParts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    const owner = sheet.ownerNode as Element | null;
    const href = (sheet as CSSStyleSheet).href;
    if (href) {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) throw new Error(`Hoja externa no admitida: ${url.hostname}`);
      const response = await fetch(url.href, { credentials: 'same-origin' });
      if (!response.ok) throw new Error(`CSS no disponible: ${response.status}`);
      cssParts.push(await inlineCssUrls(await response.text(), url.href, cache));
    } else if (owner?.tagName === 'STYLE') {
      cssParts.push(await inlineCssUrls(owner.textContent || '', window.location.href, cache));
    }
  }

  const clone = source.cloneNode(true) as HTMLElement;
  clone.className = 't01-stack';
  clone.querySelectorAll<HTMLElement>('.t01-page-slot').forEach((slot) => { slot.className = 't01-page-slot'; slot.removeAttribute('style'); slot.hidden = false; });

  const sourceImages = Array.from(source.querySelectorAll<HTMLImageElement>('img'));
  const cloneImages = Array.from(clone.querySelectorAll<HTMLImageElement>('img'));
  await Promise.all(cloneImages.map(async (image, index) => {
    const original = sourceImages[index];
    const raw = original?.getAttribute('src') || image.getAttribute('src');
    if (!raw) return;
    const url = new URL(raw, window.location.href);
    if (url.origin !== window.location.origin) throw new Error(`Imagen externa no admitida: ${url.hostname}`);
    image.src = await toDataUrl(url.href, cache);
    image.removeAttribute('srcset'); image.removeAttribute('sizes'); image.removeAttribute('loading');
  }));

  const sourceInputs = Array.from(source.querySelectorAll<HTMLInputElement>('input'));
  clone.querySelectorAll<HTMLInputElement>('input').forEach((input, index) => {
    const original = sourceInputs[index];
    input.value = original?.value || '';
    input.setAttribute('value', input.value);
    if (input.type === 'checkbox' || input.type === 'radio') {
      input.checked = Boolean(original?.checked);
      if (input.checked) input.setAttribute('checked', ''); else input.removeAttribute('checked');
      input.disabled = true;
    } else {
      input.readOnly = true;
      input.setAttribute('aria-readonly', 'true');
    }
  });
  const sourceTextareas = Array.from(source.querySelectorAll<HTMLTextAreaElement>('textarea'));
  clone.querySelectorAll<HTMLTextAreaElement>('textarea').forEach((textarea, index) => {
    const value = sourceTextareas[index]?.value || '';
    textarea.value = value;
    textarea.textContent = value;
    textarea.readOnly = true;
    textarea.setAttribute('aria-readonly', 'true');
  });
  const sourceSelects = Array.from(source.querySelectorAll<HTMLSelectElement>('select'));
  clone.querySelectorAll<HTMLSelectElement>('select').forEach((select, index) => {
    const value = sourceSelects[index]?.value || '';
    Array.from(select.options).forEach((option) => { option.selected = option.value === value; if (option.value === value) option.setAttribute('selected', ''); else option.removeAttribute('selected'); });
    select.disabled = true;
  });
  clone.querySelectorAll<HTMLButtonElement>('button[data-page-target]').forEach((button) => {
    const target = button.getAttribute('data-page-target');
    if (!target) return;
    const anchor = document.createElement('a');
    anchor.className = button.className;
    anchor.href = `#magazine-page-${String(target).padStart(3, '0')}`;
    anchor.innerHTML = button.innerHTML;
    button.replaceWith(anchor);
  });

  const exportedAt = new Date().toISOString();
  return `<!doctype html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>EVO LABS · Tomo 01 · Conocé tu PC · Archivo A4</title>
<meta name="generator" content="EVO LABS offline editorial exporter"><meta name="exported-at" content="${exportedAt}">
<style>${cssParts.join('\n')}
.offline-notice{max-width:794px;margin:0 auto 18px;padding:12px 16px;color:#071019;background:#ffe600;font:650 11px/1.5 'Plus Jakarta Sans Variable',sans-serif}
.t01-shell button,.t01-notebook-button,.t01-back__actions{display:none!important}
.t01-index__item{text-decoration:none}.t01-page select:disabled,.t01-page input:disabled{opacity:1;color:var(--t01-ink);-webkit-text-fill-color:var(--t01-ink)}
.t01-page textarea{resize:none}
@media print{.offline-notice{display:none!important}}
</style></head><body><div class="t01-shell"><main class="t01-reader"><div class="offline-notice no-print"><strong>ARCHIVO LOCAL · TOMO 01</strong> — Fotos, diagramas, fuentes y campos completados están embebidos. Los campos son una instantánea de solo lectura exportada el ${exportedAt.slice(0, 10)}; para editar/recalcular usá la revista online. Imprimí con A4, escala 100%, márgenes ninguno y gráficos de fondo activados.</div>${clone.outerHTML}</main></div></body></html>`;
}

export async function downloadOfflineMagazine(source: HTMLElement) {
  const html = await buildOfflineMagazineHtml(source);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = 'EVO_TOMO_01_CONOCE_TU_PC_ARCHIVO_A4.html';
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { bytes: blob.size, externalAssetRefs: (html.match(/(?:src|href)=["']\/(?:assets|src)\//g) || []).length };
}
