#!/usr/bin/env python3
"""Trace a builder's published floor-plan IMAGE (Tim O'Brien or Harbor Homes) into Tier 1 plan data: calibrated scale,
wall rectangles, footprint, labelled rooms. For the rest of the neighborhood only: Lot 251's Birchwood keeps its hand-built,
higher-fidelity data (tools/trace_plan.py + build_levels.py); stock Birchwood is used here only as an accuracy fixture.

  python3 tools/trace_plan_image.py sources/plans/harbor/quentin-1.png      one image, prints a summary
  python3 tools/trace_plan_image.py --all                                  every image in tools/plan-sources.json
Writes plans/traced/<builder>-<slug>-<floor>.json (tracked) and plans/qa/<...>.png (overlay, gitignored).

Plan coordinates: feet, x east, y south, origin = north-west corner of the walls' bounding box, as drawn (not mirrored:
mirroring is a placement decision, see the garage side recorded in each file).

Stages (each is a function and can be checked alone)
  1. wall_mask    walls are one flat colour per builder (tob: grey fill, harbor: solid black); an opening drops text,
                  door swings and dashed lines, which are thinner than a wall
  2. calibrate    the images carry no usable scale bar, so scale comes from what is printed:
                    harbor  every image is rendered at 24.0 px/ft (dozens of labelled rooms agree); labels only confirm it
                    tob     tier A: >= 3 printed room sizes agree with the walled boxes around them
                            tier B: the garage's printed width against its side walls (labels run up to ~2.5% off the drawn faces)
                            tier C: wall thickness / 0.5 ft (a drawing standard, +-5%)
                  The tier and its evidence go into the output. tools/plan-trace-config.json can force a scale per image.
  3. walls, footprint, rooms, QA overlay
Needs numpy, Pillow, scipy and (for labels) rapidocr-onnxruntime: tools/requirements-trace.txt.
"""
import json, os, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'plans', 'traced')
QA = os.path.join(ROOT, 'plans', 'qa')
CONFIG = os.path.join(ROOT, 'tools', 'plan-trace-config.json')
HARBOR_SCALE = 24.0     # px per ft, the Harbor renderer's fixed scale
WALL_FT = 0.5           # exterior wall thickness drawn by both builders (Birchwood data: extT 0.5)
MIN_VOTES, AGREE = 3, 0.03


def load(path):
    return np.array(Image.open(path).convert('RGB'))


# ----------------------------------------------------------------------------- 1. walls
def raw_mask(rgb, style):
    g = rgb.astype(int)
    if style == 'harbor':                      # solid black walls on coloured rooms
        return g.max(2) < 75
    grey = g.mean(2)                           # tob: mid-grey fill, or black on some images (second floors)
    neutral = (g.max(2) - g.min(2)) < 16
    mid, black = (grey > 85) & (grey < 150) & neutral, (grey < 40) & neutral
    return black if black.sum() > 2 * mid.sum() else mid


def _runs(m):
    """Start and end columns of every horizontal run of True in a 2-D mask, row by row."""
    d = np.diff(np.pad(m.astype(np.int8), ((0, 0), (1, 1))), axis=1)
    ys, xs = np.where(d == 1)
    ye, xe = np.where(d == -1)
    return ys, xs, xe


def wall_thickness(mask):
    """Most common run length of wall pixels, weighted by length: walls dominate the area, text and lines don't."""
    hist = np.zeros(80)
    for m in (mask, mask.T):
        _, xs, xe = _runs(m)
        lengths = xe - xs
        lengths = lengths[(lengths >= 2) & (lengths < 80)]
        hist += np.bincount(lengths, minlength=80)[:80] * np.arange(80)
    return int(np.argmax(hist[2:]) + 2)


def opened(mask, k):
    img = Image.fromarray((mask * 255).astype('uint8'))
    return np.array(img.filter(ImageFilter.MinFilter(k | 1)).filter(ImageFilter.MaxFilter(k | 1))) > 0


def wall_mask(rgb, style):
    raw = raw_mask(rgb, style)
    t = wall_thickness(raw)
    return opened(raw, max(3, int(round(t * 0.6)))), t


# ----------------------------------------------------------------------------- 2. scale from printed sizes
_PRIMES = str.maketrans({'′': "'", '’': "'", '‘': "'", '`': "'", '″': '"', '”': '"', '“': '"', '°': '"', '×': 'x', 'X': 'x'})


