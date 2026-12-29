#!/usr/bin/env python3
"""Turn plans/traced/*.json into site/data/traced-plans.js for the plans that sit on a lot in tools/lot-plans.json.

For each plan's first floor (what the app can walk) this
  * rotates the drawing so the front (the side the Porch/Foyer labels are on) is at the bottom,
  * finds the openings in the exterior wall: every gap in the outer wall is a window, except the widest gap that lines up
    with the Garage label on the front wall (the overhead door) and the gap nearest the Foyer/Porch label (the front door),
  * keeps walls, footprint rects and room labels in feet, origin at the top-left of the footprint, y down, front at the bottom.
Doorways between rooms are already the gaps in the traced interior walls, so they need no detection.

Usage: python3 -I tools/build_traced_data.py
"""
import glob, json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from detect_stairs import detect as detect_stairs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = 0.25          # raster cell, feet
R = lambda v: round(float(v), 2)


def rot(rects, pts, side, W, H):
    """Rotate so `side` ('bottom' default) is the front. Returns rects, pts, new W, H."""
    def p(x, y):
        return {'bottom': (x, y), 'top': (W - x, H - y), 'left': (H - y, x), 'right': (y, W - x)}[side]
    def r(a):
        (x0, y0), (x1, y1) = p(a[0], a[1]), p(a[2], a[3])
        return [min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)] + list(a[4:])
    nW, nH = (W, H) if side in ('bottom', 'top') else (H, W)
    return [r(a) for a in rects], [p(*q) for q in pts], nW, nH


def front_side(rooms, W, H):
    """Side whose edge the Porch labels sit closest to (Foyer as a fallback)."""
    pts = [r['at'] for r in rooms if 'porch' in r['name'].lower()] or [r['at'] for r in rooms if 'foyer' in r['name'].lower()]
    if not pts:
        return 'bottom', None
    x = sum(p[0] for p in pts) / len(pts); y = sum(p[1] for p in pts) / len(pts)
    d = {'top': y, 'bottom': H - y, 'left': x, 'right': W - x}
    side = min(d, key=d.get)
    if d['bottom'] <= 1.6 * d[side] + 1.5:      # every plan so far is drawn front-down; only a clear case moves the front
        side = 'bottom'
    return side, d[side]


def image_footprint(r, W, H, origin=None):
    """Footprint from the drawing itself, as a boolean grid in feet (RES cells, original orientation): everything that is not
    page-white, closed and filled, with labels and dimension lines opened away, cut to the walled extent (so patios and porch
    aprons outside the walls drop out). The wall trace alone leaves holes at windows; this is closed."""
    from PIL import Image
    from scipy import ndimage as ndi
    im = np.array(Image.open(os.path.join(ROOT, r['source']['file'])).convert('RGB')).astype(int)
    m = im.min(2) < 244
    m = ndi.binary_closing(m, iterations=6)
    m = ndi.binary_fill_holes(m)
    m = ndi.binary_opening(m, structure=np.ones((3, 3)), iterations=max(6, int(r['scale_px_per_ft'] * 0.6)))
    lab, n = ndi.label(m)
    if not n:
        return None
    m = lab == (int(np.argmax(ndi.sum(m, lab, range(1, n + 1)))) + 1)
    ox, oy = origin or r['origin_px']; sc = r['scale_px_per_ft']
    ny, nx = int(H / RES), int(W / RES)
    ys = (oy + (np.arange(ny) + .5) * RES * sc).astype(int); xs = (ox + (np.arange(nx) + .5) * RES * sc).astype(int)
    ok = (ys[:, None] >= 0) & (ys[:, None] < m.shape[0]) & (xs[None, :] >= 0) & (xs[None, :] < m.shape[1])
    g = np.zeros((ny, nx), bool)
    g[ok] = m[np.clip(ys, 0, m.shape[0] - 1)[:, None], np.clip(xs, 0, m.shape[1] - 1)[None, :]][ok]
    return g


