"""World data for Europe 2026: economy, politics, cultures, resources, relations.

Real figures: GDP (IMF 2026 estimates) and government debt (IMF 2025) from Wikipedia lists; heads of state and
government and ruling parties from Wikipedia's current lists (retrieved December 2026). Party support, spending
shares, energy and food self-sufficiency, culture shares and resource sites are approximations from public sources.
Input: the game's map.json, or the file given as first argument.
Output: world.json, in tools/out or in the folder given as second argument. It never writes into the game itself.
"""
import json, math, base64, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MAP_FILE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'map.json')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'out')
MAP = json.load(open(MAP_FILE))
cols, rows = MAP['cols'], MAP['rows']; N = cols * rows; HEX = MAP['hex']; S = HEX / math.sqrt(3); DY = 1.5 * S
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

# ---------------------------------------------------------------- economy (GDP $bn 2026 IMF; debt % GDP 2025 IMF)
GDP = {'ALB':33.3,'AND':4.9,'ARM':31.9,'AUT':623.7,'AZE':78.4,'BLR':102.0,'BEL':776.7,'BIH':36.8,'BGR':148.1,'HRV':116.6,'CYP':45.2,
 'CZE':432.6,'DNK':503.8,'EST':51.6,'FIN':337.7,'FRA':3596.1,'GEO':42.7,'DEU':5452.9,'GRC':307.6,'HUN':271.1,'ISL':43.8,'IRL':779.4,
 'ITA':2738.2,'KOS':14.1,'LVA':53.7,'LIE':9.4,'LTU':105.9,'LUX':110.4,'MLT':30.7,'MDA':21.9,'MCO':9.0,'MNE':10.2,'NLD':1449.7,
 'MKD':21.6,'NOR':599.4,'POL':1134.2,'PRT':380.6,'ROU':480.8,'RUS':2656.5,'SMR':2.4,'SRB':112.0,'SVK':168.9,'SVN':86.7,'ESP':2091.2,
 'SWE':760.5,'CHE':1146.9,'TUR':1640.2,'UKR':225.3,'GBR':4264.8,'CYN':5.0,'PMR':1.2,'ABK':0.8,'SOS':0.2}
DEBT = {'ALB':52.6,'ARM':49.0,'AUT':80.5,'AZE':20.1,'BLR':33.1,'BEL':106.3,'BIH':29.9,'BGR':27.1,'HRV':55.9,'CYP':55.3,'CZE':44.6,
 'DNK':27.5,'EST':24.2,'FIN':89.3,'FRA':116.0,'GEO':34.3,'DEU':62.9,'GRC':145.7,'HUN':75.2,'ISL':56.1,'IRL':32.9,'ITA':137.1,'KOS':17.5,
 'LVA':46.9,'LTU':39.8,'LUX':27.0,'MLT':46.8,'MDA':36.6,'MNE':67.1,'NLD':43.3,'MKD':52.5,'NOR':45.0,'POL':58.8,'PRT':89.9,'ROU':60.6,
 'RUS':17.2,'SMR':60.6,'SRB':42.4,'SVK':61.6,'SVN':65.9,'ESP':100.4,'SWE':34.9,'CHE':39.4,'TUR':23.5,'UKR':108.7,'GBR':102.3,
 'AND':35,'LIE':0,'MCO':0,'CYN':40,'PMR':60,'ABK':30,'SOS':30}
# approximate: revenue % GDP, military % GDP, inflation %, growth %, base interest %, energy and food self-sufficiency, tourism % GDP
REV = dict(TUR=30,RUS=34,UKR=40,BLR=37,POL=40,LTU=35,LVA=37,EST=39,FIN=52,SWE=48,NOR=55,DNK=50,DEU=47,FRA=52,GBR=40,ITA=48,ESP=42,PRT=43,
 NLD=43,BEL=50,LUX=44,AUT=50,CHE=33,CZE=41,SVK=41,HUN=43,ROU=33,BGR=38,GRC=50,CYP=42,HRV=47,SVN=45,SRB=41,BIH=40,MNE=42,MKD=31,ALB=27,
 KOS=28,MDA=37,GEO=28,ARM=26,AZE=30,IRL=22,ISL=42,MLT=37)
MIL = dict(TUR=2.1,RUS=6.5,UKR=26,BLR=1.5,POL=4.5,LTU=4.0,LVA=3.7,EST=3.4,FIN=2.4,SWE=2.4,NOR=2.2,DNK=3.0,DEU=2.4,FRA=2.1,GBR=2.4,ITA=1.6,
 ESP=1.4,PRT=1.6,NLD=2.1,BEL=1.8,LUX=1.2,AUT=1.0,CHE=0.7,CZE=2.1,SVK=2.0,HUN=2.1,ROU=2.3,BGR=2.2,GRC=3.0,CYP=1.8,HRV=1.8,SVN=1.4,SRB=2.3,
 BIH=0.9,MNE=1.9,MKD=1.9,ALB=2.0,KOS=1.5,MDA=0.6,GEO=1.7,ARM=5.0,AZE=5.0,IRL=0.25,ISL=0.1,MLT=0.5,CYN=3,PMR=3,ABK=3,SOS=3)
