#!/usr/bin/env python3
"""Build site/data/interior-birchwood-levels.js: the second floor (A-102) and basement (A-050 foundation plan, with
A-100 for the redlined windows) of the Lot 251 Birchwood, plus the stair geometry that joins the three levels.

  python3 tools/build_levels.py "OH251 HomePlan Birchwood FINAL DeMuro.pdf"

Second-floor walls are traced from A-102 by tools/trace_plan.py (1/8 ft raster of the filled wall paths). The
basement is the unfinished one, so its walls come from A-050 (sheet 3), read from the sheet's vector geometry with the
same registration; A-100 (sheet 4) is the finished-basement option and its partitions are not built. Everything
else below (rooms, door spans, windows, rails, openings, mechanicals) was read off a gridded render of each sheet
(trace_plan.py --grid) and is marked with its provenance:
  traced     position read from the sheet's wall geometry (door spans are the gaps between traced wall pieces)
  sheet      position read from the sheet's symbols and notes (to about 1/4 ft)
  estimated  not drawn on the sheets; set from the notes and typical framing
Coordinates: feet, x east, y south, origin at the first-floor plan's north-west corner (as interior-birchwood.js).
Heights: z above the first-floor surface.
"""
import json, subprocess, sys, tempfile, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'site', 'data', 'interior-birchwood-levels.js')

SECOND = 10.146           # T.O. second floor 10'-1 3/4" (A-4.00, 11/19/2026 construction set)
UPPER_CEIL = 8.0          # "CEILING HEIGHT AT SECOND FLOOR IS 8'-0" UNLESS OTHERWISE NOTED" (A-102)
BASEMENT = -10.0          # 9 ft foundation walls (option 10157 "9' Basement") under a 14 in floor
JOIST = -1.17             # underside of the first-floor joists

# Second-floor exterior, outer face, clockwise (same sense as the first-floor outline).
UPPER_OUTLINE = [[29.75, 0], [44, 0], [44, 8], [62, 8], [62, 35.125], [51.375, 35.125], [51.375, 44.125],
                 [44, 44.125], [44, 49.125], [31.875, 49.125], [31.875, 40.125], [11.875, 40.125], [11.875, 14],
                 [29.75, 14]]

# Windows on the second-floor skin: [x0, y0, x1, y1, z0, z1, panes, label, prov]. z is absolute (above first floor).
# A-102 header height is 6'-11 3/8" above the second floor unless noted.
HDR2 = SECOND + 6.95
UPPER_WINDOWS = [
    [33.0, 0, 40.875, 0, HDR2 - 6.0 + 1.0, HDR2 + 1.0, 3, '2860 SH / 3860 FX TR / 2860 SH, matched to the dinette below (audit 9/21/26)', 'sheet'],
    [11.875, 17.625, 11.875, 22.75, HDR2 - 5, HDR2, 2, 'TW 28/50 SH, bedroom 2', 'traced'],
    [11.875, 29.0, 11.875, 34.25, HDR2 - 5, HDR2, 2, 'TW 28/50 SH, bedroom 3', 'traced'],
    [35.375, 49.125, 40.625, 49.125, HDR2 - 5, HDR2, 2, 'TW 28/50 DH, bedroom 4', 'traced'],
    [46.125, 44.125, 48.75, 44.125, 11.0, 16.0, 1, '28/50 FX over the foyer, 17\'-1" header from top of foundation', 'sheet'],
    # great room and stair, upper rows (positions match the exterior model in scene-assets.js)
    [47.0, 8, 55.3, 8, 9.52, 13.52, 3, '28/40 FX / 38/40 FX / 28/40 FX, great room upper row', 'sheet'],
    [62, 9.55, 62, 12.55, 9.52, 13.52, 1, '28/40 FX, great room upper', 'sheet'],
    [62, 21.8, 62, 24.8, 9.52, 13.52, 1, '28/40 FX, great room upper', 'sheet'],
    [62, 28.35, 62, 31.1, 10.4, 14.6, 1, '2840 FX TR centred on the stairwell (change order)', 'sheet'],
]

