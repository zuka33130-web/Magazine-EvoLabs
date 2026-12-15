#!/usr/bin/env python3
"""Optimize and independently audit the Chromium-generated EVO Tomo 01 PDF.

Requires PyMuPDF >= 1.24 and Pillow. Text, vectors, links and document tags stay
intact; only losslessly Flate-encoded photographic RGB streams are re-encoded as
high-quality JPEG. The source PDF is never modified in place.
"""
from __future__ import annotations

import argparse
from collections import Counter
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import statistics

import pymupdf
from PIL import Image, ImageChops, ImageStat

A4 = (595.0, 842.0)
EXPECTED_LABS = [
    'EVO-L01', 'EVO-M01', 'EVO-L02', 'EVO-M02', 'EVO-M03', 'EVO-L03',
    'EVO-M04', 'EVO-M05', 'EVO-L04', 'EVO-M06', 'EVO-L05', 'EVO-L06',
    'EVO-L07', 'EVO-L08', 'EVO-M07', 'EVO-L09', 'EVO-M08',
]

# One bookmark per physical page, grouped exactly as the printed index on P07.
SECTIONS = [
    ('Portada', 1, [('Conocé tu PC · de cero a laboratorio', 1)]),
    ('Apertura & método', 2, [
        ('Manifiesto · Tu PC no necesita fe', 2),
        ('Pacto de lectura · Dos velocidades', 3),
        ('Método EVO · De la sospecha a la evidencia', 4),
        ('EVO-L01 · Prueba cero', 5),
        ('Sistema EVO · Bitácora local y soberanía', 6),
        ('Sumario completo · Mapa del tomo', 7),
    ]),
    ('Fundamentos & Cap. I · Arquitectura', 8, [
        ('Topología · Las piezas no flotan', 8),
        ('EVO-M01 · Slots de RAM 1/3 y 2/4', 9),
        ('Cap. I · ¿Qué PC tenés realmente?', 10),
        ('Cuatro cifras que parecen completas', 11),
        ('EVO-L02 · Inventario CIM', 12),
        ('EVO-M02 · Núcleos en MSConfig', 13),
        ('Tu PC en una página · Ficha forense', 14),
    ]),
    ('Cap. II · Recorrido del dato', 15, [
        ('Cómo trabajan juntos los componentes', 15),
        ('Latencia y ancho de banda no son lo mismo', 16),
        ('EVO-M03 · ReBAR / SAM forzado', 17),
    ]),
    ('Cap. III · FPS, frametime y latencia', 18, [
        ('Cuando los FPS mienten', 18),
        ('EVO-L03 · Cola de render', 19),
        ('EVO-M04 · FPS ilimitados y V-Sync', 20),
    ]),
    ('Cap. IV · Potencia y límites sostenidos', 21, [
        ('El boost es una negociación', 21),
        ('Los tres muros del rendimiento sostenido', 22),
        ('EVO-M05 · Ventiladores al 100 %', 23),
    ]),
    ('Cap. V · Windows y hardware', 24, [
        ('Windows no vive fuera del hardware', 24),
        ('EVO-L04 · ISR / DPC', 25),
        ('EVO-M06 · Debloaters e ISO recortadas', 26),
    ]),
    ('Dossier Windows reversible', 27, [
        ('EVO-L05 · Checkpoint basal', 27),
        ('Dossier 02 · Puertas del arranque', 28),
        ('EVO-L06 · Autoinicio', 29),
        ('Dossier 04 · Operación 100 programas', 30),
        ('Dossier 05 · Aplicaciones en segundo plano', 31),
        ('Dossier 06 · Servicios', 32),
        ('EVO-L07 · Ensayo SysMain', 33),
        ('Dossier 08 · Tareas programadas', 34),
        ('Dossier 09 · Temporales y espacio libre', 35),
        ('Dossier 10 · WinSxS y DISM', 36),
        ('Dossier 11 · Micro-tweaks', 37),
        ('EVO-L08 · Checkpoint final B', 38),
    ]),
    ('Cap. VI · Método deductivo', 39, [
        ('No cambies cinco cosas para encontrar una causa', 39),
        ('Árbol forense · Seguí el síntoma', 40),
        ('EVO-M07 · DDU en cada driver', 41),
    ]),
    ('Cap. VII · Método científico y evidencia', 42, [
        ('La mejor captura es la que otro puede refutar', 42),
        ('EVO-L09 · Ensayo A/B', 43),
        ('EVO-M08 · Plan Máximo rendimiento', 44),
    ]),
    ('Fuentes, licencias y cierre', 45, [
        ('Fuentes primarias, procedencia y créditos', 45),
        ('Contratapa · Menos mitos, más pruebas', 46),
    ]),
]