INF = dict(TUR=30,RUS=7,UKR=10,BLR=7,HUN=4.5,ROU=6,SRB=4,GEO=3,ARM=3,AZE=4,MDA=6,POL=3.5,CZE=2.5,BGR=3.5,CYN=30,PMR=10,ABK=8,SOS=8)
GRO = dict(TUR=3.5,RUS=1.0,UKR=2.5,POL=3.0,DEU=0.8,FRA=0.9,GBR=1.2,ITA=0.6,ESP=2.0,IRL=3.0,ROU=2.5,BGR=2.8,HRV=3.0,SRB=3.5,ALB=3.5,
 KOS=4,GEO=5,ARM=5,AZE=3,MDA=2.5,BLR=1.5,AUT=1.0,CHE=1.2,NOR=1.5,SWE=2.0,FIN=1.0,DNK=1.8,NLD=1.4,BEL=1.0,LUX=1.5,PRT=2.0,GRC=2.0,CZE=2.0,
 SVK=2.0,HUN=2.0,SVN=2.3,LTU=2.8,LVA=2.0,EST=1.5,MNE=3.5,MKD=3.5,BIH=3.0,CYP=3.0,MLT=4.0,ISL=2.0)
RATE = dict(TUR=9,RUS=12,UKR=3,BLR=10,GBR=4.5,CHE=1.5,NOR=4,SWE=3,DNK=3,POL=5.5,HUN=6.5,ROU=7,CZE=4,SRB=5.5,ALB=6,MKD=5.5,BIH=5,
 MNE=5,KOS=5,MDA=8,GEO=8,ARM=8,AZE=7,ISL=6,CYN=12,PMR=15,ABK=15,SOS=15)
ENERGY = dict(NOR=6.0,RUS=1.9,AZE=4.0,GBR=0.65,NLD=0.4,DEU=0.33,FRA=0.53,ITA=0.25,ESP=0.32,TUR=0.30,POL=0.55,UKR=0.65,ROU=0.72,CZE=0.6,
 SWE=0.65,FIN=0.55,DNK=0.7,BGR=0.6,GRC=0.25,PRT=0.3,BEL=0.25,AUT=0.35,CHE=0.4,HUN=0.4,SVK=0.4,SRB=0.65,BIH=0.75,ALB=0.75,EST=0.95,
 LTU=0.3,LVA=0.5,IRL=0.2,ISL=0.85,CYP=0.1,MLT=0.05,BLR=0.15,GEO=0.25,ARM=0.25,MDA=0.15,HRV=0.45,SVN=0.5,MNE=0.65,MKD=0.4,KOS=0.75,LUX=0.1)
FOOD = dict(UKR=2.5,RUS=1.5,FRA=1.3,ROU=1.2,POL=1.2,HUN=1.3,BGR=1.3,TUR=1.05,DEU=0.9,GBR=0.65,NLD=1.1,ITA=0.85,NOR=0.5,CHE=0.6,BEL=0.8,
 GRC=0.9,PRT=0.7,ESP=1.1,DNK=1.3,LTU=1.3,LVA=1.1,SRB=1.2,MLT=0.2,CYP=0.5,ISL=0.6,KAZ=1)
TOUR = dict(CYP=13,MLT=12,GRC=15,HRV=20,MNE=20,ALB=10,ESP=12,PRT=12,ITA=6,FRA=7,AUT=7,TUR=8,CHE=4,GEO=8,CYN=15,AND=30,MCO=15,SMR=20)
GOVTYPE = dict(RUS='aut', BLR='aut', AZE='aut', PMR='aut', SOS='aut', ABK='hyb', TUR='hyb', GEO='hyb', SRB='hyb')

# ---------------------------------------------------------------- politics (leaders: Wikipedia, Dec 2026; party support approximate)
# family codes: nat national-conservative/right-populist, cr centre-right, lib liberal, cl centre-left, left, green, reg regional/minority
P = {}
def party(a3, leader, next_el, *ps, note=''):
    P[a3] = {'leader': leader, 'next': next_el, 'parties': [{'n': n, 'f': f, 's': s, 'g': g} for n, f, s, g in ps], 'note': note}