UPPER_ROOMS = [
    # names, rects, floor finish key, kind
    (['Second primary bedroom'], [[30.375, 0.5, 43.5, 13.625], [40.125, 14.125, 43.5, 18.375]], 'carpet', 'bedroom'),
    (['Second primary bath'], [[30.375, 14.125, 39.75, 23.375]], 'marbleLvt', 'bath'),
    (['W.I.C. - second primary'], [[30.375, 23.75, 39.75, 28.625]], 'carpet', 'closet'),
    (['Hall - second primary suite'], [[40.125, 18.75, 43.5, 30.4]], 'carpet', 'hall'),
    (['Loft'], [[28.25, 29.125, 43.5, 34.5], [43.5, 30.4, 44.0, 34.5]], 'carpet', 'living'),
    (['Stair landing'], [[44.0, 30.4, 50.875, 34.875]], 'carpet', 'hall'),
    (['Hall bath'], [[24.875, 14.5, 29.875, 20.0], [24.5, 20.5, 29.875, 25.25]], 'marbleLvt', 'bath'),
    (['Hall'], [[20.875, 22.75, 24.5, 25.25], [21.25, 25.25, 28.0, 29.0], [23.875, 29.0, 28.25, 32.125], [26.5, 29.125, 32.0, 32.125]], 'carpet', 'hall'),
    (['Bedroom 2'], [[12.5, 14.5, 24.0, 22.625], [12.5, 22.625, 20.75, 25.875]], 'carpet', 'bedroom'),
    (['Bedroom 2 closet'], [[12.5, 26.25, 18.375, 28.25]], 'carpet', 'closet'),
    (['Bedroom 3'], [[12.5, 28.625, 23.5, 39.5], [18.5, 27.5, 22.0, 28.625]], 'carpet', 'bedroom'),
    (['Bedroom 3 closet'], [[24.0, 36.0, 27.875, 39.5]], 'carpet', 'closet'),
    (['Linen closet'], [[24.0, 32.5, 25.625, 36.0]], 'carpet', 'closet'),
    (['Laundry'], [[26.0, 32.5, 32.125, 35.5]], 'marbleLvt', 'laundry'),
    (['Bedroom 4 closet'], [[28.25, 36.0, 32.125, 39.5]], 'carpet', 'closet'),
    (['Bedroom 4'], [[32.5, 34.875, 43.5, 48.5]], 'carpet', 'bedroom'),
]

# Door spans are the gaps between traced wall pieces; the swing side and kinds are from the sheet.
UPPER_DOORS = [
    dict(id='u-suite', orient='h', line=18.5625, a=40.5, b=43.125, kind='door', hinge='x0+', label='28/68 second primary bedroom'),
    dict(id='u-bath', orient='h', line=13.875, a=34.875, b=37.375, kind='door', hinge='x1+', label='28/68 second primary bath'),
    dict(id='u-wic', orient='h', line=23.5625, a=33.875, b=36.0, kind='door', hinge='x0+', label='24/68 walk-in closet'),
    dict(id='u-linen', orient='v', line=32.5625, a=20.125, b=22.5, kind='door', hinge='y0-', label='20/68 linen'),
    dict(id='u-bed4', orient='h', line=34.6875, a=40.625, b=43.125, kind='door', hinge='x1+', label='28/68 bedroom 4'),
    dict(id='u-bed4-closet', orient='v', line=32.3125, a=36.125, b=38.25, kind='door', hinge='y0-', label='24/68 bedroom 4 closet'),
    dict(id='u-bed3-closet', orient='v', line=23.75, a=36.125, b=38.25, kind='door', hinge='y0+', label='24/68 bedroom 3 closet'),
    dict(id='u-laundry', orient='h', line=32.3125, a=26.5, b=31.375, kind='double', hinge='', label='6068 bifold, laundry'),
    dict(id='u-bed2-closet', orient='h', line=26.0625, a=14.0, b=18.875, kind='bypass', hinge='', label='BYP 50/68, bedroom 2 closet'),
]

# Guards at the edges of the open-to-below areas: [x0, y0, x1, y1, height, kind]
UPPER_RAILS = [
    [43.5, 20.875, 44.0, 30.4, 3.5, 'halfwall'],   # 42" ht 2x4 half wall w/ wood cap
    [44.0, 30.1, 50.875, 30.4, 3.0, 'rail'],       # 36" ht open railing
    [44.0, 34.875, 50.875, 35.125, 3.0, 'rail'],   # foyer open to below
]