def carve(rects, box):
    """Remove box [x0,y0,x1,y1] from each rect (keeping extra fields), returning up to four pieces per rect."""
    bx0, by0, bx1, by1 = box
    out = []
    for r in rects:
        x0, y0, x1, y1, *rest = r
        if x1 <= bx0 or x0 >= bx1 or y1 <= by0 or y0 >= by1:
            out.append(r); continue
        if y0 < by0: out.append([x0, y0, x1, by0] + rest)
        if y1 > by1: out.append([x0, by1, x1, y1] + rest)
        ya, yb = max(y0, by0), min(y1, by1)
        if x0 < bx0: out.append([x0, ya, bx0, yb] + rest)
        if x1 > bx1: out.append([bx1, ya, x1, yb] + rest)
    return out


def repair(walls, fp, seed, label):
    """Open a doorway into every room the walk-through test could not reach. The trace sometimes closes a doorway (a door leaf or swing
    arc drawn against the wall). A closed room is joined to the reached part through the thinnest wall between them: a 3 ft opening."""
    from scipy import ndimage as ndi
    ny, nx = fp.shape; added = 0
    for _ in range(12):
        Wm = cell_grid(walls, ny, nx)
        free = fp & ~dilate(Wm, 3)                              # a 0.75 ft margin: the walker's radius (0.62 ft) plus a little
        lab, n = ndi.label(free)
        sc = lab[min(ny - 1, int(seed[1] / RES)), min(nx - 1, int(seed[0] / RES))]
        if not sc:
            print('  repair (%s): seed not on free floor' % label); break
        sizes = ndi.sum(free, lab, range(1, n + 1))
        todo = [i + 1 for i, z in enumerate(sizes) if z >= 480 and i + 1 != sc]     # 480 cells = 30 sq ft
        if not todo:
            break
        T = lab == max(todo, key=lambda i: sizes[i - 1])
        dT = ndi.distance_transform_edt(~T); dR = ndi.distance_transform_edt(lab != sc)
        cost = np.where(Wm & (dT < 14) & (dR < 14), dT + dR, np.inf)
        if not np.isfinite(cost.min()):
            print('  repair (%s): a closed room has no wall to open' % label); break
        cy, cx = np.unravel_index(np.argmin(cost), cost.shape)
        win = Wm[max(0, cy - 8):cy + 9, max(0, cx - 8):cx + 9]
        horiz = win.any(0).sum() >= win.any(1).sum()           # the wall runs along x
        x, y = cx * RES, cy * RES
        box = [x - 1.6, y - 1.25, x + 1.6, y + 1.25] if horiz else [x - 1.25, y - 1.6, x + 1.25, y + 1.6]
        walls = carve(walls, box); added += 1
    if added:
        print('  repair (%s): %d doorway(s) opened' % (label, added))
    return walls


def runs_to_rects(mask, kind):
    """Merge a boolean grid into rects [x0,y0,x1,y1,kind]: horizontal runs, then stack identical runs vertically."""
    rects, open_ = [], {}
    for y in range(mask.shape[0] + 1):
        row = mask[y] if y < mask.shape[0] else np.zeros(mask.shape[1], bool)
        d = np.diff(np.concatenate([[0], row.astype(int), [0]]))
        cur = set(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))
        for k in list(open_):
            if k not in cur:
                y0 = open_.pop(k); rects.append([k[0] * RES, y0 * RES, k[1] * RES, y * RES, kind])
        for k in cur:
            open_.setdefault(k, y)
    return rects


def cell_grid(rects, ny, nx):
    g = np.zeros((ny, nx), bool)
    for x0, y0, x1, y1, *_ in rects:
        g[max(0, int(round(y0 / RES))):int(round(y1 / RES)), max(0, int(round(x0 / RES))):int(round(x1 / RES))] = True
    return g


def dilate(m, n):
    for _ in range(n):
        k = m.copy()
        k[1:] |= m[:-1]; k[:-1] |= m[1:]; k[:, 1:] |= m[:, :-1]; k[:, :-1] |= m[:, 1:]
        m = k
    return m