party('TUR', ['President', 'Recep Tayyip Erdoğan', 0], '2028-05', ('AK Party', 'cr', 31, 1), ('CHP', 'cl', 32, 0), ('MHP', 'nat', 9, 1), ('DEM Party', 'reg', 9, 0), ('İYİ Party', 'nat', 6, 0), ('Others', 'cr', 13, 0))
party('RUS', ['President', 'Vladimir Putin', 0], '2030-03', ('United Russia', 'nat', 55, 1), ('Communist Party', 'left', 12, 0), ('LDPR', 'nat', 7, 0), ('New People', 'lib', 6, 0), ('A Just Russia', 'cl', 5, 0), ('Others', 'cr', 15, 0))
party('UKR', ['President', 'Volodymyr Zelenskyy', 0], 'war', ('Servant of the People', 'lib', 40, 1), ('European Solidarity', 'cr', 20, 0), ('Batkivshchyna', 'cr', 8, 0), ('Others', 'cl', 32, 0), note='Elections are suspended under martial law')
party('DEU', ['Chancellor', 'Friedrich Merz', 0], '2029-02', ('CDU/CSU', 'cr', 28, 1), ('AfD', 'nat', 24, 0), ('SPD', 'cl', 15, 1), ('Greens', 'green', 11, 0), ('Die Linke', 'left', 10, 0), ('Others', 'lib', 12, 0))
party('FRA', ['President', 'Emmanuel Macron', 1], '2027-04', ('Rassemblement National', 'nat', 32, 0), ('Ensemble', 'lib', 20, 1), ('Les Républicains', 'cr', 9, 1), ('La France Insoumise', 'left', 12, 0), ('Socialist Party', 'cl', 9, 0), ('Others', 'green', 18, 0))
party('GBR', ['Prime Minister', 'Andy Burnham', 0], '2029-05', ('Labour', 'cl', 22, 1), ('Reform UK', 'nat', 28, 0), ('Conservatives', 'cr', 17, 0), ('Liberal Democrats', 'lib', 13, 0), ('Greens', 'green', 12, 0), ('Others', 'reg', 8, 0))
party('ITA', ['Prime Minister', 'Giorgia Meloni', 0], '2027-09', ('Brothers of Italy', 'nat', 30, 1), ('Democratic Party', 'cl', 22, 0), ('Five Star Movement', 'left', 12, 0), ('Forza Italia', 'cr', 9, 1), ('League', 'nat', 8, 1), ('Others', 'green', 19, 0))
party('ESP', ['Caretaker Prime Minister', 'Pedro Sánchez', 1], '2027-03', ('PP', 'cr', 33, 0), ('PSOE', 'cl', 27, 1), ('Vox', 'nat', 17, 0), ('Sumar', 'left', 7, 1), ('Regional parties', 'reg', 10, 0), ('Others', 'lib', 6, 0))
party('POL', ['Prime Minister', 'Donald Tusk', 0], '2027-10', ('Civic Coalition', 'lib', 31, 1), ('Law and Justice', 'nat', 30, 0), ('Confederation', 'nat', 13, 0), ('Third Way', 'cr', 8, 1), ('The Left', 'cl', 7, 1), ('Others', 'left', 11, 0))
party('NLD', ['Prime Minister', 'Rob Jetten', 0], '2029-03', ('D66', 'lib', 17, 1), ('PVV', 'nat', 16, 0), ('VVD', 'cr', 14, 1), ('GreenLeft–Labour', 'cl', 13, 0), ('CDA', 'cr', 12, 1), ('Others', 'nat', 28, 0))
party('BEL', ['Caretaker Prime Minister', 'Bart De Wever', 0], '2029-06', ('N-VA', 'cr', 17, 1), ('Vlaams Belang', 'nat', 14, 0), ('MR', 'lib', 11, 1), ('PS', 'cl', 8, 0), ('PVDA-PTB', 'left', 8, 0), ('Others', 'cl', 42, 1))
party('SWE', ['Prime Minister', 'Ulf Kristersson', 1], '2030-09', ('Social Democrats', 'cl', 34, 0), ('Moderates', 'cr', 19, 1), ('Sweden Democrats', 'nat', 20, 1), ('Left Party', 'left', 8, 0), ('Christian Democrats', 'cr', 6, 1), ('Others', 'lib', 13, 1))
party('AUT', ['Chancellor', 'Christian Stocker', 1], '2029-09', ('FPÖ', 'nat', 35, 0), ('ÖVP', 'cr', 22, 1), ('SPÖ', 'cl', 19, 1), ('NEOS', 'lib', 9, 1), ('Greens', 'green', 8, 0), ('Others', 'left', 7, 0))
party('CZE', ['Prime Minister', 'Andrej Babiš', 0], '2029-10', ('ANO', 'nat', 35, 1), ('SPOLU', 'cr', 23, 0), ('STAN', 'lib', 11, 0), ('Pirates', 'lib', 9, 0), ('SPD', 'nat', 8, 1), ('Motorists', 'nat', 7, 1), ('Others', 'left', 7, 0))
party('HUN', ['Prime Minister', 'Péter Magyar', 0], '2030-04', ('Tisza', 'cr', 47, 1), ('Fidesz–KDNP', 'nat', 38, 0), ('Mi Hazánk', 'nat', 7, 0), ('Others', 'cl', 8, 0))
party('ROU', ['Prime Minister', 'Luca Niculescu', 1], '2028-12', ('AUR', 'nat', 30, 0), ('PSD', 'cl', 22, 0), ('PNL', 'cr', 15, 1), ('USR', 'lib', 12, 1), ('UDMR', 'reg', 6, 1), ('Others', 'nat', 15, 0))
party('GRC', ['Prime Minister', 'Kyriakos Mitsotakis', 0], '2027-06', ('New Democracy', 'cr', 28, 1), ('PASOK', 'cl', 13, 0), ('Greek Solution', 'nat', 10, 0), ('KKE', 'left', 8, 0), ('SYRIZA', 'left', 6, 0), ('Others', 'cl', 35, 0))
party('PRT', ['Prime Minister', 'Luís Montenegro', 0], '2029-05', ('Democratic Alliance', 'cr', 32, 1), ('Chega', 'nat', 23, 0), ('Socialist Party', 'cl', 23, 0), ('Liberal Initiative', 'lib', 6, 0), ('Others', 'left', 16, 0))
party('FIN', ['Prime Minister', 'Petteri Orpo', 0], '2027-04', ('National Coalition', 'cr', 20, 1), ('Social Democrats', 'cl', 24, 0), ('Finns Party', 'nat', 12, 1), ('Centre Party', 'cr', 12, 0), ('Swedish People\'s Party', 'lib', 4, 1), ('Others', 'left', 28, 0))
party('DNK', ['Prime Minister', 'Mette Frederiksen', 0], '2030-10', ('Social Democrats', 'cl', 22, 1), ('Venstre', 'cr', 11, 1), ('Moderates', 'lib', 7, 1), ('SF', 'green', 16, 0), ('Liberal Alliance', 'lib', 11, 0), ('Others', 'nat', 33, 0))
party('NOR', ['Prime Minister', 'Jonas Gahr Støre', 0], '2029-09', ('Labour', 'cl', 28, 1), ('Progress Party', 'nat', 24, 0), ('Conservatives', 'cr', 15, 0), ('Centre Party', 'cr', 6, 1), ('Socialist Left', 'left', 6, 0), ('Others', 'green', 21, 0))
party('IRL', ['Taoiseach', 'Micheál Martin', 0], '2029-11', ('Fianna Fáil', 'cr', 22, 1), ('Sinn Féin', 'left', 24, 0), ('Fine Gael', 'cr', 20, 1), ('Labour', 'cl', 5, 0), ('Others', 'cl', 29, 0))
party('CHE', ['President of the Confederation', 'Guy Parmelin', 0], '2027-10', ('Swiss People\'s Party', 'nat', 28, 1), ('Social Democrats', 'cl', 18, 1), ('FDP', 'lib', 14, 1), ('The Centre', 'cr', 14, 1), ('Greens', 'green', 10, 0), ('Others', 'lib', 16, 0))
party('HRV', ['Prime Minister', 'Andrej Plenković', 0], '2028-04', ('HDZ', 'cr', 34, 1), ('SDP', 'cl', 25, 0), ('Možemo', 'green', 9, 0), ('Homeland Movement', 'nat', 9, 1), ('Most', 'nat', 8, 0), ('Others', 'lib', 15, 0))
party('SVN', ['Prime Minister', 'Janez Janša', 0], '2030-04', ('SDS', 'nat', 32, 1), ('Freedom Movement', 'lib', 20, 0), ('New Slovenia', 'cr', 12, 1), ('Democrats', 'lib', 8, 1), ('Social Democrats', 'cl', 6, 0), ('Others', 'left', 22, 0))
party('SVK', ['Prime Minister', 'Robert Fico', 0], '2027-09', ('Smer', 'nat', 23, 1), ('Progressive Slovakia', 'lib', 22, 0), ('Hlas', 'cl', 12, 1), ('Republika', 'nat', 8, 0), ('KDH', 'cr', 7, 0), ('SNS', 'nat', 5, 1), ('Others', 'lib', 23, 0))
party('BGR', ['Prime Minister', 'Rumen Radev', 0], '2030-04', ('Progressive Bulgaria', 'cl', 30, 1), ('GERB–SDS', 'cr', 22, 1), ('PP–DB', 'lib', 12, 0), ('Vazrazhdane', 'nat', 12, 0), ('DPS', 'reg', 10, 0), ('Others', 'cl', 14, 0))
party('SRB', ['Prime Minister', 'Đuro Macut', 1], '2027-12', ('SNS coalition', 'nat', 47, 1), ('Student-backed opposition', 'lib', 30, 0), ('SPS', 'cl', 6, 1), ('Others', 'cr', 17, 0), note='Acting President Aleksandar Čupić')
party('BIH', ['Chairwoman of the Council of Ministers', 'Borjana Krišto', 2], '2030-10', ('SDA', 'cr', 18, 0), ('SNSD', 'reg', 15, 1), ('SDP', 'cl', 12, 1), ('HDZ BiH', 'reg', 10, 1), ('Others', 'cr', 45, 0))
party('MNE', ['Prime Minister', 'Milojko Spajić', 0], '2027-06', ('Europe Now', 'lib', 26, 1), ('DPS', 'cl', 23, 0), ('For the Future of Montenegro', 'nat', 15, 1), ('Democrats', 'cr', 12, 1), ('Others', 'reg', 24, 0))
party('MKD', ['Prime Minister', 'Hristijan Mickoski', 0], '2028-05', ('VMRO-DPMNE', 'nat', 44, 1), ('SDSM', 'cl', 15, 0), ('DUI', 'reg', 14, 0), ('VLEN', 'reg', 11, 1), ('Others', 'left', 16, 0))
party('ALB', ['Prime Minister', 'Edi Rama', 0], '2029-05', ('Socialist Party', 'cl', 52, 1), ('Democratic Party', 'cr', 34, 0), ('Others', 'lib', 14, 0))
party('KOS', ['Prime Minister', 'Albin Kurti', 0], '2029-12', ('Vetëvendosje', 'left', 50, 1), ('PDK', 'cr', 21, 0), ('LDK', 'cr', 14, 0), ('AAK', 'cr', 6, 0), ('Others', 'reg', 9, 0))
party('MDA', ['President', 'Maia Sandu', 0], '2029-09', ('PAS', 'lib', 50, 1), ('Patriotic Bloc', 'left', 24, 0), ('Alternativa', 'cl', 8, 0), ('Others', 'nat', 18, 0))
party('GEO', ['Prime Minister', 'Irakli Kobakhidze', 0], '2028-10', ('Georgian Dream', 'nat', 54, 1), ('Coalition for Change', 'lib', 11, 0), ('UNM', 'cr', 10, 0), ('Strong Georgia', 'lib', 9, 0), ('Others', 'cr', 16, 0))
party('ARM', ['Prime Minister', 'Nikol Pashinyan', 0], '2031-06', ('Civil Contract', 'lib', 45, 1), ('Armenia Alliance', 'nat', 18, 0), ('I Have Honor', 'nat', 8, 0), ('Others', 'cr', 29, 0))
party('AZE', ['President', 'Ilham Aliyev', 0], '2029-02', ('New Azerbaijan Party', 'nat', 70, 1), ('Others', 'cr', 30, 0))
party('BLR', ['President', 'Alexander Lukashenko', 0], '2030-08', ('Belaya Rus', 'nat', 50, 1), ('Communist Party', 'left', 10, 1), ('Others', 'nat', 40, 0))
party('LTU', ['Prime Minister', 'Mindaugas Sinkevičius', 0], '2028-10', ('Social Democrats', 'cl', 20, 1), ('Homeland Union', 'cr', 18, 0), ('Dawn of Nemunas', 'nat', 15, 1), ('Union of Democrats', 'cl', 9, 1), ('Liberals', 'lib', 8, 0), ('Others', 'cr', 30, 0))
party('LVA', ['Prime Minister', 'Andris Kulbergs', 1], '2030-10', ('United List', 'cr', 14, 0), ('New Unity', 'cr', 20, 1), ('Union of Greens and Farmers', 'cr', 15, 1), ('National Alliance', 'nat', 12, 0), ('Progressives', 'cl', 10, 1), ('Others', 'nat', 29, 0))
party('EST', ['Prime Minister', 'Kristen Michal', 0], '2027-03', ('Isamaa', 'cr', 25, 0), ('Reform Party', 'lib', 20, 1), ('EKRE', 'nat', 13, 0), ('Centre Party', 'cl', 12, 0), ('Social Democrats', 'cl', 12, 0), ('Others', 'lib', 18, 0))
party('CYP', ['President', 'Nikos Christodoulides', 2], '2028-02', ('DISY', 'cr', 25, 0), ('AKEL', 'left', 22, 0), ('ELAM', 'nat', 20, 0), ('DIKO', 'cr', 10, 1), ('Others', 'cl', 23, 1))
party('LUX', ['Prime Minister', 'Luc Frieden', 0], '2028-10', ('CSV', 'cr', 29, 1), ('DP', 'lib', 19, 1), ('LSAP', 'cl', 19, 0), ('ADR', 'nat', 9, 0), ('Others', 'green', 24, 0))
party('MLT', ['Prime Minister', 'Robert Abela', 0], '2027-06', ('Labour', 'cl', 55, 1), ('Nationalist Party', 'cr', 43, 0), ('Others', 'green', 2, 0))
party('ISL', ['Prime Minister', 'Kristrún Frostadóttir', 0], '2028-11', ('Social Democratic Alliance', 'cl', 21, 1), ('Independence Party', 'cr', 19, 0), ('Viðreisn', 'lib', 16, 1), ('People\'s Party', 'left', 14, 1), ('Others', 'cr', 30, 0))
party('AND', ['Prime Minister', 'Xavier Espot Zamora', 0], '2027-04', ('Democrats for Andorra', 'cr', 40, 1), ('Others', 'cl', 60, 0))
party('LIE', ['Prime Minister', 'Brigitte Haas', 0], '2029-02', ('Patriotic Union', 'cr', 35, 1), ('Progressive Citizens\' Party', 'cr', 28, 1), ('Democrats for Liechtenstein', 'nat', 25, 0), ('Others', 'green', 12, 0))
party('MCO', ['Minister of State', 'Christophe Mirmand', 0], '2028-02', ('Monegasque National Union', 'cr', 60, 1), ('Others', 'lib', 40, 0))
party('SMR', ['Captains Regent', 'Gerardo Giovagnoli and William Casali', 0], '2029-06', ('PDCS', 'cr', 34, 1), ('Others', 'cl', 66, 0))
party('CYN', ['President', 'Tufan Erhürman', 1], '2027-01', ('National Unity Party', 'nat', 30, 1), ('Republican Turkish Party', 'cl', 35, 0), ('Democratic Party', 'cr', 8, 1), ('Others', 'lib', 27, 0))
party('PMR', ['President', 'Nyagu', 0], 'none', ('Renewal', 'nat', 70, 1), ('Others', 'left', 30, 0))
party('ABK', ['President', 'Badra Gunba', 0], 'none', ('Amtsakhara and allies', 'nat', 55, 1), ('Others', 'nat', 45, 0))
party('SOS', ['President', 'Alan Gagloev', 0], 'none', ('Nykhaz', 'nat', 55, 1), ('United Ossetia', 'nat', 30, 0), ('Others', 'nat', 15, 0))