def _side(s):
    """'13'-6"' / '12-10°' / '1148' -> feet, or None."""
    d = re.findall(r'\d+', s)
    if not d:
        return None
    if len(d) >= 2:
        ft, inch = int(d[0]), int(d[1])
    else:
        t = d[0]
        if len(t) <= 2: ft, inch = int(t), 0
        elif len(t) == 3: ft, inch = int(t[0]), int(t[1:])
        elif len(t) == 4: ft, inch = int(t[:2]), int(t[2:])
        else: return None
    if inch > 11 or not 3 <= ft <= 40:
        return None
    return ft + inch / 12.0


def parse_dims(text):
    t = text.translate(_PRIMES)
    if 'x' not in t:
        return None
    a, b = t.split('x', 1)
    fa, fb = _side(a), _side(b)
    return (fa, fb) if fa and fb else None


def read_labels(path):
    from rapidocr_onnxruntime import RapidOCR
    res, _ = RapidOCR()(path)
    out = []
    for box, txt, conf in res or []:
        xs, ys = [p[0] for p in box], [p[1] for p in box]
        out.append(dict(text=txt, conf=float(conf), cx=sum(xs) / 4, cy=sum(ys) / 4, w=max(xs) - min(xs), h=max(ys) - min(ys)))
    return out


def box_around(mask, cx, cy, h):
    """Walled extent around a point, per axis: median clear width / height over a fan of rays. An axis whose rays
    disagree (they left through a door, a window, or an open side) comes back None. Returns (width, height)."""
    H, W = mask.shape
    cx, cy = int(cx), int(cy)

    def clear(line, centre):
        lo = next((i for i in range(centre, -1, -1) if line[i]), None)
        hi = next((i for i in range(centre, len(line)) if line[i]), None)
        return None if lo is None or hi is None else hi - lo - 1

    ws, hs = [], []
    step = max(2, int(h * 0.6))
    for off in range(-4, 5):
        y, x = min(max(cy + off * step, 0), H - 1), min(max(cx + off * step, 0), W - 1)
        w, d = clear(mask[y], cx), clear(mask[:, x], cy)
        if w: ws.append(w)
        if d: hs.append(d)

    def tight(v):
        if len(v) < 5:
            return None
        m = float(np.median(v))
        return m if sum(abs(q - m) <= 0.03 * m for q in v) >= 5.4 else None

    return tight(ws), tight(hs)


def label_votes(mask, labels):
    """[(text, candidate scales, both axes agreed, label)] for every dimension label whose walled box could be measured."""
    per = []
    for L in labels:
        dims = parse_dims(L['text'])
        if not dims:
            continue
        W, D = box_around(mask, L['cx'], L['cy'], L['h'])
        if W is None and D is None:
            continue
        cs, dual = [], False
        if W is not None and D is not None:
            for a, b in (dims, dims[::-1]):
                s1, s2 = W / a, D / b
                if abs(s1 - s2) <= 0.04 * max(s1, s2):
                    cs.append(0.5 * (s1 + s2)); dual = True
        if not cs:
            for ext in (W, D):
                if ext is not None:
                    cs += [ext / dims[0], ext / dims[1]]
        per.append((L['text'], cs, dual, L))
    return per


def consensus(per, near=None, tol=0.12):
    """The scale the most distinct labels support (restricted to within `tol` of a prior when one is given)."""
    pool = sorted(c for _, cs, _, _ in per for c in cs if near is None or abs(c - near) <= tol * near)
    if not pool:
        return None
    sup = lambda s: [t for t, cs, _, _ in per if any(abs(c - s) <= AGREE * s for c in cs)]
    best = max(pool, key=lambda s: (len(sup(s)), sum(d for _, cs, d, _ in per if any(abs(c - s) <= AGREE * s for c in cs))))
    near_c = [c for _, cs, _, _ in per for c in cs if abs(c - best) <= AGREE * best]
    s = float(np.median(near_c))
    return dict(scale=s, votes=len(sup(s)), spread=(max(near_c) - min(near_c)) / s, supporting=sup(s))