# Stairs the single-straight-flight detector gets wrong, as (box, top) in the rotated plan frame (front at the bottom).
# Mitchell's stair is L-shaped (three risers up from the dinette, a landing, then a run up to the upstairs hall); only straight
# flights are modelled, so this is the long run plus the landing, entered from the dinette side of the landing.
STAIR_OVERRIDES = {('harbor', 'mitchell'): ([45.62, 9.7, 48.67, 20.25], -1)}


def build_upper(b, s, r, side, k, bw, bh, W, H):
    """Second floor registered to the first (the builder exports both on one page frame, so the shift is the difference of the origins),
    plus the stair flight both floors show."""
    path = os.path.join(ROOT, 'plans/traced/%s-%s-2.json' % (b, s))
    if not os.path.exists(path):
        return None
    r2 = json.load(open(path))
    if abs(r2['scale_px_per_ft'] / r['scale_px_per_ft'] - 1) > .03:
        print('  upper skipped: scales differ', r['scale_px_per_ft'], r2['scale_px_per_ft']); return None
    f1, f2 = detect_stairs(r), detect_stairs(r2)
    def iou(a, c):
        iw = min(a[2], c[2]) - max(a[0], c[0]); ih = min(a[3], c[3]) - max(a[1], c[1])
        if iw <= 0 or ih <= 0: return 0
        return iw * ih / ((a[2] - a[0]) * (a[3] - a[1]) + (c[2] - c[0]) * (c[3] - c[1]) - iw * ih)
    pairs = [(x, y) for x in f1 for y in f2 if iou(x['box'], y['box']) > .4]
    if not pairs:
        print('  upper skipped: no stair seen on both floors'); return None
    flight = max(pairs, key=lambda p: p[0]['n'])[0]
    sc = r['scale_px_per_ft']; ox, oy = r['origin_px']
    dx, dy = (r2['origin_px'][0] - ox) / sc, (r2['origin_px'][1] - oy) / sc
    walls = [[w[0] + dx, w[1] + dy, w[2] + dx, w[3] + dy] for w in r2['walls']]
    walls, _, _, _ = rot(walls, [], side, bw, bh)
    fp = image_footprint(r2, bw, bh, origin=(ox, oy))
    if fp is None:
        return None
    fp = np.rot90(fp, k)
    ny, nx = fp.shape
    P = np.pad(fp, 3)
    skin = (P & dilate(~P, 2))[3:-3, 3:-3] & ~dilate(cell_grid(walls, ny, nx), 1)
    sb = [(flight['box'][0] - ox) / sc, (flight['box'][1] - oy) / sc, (flight['box'][2] - ox) / sc, (flight['box'][3] - oy) / sc]
    (box,), _, _, _ = rot([sb], [], side, bw, bh)
    override = STAIR_OVERRIDES.get((b, s))
    if override:
        box = override[0]
    axis = 'y' if (box[3] - box[1]) >= (box[2] - box[0]) else 'x'
    free = fp & ~cell_grid(walls, ny, nx)
    def band(x0, y0, x1, y1):
        c = lambda v: max(0, int(v / RES))
        return int(free[c(y0):max(c(y0), c(y1)), c(x0):max(c(x0), c(x1))].sum())
    if axis == 'y':
        lo, hi = band(box[0], box[1] - 3, box[2], box[1]), band(box[0], box[3], box[2], box[3] + 3)
    else:
        lo, hi = band(box[0] - 3, box[1], box[0], box[3]), band(box[2], box[1], box[2] + 3, box[3])
    pts = [[q['at'][0] + dx, q['at'][1] + dy] for q in r2['rooms']]
    _, pts, _, _ = rot([], pts, side, bw, bh)
    rooms = [dict(name=q['name'], at=[R(p[0]), R(p[1])]) for q, p in zip(r2['rooms'], pts)]
    top = override[1] if override else (1 if hi >= lo else -1)
    ey = axis == 'y'
    exit_ = (((box[0] + box[2]) / 2, (box[3] if top > 0 else box[1]) + top * 1.8) if ey
             else ((box[2] if top > 0 else box[0]) + top * 1.8, (box[1] + box[3]) / 2))
    walls = repair(walls, fp, exit_, s + ' upper')
    return dict(rooms=rooms, walls=[[R(v) for v in w[:4]] for w in walls],
                skin=[[R(v) for v in q[:4]] + [q[4]] for q in runs_to_rects(skin, 'w')],
                fp=[[R(v) for v in q[:4]] for q in runs_to_rects(fp, 'f')],
                stair=dict(box=[R(v) for v in box], axis=axis, top=top, n=flight['n']))