# ---------------------------------------------------------------- cultures
CULT = [  # key, name, family, religion
 ('turkish','Turkish','turkic','sunni'),('kurdish','Kurdish','iranic','sunni'),('azerbaijani','Azerbaijani','turkic','shia'),
 ('armenian','Armenian','armenian','apostolic'),('georgian','Georgian','kartvelian','orthodox'),('abkhaz','Abkhaz','caucasian','orthodox'),
 ('ossetian','Ossetian','iranic','orthodox'),('russian','Russian','eslavic','orthodox'),('ukrainian','Ukrainian','eslavic','orthodox'),
 ('belarusian','Belarusian','eslavic','orthodox'),('polish','Polish','wslavic','catholic'),('lithuanian','Lithuanian','baltic','catholic'),
 ('latvian','Latvian','baltic','protestant'),('estonian','Estonian','finnic','protestant'),('finnish','Finnish','finnic','protestant'),
 ('swedish','Swedish','nordic','protestant'),('norwegian','Norwegian','nordic','protestant'),('danish','Danish','nordic','protestant'),
 ('icelandic','Icelandic','nordic','protestant'),('german','German','germanic','mixed'),('austrian','Austrian','germanic','catholic'),
 ('swiss','Swiss German','germanic','mixed'),('dutch','Dutch','germanic','mixed'),('flemish','Flemish','germanic','catholic'),
 ('luxembourgish','Luxembourgish','germanic','catholic'),('french','French','romance','catholic'),('italian','Italian','romance','catholic'),
 ('spanish','Spanish','romance','catholic'),('catalan','Catalan','romance','catholic'),('basque','Basque','basque','catholic'),
 ('galician','Galician','romance','catholic'),('portuguese','Portuguese','romance','catholic'),('english','English','germanic','protestant'),
 ('scottish','Scottish','celtic','protestant'),('welsh','Welsh','celtic','protestant'),('irish','Irish','celtic','catholic'),
 ('czech','Czech','wslavic','mixed'),('slovak','Slovak','wslavic','catholic'),('hungarian','Hungarian','hungarian','catholic'),
 ('romanian','Romanian','romance','orthodox'),('bulgarian','Bulgarian','sslavic','orthodox'),('serbian','Serbian','sslavic','orthodox'),
 ('croatian','Croatian','sslavic','catholic'),('bosniak','Bosniak','sslavic','sunni'),('slovenian','Slovenian','sslavic','catholic'),
 ('macedonian','Macedonian','sslavic','orthodox'),('albanian','Albanian','albanian','sunni'),('montenegrin','Montenegrin','sslavic','orthodox'),
 ('greek','Greek','greek','orthodox'),('maltese','Maltese','maltese','catholic'),('tatar','Tatar','turkic','sunni'),('bashkir','Bashkir','turkic','sunni'),
 ('chuvash','Chuvash','turkic','orthodox'),('chechen','Chechen and Ingush','caucasian','sunni'),('ncaucasian','North Caucasian','caucasian','sunni'),
 ('volgafinnic','Volga Finnic','finnic','orthodox'),('kalmyk','Kalmyk','mongolic','buddhist'),('gagauz','Gagauz','turkic','orthodox'),
 ('moldovan','Romanian (Moldovan)','romance','orthodox'),
]
CK = {c[0]: i for i, c in enumerate(CULT)}
NATIONAL = dict(TUR='turkish',AZE='azerbaijani',ARM='armenian',GEO='georgian',ABK='abkhaz',SOS='ossetian',RUS='russian',UKR='ukrainian',
 BLR='belarusian',POL='polish',LTU='lithuanian',LVA='latvian',EST='estonian',FIN='finnish',SWE='swedish',NOR='norwegian',DNK='danish',
 ISL='icelandic',DEU='german',AUT='austrian',CHE='swiss',NLD='dutch',BEL='flemish',LUX='luxembourgish',FRA='french',ITA='italian',
 ESP='spanish',PRT='portuguese',GBR='english',IRL='irish',CZE='czech',SVK='slovak',HUN='hungarian',ROU='romanian',BGR='bulgarian',
 SRB='serbian',HRV='croatian',BIH='bosniak',SVN='slovenian',MKD='macedonian',ALB='albanian',KOS='albanian',MNE='montenegrin',GRC='greek',
 CYP='greek',CYN='turkish',MLT='maltese',MDA='moldovan',PMR='russian',AND='catalan',MCO='french',SMR='italian',LIE='swiss')
