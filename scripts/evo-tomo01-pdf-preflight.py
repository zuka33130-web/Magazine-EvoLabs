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
EXPECTED_PAGE_COUNT = 196
EXPECTED_CHAPTER_COUNT = 15


def load_structure(path: Path) -> dict:
    structure = json.loads(path.read_text(encoding='utf-8'))
    pages = structure.get('pages', [])
    if structure.get('pageCount') != EXPECTED_PAGE_COUNT or len(pages) != EXPECTED_PAGE_COUNT:
        raise SystemExit(f'Invalid integral structure: expected {EXPECTED_PAGE_COUNT} pages')
    if [page['number'] for page in pages] != list(range(1, EXPECTED_PAGE_COUNT + 1)):
        raise SystemExit('Editorial structure pages are not consecutive')
    chapters = [page for page in pages if page.get('chapterNumber')]
    expected = [f'{number:02}' for number in range(1, EXPECTED_CHAPTER_COUNT + 1)]
    if [page.get('chapterNumber') for page in chapters] != expected:
        raise SystemExit(f'Editorial structure chapter openers must be numbered 01–{EXPECTED_CHAPTER_COUNT:02} exactly once')
    blocks = {block['id']: block for block in structure.get('blocks', [])}
    for page in chapters:
        allowed = (blocks.get(page['blockId'], {}).get('chapter') or '').split('–')
        if page['chapterNumber'] not in allowed:
            raise SystemExit(f"Chapter {page['chapterNumber']} is assigned to the wrong block on p{page['number']}")
    return structure


def make_outline(structure: dict) -> list[list[object]]:
    """One unique bookmark target per physical page, grouped by curriculum block."""
    pages = structure['pages']
    blocks = {block['id']: block for block in structure['blocks']}
    special_titles = {
        '00': 'Apertura · método, seguridad, pasaporte y sumario',
        '90': 'Aparato crítico · pasaporte, índices, fuentes y licencias',
    }
    block_order = list(dict.fromkeys(page['blockId'] for page in pages[1:]))
    expected_blocks = ['00', *[f'{number:02}' for number in range(1, 16)], '90']
    if block_order != expected_blocks or structure.get('physicalBlockCount') != len(expected_blocks):
        raise SystemExit(f'Physical block sequence mismatch: {block_order}')
    outline: list[list[object]] = [[1, f"Portada · {pages[0]['navTitle']}", 1]]
    for block_id in block_order:
        block_pages = [page for page in pages if page['blockId'] == block_id and page['number'] != 1]
        first = block_pages[0]
        title = special_titles.get(block_id) or blocks[block_id]['title']
        outline.append([1, f"{title} — {first['navTitle']}", first['number']])
        for page in block_pages[1:]:
            outline.append([2, page['navTitle'], page['number']])
    targets = [entry[2] for entry in outline]
    if len(outline) != EXPECTED_PAGE_COUNT or sorted(targets) != list(range(1, EXPECTED_PAGE_COUNT + 1)):
        raise SystemExit('Curated outline does not cover every physical page exactly once')
    return outline