def garage_scale(mask, labels):
    """Scale from the garage: its side walls always exist even though the door side is open. The printed dims sit
    just below the word 'Garage'; the two printed sides are nearly equal, so either matches the width."""
    for L in labels:
        if L['text'].strip().lower().startswith('garage'):
            for M in labels:
                dims = parse_dims(M['text'])
                if dims and abs(M['cx'] - L['cx']) < 1.5 * max(L['w'], 60) and 0 < M['cy'] - L['cy'] < 6 * max(L['h'], 20):
                    W, _ = box_around(mask, M['cx'], M['cy'], M['h'])
                    if W:
                        return dict(scale=W / (0.5 * (dims[0] + dims[1])), label=M['text'], width_px=W)
    return None


def subpixel_thickness(rgb, mask, style):
    """Wall thickness in px: run lengths of the opened mask plus the grey coverage of the pixels just outside each run."""
    g = rgb.astype(float).mean(2)
    cov = np.clip((255 - g) / (255 - (128 if style == 'tob' else 0)), 0, 1)
    vals = []
    for m, c in ((mask, cov), (mask.T, cov.T)):
        ys, xs, xe = _runs(m)
        n = min(len(xs), len(xe))
        for y, a, b in zip(ys[:n], xs[:n], xe[:n]):
            L = b - a
            if 3 <= L <= 30:
                left = c[y, a - 1] if a > 0 else 0
                right = c[y, b] if b < c.shape[1] else 0
                vals.append(L + left + right)
    v = np.array(vals)
    if not len(v):
        return None
    h, edges = np.histogram(v, bins=np.arange(2, 32, 0.5))
    i = int(np.argmax(h))
    sel = v[(v >= edges[i] - 0.5) & (v <= edges[i] + 1.0)]
    return float(np.median(sel))


def _override(o):
    """A config entry is a number, or {scale, tier?, note?} (the driver uses the latter to hand a floor its sibling's scale)."""
    o = o if isinstance(o, dict) else dict(scale=o)
    return dict(scale=float(o['scale']), tier=o.get('tier', 'manual'), method=o.get('note', 'config override'))


def calibrate(rgb, mask, t, labels, style, override=None):
    """Returns dict(scale, tier, method, estimates, ...). Every estimate that can be made is recorded, so their agreement
    (and any systematic bias between them) can be checked across plans; the highest tier available sets the scale."""
    per = label_votes(mask, labels)
    est = {}
    if style == 'harbor':
        c = consensus(per, near=HARBOR_SCALE, tol=0.04)
        if c:
            est['labels'] = dict(scale=round(c['scale'], 3), votes=c['votes'])
        out = dict(scale=HARBOR_SCALE, tier='A', method='harbor fixed scale', estimates=est)
        return dict(out, **_override(override)) if override else out
    ts = subpixel_thickness(rgb, mask, style)
    prior = ts / WALL_FT if ts else None
    if prior:
        est['thickness'] = dict(scale=round(prior, 3), px=round(ts, 2))
    c = consensus(per, near=prior, tol=0.12) if prior else consensus(per)
    if c:
        est['labels'] = dict(scale=round(c['scale'], 3), votes=c['votes'], spread=round(c['spread'], 4), supporting=c['supporting'])
    g = garage_scale(mask, labels)
    if g and (not prior or abs(g['scale'] - prior) <= 0.12 * prior):
        est['garage'] = dict(scale=round(g['scale'], 3), label=g['label'])
    if override:
        return dict(_override(override), estimates=est)
    if c and c['votes'] >= MIN_VOTES:
        return dict(scale=c['scale'], tier='A', method='printed room sizes', estimates=est)
    if 'garage' in est:
        return dict(scale=est['garage']['scale'], tier='B', method='garage width', estimates=est)
    if prior:
        return dict(scale=prior, tier='C', method='wall thickness / 0.5 ft', estimates=est)
    return dict(scale=None, tier='none', method='nothing usable', estimates=est)


# ----------------------------------------------------------------------------- 3. geometry in feet
def slab_rects(mask):
    """Decompose a boolean mask into pixel rectangles (rows with identical runs merge downward)."""
    rects, open_ = [], {}
    H = mask.shape[0]
    for y in range(H + 1):
        runs = []
        if y < H:
            d = np.diff(np.pad(mask[y].astype(np.int8), 1))
            runs = list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))
        nxt = {}
        for r in runs:
            nxt[r] = open_.pop(r) if r in open_ else y
        for r, y0 in open_.items():
            rects.append((int(r[0]), int(y0), int(r[1]), y))
        open_ = nxt
    return rects


