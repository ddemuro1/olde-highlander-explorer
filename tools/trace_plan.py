#!/usr/bin/env python3
"""Trace Birchwood plan sheets (builder set 8/12/2026) into interior wall data.

Usage:
  python3 tools/trace_plan.py PLAN.pdf --sheet 6 --level upper --out walls-upper.json [--grid grid.png]

The plan PDF is "OH251 HomePlan Birchwood FINAL DeMuro.pdf" (17 sheets, 34x22 in, 1/4" = 1'-0", so 18 pt per
foot). Sheets: 4 = A-100 basement, 5 = A-101 first floor, 6 = A-102 second floor. Every floor plan is drawn at the
same place on its sheet, so one registration serves all of them: plan (0,0), the north-west corner of the
first-floor bounding box, sits at page point (581.98, 234.0) (top-origin), which A-101 confirms to 0.01 ft
against the app footprint (G.house, G.garage).

Walls are the filled grey paths (fill 0.839, 1 pt black stroke). They are rasterized at 8 px/ft (1/8 ft cells)
and decomposed into rectangles, the same method used for the first floor (data/interior-birchwood.js).
Rooms, doors and windows on the upper and lower levels are placed by hand from a gridded render of the sheet
(--grid) and live in data/interior-birchwood-levels.js with their provenance.
"""
import argparse, json, sys

ORIGIN = (581.98, 234.0)   # page points of plan (0, 0)
PT_PER_FT = 18.0
PX_PER_FT = 8


def wall_paths(page):
    out = []
    for o in page.curves + page.rects:
        if not o.get('fill'):
            continue
        if not str(o.get('non_stroking_color')).startswith('(0.839'):
            continue
        pts = [c[1] for c in o['path'] if c[0] in ('m', 'l')] if o.get('path') else o['pts']
        out.append([((x - ORIGIN[0]) / PT_PER_FT, (y - ORIGIN[1]) / PT_PER_FT) for x, y in pts])
    return out


def rasterize(polys, size):
    from PIL import Image, ImageDraw
    w, h = size
    img = Image.new('1', (w * PX_PER_FT, h * PX_PER_FT), 0)
    d = ImageDraw.Draw(img)
    for poly in polys:
        if len(poly) >= 3:
            d.polygon([(x * PX_PER_FT, y * PX_PER_FT) for x, y in poly], fill=1)
    return img


def rectangles(img, min_cells=2):
    """Greedy decomposition of a 1-bit mask into axis-aligned rectangles (feet)."""
    import numpy as np
    m = np.array(img, dtype=bool).copy()
    H, W = m.shape
    rects = []
    for y in range(H):
        x = 0
        while x < W:
            if not m[y, x]:
                x += 1
                continue
            x1 = x
            while x1 < W and m[y, x1]:
                x1 += 1
            y1 = y + 1
            while y1 < H and m[y1, x:x1].all():
                y1 += 1
            m[y:y1, x:x1] = False
            if (x1 - x) * (y1 - y) >= min_cells:
                rects.append([x / PX_PER_FT, y / PX_PER_FT, x1 / PX_PER_FT, y1 / PX_PER_FT])
            x = x1
    return rects


def grid_render(pdf_path, sheet, out, box=(-1, -1, 65, 63), ppf=20):
    """Render the sheet crop with a 1 ft grid in plan coordinates (labels every 5 ft)."""
    import subprocess, tempfile, os
    from PIL import Image, ImageDraw
    dpi = ppf * 72 / PT_PER_FT
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['pdftoppm', '-f', str(sheet), '-l', str(sheet), '-r', str(dpi), '-png', pdf_path, tmp + '/s'],
                       check=True, capture_output=True)
        im = Image.open(next(os.path.join(tmp, f) for f in os.listdir(tmp))).convert('RGB')
    k = dpi / 72
    x0, y0 = ORIGIN[0] * k + box[0] * ppf, ORIGIN[1] * k + box[1] * ppf
    im = im.crop((int(x0), int(y0), int(x0 + (box[2] - box[0]) * ppf), int(y0 + (box[3] - box[1]) * ppf)))
    d = ImageDraw.Draw(im, 'RGBA')
    for f in range(int(box[0]), int(box[2]) + 1):
        X = (f - box[0]) * ppf
        d.line([(X, 0), (X, im.height)], fill=(0, 120, 255, 150 if f % 5 == 0 else 45), width=1)
        if f % 5 == 0:
            d.text((X + 2, 2), str(f), fill=(0, 80, 220, 255))
    for f in range(int(box[1]), int(box[3]) + 1):
        Y = (f - box[1]) * ppf
        d.line([(0, Y), (im.width, Y)], fill=(255, 60, 0, 150 if f % 5 == 0 else 45), width=1)
        if f % 5 == 0:
            d.text((2, Y + 2), str(f), fill=(220, 40, 0, 255))
    im.save(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pdf')
    ap.add_argument('--sheet', type=int, required=True)
    ap.add_argument('--out')
    ap.add_argument('--grid')
    ap.add_argument('--box', type=float, nargs=4, default=(-1, -1, 65, 63))
    ap.add_argument('--ppf', type=int, default=20)
    a = ap.parse_args()
    if a.grid:
        grid_render(a.pdf, a.sheet, a.grid, a.box, a.ppf)
    if a.out:
        import pdfplumber
        page = pdfplumber.open(a.pdf).pages[a.sheet - 1]
        polys = wall_paths(page)
        img = rasterize(polys, (66, 64))
        rects = rectangles(img)
        json.dump({'sheet': a.sheet, 'origin': ORIGIN, 'ptPerFt': PT_PER_FT, 'pxPerFt': PX_PER_FT,
                   'polygons': [[[round(x, 3), round(y, 3)] for x, y in p] for p in polys],
                   'rects': rects}, open(a.out, 'w'))
        print(f'{len(polys)} wall paths, {len(rects)} rectangles -> {a.out}', file=sys.stderr)


if __name__ == '__main__':
    main()