def make_outline() -> list[list[object]]:
    outline: list[list[object]] = []
    for section, page, entries in SECTIONS:
        outline.append([1, section, page])
        for title, target in entries:
            if target != page:
                outline.append([2, title, target])
    return outline


def link_summary(doc: pymupdf.Document) -> dict[str, int]:
    kinds = Counter(link['kind'] for page in doc for link in page.get_links())
    return {
        'total': sum(kinds.values()),
        'uri': kinds[pymupdf.LINK_URI],
        'internal': kinds[pymupdf.LINK_GOTO] + kinds[pymupdf.LINK_NAMED],
    }


def image_pixels(doc: pymupdf.Document, xref: int) -> tuple[Image.Image, int]:
    extracted = doc.extract_image(xref)
    image = Image.open(BytesIO(extracted['image']))
    image.load()
    smask = next((item[1] for page in doc for item in page.get_images(full=True) if item[0] == xref), 0)
    return image, smask


def optimize_images(doc: pymupdf.Document) -> dict[str, object]:
    xrefs = sorted({item[0] for page in doc for item in page.get_images(full=True)})
    cache: dict[str, bytes] = {}
    converted = []
    skipped = []
    for xref in xrefs:
        image, smask = image_pixels(doc, xref)
        if image.mode not in ('RGB', 'L') or image.width * image.height < 40_000:
            skipped.append({'xref': xref, 'reason': 'palette/CMYK or small thumbnail'})
            continue
        rgb = image.convert('RGB')
        digest = sha256(rgb.tobytes()).hexdigest()
        if digest not in cache:
            buf = BytesIO()
            rgb.save(buf, format='JPEG', quality=90, subsampling=1, optimize=True, dpi=(150, 150))
            cache[digest] = buf.getvalue()
        before = len(doc.xref_stream(xref) or b'')
        stored_before = len(doc.xref_stream_raw(xref) or b'')
        # Mutate only the stream/filter. Keeping Width, ColorSpace and SMask is
        # essential for the treated cover photograph and ICC-based Commons assets.
        doc.update_stream(xref, cache[digest], compress=False)
        doc.xref_set_key(xref, 'Filter', '/DCTDecode')
        doc.xref_set_key(xref, 'DecodeParms', 'null')
        converted.append({'xref': xref, 'size': [rgb.width, rgb.height], 'smask': bool(smask), 'beforeRaw': before, 'beforeStored': stored_before, 'after': len(cache[digest])})
    return {
        'uniqueBefore': len(xrefs),
        'convertedOccurrences': len(converted),
        'uniquePhotographs': len(cache),
        'jpegBytes': sum(len(value) for value in cache.values()),
        'converted': converted,
        'skipped': skipped,
    }