KIN = {'turkish':'TUR','azerbaijani':'AZE','armenian':'ARM','georgian':'GEO','abkhaz':'ABK','ossetian':'SOS','russian':'RUS','ukrainian':'UKR',
 'belarusian':'BLR','polish':'POL','lithuanian':'LTU','latvian':'LVA','estonian':'EST','finnish':'FIN','swedish':'SWE','norwegian':'NOR',
 'danish':'DNK','icelandic':'ISL','german':'DEU','austrian':'AUT','swiss':'CHE','dutch':'NLD','flemish':'BEL','luxembourgish':'LUX',
 'french':'FRA','italian':'ITA','spanish':'ESP','portuguese':'PRT','english':'GBR','irish':'IRL','czech':'CZE','slovak':'SVK','hungarian':'HUN',
 'romanian':'ROU','moldovan':'MDA','bulgarian':'BGR','serbian':'SRB','croatian':'HRV','bosniak':'BIH','slovenian':'SVN','macedonian':'MKD',
 'albanian':'ALB','montenegrin':'MNE','greek':'GRC','maltese':'MLT'}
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
 ('BIH','Federacija Bosna i Hercegovina','bosniak',70,'croatian'),('BIH','Repuplika Srpska','serbian',82,'bosniak'),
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
    a3 = A3[country[i]]; nat = NATIONAL.get(a3, 'english')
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
    for i in near(lo, la, km): resv[i, RES.index(name)] += amt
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
    gdp = GDP.get(a3, 1.0)
    if len(idx) == 0: cmeta.append(None); continue
    w = pop[idx] * np.where(terrain[idx] == 5, 1.7, 1.0) + 1.0
    w += resv[idx][:, :3].sum(1) * pop[idx].mean() * 0.4 + resv[idx][:, 3:5].sum(1) * pop[idx].mean() * 0.8
    t_share = TOUR.get(a3, 3) / 100
    tw = tour[idx]; tws = tw.sum()
    base = gdp * (1 - t_share)
    out[idx] = base * w / w.sum()
    if tws > 0: tourp[idx] = gdp * t_share * tw / tws
    else: out[idx] += gdp * t_share / len(idx)
    # food and energy production units, scaled so that total production / demand matches self-sufficiency (approximate)
    demand_e = gdp ** 0.85; demand_f = (C[k]['pop'] / 1e6) ** 1.0
    fw = farm[idx]
    foodp[idx] = (FOOD.get(a3, 0.9) * demand_f) * fw / max(1e-6, fw.sum())
    ew = sum(resv[idx, RES.index(r)] * v for r, v in EW.items())
    cm = {'eDemand': round(float(demand_e), 3), 'fDemand': round(float(demand_f), 3)}
    target = ENERGY.get(a3, 0.1) * demand_e
    if ew.sum() > 0:
        fossil = min(target * 0.8, target)
        energyp[idx] = fossil * ew / ew.sum()
        cm['eDomestic'] = round(float(target - fossil), 3)
    else: cm['eDomestic'] = round(float(target), 3)
    cmeta.append(cm)