# Vaulted ceiling, second primary bedroom: 3:12 slope each side of a north-south ridge (A-2.50, construction set 11/19/2026).
UPPER_VAULT = dict(box=[30.375, 0.5, 43.5, 13.625], axis='x', ridge=36.94, pitch=3 / 12, prov='sheet')

# The stairs: first floor to second (estimated in interior-birchwood.js, kept) and first floor to basement.
BASEMENT_STAIR = dict(
    prov='sheet',
    note='A-050/A-100/A-101: the basement stair stacks under the main stair. From the 28/68 door it runs east under '
         'the second flight, turns at a landing under the split landing and runs west under the first flight. '
         '16 risers in all (A-100); riser = 10\'-0" / 16. Widths and the landing edge follow the A-050 stair walls.',
    riser=0.625,
    run1=dict(x0=51.3, x1=57.75, y0=30.62, y1=34.06, z0=0.0, z1=-5.0, risers=8),   # descends eastward
    landing=dict(x0=57.75, x1=61.04, y0=27.0, y1=34.06, z=-5.0),
    run2=dict(x0=51.06, x1=57.75, y0=27.0, y1=30.33, z0=BASEMENT, z1=-5.0, risers=8),  # descends westward
)

# Foundation, outer face, clockwise. A-050 draws 8" poured walls (FC-8-8): this is its inner face (12.668, 0.668, ...
# 43.5 x 43.5, 32.668 x 35.332) pushed out by wallT, so the inside of the basement matches the sheet exactly. Where the
# sheet's wall is thicker (the porch and garage sides, 10" to 12") the outer face here is a few inches inside the real one.
BASEMENT_OUTLINE = [[12, 0], [44, 0], [44, 8], [62, 8], [62, 34.54], [63.336, 34.54], [63.336, 49],
                    [50.876, 49], [50.876, 44.168], [44.168, 44.168], [44.168, 49], [32, 49], [32, 36], [12, 36]]