def audit_rendered_images(doc: pymupdf.Document) -> list[dict[str, object]]:
    checks = []
    for page_number, page in enumerate(doc, 1):
        seen = set()
        for item in page.get_images(full=True):
            xref, width, height = item[0], item[2], item[3]
            for rect in page.get_image_rects(xref):
                key = (xref, tuple(round(v, 2) for v in rect))
                if key in seen or rect.width < 4 or rect.height < 4:
                    continue
                seen.add(key)
                pix = page.get_pixmap(clip=rect, dpi=72, colorspace=pymupdf.csRGB, alpha=False)
                rendered = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
                stat = ImageStat.Stat(rendered.convert('L'))
                checks.append({
                    'page': page_number, 'xref': xref, 'pixels': [width, height],
                    'rect': [round(v, 2) for v in rect], 'mean': round(stat.mean[0], 2),
                    'stddev': round(stat.stddev[0], 2),
                })
    return checks


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    parser.add_argument('--report', type=Path, required=True)
    parser.add_argument('--render-dir', type=Path)
    parser.add_argument('--dpi', type=int, default=144)
    args = parser.parse_args()
    if args.source.resolve() == args.destination.resolve():
        raise SystemExit('Refusing to overwrite the Chromium source PDF in place.')

    doc = pymupdf.open(args.source)
    failures: list[str] = []
    if len(doc) != 46:
        failures.append(f'Expected 46 pages, found {len(doc)}')
    sizes = [[round(page.rect.width, 2), round(page.rect.height, 2)] for page in doc]
    bad_sizes = [i + 1 for i, (w, h) in enumerate(sizes) if abs(w - A4[0]) > 1 or abs(h - A4[1]) > 1]
    if bad_sizes:
        failures.append(f'Non-A4 pages: {bad_sizes}')
    source_links = link_summary(doc)
    source_text = [page.get_text() for page in doc]
    images = optimize_images(doc)

    metadata = doc.metadata
    metadata.update({
        'title': 'EVO LABS — Tomo 01 — Conocé tu PC: de cero a laboratorio',
        'author': 'EVO LABS',
        'subject': 'Manual de campo de hardware, Windows y método A/B. 46 páginas A4; 9 laboratorios y 8 expedientes de mito.',
        'keywords': 'hardware, Windows, diagnóstico, frametime, latencia, evidencia, PowerShell, EVO LABS, Tomo 01',
        'creator': 'EVO LABS · editorial pipeline',
        'producer': 'Chromium / Skia PDF + PyMuPDF photographic optimization',
        'creationDate': "D:20261212000000+00'00'",
        'modDate': "D:20261212000000+00'00'",
    })
    doc.set_metadata(metadata)
    outline = make_outline()
    doc.set_toc(outline, collapse=1)
    args.destination.parent.mkdir(parents=True, exist_ok=True)
    doc.save(args.destination, garbage=4, clean=True, deflate=True, use_objstms=1)
    doc.close()

    optimized = pymupdf.open(args.destination)
    output_links = link_summary(optimized)
    if output_links != source_links:
        failures.append(f'Link mismatch: {source_links} -> {output_links}')
    output_text = [page.get_text() for page in optimized]
    if output_text != source_text:
        failures.append('Text extraction changed during optimization')
    empty_pages = [i + 1 for i, text in enumerate(output_text) if len(text.strip()) < 20]
    replacement_chars = sum(text.count('\ufffd') for text in output_text)
    joined = '\n'.join(output_text)
    missing_labs = [lab for lab in EXPECTED_LABS if lab not in joined]
    if empty_pages or replacement_chars or missing_labs:
        failures.append(f'Text audit failed: empty={empty_pages}, replacement={replacement_chars}, labs={missing_labs}')
    if len(optimized.get_toc()) != 46:
        failures.append(f'Expected 46 curated bookmarks, found {len(optimized.get_toc())}')
    catalog = optimized.xref_get_key(optimized.pdf_catalog(), 'StructTreeRoot')
    tagged = catalog[0] == 'xref' and catalog[1] != '0 0 R'
    if not tagged:
        failures.append('Tagged PDF structure was lost')

    p43_text = output_text[42] if len(output_text) >= 43 else ''
    blank_workbook = p43_text.count('n=0') == 2 and 'Sesión 2' not in p43_text and '-20%' not in p43_text and '−20%' not in p43_text
    if not blank_workbook:
        failures.append('Public P43 workbook is not blank')
    footer_intrusions = []
    footer_literals = {'/ 46', 'CONOCÉ TU PC', 'NO LO CREAS. COMPRUÉBALO.', 'EVO® 2026'}
    for number in range(2, min(45, len(optimized)) + 1):
        page = optimized[number - 1]
        footer_top = page.rect.height - 22.5  # 30 CSS px at 96 CSS px/in.
        for block in page.get_text('dict')['blocks']:
            for line in block.get('lines', []):
                for span in line.get('spans', []):
                    text = span['text'].strip()
                    box = pymupdf.Rect(span['bbox'])
                    is_footer = box.y0 >= footer_top and (text in footer_literals or text == f'{number:02}')
                    if not is_footer and box.y1 > footer_top + 0.75 and box.y0 < page.rect.height:
                        footer_intrusions.append({'page': number, 'text': text[:90], 'bbox': list(box)})
    if footer_intrusions:
        failures.append(f'Body text intrudes into master footer: {footer_intrusions}')

    outside_text = []
    intentional_bleed = []
    chapter_numerals = {10: '01', 15: '02', 18: '03', 21: '04', 24: '05', 39: '06', 42: '07'}
    for number, page in enumerate(optimized, 1):
        rect = page.rect
        for block in page.get_text('dict')['blocks']:
            for line in block.get('lines', []):
                for span in line.get('spans', []):
                    box = pymupdf.Rect(span['bbox'])
                    if box.x0 < -1 or box.y0 < -1 or box.x1 > rect.width + 1 or box.y1 > rect.height + 1:
                        record = {'page': number, 'text': span['text'][:80], 'bbox': list(box)}
                        is_chapter_bleed = (
                            chapter_numerals.get(number) == span['text'].strip()
                            and span.get('size', 0) > 100
                            and -40 <= box.y0 < 0 and box.y1 <= rect.height
                            and 0 <= box.x0 and box.x1 <= rect.width + 1
                        )
                        (intentional_bleed if is_chapter_bleed else outside_text).append(record)
    if outside_text:
        failures.append(f'{len(outside_text)} text spans outside MediaBox')

    image_checks = audit_rendered_images(optimized)
    blank_images = [item for item in image_checks if item['stddev'] < 5]
    if blank_images:
        failures.append(f'Blank/solid rendered photographs: {blank_images}')
    filters = Counter()
    for page in optimized:
        for item in page.get_images(full=True):
            filters[optimized.xref_get_key(item[0], 'Filter')[1]] += 1

    comparison = {'maxMeanAbsDiff': 0.0, 'meanMeanAbsDiff': 0.0, 'pagesOverTolerance': []}
    if args.render_dir:
        args.render_dir.mkdir(parents=True, exist_ok=True)
        raw = pymupdf.open(args.source)
        diffs = []
        for index, page in enumerate(optimized):
            pix = page.get_pixmap(dpi=args.dpi, colorspace=pymupdf.csRGB, alpha=False)
            pix.save(args.render_dir / f'p{index + 1:02}.png')
            raw_pix = raw[index].get_pixmap(dpi=96, colorspace=pymupdf.csRGB, alpha=False)
            out_pix = page.get_pixmap(dpi=96, colorspace=pymupdf.csRGB, alpha=False)
            a = Image.frombytes('RGB', (raw_pix.width, raw_pix.height), raw_pix.samples)
            b = Image.frombytes('RGB', (out_pix.width, out_pix.height), out_pix.samples)
            mean_diff = sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3
            diffs.append(mean_diff)
            if mean_diff > 1.5:
                comparison['pagesOverTolerance'].append({'page': index + 1, 'meanAbsDiff': round(mean_diff, 4)})
        raw.close()
        comparison['maxMeanAbsDiff'] = round(max(diffs), 4)
        comparison['meanMeanAbsDiff'] = round(statistics.mean(diffs), 4)
        comparison['perPage'] = [round(value, 4) for value in diffs]
        if comparison['pagesOverTolerance']:
            failures.append(f"Visual drift above 1.5/255: {comparison['pagesOverTolerance']}")

    source_bytes = args.source.stat().st_size
    output_bytes = args.destination.stat().st_size
    report = {
        'status': 'PASS' if not failures else 'FAIL',
        'source': str(args.source), 'destination': str(args.destination),
        'sourceBytes': source_bytes, 'outputBytes': output_bytes,
        'reductionPercent': round((1 - output_bytes / source_bytes) * 100, 2),
        'pages': len(optimized), 'uniquePageSizes': sorted({tuple(v) for v in sizes}),
        'metadata': optimized.metadata, 'tagged': tagged,
        'outlineEntries': len(optimized.get_toc()), 'links': output_links,
        'text': {'emptyPages': empty_pages, 'replacementChars': replacement_chars, 'missingLabs': missing_labs, 'blankWorkbook': blank_workbook, 'footerIntrusion': footer_intrusions, 'outsideMediaBox': outside_text, 'intentionalChapterBleed': intentional_bleed},
        'images': {**images, 'filtersAfter': dict(filters), 'rendered': image_checks, 'blank': blank_images},
        'visualComparison96dpi': comparison,
        'renderDpi': args.dpi if args.render_dir else None,
        'failures': failures,
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    optimized.close()
    print(json.dumps({k: v for k, v in report.items() if k not in ('images', 'visualComparison96dpi')}, ensure_ascii=False, indent=2))
    print(json.dumps({'images': {k: v for k, v in report['images'].items() if k not in ('converted', 'rendered')}, 'visualMaxMeanAbsDiff': comparison['maxMeanAbsDiff']}, ensure_ascii=False, indent=2))
    return 0 if not failures else 1


if __name__ == '__main__':
    raise SystemExit(main())