# ---------------------------------------------------------------- relations (approximate, real tensions included)
REL = {}
def rel(a, b, v): REL[(a, b) if a < b else (b, a)] = v
for a, b, v in [('TUR','AZE',80),('TUR','CYN',90),('TUR','ALB',40),('TUR','KOS',40),('TUR','BIH',30),('TUR','HUN',30),('TUR','UKR',20),('TUR','GEO',30),
 ('TUR','RUS',10),('TUR','GRC',-35),('TUR','CYP',-60),('TUR','ARM',-45),('TUR','BGR',10),('TUR','SRB',10),('TUR','MKD',15),
 ('RUS','BLR',85),('RUS','ABK',80),('RUS','SOS',85),('RUS','PMR',80),('RUS','SRB',40),('RUS','HUN',15),('RUS','AZE',5),('RUS','ARM',-10),
 ('RUS','UKR',-100),('RUS','POL',-60),('RUS','LTU',-65),('RUS','LVA',-60),('RUS','EST',-65),('RUS','FIN',-50),('RUS','SWE',-40),('RUS','GBR',-50),
 ('RUS','DEU',-35),('RUS','FRA',-35),('RUS','MDA',-40),('RUS','GEO',-35),('RUS','ROU',-35),('RUS','CZE',-35),('RUS','DNK',-40),('RUS','NOR',-35),
 ('RUS','NLD',-35),('RUS','ITA',-20),('RUS','ESP',-20),('RUS','SVK',0),('RUS','BGR',-10),('RUS','GRC',-10),('RUS','CYP',0),
 ('BLR','UKR',-50),('BLR','POL',-45),('BLR','LTU',-45),('BLR','LVA',-40),
 ('GEO','ABK',-85),('GEO','SOS',-85),('MDA','PMR',-50),('ARM','AZE',-70),('GRC','CYP',90),('CYP','CYN',-50),('GRC','CYN',-40),
 ('SRB','KOS',-85),('SRB','HRV',-35),('SRB','ALB',-40),('SRB','BIH',-5),('SRB','MNE',-10),('ALB','KOS',85),('ALB','GRC',-10),('MKD','BGR',-30),
 ('MKD','GRC',-10),('MKD','ALB',10),('HUN','UKR',-30),('HUN','ROU',-10),('HUN','SVK',-10),('HUN','SRB',30),('POL','UKR',25),('POL','LTU',50),
 ('POL','DEU',15),('MDA','ROU',70),('UKR','MDA',40),('UKR','LTU',50),('UKR','POL',25),('FRA','DEU',50),('ESP','PRT',55),('ESP','GBR',-5),
 ('GBR','IRL',30),('CZE','SVK',70),('AUT','DEU',60),('BEL','NLD',60),('NLD','DEU',45),('LUX','BEL',60),('LUX','FRA',50),('CHE','LIE',70),
 ('ITA','SMR',80),('FRA','MCO',80),('ESP','AND',60),('FRA','AND',60),('ARM','GEO',20),('AZE','GEO',25),('AZE','UKR',20),('HRV','BIH',0),
 ('BIH','KOS',0),('GRC','BGR',20),('ROU','BGR',20)]:
    rel(a, b, v)