def to_feet(rects, x0, y0, s, snap=16):
    q = lambda v: round(v * snap) / snap
    return [[q((a - x0) / s), q((b - y0) / s), q((c - x0) / s), q((d - y0) / s)] for a, b, c, d in rects]


def footprint_mask(mask):
    """Orthogonal hull of the walls: each row from its first to its last wall pixel, intersected with the same by columns.
    Exact for rectilinear houses without courtyards; closes the garage's open door side and porch gaps."""
    from scipy import ndimage as ndi
    big = ndi.binary_dilation(mask, iterations=1)
    lab, n = ndi.label(big)
    sizes = ndi.sum(big, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, v in enumerate(sizes) if v >= 0.02 * sizes.max()])
    rows = np.zeros_like(keep)
    cols = np.zeros_like(keep)
    for y in range(keep.shape[0]):
        xs = np.where(keep[y])[0]
        if len(xs): rows[y, xs[0]:xs[-1] + 1] = True
    for x in range(keep.shape[1]):
        ys = np.where(keep[:, x])[0]
        if len(ys): cols[ys[0]:ys[-1] + 1, x] = True
    return rows & cols


NAME = re.compile(r"^[A-Za-z][A-Za-z .&/'-]{2,28}$")


def rooms_from_labels(labels, x0, y0, s):
    """Room names with the printed size found just below them. Positions are label centres in feet; names are as printed."""
    dims = [(L, parse_dims(L['text'])) for L in labels]
    dims = [(L, d) for L, d in dims if d]
    out = []
    for L in labels:
        name = L['text'].strip()
        if parse_dims(name) or not NAME.match(name) or name.lower().startswith(('first', 'second', 'f.c')):
            continue
        near = [(M, d) for M, d in dims if abs(M['cx'] - L['cx']) < 1.2 * max(L['w'], M['w']) and 0 < M['cy'] - L['cy'] < 3.2 * max(L['h'], M['h'])]
        near.sort(key=lambda p: p[0]['cy'] - L['cy'])
        r = dict(name=name.title(), at=[round((L['cx'] - x0) / s, 2), round((L['cy'] - y0) / s, 2)])
        if near:
            r['printed'] = [round(near[0][1][0], 3), round(near[0][1][1], 3)]
        out.append(r)
    return out


def qa_overlay(rgb, walls_px, fp, path):
    from scipy import ndimage as ndi
    im = Image.fromarray(rgb).convert('RGBA')
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for a, b, c, e in walls_px:
        d.rectangle([a, b, c - 1, e - 1], fill=(220, 30, 30, 110))
    edge = fp & ~ndi.binary_erosion(fp, iterations=2)
    for y, x in zip(*np.where(edge)):
        d.point((int(x), int(y)), fill=(20, 80, 230, 255))
    Image.alpha_composite(im, ov).convert('RGB').save(path)