def make_cover(doc: pymupdf.Document, destination: Path) -> dict[str, object]:
    """Center an uncropped A4 page 1 on the public 2:3 cover canvas."""
    page = doc[0]
    scale = 840 / page.rect.width
    pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), colorspace=pymupdf.csRGB, alpha=False)
    rendered = Image.frombytes('RGB', (pix.width, pix.height), pix.samples).resize((840, 1188), Image.Resampling.LANCZOS)
    canvas = Image.new('RGB', (840, 1260), '#05080c')
    canvas.paste(rendered, (0, 36))
    destination.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(destination, format='WEBP', quality=90, method=6)
    return {'path': str(destination), 'bytes': destination.stat().st_size, 'pixels': [840, 1260], 'pageFit': [840, 1188], 'offset': [0, 36], 'sha256': sha256(destination.read_bytes()).hexdigest()}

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
    parser.add_argument('--structure', type=Path, required=True)
    parser.add_argument('--cover', type=Path)
    parser.add_argument('--render-dir', type=Path)
    parser.add_argument('--dpi', type=int, default=144)
    args = parser.parse_args()
    if args.source.resolve() == args.destination.resolve():
        raise SystemExit('Refusing to overwrite the Chromium source PDF in place.')

    structure = load_structure(args.structure)
    expected_labs = sorted(structure['labs'])
    doc = pymupdf.open(args.source)
    failures: list[str] = []
    if len(doc) != EXPECTED_PAGE_COUNT:
        failures.append(f'Expected {EXPECTED_PAGE_COUNT} pages, found {len(doc)}')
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
        'subject': 'Edición educativa integral v4.0. 196 páginas A4; 7 etapas, 15 módulos, 73 unidades, 26 protocolos A/B, 20 competencias, 7 evaluaciones y 60 fuentes.',
        'keywords': 'hardware, Windows, diagnóstico, frametime, latencia, evidencia, PowerShell, EVO LABS, Tomo 01',
        'creator': 'EVO LABS · editorial pipeline',
        'producer': 'Chromium / Skia PDF + PyMuPDF photographic optimization',
        'creationDate': "D:20261212000000+00'00'",
        'modDate': "D:20261212000000+00'00'",
    })
    doc.set_metadata(metadata)
    outline = make_outline(structure)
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
    missing_labs = [lab for lab in expected_labs if lab not in joined]
    missing_faces = []
    for lab_id, faces in structure['labPages'].items():
        for part, page_number in faces.items():
            text = output_text[page_number - 1] if page_number <= len(output_text) else ''
            if lab_id not in text or '16/16' not in text or 'RÚBRICA' not in text:
                missing_faces.append(f'{lab_id}/{part}@p{page_number}')
    if empty_pages or replacement_chars or missing_labs or missing_faces:
        failures.append(f'Text audit failed: empty={empty_pages}, replacement={replacement_chars}, labs={missing_labs}, faces={missing_faces}')
    toc = optimized.get_toc()
    if len(toc) != EXPECTED_PAGE_COUNT or sorted(entry[2] for entry in toc) != list(range(1, EXPECTED_PAGE_COUNT + 1)):
        failures.append(f'Expected {EXPECTED_PAGE_COUNT} unique curated bookmarks, found {len(toc)}')
    invalid_internal_links = [
        {'page': number, 'target': link.get('page')} for number, page in enumerate(optimized, 1)
        for link in page.get_links() if link['kind'] == pymupdf.LINK_GOTO and not 0 <= link.get('page', -1) < len(optimized)
    ]
    if invalid_internal_links:
        failures.append(f'Invalid internal PDF destinations: {invalid_internal_links[:10]}')
    catalog = optimized.xref_get_key(optimized.pdf_catalog(), 'StructTreeRoot')
    tagged = catalog[0] == 'xref' and catalog[1] != '0 0 R'
    if not tagged:
        failures.append('Tagged PDF structure was lost')

    blank_faces = []
    forbidden_evidence = ('l09-replica.csv', 'l09-abba.csv', 'a' * 64, '2026-12-12 · sesión 2', '-20%', '−20%', '10/10 y críticos')
    for lab_id, faces in structure['labPages'].items():
        page_number = faces['B']
        text = output_text[page_number - 1] if page_number <= len(output_text) else ''
        run_design = structure.get('labRunDesigns', {}).get(lab_id, 'abba')
        blank_runs = text.count('n=0') == 2 if run_design == 'abba' else ('REGISTRO DOCUMENTAL' in text and 'n=0' not in text)
        if not blank_runs or 'Seleccionar…' not in text or any(value in text for value in forbidden_evidence):
            blank_faces.append(f'{lab_id}/B@p{page_number}')
    blank_workbook = not blank_faces
    if not blank_workbook:
        failures.append(f'Public workbook is not blank on all 26 B faces: {blank_faces}')
    footer_intrusions = []
    footer_literals = {f'/ {EXPECTED_PAGE_COUNT}', 'CONOCÉ TU PC', 'NO LO CREAS. COMPRUÉBALO.', 'EVO® 2026'}
    for number in range(2, len(optimized)):
        page = optimized[number - 1]
        footer_top = page.rect.height - 22.5  # 30 CSS px at 96 CSS px/in.
        for block in page.get_text('dict')['blocks']:
            for line in block.get('lines', []):
                for span in line.get('spans', []):
                    text = span['text'].strip()
                    box = pymupdf.Rect(span['bbox'])
                    is_footer = box.y0 >= footer_top and (text in footer_literals or text == f'{number:03}')
                    if not is_footer and box.y1 > footer_top + 0.75 and box.y0 < page.rect.height:
                        footer_intrusions.append({'page': number, 'text': text[:90], 'bbox': list(box)})
    if footer_intrusions:
        failures.append(f'Body text intrudes into master footer: {footer_intrusions[:20]}')

    outside_text = []
    intentional_bleed = []
    chapter_numerals = {page['number']: page['chapterNumber'] for page in structure['pages'] if page.get('chapterNumber')}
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
    bleed_pages = {record['page'] for record in intentional_bleed}
    if len(intentional_bleed) != EXPECTED_CHAPTER_COUNT or bleed_pages != set(chapter_numerals):
        failures.append(f'Expected one intentional chapter numeral bleed on each of the {EXPECTED_CHAPTER_COUNT} openers; got {sorted(bleed_pages)}')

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
            pix.save(args.render_dir / f'p{index + 1:03}.png')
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

    cover_report = None
    if args.cover:
        cover_report = make_cover(optimized, args.cover)
        if cover_report['bytes'] < 10_000:
            failures.append('Rendered public cover candidate is unexpectedly small')

    source_bytes = args.source.stat().st_size
    output_bytes = args.destination.stat().st_size
    report = {
        'status': 'PASS' if not failures else 'FAIL',
        'source': str(args.source), 'destination': str(args.destination),
        'sourceBytes': source_bytes, 'outputBytes': output_bytes,
        'reductionPercent': round((1 - output_bytes / source_bytes) * 100, 2),
        'pages': len(optimized), 'uniquePageSizes': sorted({tuple(v) for v in sizes}),
        'metadata': optimized.metadata, 'tagged': tagged,
        'outlineEntries': len(toc), 'links': output_links, 'invalidInternalLinks': invalid_internal_links, 'cover': cover_report,
        'text': {'emptyPages': empty_pages, 'replacementChars': replacement_chars, 'missingLabs': missing_labs, 'missingFaces': missing_faces, 'blankFaces': blank_faces, 'blankWorkbook': blank_workbook, 'footerIntrusion': footer_intrusions, 'outsideMediaBox': outside_text, 'intentionalChapterBleed': intentional_bleed},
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