# Framed walls in the unfinished basement (A-050): [x0, y0, x1, y1, label]
BASEMENT_WALLS = [
    [50.5, 26.54, 61.336, 27.0, '2x6 wall on a 20"x8" footing, north side of the stair'],
    [50.28, 30.33, 57.75, 30.62, 'wall between the two flights, on a 16"x8" footing'],
    [50.28, 34.06, 59.32, 34.53, '2x6 bearing wall on a 20"x8" footing, south side of the stair'],
    [61.044, 27.0, 61.336, 34.06, 'flat 2x4 wall flush to the foam, run up to the underside of the stairs'],
    [20.96, 34.71, 28.96, 35.17, 'framed wall for mechanicals w/ triple bottom plate, green treated'],
]
BASEMENT_DETAIL = dict(
    # Posts, beams, windows, walls, panel and lights below are A-1.00 / E-1.00 of the 12/1/2026 construction set.
    wallT=0.833,  # FH-10-9: 10 in poured walls (A-1.00)
    foamT=0.167,  # 2 in rigid foam on the inside of the foundation (A-1.00 plan notes)
    # Beams, columns and the hatched soffits are from A-050 FOUNDATION PLAN (sheet 3; A-100 does not draw them),
    # read from its vector geometry with the same registration as the floor plans. Columns are the 3 1/2" squares;
    # their centres agree with the sheet's dimension strings (9'-5", 8'-9", 13'-9" from the west face of the
    # foundation; 10'-5", 10'-5", 6'-4 3/4" along the second beam).
    soffits=[[13.1, 20.58, 58.9, 22.58, -2.25], [13.1, 22.91, 58.9, 24.91, -2.25],
             # hatched cold-air return trunk and its risers to the 1st and 2nd floors (C.R.)
             [28.76, 27.1, 43.86, 28.1, -2.25], [28.76, 28.1, 29.92, 30.54, -2.25], [42.7, 28.1, 43.86, 33.06, -2.25]],   # "reduced ceiling height in hatched area (VIF)"
    beams=[
        [12.83,14.08,44.08,14.38,"dropped LVL"],
        [12.83,26.62,50.81,26.92,"dropped LVL"],
        [32.83,36.69,51.27,36.98,"dropped LVL, B.P. at the 2x6 bearing wall"],
    ],
    posts=[
        [21.44,14.23,"steel","steel col. by others over 48\"x48\"x12\" conc. pad w/ (4) #5 bars each way"],
        [30.18,14.23,"steel","steel col. by others over 54\"x54\"x12\" conc. pad w/ (4) #5 bars each way"],
        [43.93,14.23,"steel","steel col. by others over 30\"x30\"x12\" conc. pad"],
        [23.1,26.77,"steel","steel col. by others over 48\"x48\"x12\" conc. pad w/ (4) #5 bars each way"],
        [33.52,26.77,"steel","steel col. by others over 48\"x48\"x12\" conc. pad w/ (4) #5 bars each way"],
        [39.46,26.77,"steel","steel col. by others over a smaller conc. pad (not labelled on A-1.00)"],
        [43.93,26.77,"steel","steel col. by others over 48\"x48\"x12\" conc. pad w/ (4) #5 bars each way"],
        [50.66,26.77,"wood","wood col. by others over 24\"x24\"x12\" conc. pad (at the stair)"],
        [41.68,36.85,"steel","steel col. by others over 42\"x42\"x12\" conc. pad"],
        [51.42,36.81,"steel","steel col. by others over 36\"x36\"x12\" conc. pad, in the 2x6 bearing wall"],
    ],
    # Equipment and rough-ins as A-050 draws them (circles and boxes measured on the sheet, 18 pt per foot)
    mechanicals=[
        dict(label='2-stage furnace, 2-zone HVAC', box=[28.77, 23.8, 30.29, 26.2, 0, 4.6], color='#8f9396'),
        dict(label='Floor drain', cyl=[26.84, 24.16, 0.25, 0.02], color='#2a2d31'),
        dict(label='80 gal water heater', cyl=[26.44, 33.73, 0.95, 5.0], color='#d7d9d6'),   # clear of the mechanical wall
        dict(label='Water softener brine tank', cyl=[23.5, 33.4, 0.75, 3.0], color='#e8e6df'),
        dict(label='Water softener resin tank', cyl=[22.45, 33.37, 0.4, 4.2], color='#3f4e66'),
        dict(label='ERV', box=[29.83, 33.87, 31.83, 35.2, 4.4, 6.0], color='#c9cbc8'),
        dict(label='Sump crock', cyl=[61.2, 46.8, 0.95, 0.08], color='#2a2d31'),
        dict(label='Electrical panel', box=[13, 32.6, 13.35, 33.6, 3.6, 6.2], color='#8b9094'),   # E-1.00; height estimated
    ],
    # dashed bath on A-050: vanity on the east partition (sink 37.63, 38.9), toilet tank against it, 5'x3' shower
    roughIn=dict(label='Future bath rough-in', box=[32.668, 36.98, 38.77, 48.332],
                 fixtures=[[38.15, 38.9, 'vanity'], [37.1, 42.77, 'toilet'], [35.65, 46.15, 'shower drain']]),
    windows=[
        [12,5.5,12,9.5,-6.85,-2.85,"4040 sliding egress window in a stone-backfilled well; top 1'-8\" below the top of the foundation"],
        [62,11.42,62,15.42,-6.85,-2.85,"4040 sliding egress window in a stone-backfilled well; top 1'-8\" below the top of the foundation"],
    ],
)
BASEMENT_DETAIL['lights'] = [  # E-1.00: keyless ceiling lights [x, y, area]
    [19.18,7.13,"open"],
    [36.39,7.13,"open"],
    [19.18,20.72,"open"],
    [36.39,20.72,"open"],
    [51.83,18.07,"open"],
    [22.45,31.9,"utility"],
    [41.71,31.83,"hall"],
    [48.53,28.66,"stair"],
    [59.7,30.62,"stair"],
    [41.83,41.05,"south"],
    [56.8,41.85,"south"],
]
# One open space (A-050): the inside of the foundation less the stair enclosure, plus the foot of the stair.
BASEMENT_ROOMS = [
    (['Basement (unfinished)'], [[12.668, 0.668, 43.336, 35.332], [43.336, 8.668, 61.336, 26.54],
                                [43.336, 26.54, 50.25, 34.53], [50.25, 27.0, 51.3, 30.33],
                                [43.336, 34.53, 61.336, 35.332], [32.668, 35.332, 62.668, 43.5],
                                [32.668, 43.5, 43.5, 48.332], [51.544, 43.5, 62.668, 48.332]], 'concrete', 'basement'),
]