NORD = ['SWE','NOR','DNK','FIN','ISL']; BALT = ['LTU','LVA','EST']
for g in [NORD, BALT]:
    for x in g:
        for y in g:
            if x < y: rel(x, y, 70)
EXEU = ['AUT','BEL','BGR','HRV','CYP','CZE','DNK','EST','FIN','FRA','DEU','GRC','HUN','IRL','ITA','LVA','LTU','LUX','MLT','NLD','POL','PRT','ROU','SVK','SVN','ESP','SWE']
EXNATO = ['ALB','BEL','BGR','HRV','CZE','DNK','EST','FIN','FRA','DEU','GRC','HUN','ISL','ITA','LVA','LTU','LUX','MNE','NLD','MKD','NOR','POL','PRT','ROU','SVK','SVN','ESP','SWE','TUR','GBR']
rels = {}
for i, a in enumerate(A3):
    for j, b in enumerate(A3):
        if j <= i: continue
        key = (a, b) if a < b else (b, a)
        v = REL.get(key)
        if v is None:
            v = 5
            if a in EXEU and b in EXEU: v += 12
            if a in EXNATO and b in EXNATO: v += 8
        rels[f'{i},{j}'] = v

def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
countries = []
for k, a3 in enumerate(A3):
    p = P.get(a3)
    countries.append({'a3': a3, 'gdp': GDP.get(a3, 1.0), 'debt': DEBT.get(a3, 40), 'rev': REV.get(a3, 30), 'mil': MIL.get(a3, 1.0),
        'inf': INF.get(a3, 2.5), 'gro': GRO.get(a3, 1.5), 'rate': RATE.get(a3, 3.0), 'gov': GOVTYPE.get(a3, 'dem'),
        'pol': p, 'cul': CK[NATIONAL.get(a3, 'english')], 'meta': cmeta[k]})