# ----------------------------------------------------------------------------- driver
def trace(path, builder, slug, floor, sha256=None, url=None, config=None, write=True):
    config = config or {}
    rgb = load(path)
    mask, t = wall_mask(rgb, builder)
    labels = read_labels(path)
    key = '%s/%s-%d' % (builder, slug, floor)
    cal = calibrate(rgb, mask, t, labels, builder, config.get(key))
    res = dict(builder=builder, slug=slug, floor=floor, key=key,
               source=dict(file=os.path.relpath(path, ROOT), sha256=sha256, url=url),
               image=dict(w=int(rgb.shape[1]), h=int(rgb.shape[0])), calibration=cal)
    if cal['scale'] is None:
        res['flags'] = ['no scale']
        return res
    s = cal['scale']
    ys, xs = np.where(mask)
    if not len(xs):
        res['flags'] = ['no walls detected']
        return res
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    rects = slab_rects(mask)
    fp = footprint_mask(mask)
    fprects = slab_rects(fp)
    gl = next((L for L in labels if L['text'].strip().lower().startswith('garage')), None)
    res.update(origin_px=[x0, y0], scale_px_per_ft=round(s, 3), bbox_ft=[round((x1 - x0) / s, 2), round((y1 - y0) / s, 2)],
               footprint_area_sqft=round(float(fp.sum()) / s / s, 1),
               garage_side=None if gl is None else ('center' if abs(gl['cx'] - (x0 + x1) / 2) < 0.12 * (x1 - x0) else 'left' if gl['cx'] < (x0 + x1) / 2 else 'right'),
               walls=to_feet(rects, x0, y0, s), footprint=to_feet(fprects, x0, y0, s), rooms=rooms_from_labels(labels, x0, y0, s),
               provenance=dict(walls='traced from image', footprint='orthogonal hull of walls', rooms='OCR labels',
                               doors='not detected', windows='not detected', stairs='not detected', ceilings='not detected'),
               flags=[] if cal['tier'].rstrip('*') in ('A', 'manual') else ['scale tier %s: check against the QA overlay' % cal['tier']])
    if write:
        os.makedirs(OUT, exist_ok=True); os.makedirs(QA, exist_ok=True)
        json.dump(res, open(os.path.join(OUT, '%s-%s-%d.json' % (builder, slug, floor)), 'w'), separators=(',', ':'))
        qa_overlay(rgb, rects, fp, os.path.join(QA, '%s-%s-%d.png' % (builder, slug, floor)))
    return res


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('image', nargs='?')
    ap.add_argument('--builder')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--no-write', action='store_true')
    a = ap.parse_args()
    config = json.load(open(CONFIG)) if os.path.exists(CONFIG) else {}
    jobs = []
    if a.all:
        man = json.load(open(os.path.join(ROOT, 'tools', 'plan-sources.json')))
        for p in man['plans']:
            if p['role'] == 'fixture':
                continue                              # Lot 251's own plan: not built from the stock image
            for f in p['floors']:
                jobs.append((os.path.join(ROOT, f['file']), p['builder'], p['slug'], f['floor'], f['sha256'], f['url']))
    else:
        b = a.builder or ('harbor' if os.sep + 'harbor' + os.sep in a.image else 'tob')
        m = re.match(r'(.+)-(\d+)\.\w+$', os.path.basename(a.image))
        jobs.append((a.image, b, m.group(1), int(m.group(2)), None, None))
    rank = {'A': 3, 'manual': 3, 'B': 2, 'C': 1, 'none': 0}
    first = {}
    for job in jobs:
        path, b, slug, floor, sha, url = job
        first[(b, slug, floor)] = trace(path, b, slug, floor, sha, url, config, write=False)
    # Floors of one plan are exported at one scale (acacia and alpine agree to ~1% between floors), so a floor whose own
    # estimate is weaker takes the best floor's scale.
    extra = dict(config)
    for (b, slug, floor), r in first.items():
        sibs = [q for (bb, ss, ff), q in first.items() if (bb, ss) == (b, slug) and ff != floor and q['calibration']['scale']]
        best = max(sibs, key=lambda q: rank[q['calibration']['tier'].rstrip('*')], default=None)
        mine = rank[r['calibration']['tier'].rstrip('*')]
        if best and rank[best['calibration']['tier'].rstrip('*')] == mine == 1 and floor > 1 and best['floor'] == 1 \
                and abs(best['calibration']['scale'] / r['calibration']['scale'] - 1) > .08:
            mine = 0                      # two thickness-only guesses that disagree: trust the ground floor's
        if b == 'tob' and best and rank[best['calibration']['tier'].rstrip('*')] > mine and r['key'] not in config:
            extra[r['key']] = dict(scale=best['calibration']['scale'], tier=best['calibration']['tier'].rstrip('*') + '*',
                                   note='inherited from floor %d (tier %s)' % (best['floor'], best['calibration']['tier']))
    for path, b, slug, floor, sha, url in jobs:
        r = trace(path, b, slug, floor, sha, url, extra, write=not a.no_write)
        c = r['calibration']
        print('%-7s %-12s f%d  scale %-7s tier %-6s %-30s walls %-4s bbox %s  garage %s' % (
            b, slug, floor, round(c['scale'], 2) if c['scale'] else None, c['tier'], c['method'][:30], len(r.get('walls', [])),
            r.get('bbox_ft'), r.get('garage_side')))


if __name__ == '__main__':
    main()
