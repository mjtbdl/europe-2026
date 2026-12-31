"""Build the hex map data for the Europe 2026 strategy game.

Sources: Natural Earth 10m vectors (countries, disputed areas, provinces, places, land,
lakes, geography regions) and basemap-data's ETOPO1 colour relief and Blue Marble images.
Which countries, their people and soldiers: data/countries.json of the game, or of the folder given as second argument.
Output: map.json and two preview pictures, in tools/out or in the folder given as first argument.
It never writes into the game itself.
"""
import json, lzma, math, base64, os, sys
import numpy as np
from shapely.geometry import shape, Point
from shapely import STRtree, contains_xy, prepare
from pyproj import Transformer
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
D = IMG = os.path.join(HERE, 'data', '')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'out')
DATAFILE = os.path.join(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..'), 'data', 'countries.json')
DATA = json.load(open(DATAFILE, encoding='utf-8'))
HEX = float(os.environ.get('HEX', 30))   # km between hex centres. HEX=20 in front of the command makes the map of version 1
STEP = HEX / 20                          # the rules of this map were chosen for hexes of 20 km: districts and ports keep their size in km
S = HEX / math.sqrt(3)          # centre-to-corner
DY = 1.5 * S
LON_MIN, LON_MAX, LAT_MIN, LAT_MAX = -25.0, 60.0, 34.0, 71.5
RUSSIA_EAST = 60.0              # Urals cut-off

fwd = Transformer.from_crs('EPSG:4326', '+proj=laea +lat_0=52 +lon_0=20 +R=6371000 +units=m', always_xy=True)
inv = Transformer.from_crs('+proj=laea +lat_0=52 +lon_0=20 +R=6371000 +units=m', 'EPSG:4326', always_xy=True)

def load(name):
    return json.load(lzma.open(D + name + '.geojson.xz', 'rt', encoding='utf-8'))['features']

# ---------------------------------------------------------------- countries
ORDER = list(DATA)                # the place of a country in this list is its number on the map
MERGE = {'FRO':'DNK','ALD':'FIN','GGY':'GBR','JEY':'GBR','IMN':'GBR','CNM':'CYP','WSB':'GBR','ESB':'GBR','GIB':'GBR'}

feats = load('ne_10m_admin_0_countries')
geoms = {}
names = {a: c['name'] for a, c in DATA.items()}
for f in feats:
    p = f['properties']; a3 = p['ADM0_A3']
    a3 = MERGE.get(a3, a3)
    if a3 not in ORDER: continue
    g = shape(f['geometry'])
    geoms[a3] = g if a3 not in geoms else geoms[a3].union(g)
# breakaway states from the disputed-areas layer
BREAK = {'Abkhazia':'ABK','South Ossetia':'SOS','Transnistria':'PMR'}
crimea = None
for f in load('ne_10m_admin_0_disputed_areas'):
    p = f['properties']; n = p.get('BRK_NAME')
    if n in BREAK:
        geoms[BREAK[n]] = shape(f['geometry'])
    if n == 'Crimea':
        crimea = shape(f['geometry'])
# Crimea: owner Ukraine (internationally recognised), controlled by Russia at start
geoms['UKR'] = geoms['UKR'].union(crimea)
geoms['RUS'] = geoms['RUS'].difference(crimea)
missing = [a for a in ORDER if a not in geoms]
if missing: sys.exit(f'no borders found for {missing}')
for a3 in ['GEO','MDA']:
    for b in ['ABK','SOS','PMR']:
        geoms[a3] = geoms[a3].difference(geoms[b])
for g in geoms.values(): prepare(g)

land = [shape(f['geometry']) for f in load('ne_10m_land')]
land_tree = STRtree(land)
lakes = []
for f in load('ne_10m_lakes'):
    g = shape(f['geometry']); nm = (f['properties'].get('name') or '')
    if 'Kakhov' in nm: continue   # drained in 2023
    b = g.bounds
    if b[2] < LON_MIN or b[0] > LON_MAX or b[3] < LAT_MIN or b[1] > LAT_MAX: continue
    lakes.append(g)

# ---------------------------------------------------------------- grid
corners = [(LON_MIN, LAT_MIN), (LON_MAX, LAT_MIN), (LON_MIN, LAT_MAX), (LON_MAX, LAT_MAX), (20, LAT_MAX), (20, LAT_MIN), (60, 60), (-25, 64), (45, 71.5), (-10, 36)]
xs, ys = fwd.transform([c[0] for c in corners], [c[1] for c in corners])
xs = np.array(xs) / 1000; ys = np.array(ys) / 1000
X0, X1 = -2650.0, 2700.0
Y0, Y1 = -2050.0, 2450.0          # projected northing range (km)
cols = int((X1 - X0) / HEX) + 2
rows = int((Y1 - Y0) / DY) + 2
print('grid', cols, rows, cols * rows)
# world coords: x right, y DOWN (north at top). wy = (Y1 - northing)
rr, cc = np.mgrid[0:rows, 0:cols]
wx = cc * HEX + (rr & 1) * HEX / 2
wy = rr * DY
east = X0 + wx
north = Y1 - wy
lon, lat = inv.transform((east * 1000).ravel(), (north * 1000).ravel())
lon = np.array(lon).reshape(rows, cols); lat = np.array(lat).reshape(rows, cols)
N = rows * cols
flon = lon.ravel(); flat_ = lat.ravel()
inb = (flon >= LON_MIN) & (flon <= LON_MAX) & (flat_ >= LAT_MIN) & (flat_ <= LAT_MAX)

country = np.full(N, 255, np.uint8)
for ci, a3 in enumerate(ORDER):
    g = geoms[a3]
    b = g.bounds
    m = inb & (flon >= b[0]) & (flon <= b[2]) & (flat_ >= b[1]) & (flat_ <= b[3]) & (country == 255)
    idx = np.nonzero(m)[0]
    if len(idx) == 0: continue
    inside = contains_xy(g, flon[idx], flat_[idx])
    country[idx[inside]] = ci
# Russia east of the Urals is off the map
ru = ORDER.index('RUS')
country[(country == ru) & (flon > RUSSIA_EAST)] = 255
# microstates and small islands with no hex centre: give them the hex nearest their centroid
for ci, a3 in enumerate(ORDER):
    if (country == ci).sum() == 0:
        c = geoms[a3].representative_point()
        ex, ny = fwd.transform(c.x, c.y)
        r = int(round((Y1 - ny / 1000) / DY)); cpos = int(round(((ex / 1000 - X0) - (r & 1) * HEX / 2) / HEX))
        country[r * cols + cpos] = ci
        print('forced hex for', a3)

# lakes -> water
lake = np.zeros(N, bool)
for g in lakes:
    b = g.bounds
    m = (country != 255) & (flon >= b[0]) & (flon <= b[2]) & (flat_ >= b[1]) & (flat_ <= b[3])
    idx = np.nonzero(m)[0]
    if len(idx) == 0: continue
    ins = contains_xy(g, flon[idx], flat_[idx])
    # keep microstate forced hexes
    lake[idx[ins]] = True
country[lake] = 255
# cell type: 0 sea, 1 off-map land, 2 playable, 3 lake
ctype = np.zeros(N, np.uint8)
pts_idx = np.nonzero(inb | True)[0]
landmask = np.zeros(N, bool)
for g in land:
    prepare(g)
for g in land:
    b = g.bounds
    m = (flon >= b[0]) & (flon <= b[2]) & (flat_ >= b[1]) & (flat_ <= b[3]) & ~landmask
    idx = np.nonzero(m)[0]
    if len(idx) == 0: continue
    landmask[idx[contains_xy(g, flon[idx], flat_[idx])]] = True
ctype[landmask] = 1
ctype[lake] = 3
ctype[country != 255] = 2
print('playable hexes', (ctype == 2).sum())

# ---------------------------------------------------------------- neighbours
def neighbours(i):
    r, c = divmod(i, cols)
    if r & 1:
        d = [(0, 1), (0, -1), (-1, 0), (-1, 1), (1, 0), (1, 1)]
    else:
        d = [(0, 1), (0, -1), (-1, -1), (-1, 0), (1, -1), (1, 0)]
    out = []
    for dr, dc in d:
        r2, c2 = r + dr, c + dc
        if 0 <= r2 < rows and 0 <= c2 < cols: out.append(r2 * cols + c2)
    return out

# ---------------------------------------------------------------- regions
a1 = load('ne_10m_admin_1_states_provinces')
by_c = {}
for f in a1:
    p = f['properties']; a3 = MERGE.get(p['adm0_a3'], p['adm0_a3'])
    if a3 not in ORDER: continue
    by_c.setdefault(a3, []).append(f)
regions = []     # {n, c}
region = np.full(N, 65535, np.uint16)
for a3, fl in by_c.items():
    ci = ORDER.index(a3)
    areas = [f['properties']['area_sqkm'] or 0 for f in fl]
    avg = sum(areas) / max(1, len(areas))
    regs_field = set(f['properties']['region'] for f in fl if f['properties']['region'])
    aggregate = avg < 1500 and len(regs_field) > 1
    groups = {}
    for f in fl:
        p = f['properties']
        key = (p['region'] if aggregate and p['region'] else (p['name_en'] or p['name']))
        if a3 == 'RUS' or a3 == 'UKR': key = p['name_en'] or p['name']
        groups.setdefault(key, []).append(shape(f['geometry']))
    for key, gs in groups.items():
        g = gs[0]
        for x in gs[1:]: g = g.union(x)
        prepare(g)
        b = g.bounds
        m = (country == ci) & (region == 65535) & (flon >= b[0] - 0.01) & (flon <= b[2] + 0.01) & (flat_ >= b[1] - 0.01) & (flat_ <= b[3] + 0.01)
        idx = np.nonzero(m)[0]
        if len(idx) == 0: continue
        ins = contains_xy(g, flon[idx], flat_[idx])
        if ins.sum() == 0: continue
        region[idx[ins]] = len(regions)
        regions.append({'n': {'Repuplika Srpska': 'Republika Srpska'}.get(key, key), 'c': ci})
# breakaway states / unassigned hexes: one region per country, or nearest region
for ci, a3 in enumerate(ORDER):
    idx = np.nonzero((country == ci) & (region == 65535))[0]
    if len(idx) == 0: continue
    if a3 in ('ABK', 'SOS', 'PMR', 'CYN', 'KOS') and not (region[country == ci] != 65535).any():
        region[idx] = len(regions); regions.append({'n': names[a3], 'c': ci}); continue
    # assign each to the most common neighbouring region of the same country (iterate)
    for _ in range(30):
        idx = np.nonzero((country == ci) & (region == 65535))[0]
        if len(idx) == 0: break
        for i in idx:
            nb = [region[j] for j in neighbours(i) if country[j] == ci and region[j] != 65535]
            if nb: region[i] = max(set(nb), key=nb.count)
    idx = np.nonzero((country == ci) & (region == 65535))[0]
    if len(idx):
        region[idx] = len(regions); regions.append({'n': names[a3], 'c': ci})
# Crimea is its own region of Ukraine (Natural Earth files it under Russia's provinces)
ukr_i = ORDER.index('UKR')
idx = np.nonzero(country == ukr_i)[0]
ins = contains_xy(crimea, flon[idx], flat_[idx])
if ins.sum():
    region[idx[ins]] = len(regions); regions.append({'n': 'Crimea', 'c': ukr_i})
print('regions', len(regions))

# ---------------------------------------------------------------- places
SPELL = {'Corum': 'Çorum', 'Komatini': 'Komotini'}   # wrong in the source
places = []
for f in load('ne_10m_populated_places_simple'):
    p = f['properties']
    lo, la = f['geometry']['coordinates']
    if not (LON_MIN <= lo <= LON_MAX and LAT_MIN <= la <= LAT_MAX): continue
    ex, ny = fwd.transform(lo, la)
    ex /= 1000; ny /= 1000
    wyy = Y1 - ny; r = int(round(wyy / DY))
    best = None
    for rr2 in (r - 1, r, r + 1):
        cc2 = int(round(((ex - X0) - (rr2 & 1) * HEX / 2) / HEX))
        for c3 in (cc2 - 1, cc2, cc2 + 1):
            if 0 <= rr2 < rows and 0 <= c3 < cols:
                hx = c3 * HEX + (rr2 & 1) * HEX / 2; hy = rr2 * DY
                d = (hx - (ex - X0)) ** 2 + (hy - wyy) ** 2
                if best is None or d < best[0]: best = (d, rr2 * cols + c3, hx, hy)
    if best is None: continue
    hi = best[1]
    if ctype[hi] != 2:
        # snap to nearest playable neighbour (coastal towns)
        nb = [j for j in neighbours(hi) if ctype[j] == 2]
        if not nb: continue
        hi = nb[0]
    places.append({'n': SPELL.get(p['name'], p['name']), 'i': int(hi), 'p': int(p['pop_max'] or 0), 'cap': p['featurecla'] == 'Admin-0 capital',
                   'a3': MERGE.get(p['adm0_a3'], p['adm0_a3']), 'x': ex - X0, 'y': wyy, 'sr': p.get('scalerank', 10)})
print('places', len(places))

# ---------------------------------------------------------------- terrain
et = np.asarray(Image.open(IMG + 'etopo1.jpg').convert('RGB')).astype(np.float32)
bm = np.asarray(Image.open(IMG + 'bmng.jpg').convert('RGB')).astype(np.float32)
H_, W_ = et.shape[:2]
def sample(img, lo, la, rad):
    x = ((lo + 180) / 360 * W_).astype(int); y = ((90 - la) / 180 * H_).astype(int)
    out = []
    for dx in range(-rad, rad + 1):
        for dy in range(-rad, rad + 1):
            out.append(img[np.clip(y + dy, 0, H_ - 1), np.clip(x + dx, 0, W_ - 1)])
    return np.stack(out, 1)   # (n, k, 3)
pl = np.nonzero(ctype == 2)[0]
lo_ = flon[pl]; la_ = flat_[pl]
# x radius widens with latitude
E = sample(et, lo_, la_, 1)
Bm = sample(bm, lo_, la_, 1)
s = E.sum(2) + 1
rr_ = E[..., 0] / s; bb_ = E[..., 2] / s
v = E.max(2) / 255
# roughness and warmth (height tint) from Natural Earth shaded relief, sampled over each hex footprint
sr = np.asarray(Image.open(IMG + 'shadedrelief.jpg').convert('RGB')).astype(np.float64)
SH, SW = sr.shape[:2]
lum = sr.mean(2)
warmimg = (sr[..., 0] - sr[..., 1]) / (sr.sum(2) + 1)
def integral(a):
    ii = np.zeros((a.shape[0] + 1, a.shape[1] + 1)); ii[1:, 1:] = a.cumsum(0).cumsum(1); return ii
I1 = integral(lum); I2 = integral(lum * lum); IW = integral(warmimg)
px = ((lo_ + 180) / 360 * SW).astype(int); py = ((90 - la_) / 180 * SH).astype(int)
ry = 3; rx = np.maximum(2, np.round(3 / np.cos(np.radians(la_)))).astype(int)
x0_ = np.clip(px - rx, 0, SW - 1); x1_ = np.clip(px + rx + 1, 1, SW); y0_ = np.clip(py - ry, 0, SH - 1); y1_ = np.clip(py + ry + 1, 1, SH)
def boxsum(I): return I[y1_, x1_] - I[y0_, x1_] - I[y1_, x0_] + I[y0_, x0_]
cnt = (x1_ - x0_) * (y1_ - y0_)
m1 = boxsum(I1) / cnt; m2 = boxsum(I2) / cnt
rough = np.sqrt(np.maximum(0, m2 - m1 * m1))
warm = boxsum(IW) / cnt
bsum = Bm.sum(2)
forest_px = (bsum < 108) & (Bm[..., 1] > Bm[..., 0] * 1.15)
forest = forest_px.mean(1)
snow = (bsum > 450).mean(1)
terrain = np.zeros(N, np.uint8)   # 0 plains,1 forest,2 hills,3 mountains,4 marsh,5 city
t = np.zeros(len(pl), np.uint8)
mount = (rough >= 28) | ((rough >= 24) & (warm >= 0.03)) | (snow > 0.3)
hills = ~mount & ((rough >= 13) | (warm >= 0.03))
t[hills] = 2
t[~mount & (forest >= 0.6)] = 1
t[mount] = 3
terrain[pl] = t
# wetlands / deltas from Natural Earth geography regions
for f in load('ne_10m_geography_regions_polys'):
    p = f['properties']
    if p['FEATURECLA'] in ('Wetlands', 'Delta'):
        g = shape(f['geometry']); b = g.bounds
        if b[2] < LON_MIN or b[0] > LON_MAX or b[3] < LAT_MIN or b[1] > LAT_MAX: continue
        m = (ctype == 2) & (flon >= b[0]) & (flon <= b[2]) & (flat_ >= b[1]) & (flat_ <= b[3])
        idx = np.nonzero(m)[0]
        ins = contains_xy(g, flon[idx], flat_[idx])
        terrain[idx[ins]] = 4
        print('marsh region', p['NAME'], ins.sum())

# ---------------------------------------------------------------- cities and population
POP = {a: c['population'] for a, c in DATA.items()}
pop = np.zeros(N, np.float64)
cityhex = np.zeros(N, bool)
for pc in places:
    ci = country[pc['i']]
    if ci == 255: continue
    if pc['p'] >= 150_000:
        rad = 7.0 * math.sqrt(pc['p'] / 1e6)
        r0, c0 = divmod(pc['i'], cols)
        hs = []
        for dr in range(-3, 4):
            for dc in range(-3, 4):
                r2, c2 = r0 + dr, c0 + dc
                if not (0 <= r2 < rows and 0 <= c2 < cols): continue
                j = r2 * cols + c2
                if country[j] != ci: continue
                hx = c2 * HEX + (r2 & 1) * HEX / 2; hy = r2 * DY
                if (hx - pc['x']) ** 2 + (hy - pc['y']) ** 2 <= max(rad, 0.1) ** 2 or j == pc['i']:
                    hs.append(j)
        for j in hs:
            cityhex[j] = True; pop[j] += pc['p'] / len(hs)
    else:
        pop[pc['i']] += pc['p']
terrain[cityhex] = 5
wt = {0: 1.0, 1: 0.45, 2: 0.6, 3: 0.2, 4: 0.3, 5: 1.0}
for ci, a3 in enumerate(ORDER):
    idx = np.nonzero(country == ci)[0]
    if len(idx) == 0: continue
    total = POP[a3]
    urban = pop[idx].sum()
    if urban > total * 0.6:
        pop[idx] *= total * 0.6 / urban; urban = total * 0.6
    rest = total - urban
    w = np.array([wt[int(terrain[i])] for i in idx]) * np.where(flat_[idx] > 62, 0.15, 1.0) * np.where(flat_[idx] > 66, 0.3, 1.0)
    pop[idx] += rest * w / w.sum()
pop = np.round(pop).astype(np.uint32)

# ---------------------------------------------------------------- flags: coastal, port, capital
flags = np.zeros(N, np.uint8)
coastal = np.zeros(N, bool)
for i in np.nonzero(ctype == 2)[0]:
    if any(ctype[j] == 0 for j in neighbours(i)): coastal[i] = True
flags[coastal] |= 1
port = coastal & (cityhex | (pop > 60_000 * STEP * STEP))
flags[port] |= 2
CAPS = {'ABK':'Sukhumi','SOS':'Tskhinvali','PMR':'Tiraspol','CYN':'Nicosia','KOS':'Pristina'}
capital = {}
for pc in places:
    if pc['cap'] and pc['a3'] in ORDER and country[pc['i']] == ORDER.index(pc['a3']):
        capital[pc['a3']] = pc['i']
for a3, nm in CAPS.items():
    for pc in places:
        if pc['n'] == nm:
            j = pc['i']
            if country[j] != ORDER.index(a3):
                cand = [k for k in [j] + neighbours(j) if country[k] == ORDER.index(a3)]
                if not cand: continue
                j = cand[0]
            capital[a3] = j
for ci, a3 in enumerate(ORDER):
    if a3 not in capital:
        idx = np.nonzero(country == ci)[0]
        capital[a3] = int(idx[np.argmax(pop[idx])])
        print('capital fallback', a3)
for a3, j in capital.items(): flags[j] |= 4

# ---------------------------------------------------------------- districts (generated inside each region, named after real towns)
district = np.full(N, 65535, np.uint16)
districts = []
pl_by_region = {}
for pc in places:
    rg = region[pc['i']]
    if rg != 65535: pl_by_region.setdefault(int(rg), []).append(pc)
for ri, rg in enumerate(regions):
    idx = np.nonzero(region == ri)[0]
    if len(idx) == 0: continue
    k = max(1, int(round(len(idx) * STEP * STEP / 10)))
    cands = sorted(pl_by_region.get(ri, []), key=lambda p: -p['p'])
    seen = set(); seeds = []
    for p in cands:
        if p['i'] in seen or region[p['i']] != ri: continue
        seen.add(p['i']); seeds.append(p)
        if len(seeds) >= k: break
    if not seeds:
        district[idx] = len(districts); districts.append({'n': rg['n'], 'r': ri}); continue
    # assign hexes to nearest seed (by grid distance), a few Lloyd-free iterations are enough
    hxs = np.array([(i % cols) * HEX + ((i // cols) & 1) * HEX / 2 for i in idx])
    hys = np.array([(i // cols) * DY for i in idx])
    sx = np.array([s['x'] for s in seeds]); sy = np.array([s['y'] for s in seeds])
    d2 = (hxs[:, None] - sx[None]) ** 2 + (hys[:, None] - sy[None]) ** 2
    lab = d2.argmin(1)
    base = len(districts)
    for si, s_ in enumerate(seeds):
        districts.append({'n': s_['n'], 'r': ri})
    district[idx] = base + lab
print('districts', len(districts))

# ---------------------------------------------------------------- Russian-held Ukraine (approximate front line, Dec 2026)
front = [(36.95, 50.40), (37.25, 50.10), (37.62, 49.72), (37.90, 49.35), (37.95, 49.10), (38.05, 48.95), (37.95, 48.78),
         (37.85, 48.60), (37.62, 48.48), (37.30, 48.33), (36.95, 48.18), (36.55, 48.05), (36.30, 47.82), (36.05, 47.66),
         (35.82, 47.58), (35.50, 47.62), (35.28, 47.62), (35.20, 47.48), (34.80, 47.45), (34.40, 47.48), (33.95, 47.30),
         (33.45, 46.83), (33.00, 46.70), (32.55, 46.58), (32.10, 46.50), (31.90, 46.30), (31.90, 45.0), (32.0, 44.0),
         (41.0, 44.0), (41.0, 51.0), (38.0, 51.0), (36.95, 50.40)]
from shapely.geometry import Polygon
occ = Polygon(front); prepare(occ)
ukr = ORDER.index('UKR')
controller = country.copy()
idx = np.nonzero(country == ukr)[0]
ins = contains_xy(occ, flon[idx], flat_[idx])
controller[idx[ins]] = ru
print('Russian-held Ukrainian hexes', ins.sum())

# ---------------------------------------------------------------- countries meta, colours
COL = {a: c['colour'] for a, c in DATA.items()}; ACTIVE = {a: c['soldiers'] for a, c in DATA.items()}
countries = []
for ci, a3 in enumerate(ORDER):
    countries.append({'a3': a3, 'cap': int(capital[a3]), 'hexes': int((country == ci).sum())})

# ---------------------------------------------------------------- starting brigades
rng = np.random.default_rng(2026)
# One rule for every country: soldiers x the share that stands in brigades / men in a brigade. The share grows with the military money behind each soldier
ARMY = json.load(open(os.path.join(os.path.dirname(DATAFILE), 'rules.json'), encoding='utf-8'))['army']; SIZE = ARMY['size']
def rule(a3):
    c, e = DATA[a3], DATA[a3]['economy']; money = c.get('militaryMoney', e['gdp'] * e['military'] / 100) * 1e9 / c['soldiers']
    return c['soldiers'] * min(SIZE['most'], SIZE['share'] * (money / SIZE['money']) ** SIZE['root']) / ARMY['men']
ABROAD = {'RUS': 4, 'TUR': 3}   # brigades that stand abroad on the first day (foreign garrisons, below)
units = []
dist_cache = {}
def border_hexes(ci, enemy_ci=None):
    out = []
    for i in np.nonzero(controller == ci)[0]:
        for j in neighbours(i):
            if controller[j] != 255 and controller[j] != ci and (enemy_ci is None or controller[j] == enemy_ci):
                out.append(int(i)); break
    return out
def place(ci, n_units, str_frac, hexes_pool, types):
    k = 0
    for t_ in types:
        h = hexes_pool[k % len(hexes_pool)]; k += 1
        units.append({'c': ci, 't': t_, 'h': h, 's': str_frac})
def type_mix(n):
    mix = [('armour', 0.12), ('mech', 0.25), ('artillery', 0.13), ('sf', 0.05)]
    out = []
    for t_, f_ in mix:
        out += [t_] * int(round(n * f_))
    out = out[:n]
    out += ['infantry'] * (n - len(out))
    rng.shuffle(out)
    return out
for ci, a3 in enumerate(ORDER):
    act = ACTIVE.get(a3, 0)
    if act <= 0: continue
    x = rule(a3)
    n = max(1, int(round(x)) - ABROAD.get(a3, 0))
    frac = min(1.0, x) if n == 1 else 1.0
    types = type_mix(n) if n > 2 else (['infantry'] * n)
    own = np.nonzero(controller == ci)[0]
    if a3 in ('RUS', 'UKR'):
        enemy = ukr if a3 == 'RUS' else ru
        fr = border_hexes(ci, enemy)
        fr = [h for h in fr if (a3 == 'UKR') or country[h] == ukr or True]
        nf = int(n * 0.8)
        # spread along the front, sorted to cycle along its length
        fr.sort(key=lambda h: (flat_[h], flon[h]))
        sel = [fr[int(i * len(fr) / max(1, nf))] for i in range(nf)]
        place(ci, nf, 1.0, sel, types[:nf])
        rest = types[nf:]
        others = border_hexes(ci)
        others = [h for h in others if controller[[j for j in neighbours(h) if controller[j] not in (255, ci)][0]] != enemy] or [capital[a3]]
        pool = [capital[a3]] * round(4 / STEP) + others
        sel = [pool[int(rng.integers(len(pool)))] for _ in rest]
        for t_, h in zip(rest, sel): units.append({'c': ci, 't': t_, 'h': int(h), 's': 1.0})
        continue
    bh = border_hexes(ci) or [capital[a3]]
    pool = [capital[a3]] * max(2, int(len(bh) * STEP) // 6) + bh
    for t_ in types:
        h = pool[int(rng.integers(len(pool)))]
        units.append({'c': ci, 't': t_, 'h': int(h), 's': frac})
# foreign garrisons
def add(a3, t_, nm_hex, s_=1.0, n=1):
    for _ in range(n): units.append({'c': ORDER.index(a3), 't': t_, 'h': int(nm_hex), 's': s_})
add('TUR', 'mech', capital['CYN'], 1.0, 2); add('TUR', 'infantry', capital['CYN'], 1.0, 1)
add('RUS', 'infantry', capital['PMR'], 0.4)
add('RUS', 'mech', capital['ABK'], 0.9); add('RUS', 'mech', capital['SOS'], 0.9)
gy = [pc for pc in places if pc['n'] == 'Gyumri']
if gy: add('RUS', 'mech', gy[0]['i'], 0.8)
print('units', len(units))

# ---------------------------------------------------------------- export
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
lab_places = [{'n': p['n'], 'i': p['i'], 'p': p['p']} for p in places if p['p'] >= 40_000 and country[p['i']] != 255]
out = {
    'v': 1, 'cols': cols, 'rows': rows, 'hex': HEX, 'x0': X0, 'y1': Y1,
    'ctype': b64(ctype), 'country': b64(country), 'controller': b64(controller), 'region': b64(region),
    'district': b64(district), 'terrain': b64(terrain), 'pop': b64(pop), 'flags': b64(flags),
    'countries': countries, 'regions': regions, 'districts': districts, 'places': lab_places, 'units': units,
}
os.makedirs(OUT, exist_ok=True)
json.dump(out, open(os.path.join(OUT, 'map.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('size', os.path.getsize(os.path.join(OUT, 'map.json')))
# preview image
pal = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) for k, v in COL.items()}
img = np.zeros((rows, cols, 3), np.uint8)
img[ctype.reshape(rows, cols) == 0] = (170, 200, 220)
img[ctype.reshape(rows, cols) == 1] = (200, 200, 200)
img[ctype.reshape(rows, cols) == 3] = (140, 180, 210)
cc_ = controller.reshape(rows, cols)
for ci, a3 in enumerate(ORDER):
    img[cc_ == ci] = pal.get(a3, (128, 128, 128))
Image.fromarray(img).resize((cols * 4, rows * 4), Image.NEAREST).save(os.path.join(OUT, 'preview_political.png'))
tpal = [(190, 200, 140), (60, 110, 60), (170, 150, 100), (120, 90, 70), (100, 140, 140), (40, 40, 40)]
img2 = np.zeros((rows, cols, 3), np.uint8)
img2[ctype.reshape(rows, cols) == 0] = (170, 200, 220)
img2[ctype.reshape(rows, cols) == 1] = (220, 220, 220)
tt = terrain.reshape(rows, cols)
for k_, col_ in enumerate(tpal):
    img2[(tt == k_) & (ctype.reshape(rows, cols) == 2)] = col_
Image.fromarray(img2).resize((cols * 4, rows * 4), Image.NEAREST).save(os.path.join(OUT, 'preview_terrain.png'))