def trace(pdf, sheet):
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, 'w.json')
        subprocess.run([sys.executable, os.path.join(HERE, 'trace_plan.py'), pdf, '--sheet', str(sheet), '--out', out],
                       check=True, capture_output=True)
        return json.load(open(out))['rects']


def on_outline_band(r, outline, band=0.7):
    """True when a traced piece lies in the exterior wall band of an outline (the skin draws those)."""
    n = len(outline)
    for i in range(n):
        (ax, ay), (bx, by) = outline[i], outline[(i + 1) % n]
        if ay == by:   # horizontal edge
            lo, hi = min(ax, bx) - .05, max(ax, bx) + .05
            if r[0] >= lo and r[2] <= hi and min(abs(r[1] - ay), abs(r[3] - ay)) < .05 and r[3] - r[1] <= band:
                return True
        else:
            lo, hi = min(ay, by) - .05, max(ay, by) + .05
            if r[1] >= lo and r[3] <= hi and min(abs(r[0] - ax), abs(r[2] - ax)) < .05 and r[2] - r[0] <= band:
                return True
    return False


def rooms(spec):
    return [dict(names=n, rects=r, mat=m, kind=k, prov='sheet',
                 area=round(sum((q[2] - q[0]) * (q[3] - q[1]) for q in r), 1)) for n, r, m, k in spec]


def main():
    pdf = sys.argv[1]
    up = trace(pdf, 6)
    up_walls = [[*r, SECOND, SECOND + UPPER_CEIL] for r in up if not on_outline_band(r, UPPER_OUTLINE)]
    for w in up_walls:   # the second primary bedroom's east wall is exterior north of y = 8 (the skin draws it)
        if w[0] == 43.5 and w[1] == 0.5 and w[2] == 44.0:
            w[1] = 8.5
    base_walls = [[*w[:4], BASEMENT, JOIST] for w in BASEMENT_WALLS]
    data = {
        'source': 'Birchwood - 2.0 builder set 8/12/2026: A-102 second floor; A-050 foundation plan for the basement, updated to '
                  'A-1.00 and E-1.00 of the 12/1/2026 construction set',
        'method': 'second floor: tools/trace_plan.py walls (1/8 ft raster of the filled wall paths, same registration as '
                  'A-101); basement walls, beams and columns from the A-050 vector geometry; rooms, doors, windows, rails '
                  'and mechanicals placed from a gridded render by tools/build_levels.py',
        'upper': dict(z=SECOND, ceiling=UPPER_CEIL, outline=UPPER_OUTLINE, extT=0.5, walls=up_walls,
                      rooms=rooms(UPPER_ROOMS), doors=[dict(d, t=0.375, h=6.67, prov='traced', ext=False) for d in UPPER_DOORS],
                      windows=UPPER_WINDOWS, rails=UPPER_RAILS, vault=UPPER_VAULT),
        'basement': dict(z=BASEMENT, ceiling=JOIST, outline=BASEMENT_OUTLINE, walls=base_walls,
                         rooms=rooms(BASEMENT_ROOMS), stair=BASEMENT_STAIR, **BASEMENT_DETAIL),
        # First-floor stair walls that are rake walls with a 36" rail (A-101, A-102), not full-height walls.
        'rakeWalls': [dict(match=[51, 26.75, 62, 27], follows='flightA'),
                      dict(match=[50.875, 30.25, 57.75, 30.625], follows='flightB')],
    }
    js = ('/* Generated by tools/build_levels.py from the builder plan (A-102, A-050, A-100). Feet; x east, y south; '
          'origin as interior-birchwood.js. z above the first floor. */\n'
          'const OH_INTERIOR_LEVELS={"Birchwood":' + json.dumps(data, separators=(',', ':')) + '};\n')
    open(OUT, 'w').write(js)
    print(f'upper: {len(up_walls)} wall pieces (of {len(up)}), basement: {len(base_walls)} walls -> {OUT}', file=sys.stderr)


if __name__ == '__main__':
    main()
