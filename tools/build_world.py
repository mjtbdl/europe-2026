"""What the hexes hold on the first day: cultures, resources, output, food, energy, tourism. For Europe 2026.

The facts of the countries stand in data/countries.json and data/cultures.json of the game. This script only spreads them over the hexes.
Culture shares of the regions and resource sites are approximations from public sources.
Input: the game's map.json, or the file given as first argument.
Output: world.json, in tools/out or in the folder given as second argument. It never writes into the game itself.
A third argument is the game folder with the data files.
"""
import json, math, base64, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MAP_FILE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'map.json')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'out')
DATA = os.path.join(sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, '..'), 'data')
MAP = json.load(open(MAP_FILE, encoding='utf-8'))
LAND = json.load(open(os.path.join(DATA, 'countries.json'), encoding='utf-8')); CULT = list(json.load(open(os.path.join(DATA, 'cultures.json'), encoding='utf-8'))['cultures'])
cols, rows = MAP['cols'], MAP['rows']; N = cols * rows; HEX = MAP['hex']; AREA = (HEX / 20) ** 2; S = HEX / math.sqrt(3); DY = 1.5 * S
def dec(k, t): return np.frombuffer(base64.b64decode(MAP[k]), dtype=t).copy()
ctype = dec('ctype', np.uint8); country = dec('country', np.uint8); region = dec('region', np.uint16)
terrain = dec('terrain', np.uint8); pop = dec('pop', np.uint32).astype(np.float64); flags = dec('flags', np.uint8)
C = MAP['countries']; A3 = [c['a3'] for c in C]; R = MAP['regions']
ci = {a: i for i, a in enumerate(A3)}
pl = np.nonzero(ctype == 2)[0]