def main():
    lots = json.load(open(os.path.join(ROOT, 'tools/lot-plans.json')))
    plans = sorted({(v['builder'], v['plan'].lower()) for v in lots.values() if v['plan'] != 'Birchwood'})   # Lot 251 keeps its own package
    # plans the site's neighborhood catalog puts on lots whose real plan is not documented (stand-ins, labelled as such in the app)
    plans = sorted(set(plans) | {('tob', 'maple'), ('tob', 'kendall'), ('tob', 'alpine'), ('harbor', 'caspian'), ('harbor', 'hudson')})
    out = {}
    for b, s in plans:
        path = os.path.join(ROOT, 'plans/traced/%s-%s-1.json' % (b, s))
        if not os.path.exists(path):
            print('skip (no trace)', b, s); continue
        r = json.load(open(path))
        bw, bh = r['bbox_ft']
        side, _ = front_side(r['rooms'], bw, bh)
        fp = image_footprint(r, bw, bh)
        if fp is None:
            print('skip (no footprint)', b, s); continue
        # rotate the walls, the footprint grid and the labels into the front-at-bottom frame
        k = {'bottom': 0, 'right': 1, 'top': 2, 'left': 3}[side]
        fp = np.rot90(fp, k)                     # rot90 turns counter-clockwise; checked against rot() below
        walls, pts, W, H = rot(r['walls'], [q['at'] for q in r['rooms']], side, bw, bh)
        rooms = [dict(name=q['name'], at=[R(p[0]), R(p[1])]) for q, p in zip(r['rooms'], pts)]
        ny, nx = fp.shape
        P = np.pad(fp, 3)                          # the page edge counts as outside
        skin = (P & dilate(~P, 2))[3:-3, 3:-3]
        skin &= ~dilate(cell_grid(walls, ny, nx), 1)
        # front door: the front wall (traced or synthesised) around the Foyer/Porch label; garage door: the same around the Garage label
        solid = skin | cell_grid(walls, ny, nx)
        def front_row(cx, half):
            c0, c1 = max(0, int((cx - half) / RES)), min(nx, int((cx + half) / RES))
            rows = [int(np.nonzero(solid[:, c])[0].max()) for c in range(c0, c1) if solid[:, c].any()]
            return (max(rows) if rows else None), c0, c1
        gl = [q['at'] for q in rooms if q['name'].lower().startswith('garage')]
        fl = [q['at'] for q in rooms if q['name'].lower() in ('foyer', 'porch', 'covered porch')]
        garage_mask = np.zeros_like(skin); door_box = None
        if gl:
            yy, c0, c1 = front_row(gl[0][0], 8.5)
            if yy is not None and (yy + 1) * RES > H - 8:
                garage_mask[max(0, yy - 5):yy + 1, c0:c1] = True
                garage_mask &= skin
        corridor = None
        if fl:
            foy = [q['at'] for q in rooms if q['name'].lower() in ('foyer', 'lfoyer')]
            fx, fy = max(foy or fl, key=lambda p: p[1])          # the foyer nearest the front (a plan can have a rear foyer too)
            yy, c0, c1 = front_row(fx, 4)
            if yy is not None and ((yy + 1) * RES > H - 10 or (yy + 1) * RES > fy + 3):     # a recessed porch puts the front wall well above the page edge
                ybot = (yy + 1) * RES
                door_box = [fx - 1.5, ybot - 0.75, fx + 1.5, ybot]
                # open a straight way from the foyer to the front door: whatever wall or window the traced front happens to put there
                corridor = [fx - 1.5, min(fy, ybot - 3), fx + 1.5, ybot]
        window = skin & ~garage_mask
        rects = runs_to_rects(window, 'w') + runs_to_rects(garage_mask, 'g')
        door_rects = []
        fp_rects = runs_to_rects(fp, 'f')
        if door_box:
            walls = carve(walls, corridor); rects = carve(rects, corridor); door_rects = [door_box]
            walls = repair(walls, fp, (fx, fy), s + ' ground')
            fp_rects = fp_rects + [corridor + ['f']]
        # profile for the exterior (context-homes.js drawNeighborHome): garage at x=0, front at y=0, main block set back by `step`
        profile = None
        if garage_mask.any() and door_box:
            gmask = garage_mask
            dc0, dc1 = int((door_box[0] - 1) / RES), int((door_box[2] + 1) / RES) + 1
            if garage_mask[:, dc0:dc1].any() or (np.nonzero(garage_mask)[1].min() < dc0 < np.nonzero(garage_mask)[1].max()):
                # the front door stands inside the garage mask's span (the mask wraps round it): the garage is the wider side of it
                left, right = garage_mask.copy(), garage_mask.copy()
                left[:, dc0:] = False; right[:, :dc1] = False
                gmask = left if left.sum() >= right.sum() else right
            gy, gx = np.nonzero(gmask)
            gx0, gx1, gfront = gx.min() * RES, (gx.max() + 1) * RES, (gy.max() + 1) * RES
            garage_w = (gx1 - gx0) + 2                                 # door plus its jambs and the side walls
            # the main block's front wall: the most common lowest footprint row outside the garage's columns
            cols = [c for c in range(nx) if fp[:, c].any() and not (gx0 / RES - 8 <= c <= gx1 / RES + 8)]
            lows = [int(np.nonzero(fp[:, c])[0].max()) + 1 for c in cols]
            main_front = (np.bincount(lows).argmax() * RES) if lows else gfront
            step = max(0.0, gfront - main_front)
            profile = dict(w=R(W), d=R(H), garage=R(min(garage_w, W - 8)), step=R(min(step, H * .4)), garageRight=bool(gx0 + gx1 > W),
                           door=R((W - (door_box[0] + door_box[2]) / 2) if gx0 + gx1 > W else (door_box[0] + door_box[2]) / 2))   # door centre in the exterior's frame (garage at x=0)
        upper = build_upper(b, s, r, side, k, bw, bh, W, H)
        out[s] = dict(builder=b, tier=r['calibration']['tier'], front=side, w=R(W), h=R(H), garage=r.get('garage_side'),
                      source=r['source']['url'], walls=[[R(v) for v in w[:4]] for w in walls],
                      skin=[[R(v) for v in q[:4]] + [q[4]] for q in rects], doors=[[R(v) for v in q[:4]] for q in door_rects],
                      fp=[[R(v) for v in q[:4]] for q in fp_rects], profile=profile, upper=upper, rooms=rooms, flags=r.get('flags', []))
        print('%-10s tier %s front %-6s %5.1f x %5.1f walls %3d skin %3d  door %s garage %s' % (
            s, r['calibration']['tier'], side, W, H, len(walls), len(rects), bool(door_rects), bool(garage_mask.any())))
    lot_map = {int(k): v['plan'].lower() for k, v in lots.items() if v['plan'].lower() in out}
    js = ('/* Generated by tools/build_traced_data.py from plans/traced/*.json (raster traces of the public builder plans). Feet, origin at the\n'
          '   top-left of the footprint, y down, front wall at the bottom. Do not edit. */\n'
          'const TracedPlans=' + json.dumps(dict(plans=out, lots=lot_map), separators=(',', ':')) + ';\n')
    open(os.path.join(ROOT, 'site/data/traced-plans.js'), 'w').write(js)
    print('wrote site/data/traced-plans.js', len(js) // 1024, 'KB')


if __name__ == "__main__":
    main()