# per-hex arrays are stored for playable hexes only, in ascending hex order
P_ = pl
res8 = np.clip(np.round(resv[P_] * 10), 0, 255).astype(np.uint8)
out_json = {'v': 1, 'countries': countries, 'cultures': [{'k': c[0], 'n': c[1], 'f': c[2], 'r': c[3], 'kin': (ci.get(KIN.get(c[0], ''), -1))} for c in CULT],
            'cul1': b64(cul1[P_]), 'cul2': b64(cul2[P_]), 'csh': b64(sh[P_]), 'res': b64(res8), 'resNames': RES,
            'out': b64(out[P_]), 'food': b64(foodp[P_]), 'energy': b64(energyp[P_]), 'tour': b64(tourp[P_].astype(np.float32)), 'rel': rels,
            'exeu': [ci[a] for a in EXEU if a in ci], 'exnato': [ci[a] for a in EXNATO if a in ci]}
os.makedirs(OUT, exist_ok=True)
json.dump(out_json, open(os.path.join(OUT, 'world.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('world.json', os.path.getsize(os.path.join(OUT, 'world.json')))
print('check GDP sums', round(float(out[country == ci['TUR']].sum() + tourp[country == ci['TUR']].sum()), 1))
print('missing politics', [a for a in A3 if a not in P])