from pyproj import Transformer
fwd = Transformer.from_crs('EPSG:4326', '+proj=laea +lat_0=52 +lon_0=20 +R=6371000 +units=m', always_xy=True)
X0, Y1 = MAP['x0'], MAP['y1']
hxs = np.array([(i % cols) * HEX + ((i // cols) & 1) * HEX / 2 for i in range(N)])
hys = np.array([(i // cols) * DY for i in range(N)])
def near(lon, lat, km):
    x, y = fwd.transform(lon, lat); x = x / 1000 - X0; y = Y1 - y / 1000
    d2 = (hxs[pl] - x) ** 2 + (hys[pl] - y) ** 2
    m = d2 <= max(km, HEX * 0.6) ** 2
    if not m.any(): m = d2 == d2.min()
    return pl[m]

# ---------------------------------------------------------------- cultures
CK = {k: i for i, k in enumerate(CULT)}
# regional mixes (country, region, main culture, main share, second culture); unmatched regions use the national culture at 92%
MIX = [
 ('TUR','Hakkâri','kurdish',90,'turkish'),('TUR','Şırnak','kurdish',88,'turkish'),('TUR','Diyarbakır','kurdish',75,'turkish'),('TUR','Batman','kurdish',75,'turkish'),
 ('TUR','Mardin','kurdish',60,'turkish'),('TUR','Van','kurdish',75,'turkish'),('TUR','Siirt','kurdish',70,'turkish'),('TUR','Muş','kurdish',70,'turkish'),
 ('TUR','Ağrı','kurdish',75,'turkish'),('TUR','Bitlis','kurdish',70,'turkish'),('TUR','Bingöl','kurdish',70,'turkish'),('TUR','Tunceli','kurdish',75,'turkish'),
 ('TUR','Şanlıurfa','kurdish',45,'turkish'),('TUR','Adıyaman','kurdish',50,'turkish'),('TUR','Iğdır','azerbaijani',50,'kurdish'),('TUR','Kars','turkish',55,'kurdish'),
 ('TUR','Elazığ','turkish',70,'kurdish'),('TUR','Malatya','turkish',75,'kurdish'),('TUR','Ardahan','turkish',70,'kurdish'),
 ('BGR','Kardzhali','turkish',66,'bulgarian'),('BGR','Razgrad','turkish',50,'bulgarian'),('BGR','Targovishte','bulgarian',60,'turkish'),
 ('BGR','Shumen','bulgarian',68,'turkish'),('BGR','Silistra','bulgarian',62,'turkish'),('GRC','East Macedonia and Thrace','greek',85,'turkish'),
 ('ROU','Harghita','hungarian',85,'romanian'),('ROU','Covasna','hungarian',72,'romanian'),('ROU','Mureș','romanian',58,'hungarian'),
 ('ROU','Satu Mare','romanian',64,'hungarian'),('ROU','Bihor','romanian',73,'hungarian'),('ROU','Sălaj','romanian',75,'hungarian'),
 ('SVK','Nitra','slovak',75,'hungarian'),('SVK','Trnava','slovak',80,'hungarian'),('SVK','Košice','slovak',85,'hungarian'),
 ('SRB','Severno-Bački','hungarian',43,'serbian'),('SRB','North Banat','hungarian',47,'serbian'),('SRB','Zapadno-Bački','serbian',75,'hungarian'),
 ('SRB','Central Banat','serbian',80,'hungarian'),('SRB','Pčinjski','serbian',65,'albanian'),('SRB','Raška','bosniak',48,'serbian'),
 ('UKR','Crimea','russian',68,'ukrainian'),('UKR','Donetsk','ukrainian',57,'russian'),('UKR','Luhansk','ukrainian',58,'russian'),
 ('UKR','Kharkiv','ukrainian',71,'russian'),('UKR','Zaporizhzhia','ukrainian',71,'russian'),('UKR','Odessa','ukrainian',63,'russian'),
 ('UKR','Kherson','ukrainian',82,'russian'),('UKR','Dnipropetrovsk','ukrainian',80,'russian'),('UKR','Mykolaiv','ukrainian',82,'russian'),
 ('UKR','Zakarpattia','ukrainian',81,'hungarian'),('UKR','Chernivtsi','ukrainian',75,'romanian'),('UKR','Sumy','ukrainian',88,'russian'),
 ('LVA','Latgale','latvian',46,'russian'),('LVA','Riga','latvian',47,'russian'),('LVA','Zemgale','latvian',70,'russian'),('LVA','Kurzeme','latvian',78,'russian'),
 ('LVA','Vidzeme','latvian',80,'russian'),('EST','Ida-Viru','russian',70,'estonian'),('EST','Harju','estonian',65,'russian'),
 ('LTU','Vilnius','lithuanian',62,'polish'),('MDA','Comrat','gagauz',82,'moldovan'),('MDA','Taraclia','bulgarian',65,'moldovan'),
 ('MDA','Bălți','moldovan',55,'russian'),('PMR','Transnistria','russian',34,'moldovan'),('PMR','Bender','russian',45,'moldovan'),
 ('GEO','Kvemo Kartli','georgian',53,'azerbaijani'),('GEO','Samtskhe–Javakheti','armenian',50,'georgian'),('ABK','Abkhazia','abkhaz',51,'georgian'),
 ('SOS','South Ossetia','ossetian',90,'georgian'),
 ('MKD','Polog','albanian',73,'macedonian'),('MKD','Southwestern','macedonian',68,'albanian'),('MKD','Skopje','macedonian',66,'albanian'),
 ('MKD','Greater Skopje','macedonian',66,'albanian'),('MKD','Northeastern','macedonian',65,'albanian'),('MKD','Tearce','albanian',84,'macedonian'),
 ('MNE','Ulcinj','albanian',70,'montenegrin'),('MNE','Rožaje','bosniak',85,'montenegrin'),('MNE','Plav','bosniak',50,'albanian'),
 ('MNE','Bijelo Polje','bosniak',40,'serbian'),('MNE','Pljevlja','serbian',60,'montenegrin'),('MNE','Andrijevica','serbian',60,'montenegrin'),
 ('MNE','Berane','serbian',45,'bosniak'),('MNE','Nikšić','montenegrin',62,'serbian'),('MNE','Podgorica','montenegrin',60,'serbian'),
 ('MNE','Žabljak','serbian',55,'montenegrin'),('MNE','Plužine','serbian',60,'montenegrin'),
 ('BIH','Federacija Bosna i Hercegovina','bosniak',70,'croatian'),('BIH','Republika Srpska','serbian',82,'bosniak'),
 ('KOS','Kosovska Mitrovica','albanian',70,'serbian'),
 ('ESP','Cataluña','catalan',70,'spanish'),('ESP','País Vasco','basque',60,'spanish'),('ESP','Foral de Navarra','spanish',75,'basque'),
 ('ESP','Galicia','galician',75,'spanish'),('ESP','Valenciana','spanish',65,'catalan'),('ESP','Islas Baleares','catalan',55,'spanish'),
 ('GBR','Highlands and Islands','scottish',88,'english'),('GBR','North Eastern','scottish',85,'english'),('GBR','Eastern','scottish',84,'english'),
 ('GBR','South Western','scottish',85,'english'),('GBR','West Wales and the Valleys','welsh',75,'english'),('GBR','East Wales','welsh',60,'english'),
 ('GBR','Northern Ireland','english',50,'irish'),
 ('BEL','Walloon','french',95,'flemish'),('BEL','Capital Region','french',75,'flemish'),('ITA','Trentino-Alto Adige','italian',70,'german'),
 ('FIN','Ostrobothnia','finnish',50,'swedish'),('FIN','Eckerö','swedish',90,'finnish'),('FIN','Föglö','swedish',90,'finnish'),('FIN','Lemland','swedish',90,'finnish'),
 ('CHE','Geneva','french',90,'swiss'),('CHE','Vaud','french',90,'swiss'),('CHE','Neuchâtel','french',90,'swiss'),('CHE','Jura','french',90,'swiss'),
 ('CHE','Fribourg','french',65,'swiss'),('CHE','Valais','french',65,'swiss'),('CHE','Ticino','italian',88,'swiss'),
 ('RUS','Republic of Tatarstan','tatar',53,'russian'),('RUS','Bashkortostan','russian',37,'bashkir'),('RUS','Chechen Republic','chechen',95,'russian'),
 ('RUS','Republic of Ingushetia','chechen',95,'russian'),('RUS','Republic of Dagestan','ncaucasian',93,'russian'),('RUS','Kabardino-Balkaria','ncaucasian',70,'russian'),
 ('RUS','Karachay-Cherkess Republic','ncaucasian',60,'russian'),('RUS','Republic of North Ossetia-Alania','ossetian',65,'russian'),
 ('RUS','Chuvash Republic','chuvash',67,'russian'),('RUS','Mari El Republic','russian',47,'volgafinnic'),('RUS','Republic of Mordovia','russian',53,'volgafinnic'),
 ('RUS','Udmurt Republic','russian',62,'volgafinnic'),('RUS','Komi Republic','russian',65,'volgafinnic'),('RUS','Republic of Kalmykia','kalmyk',57,'russian'),
 ('RUS','Republic of Adygea','russian',63,'ncaucasian'),
 ('HRV','Vukovar-Syrmia','croatian',80,'serbian'),('ALB','Gjirokastër','albanian',85,'greek'),('CYP','Nicosia','greek',97,'turkish'),
 ('BLR','Vitebsk','belarusian',85,'russian'),('KAZ','x','russian',50,'russian'),
]
cul1 = np.full(N, 255, np.uint8); cul2 = np.full(N, 255, np.uint8); sh = np.zeros(N, np.uint8)
for i in pl:
    a3 = A3[country[i]]; nat = LAND[a3]['culture']
    cul1[i] = CK[nat]; sh[i] = 92; cul2[i] = CK['russian'] if a3 in ('LVA', 'EST', 'BLR', 'MDA', 'UKR', 'GEO', 'ARM', 'AZE', 'LTU') else CK[nat]
rn = {(C[r['c']]['a3'], r['n']): k for k, r in enumerate(R)}
miss = []
for a3, rg, c1, s1, c2 in MIX:
    k = rn.get((a3, rg))
    if k is None: miss.append((a3, rg)); continue
    m = (region == k) & (ctype == 2)
    cul1[m] = CK[c1]; sh[m] = s1; cul2[m] = CK[c2]
print('culture regions not found:', miss)

# ---------------------------------------------------------------- resources (approximate real sites)
RES = ['coal', 'iron', 'metals', 'oil', 'gas', 'nuclear', 'rare']
resv = np.zeros((N, len(RES)), np.float32)
SITES = [
 ('coal', 19.0, 50.25, 60, 3), ('coal', 7.2, 51.5, 50, 2), ('coal', 14.3, 51.6, 40, 2), ('coal', 6.5, 50.9, 30, 2), ('coal', 38.0, 48.2, 110, 3),
 ('coal', 31.8, 41.45, 40, 2), ('coal', 36.9, 38.3, 40, 2), ('coal', 27.6, 39.2, 30, 1), ('coal', 21.0, 42.65, 25, 1), ('coal', 25.9, 42.2, 30, 1),
 ('coal', 20.2, 44.5, 25, 1), ('coal', 18.3, 49.8, 30, 1), ('coal', 13.5, 50.5, 35, 1), ('coal', -5.7, 43.3, 30, 1), ('coal', 40.0, 47.8, 50, 1),
 ('coal', 37.5, 53.9, 60, 1), ('coal', 22.0, 40.4, 25, 1),
 ('iron', 33.4, 47.9, 40, 3), ('iron', 37.5, 51.2, 70, 3), ('iron', 20.2, 67.85, 40, 3), ('iron', 32.5, 68.0, 50, 2), ('iron', 38.1, 39.4, 30, 1), ('iron', 59.0, 53.4, 50, 2),
 ('metals', 32.9, 67.9, 40, 2), ('metals', 30.2, 69.4, 30, 2), ('metals', 22.1, 44.08, 30, 2), ('metals', 16.2, 51.4, 40, 2), ('metals', 39.2, 38.7, 40, 1),
 ('metals', 46.2, 39.2, 30, 2), ('metals', 43.3, 42.3, 20, 1), ('metals', 20.9, 42.9, 20, 1), ('metals', -6.6, 37.7, 40, 1), ('metals', -7.97, 37.6, 25, 1),
 ('metals', 58.6, 51.2, 40, 2), ('metals', 28.0, 63.9, 30, 1), ('metals', 24.1, 42.5, 20, 1), ('metals', 20.95, 67.07, 25, 1),
 ('rare', 34.8, 67.9, 40, 2), ('rare', 20.3, 67.8, 25, 1), ('rare', 9.3, 59.3, 20, 1),
 ('oil', 52.3, 54.9, 140, 3), ('oil', 55.5, 54.5, 110, 2), ('oil', 51.0, 53.0, 90, 2), ('oil', 56.5, 58.5, 80, 2), ('oil', 54.5, 52.0, 90, 1),
 ('oil', 57.5, 66.0, 120, 2), ('oil', 45.7, 43.3, 40, 1), ('oil', 49.8, 40.4, 60, 3), ('oil', 26.0, 44.95, 40, 1), ('oil', 41.1, 37.9, 40, 1),
 ('oil', 19.6, 40.7, 20, 1), ('oil', 5.7, 58.9, 70, 3), ('oil', 5.0, 60.6, 50, 2), ('oil', -2.1, 57.15, 50, 2), ('oil', 8.45, 55.5, 40, 1), ('oil', 15.9, 40.35, 30, 1),
 ('gas', 55.0, 51.8, 80, 3), ('gas', 47.7, 46.6, 60, 2), ('gas', 57.5, 63.8, 60, 2), ('gas', 49.8, 40.4, 60, 3), ('gas', 32.0, 41.6, 30, 1),
 ('gas', 28.6, 44.2, 30, 1), ('gas', 35.0, 49.5, 100, 2), ('gas', 5.7, 58.9, 70, 3), ('gas', 5.0, 60.6, 50, 3), ('gas', 7.0, 62.7, 40, 2),
 ('gas', -2.1, 57.15, 40, 1), ('gas', 24.5, 46.5, 60, 1), ('gas', 20.0, 49.5, 30, 0.5),
]
NUC = [(2.1,51.0),(0.6,49.86),(-1.88,49.54),(0.17,47.23),(1.58,47.72),(2.52,47.73),(2.87,47.51),(5.27,45.8),(4.73,44.33),(4.75,44.63),(0.85,44.1),(-0.69,45.26),
 (0.65,46.46),(6.22,49.41),(3.52,48.51),(1.36,49.98),(4.79,50.09),(4.75,45.4),(34.59,47.51),(25.9,51.33),(26.65,50.3),(31.22,47.81),(33.08,67.47),
 (29.04,59.84),(35.06,57.9),(39.2,51.28),(35.3,51.68),(33.25,54.17),(42.37,47.6),(47.96,52.09),(26.1,54.76),(21.45,61.24),(26.35,60.37),
 (18.17,60.4),(12.11,57.26),(16.67,57.42),(-2.91,54.03),(-1.18,54.63),(-2.41,55.97),(1.62,52.21),(-3.13,51.21),(-5.7,39.81),(0.57,41.2),
 (-1.04,39.21),(-2.62,40.7),(4.26,51.33),(5.27,50.53),(3.72,51.43),(7.96,47.37),(8.18,47.6),(8.23,47.55),(14.37,49.18),(16.15,49.08),
 (18.46,48.26),(17.68,48.49),(18.86,46.57),(28.06,44.32),(23.77,43.75),(15.52,45.94),(44.15,40.18),(33.54,36.14)]
for name, lo, la, km, amt in SITES:
    for i in near(lo, la, km): resv[i, RES.index(name)] += amt * AREA   # the amounts of the sites are for a hex of 20 km
for lo, la in NUC:
    for i in near(lo, la, 8)[:1]: resv[i, RES.index('nuclear')] += 4
# farmland: plains and hills outside the far north, scaled to food self-sufficiency per country later
farm = np.where(np.isin(terrain, [0]), 1.0, np.where(terrain == 2, 0.5, np.where(terrain == 1, 0.2, 0.05)))
lat = np.zeros(N)
from pyproj import Transformer as T2
inv = T2.from_crs('+proj=laea +lat_0=52 +lon_0=20 +R=6371000 +units=m', 'EPSG:4326', always_xy=True)
lo_, la_ = inv.transform(((hxs + X0) * 1000), ((Y1 - hys) * 1000)); lat = np.array(la_)
farm = farm * np.clip((66 - lat) / 10, 0, 1)
# tourism attractiveness
tour = np.zeros(N)
coast = (flags & 1) > 0
tour[coast] += 1.0 * np.clip((52 - lat[coast]) / 10, 0.15, 1.2)
tour[terrain == 5] += 0.8
tour[(terrain == 3)] += 0.5
tour[(flags & 4) > 0] += 2.0

# ---------------------------------------------------------------- base output per hex ($bn/yr), calibrated to GDP
out = np.zeros(N, np.float32); foodp = np.zeros(N, np.float32); energyp = np.zeros(N, np.float32); tourp = np.zeros(N, np.float32)
EW = {'coal': 1.0, 'oil': 2.0, 'gas': 1.6, 'nuclear': 1.2}
cmeta = []
for k, a3 in enumerate(A3):
    m = (country == k) & (ctype == 2); idx = np.nonzero(m)[0]
    E = LAND[a3]['economy']; gdp = E['gdp']
    if len(idx) == 0: cmeta.append(None); continue
    w = pop[idx] * np.where(terrain[idx] == 5, 1.7, 1.0) + 1.0
    w += resv[idx][:, :3].sum(1) / AREA * pop[idx].mean() * 0.4 + resv[idx][:, 3:5].sum(1) / AREA * pop[idx].mean() * 0.8
    t_share = E['tourism'] / 100
    tw = tour[idx]; tws = tw.sum()
    base = gdp * (1 - t_share)
    out[idx] = base * w / w.sum()
    if tws > 0: tourp[idx] = gdp * t_share * tw / tws
    else: out[idx] += gdp * t_share / len(idx)
    # food and energy production units, scaled so that total production / demand matches self-sufficiency (approximate)
    demand_e = gdp ** 0.85; demand_f = (LAND[a3]['population'] / 1e6) ** 1.0
    fw = farm[idx]
    foodp[idx] = (E['ownFood'] * demand_f) * fw / max(1e-6, fw.sum())
    ew = sum(resv[idx, RES.index(r)] * v for r, v in EW.items())
    cm = {'eDemand': round(float(demand_e), 3), 'fDemand': round(float(demand_f), 3)}
    target = E['ownEnergy'] * demand_e
    if ew.sum() > 0:
        fossil = min(target * 0.8, target)
        energyp[idx] = fossil * ew / ew.sum()
        cm['eDomestic'] = round(float(target - fossil), 3)
    else: cm['eDomestic'] = round(float(target), 3)
    cmeta.append(cm)

def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
# per-hex arrays are stored for playable hexes only, in ascending hex order
P_ = pl
res8 = np.clip(np.round(resv[P_] * 10), 0, 255).astype(np.uint8)
out_json = {'v': 1, 'cultures': CULT, 'needs': {a: m for a, m in zip(A3, cmeta)},
            'cul1': b64(cul1[P_]), 'cul2': b64(cul2[P_]), 'csh': b64(sh[P_]), 'res': b64(res8), 'resNames': RES,
            'out': b64(out[P_]), 'food': b64(foodp[P_]), 'energy': b64(energyp[P_]), 'tour': b64(tourp[P_].astype(np.float32))}
os.makedirs(OUT, exist_ok=True)
json.dump(out_json, open(os.path.join(OUT, 'world.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('world.json', os.path.getsize(os.path.join(OUT, 'world.json')))
print('check GDP sums', round(float(out[country == ci['TUR']].sum() + tourp[country == ci['TUR']].sum()), 1))
