"""Makes data/mapnames.json: the names of seas, regions, islands and mountains, with their places in km (feature MAP-15).

    python3 tools/build_mapnames.py [out file]

Reads Natural Earth (public domain) in tools/data/. Which names there are, how they are spelled and how important they are
is decided here, in the lists below. Shapes come from Natural Earth, except those under BY_HAND.
"""
import json, lzma, math, os, sys
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, box, shape
from shapely.ops import unary_union
from pyproj import Transformer

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'out', 'mapnames.json')

# the same projection and corner as build_map.py: km to the right and down from the middle of the first hex, for any size of hexes
X0, Y1, X1, Y0 = -2650.0, 2450.0, 2700.0, -2050.0
fwd = Transformer.from_crs('EPSG:4326', '+proj=laea +lat_0=52 +lon_0=20 +R=6371000 +units=m', always_xy=True)
MAP = box(0, 0, X1 - X0, Y1 - Y0)
WINDOW = box(-45, 28, 75, 76)     # degrees. More than the map, so that nothing far away gets projected


def km(lon, lat):
    e, n = fwd.transform(lon, lat)
    return e / 1000 - X0, Y1 - n / 1000


def to_map(g):
    g = shapely.segmentize(shapely.make_valid(g).intersection(WINDOW), 0.5)
    g = shapely.transform(g, lambda p: np.column_stack(km(p[:, 0], p[:, 1])))
    return shapely.make_valid(g).intersection(MAP)


def read(name):
    with lzma.open(os.path.join(HERE, 'data', name + '.geojson.xz')) as f:
        return json.load(f)['features']


# ---------------- the lists: name, level, and where its shape is
# level: 1 the whole of Europe, 2 a large part of it, 3 a country, 4 near

SEAS = [
    ('Atlantic Ocean', 1, 'North Atlantic Ocean'), ('Norwegian Sea', 1, 0), ('Barents Sea', 1, 0), ('North Sea', 1, 0), ('Black Sea', 1, 0),
    ('Mediterranean Sea', 1, 0), ('Caspian Sea', 1, 0),
    ('Baltic Sea', 2, 0), ('Bay of Biscay', 2, 0), ('Tyrrhenian Sea', 2, 0), ('Adriatic Sea', 2, 0), ('Ionian Sea', 2, 0), ('Aegean Sea', 2, 0),
    ('Greenland Sea', 2, 0), ('White Sea', 2, 0), ('English Channel', 2, 0), ('Irish Sea', 2, 0), ('Celtic Sea', 2, None), ('Levantine Sea', 3, None),
    ('Gulf of Bothnia', 3, 0), ('Gulf of Finland', 3, 0), ('Gulf of Riga', 3, 0), ('Sea of Azov', 3, 0), ('Sea of Marmara', 3, 0), ('Skagerrak', 3, 0),
    ('Kattegat', 3, 0), ('Ligurian Sea', 3, 0), ('Balearic Sea', 3, 0), ('Alboran Sea', 3, 0), ('Sea of Crete', 3, 0), ('Gulf of Lion', 3, 'Golfe du Lion'),
    ('Denmark Strait', 3, 0), ('Strait of Sicily', 3, None),
    ('Strait of Gibraltar', 4, None), ('Bosporus', 4, 0), ('Dardanelles', 4, 0), ('Kerch Strait', 4, None), ('Strait of Dover', 4, None),
    ('Strait of Otranto', 4, None), ('Bristol Channel', 4, 0), ('Sea of the Hebrides', 4, 'Inner Seas'), ('Vestfjord', 4, 'Vestfjorden'),
    ('Øresund', 4, 0), ('Wadden Sea', 4, 'Waddenzee'), ('Bay of Mecklenburg', 4, 'Mecklenburger Bucht'),
]
MOUNTAINS = [
    ('Alps', 1, 'ALPS'), ('Carpathians', 1, 'CARPATHIAN MOUNTAINS'), ('Caucasus', 1, 'CAUCASUS MTS.'), ('Scandinavian Mountains', 1, 'KJØLEN MOUNTAINS'),
    ('Pyrenees', 1, 'PYRENEES'), ('Ural Mountains', 1, 'URAL MOUNTAINS'),
    ('Apennines', 2, 'APPENNINI'), ('Dinaric Alps', 2, 'Dinaric Alps'), ('Balkan Mountains', 2, 'Balkan Mts.'), ('Pontic Mountains', 2, 'PONTIC MOUNTAINS'),
    ('Taurus Mountains', 2, 'Taurus Mts.'), ('Massif Central', 2, 'Massif Central'), ('Cantabrian Mountains', 2, 'Cord. Cantábrica'),
    ('Lesser Caucasus', 2, 'Lesser Caucasus'),
    ('Southern Carpathians', 3, 'Transylvanian Alps'), ('Tatra Mountains', 4, None), ('Sudetes', 3, 'Sudetes Mts.'), ('Ore Mountains', 3, 'Erzgebirge'),
    ('Bohemian Forest', 3, 'Böhmerwald'), ('Harz', 4, 'Harz'), ('Black Forest', 3, None), ('Vosges', 3, 'Vosges'), ('Jura', 3, 'Jura'), ('Ardennes', 3, 'Ardennes'),
    ('Pindus', 3, 'Pindus Mts.'), ('Rhodope Mountains', 3, None), ('Apuseni Mountains', 3, None), ('Crimean Mountains', 4, None),
    ('Sierra Nevada', 3, 'S. Nevada'), ('Sierra Morena', 3, 'Sierra Morena'), ('Central System', 3, None), ('Iberian System', 3, None),
    ('Grampian Mountains', 3, 'Grampian Mts.'), ('Pennines', 3, None), ('Cambrian Mountains', 4, 'Cambrian Mts.'),
    ('Hardangervidda', 4, 'Hardanger-vidda'), ('Finnmarksvidda', 4, 'Finnmarks-vidda'), ('Vatnajökull', 3, 'Vatnajökull'),
    ('Central Russian Upland', 2, 'CENTRAL RUSSIAN UPLAND'), ('Volga Upland', 2, 'Volga Upland'), ('Dnieper Upland', 3, 'Dnieper Upland'),
    ('Stavropol Upland', 3, 'Stavropol’ Plateau'), ('Valdai Hills', 3, None),
]
# name, level, name in Natural Earth
PEAKS = [
    ('Mont Blanc', 2, 0), ('Mount Elbrus', 2, 'Gora Elbrus'), ('Mount Ararat', 3, 0), ('Mount Etna', 3, 'Monte Etna'), ('Mount Olympus', 3, 'Mount Olympus'),
    ('Vesuvius', 4, 'Vesuvio'), ('Matterhorn', 4, 0), ('Grossglockner', 3, 0), ('Zugspitze', 4, 0), ('Triglav', 4, 0), ('Gerlach', 4, 0), ('Hoverla', 3, 'Gora Goverla'),
    ('Moldoveanu', 3, 0), ('Musala', 3, 0), ('Botev', 4, 0), ('Korab', 4, 0), ('Durmitor', 4, 0), ('Corno Grande', 4, 0), ('Aneto', 3, 'Pico de Aneto'),
    ('Mulhacén', 3, 0), ('Ben Nevis', 3, 0), ('Snowdon', 4, 0), ('Carrauntoohil', 4, 0), ('Galdhøpiggen', 3, 'Galdhpiggen'), ('Kebnekaise', 3, 0),
    ('Hvannadalshnúkur', 4, 'Hvannadalshnkur'), ('Roman-Kosh', 4, 0), ('Aragats', 4, 'Aragats Lerr'), ('Bazardüzü', 4, 'Bazar Dyuzi'), ('Erciyes', 4, 'Erciyes Dagi'),
    ('Kaçkar', 4, 'Kackar Dagi'), ('Sněžka', 4, 0), ('Brocken', 4, 0),
]
ISLANDS = [
    ('Sicily', 2, 'Sicilia'), ('Sardinia', 2, 'Sardegna'), ('Corsica', 2, 'Corse'), ('Crete', 2, 'Crete'),
    ('Balearic Islands', 3, 'Balearic Islands'), ('Rhodes', 3, 'Rhodes'), ('Lesbos', 4, 'Lesbos'), ('Cyclades', 3, 'Cyclades'), ('Ionian Islands', 3, 'Ionian Is.'),
    ('Gotland', 3, 'Gotland'), ('Saaremaa', 3, 'Saaremaa'), ('Åland', 3, 'Åland'), ('Zealand', 3, 'Zealand'), ('Lofoten', 3, 'Lofoten'), ('Vesterålen', 4, 'Vesterålen'),
    ('Outer Hebrides', 3, 'Outer Hebrides'), ('Orkney', 3, 'Orkney Is.'), ('Shetland', 3, 'Shetland Is.'), ('Faroe Islands', 2, 'Føroyar'), ('Frisian Islands', 4, 'Frisian Is.'),
    ('Mallorca', 4, 'Mallorca'), ('Menorca', 4, 'Menorca'), ('Ibiza', 4, 'Ibiza'), ('Kolguyev', 3, 'Kolguyev I.'),
]
LONG_ISLANDS = ['Sicily', 'Sardinia', 'Corsica', 'Crete']      # big enough to hold their name. The others get a level one
# name, level, land. "Natural name" = a shape of Natural Earth. Otherwise provinces by country: {country: 'one; two'}, '*word' = the word stands in "region" or "geonunit"
REGIONS = [
    ('Lapland', 2, 'LAPLAND'), ('Karelia', 2, {'RUS': 'Karelia'}), ('Kola Peninsula', 2, 'KOLA PENINSULA'), ('Crimea', 2, 'CRIMEA'), ('Anatolia', 2, 'ANATOLIA'),
    ('Peloponnese', 3, 'Pelopónnisos'), ('Jutland', 3, 'JUTLAND'), ('Danube Delta', 4, 'Danube Delta'), ('Volga Delta', 4, 'Volga Delta'),
    ('Great Hungarian Plain', 3, 'Alföld'), ('Finnish Lakeland', 3, 'Finnish Lake Region'), ('Kanin Peninsula', 3, 'Kanin Pen.'),
    ('Absheron', 4, 'Absheron Pen.'),
    # Britain and Ireland
    ('England', 2, {'GBR': '*England'}), ('Scotland', 2, {'GBR': '*Scotland'}), ('Wales', 2, {'GBR': '*Wales'}), ('Northern Ireland', 2, {'GBR': '*Northern Ireland'}),
    ('East Anglia', 3, {'GBR': 'Norfolk; Suffolk; Cambridgeshire'}), ('Cornwall', 3, {'GBR': 'Cornwall'}), ('Yorkshire', 3, {'GBR': '*Yorkshire and the Humber'}),
    ('Connacht', 3, {'IRL': 'Galway; Mayo; Sligo; Leitrim; Roscommon'}), ('Munster', 3, {'IRL': 'Cork; Kerry; Clare; Limerick; Waterford; North Tipperary; South Tipperary'}),
    ('Leinster', 3, {'IRL': 'Wicklow; Wexford; Kilkenny; Carlow; Kildare; Laoighis; Offaly; Westmeath; Longford; Meath; Louth; Dublin'}),
    # Nordic countries
    ('Norrland', 2, {'SWE': 'Norrbotten; Västerbotten; Jämtland; Västernorrland; Gävleborg'}), ('Svealand', 3, {'SWE': 'Dalarna; Värmland; Orebro; Västmanland; Södermanland; Uppsala; Stockholm'}),
    ('Götaland', 3, {'SWE': 'Västra Götaland; Östergötland; Jönköping; Kalmar; Kronoberg; Halland; Blekinge'}), ('Scania', 3, {'SWE': 'Skåne'}),
    ('Finnmark', 3, {'NOR': 'Finnmark'}), ('Nordland', 3, {'NOR': 'Nordland'}), ('Trøndelag', 3, {'NOR': 'Nord-Trøndelag; Sør-Trøndelag'}), ('Telemark', 4, {'NOR': 'Telemark'}),
    ('Ostrobothnia', 3, {'FIN': 'Northern Ostrobothnia; Ostrobothnia; Central Ostrobothnia; Southern Ostrobothnia; Kainuu'}), ('Savonia', 4, {'FIN': 'Northern Savonia; Southern Savonia'}),
    # Baltic countries and Belarus
    ('Kurzeme', 3, {'LVA': '*Kurzeme'}), ('Vidzeme', 3, {'LVA': '*Vidzeme'}), ('Latgale', 3, {'LVA': '*Latgale'}), ('Samogitia', 3, {'LTU': 'Telšiai; Taurages; Klaipedos; Šiauliai'}),
    ('Aukštaitija', 3, {'LTU': 'Panevezio; Utenos'}), ('Polesia', 2, {'BLR': 'Brest; Gomel', 'UKR': 'Volyn; Rivne; Zhytomyr'}),
    # Low Countries and Germany
    ('Flanders', 3, {'BEL': '*Flemish'}), ('Wallonia', 3, {'BEL': '*Walloon'}), ('Holland', 3, {'NLD': 'Noord-Holland; Zuid-Holland'}), ('Friesland', 4, {'NLD': 'Friesland'}),
    ('Bavaria', 2, {'DEU': 'Bayern'}), ('Saxony', 3, {'DEU': 'Sachsen'}), ('Lower Saxony', 3, {'DEU': 'Niedersachsen'}), ('Westphalia', 4, None), ('Rhineland', 3, None),
    ('Swabia', 3, None), ('Hesse', 3, {'DEU': 'Hessen'}), ('Thuringia', 3, {'DEU': 'Thüringen'}), ('Brandenburg', 3, {'DEU': 'Brandenburg'}),
    ('Mecklenburg', 3, {'DEU': 'Mecklenburg-Vorpommern'}), ('Schleswig-Holstein', 4, {'DEU': 'Schleswig-Holstein'}), ('Franconia', 4, None),
    # France
    ('Normandy', 3, {'FRA': '*Normandie'}), ('Brittany', 3, {'FRA': '*Bretagne'}), ('Aquitaine', 3, {'FRA': 'Gironde; Landes; Dordogne; Lot-et-Garonne; Pyrénées-Atlantiques'}),
    ('Provence', 3, {'FRA': 'Bouches-du-Rhône; Var; Vaucluse; Alpes-de-Haute-Provence'}), ('Burgundy', 3, {'FRA': "Côte-d'Or; Saône-et-Loire; Yonne; Nièvre"}),
    ('Champagne', 3, {'FRA': 'Marne; Aube; Haute-Marne; Ardennes'}), ('Lorraine', 3, {'FRA': 'Meuse; Moselle; Meurthe-et-Moselle; Vosges'}), ('Alsace', 3, {'FRA': 'Bas-Rhin; Haute-Rhin'}),
    ('Picardy', 3, {'FRA': 'Somme; Oise; Aisne'}), ('Languedoc', 3, {'FRA': 'Hérault; Gard; Aude; Tarn; Lozère'}), ('Auvergne', 3, {'FRA': 'Allier; Puy-de-Dôme; Cantal; Haute-Loire'}),
    ('Savoy', 4, {'FRA': 'Savoie; Haute-Savoie'}),
    # Spain and Portugal
    ('Catalonia', 2, {'ESP': '*Cataluña'}), ('Andalusia', 2, {'ESP': '*Andalucía'}), ('Castile', 2, {'ESP': '*Castilla y León'}), ('La Mancha', 3, {'ESP': '*Castilla-La Mancha'}),
    ('Aragon', 3, {'ESP': '*Aragón'}), ('Basque Country', 3, {'ESP': '*País Vasco'}), ('Galicia', 3, {'ESP': '*Galicia'}), ('Asturias', 3, {'ESP': 'Asturias'}),
    ('Extremadura', 3, {'ESP': '*Extremadura'}), ('Navarre', 3, {'ESP': 'Navarra'}),
    ('Alentejo', 3, {'PRT': 'Évora; Beja; Portalegre'}), ('Algarve', 3, {'PRT': 'Faro'}), ('Beira', 3, {'PRT': 'Guarda; Castelo Branco; Viseu; Coimbra'}),
    # Italy
    ('Lombardy', 3, {'ITA': '*Lombardia'}), ('Piedmont', 3, {'ITA': '*Piemonte'}), ('Veneto', 3, {'ITA': '*Veneto'}), ('Tuscany', 3, {'ITA': '*Toscana'}), ('Emilia-Romagna', 3, {'ITA': '*Emilia-Romagna'}),
    ('Lazio', 3, {'ITA': '*Lazio'}), ('Campania', 3, {'ITA': '*Campania'}), ('Apulia', 3, {'ITA': '*Apulia'}), ('Calabria', 3, {'ITA': '*Calabria'}), ('Liguria', 4, {'ITA': '*Liguria'}),
    ('South Tyrol', 4, {'ITA': 'Bozen'}), ('Friuli', 4, {'ITA': '*Friuli-Venezia Giulia'}),
    # the middle
    ('Bohemia', 2, {'CZE': 'Středočeský; Prague; Ústecký; Liberecký; Karlovarský; Plzeňský; Jihočeský; Královéhradecký; Pardubický'}),
    ('Moravia', 3, {'CZE': 'Jihomoravský; Zlínský; Olomoucký'}), ('Silesia', 2, {'POL': 'Lower Silesian; Opole; Silesian'}), ('Pomerania', 2, {'POL': 'West Pomeranian; Pomeranian'}),
    ('Masuria', 3, {'POL': 'Warmian-Masurian'}), ('Greater Poland', 3, {'POL': 'Greater Poland'}), ('Lesser Poland', 3, {'POL': 'Lesser Poland; Świętokrzyskie'}), ('Mazovia', 3, {'POL': 'Masovian'}),
    ('Podlasie', 3, {'POL': 'Podlachian'}), ('Kuyavia', 4, {'POL': 'Kuyavian-Pomeranian'}),
    ('Tyrol', 3, {'AUT': 'Tirol'}), ('Styria', 3, {'AUT': 'Steiermark'}), ('Carinthia', 3, {'AUT': 'Kärnten'}), ('Transdanubia', 3, {'HUN': '*Transdanubia'}),
    # the Balkans and Greece
    ('Dalmatia', 3, {'HRV': 'Zadarska; Šibensko-Kninska; Splitsko-Dalmatinska; Dubrovacko-Neretvanska'}), ('Slavonia', 3, {'HRV': 'Osjecko-Baranjska; Vukovarsko-Srijemska; Brodsko-Posavska; Viroviticko-Podravska'}),
    ('Istria', 3, {'HRV': 'Istarska'}), ('Herzegovina', 3, {'BIH': 'Herzegovina-Neretva; West Herzegovina; Trebinje'}),
    ('Vojvodina', 3, {'SRB': 'Severno-Backi; Zapadno-Backi; Severno-Banatski; Sremski; Južno-Backi; Srednje-Banatski; Južno-Banatski'}),
    ('Šumadija', 4, {'SRB': 'Šumadijski; Podunavski; Pomoravski; Moravicki; Kolubarski'}),
    ('Transylvania', 2, {'ROU': 'Cluj; Bistrita-Nasaud; Salaj; Hunedoara; Covasna; Brasov; Sibiu; Mures; Harghita; Alba'}),
    ('Moldavia', 3, {'ROU': 'Botosani; Iasi; Vaslui; Galati; Suceava; Neamt; Bacau; Vrancea'}), ('Muntenia', 3, {'ROU': 'Arges; Dâmbovita; Prahova; Buzau; Braila; Ialomita; Calarasi; Giurgiu; Teleorman; Ilfov; Bucharest'}),
    ('Oltenia', 3, {'ROU': 'Dolj; Gorj; Mehedinti; Olt; Vâlcea'}), ('Banat', 3, {'ROU': 'Timis; Caras-Severin'}), ('Maramureș', 4, {'ROU': 'Maramures'}),
    ('Dobruja', 3, {'ROU': 'Constanta; Tulcea', 'BGR': 'Dobrich; Silistra'}), ('Thrace', 3, {'BGR': 'Haskovo; Yambol; Kardzhali', 'TUR': 'Edirne; Kirklareli; Tekirdag', 'GRC': 'Anatoliki Makedonia kai Thraki'}),
    ('Epirus', 3, {'GRC': 'Ipeiros'}), ('Thessaly', 3, {'GRC': 'Thessalia'}), ('Attica', 4, {'GRC': 'Attiki'}), ('Greek Macedonia', 3, {'GRC': 'Dytiki Makedonia; Kentriki Makedonia'}),
    # Ukraine, Moldova
    ('Donbas', 2, {'UKR': "Donets'k; Luhans'k"}), ('Eastern Galicia', 2, {'UKR': "L'viv; Ternopil'; Ivano-Frankivs'k"}), ('Volhynia', 3, {'UKR': 'Volyn; Rivne'}),
    ('Podolia', 3, {'UKR': "Vinnytsya; Khmel'nyts'kyy"}), ('Zakarpattia', 3, {'UKR': 'Transcarpathia'}), ('Bukovina', 3, {'UKR': 'Chernivtsi'}), ('Sloboda Ukraine', 3, {'UKR': 'Kharkiv; Sumy'}),
    ('Budjak', 3, None), ('Gagauzia', 4, {'MDA': 'Comrat'}),
    # Russia
    ('Ingria', 3, {'RUS': 'Leningrad'}), ('Kuban', 2, {'RUS': 'Krasnodar; Adygey'}), ('Kalmykia', 2, {'RUS': 'Kalmyk'}), ('Dagestan', 3, {'RUS': 'Dagestan'}),
    ('Chechnya', 3, {'RUS': 'Chechnya'}), ('North Ossetia', 4, {'RUS': 'North Ossetia'}), ('Tatarstan', 2, {'RUS': 'Tatarstan'}), ('Bashkortostan', 2, {'RUS': 'Bashkortostan'}),
    ('Komi', 2, {'RUS': 'Komi'}), ('Udmurtia', 3, {'RUS': 'Udmurt'}), ('Mordovia', 3, {'RUS': 'Mordovia'}), ('Chuvashia', 3, {'RUS': 'Chuvash'}), ('Mari El', 3, {'RUS': 'Mariy-El'}),
    ('Nenetsia', 3, {'RUS': 'Nenets'}),
    # Turkey and the Caucasus
    ('Cappadocia', 3, {'TUR': 'Nevsehir; Kayseri; Nigde; Aksaray; Kirsehir'}), ('Cilicia', 3, {'TUR': 'Mersin; Adana; Osmaniye'}), ('Adjara', 4, {'GEO': 'Ajaria'}),
    ('Kakheti', 4, {'GEO': 'Kakheti'}), ('Karabakh', 3, None), ('Nakhchivan', 3, None),
]
# not in Natural Earth: a line through the place in degrees, and how far it reaches to each side in km
BY_HAND = {
    'Celtic Sea': ([(-9.5, 50.3), (-6.8, 50.7)], 70), 'Levantine Sea': ([(33.2, 34.0), (35.1, 33.9)], 40), 'Strait of Sicily': ([(10.9, 37.5), (12.6, 36.6)], 35),
    'Strait of Gibraltar': ([(-6.1, 35.92), (-5.4, 35.98)], 8),
    'Kerch Strait': ([(36.5, 45.05), (36.6, 45.45)], 6), 'Strait of Dover': ([(1.2, 50.85), (1.9, 51.15)], 14), 'Strait of Otranto': ([(18.75, 40.55), (19.1, 39.95)], 25),
    'Tatra Mountains': ([(19.65, 49.2), (20.25, 49.2)], 10), 'Black Forest': ([(7.95, 47.75), (8.35, 48.75)], 20), 'Rhodope Mountains': ([(23.9, 41.75), (25.4, 41.55)], 30),
    'Apuseni Mountains': ([(22.6, 46.3), (22.9, 46.8)], 30), 'Crimean Mountains': ([(33.8, 44.5), (34.9, 44.95)], 12), 'Central System': ([(-6.4, 40.25), (-3.6, 41.1)], 20),
    'Iberian System': ([(-3.0, 42.1), (-1.0, 40.4)], 30), 'Pennines': ([(-1.9, 53.3), (-2.4, 54.9)], 20), 'Valdai Hills': ([(32.0, 56.6), (33.8, 58.3)], 50),
    'Westphalia': ([(7.3, 51.9), (8.7, 51.8)], 40), 'Rhineland': ([(6.6, 51.1), (7.4, 50.1)], 35), 'Swabia': ([(8.9, 48.4), (10.3, 48.4)], 40), 'Franconia': ([(9.9, 49.8), (11.4, 49.7)], 40),
    'Budjak': ([(28.6, 45.6), (30.1, 46.2)], 25), 'Karabakh': ([(46.5, 40.05), (47.0, 39.55)], 25), 'Nakhchivan': ([(45.0, 39.6), (45.9, 39.1)], 15),
}
# seas whose names already stand on the map of version 1.2, in the places mecit approved
APPROVED = {q['n']: q for q in json.load(open(os.path.join(HERE, 'data', 'seas.json'), encoding='utf8'))}


def place(g, name, turn=True):
    """Where a straight name fits best: the largest box in the shape of the name, turned as little as possible"""
    g = g.simplify(1.5).buffer(0)
    wide = max(3.0, len(name) * 0.62)
    best = None
    for a in range(-75, 80, 5) if turn else [0]:
        t = affinity.scale(affinity.rotate(g, -a, origin=(0, 0)), 1 / wide, 1, origin=(0, 0))
        c = shapely.maximum_inscribed_circle(t, tolerance=0.3)
        r = c.length * (1 - abs(a) / 180)      # a level name reads better
        if best is None or r > best[0]:
            x, y = c.coords[0]
            p = affinity.rotate(Point(x * wide, y), a, origin=(0, 0))
            best = (r, p.x, p.y, a)
    return best[1:]


def length(g, x, y, a):
    """How long the shape is along the name, through its middle"""
    dx, dy = math.cos(math.radians(a)), math.sin(math.radians(a))
    cut = LineString([(x - 6000 * dx, y - 6000 * dy), (x + 6000 * dx, y + 6000 * dy)]).intersection(g)
    parts = [p for p in getattr(cut, 'geoms', [cut]) if p.length]
    return min(parts, key=lambda p: p.distance(Point(x, y))).length if parts else 0


land = {}
for f in read('ne_10m_geography_regions_polys'):
    land.setdefault(f['properties']['NAME'], []).append(f)
sea = {f['properties']['name']: f for f in read('ne_10m_geography_marine_polys')}
province = {}
for f in read('ne_10m_admin_1_states_provinces'):
    province.setdefault(f['properties']['adm0_a3'], []).append(f)


def provinces(d):
    got = []
    for country, words in d.items():
        for w in words.split('; '):
            if w[0] == '*':
                l = [f for f in province[country] if w[1:] in (f['properties']['region'], f['properties']['geonunit']) or (w == '*Transdanubia' and w[1:] in (f['properties']['region'] or ''))]
            else:
                l = [f for f in province[country] if f['properties']['name'] == w]
            if not l:
                sys.exit(f'no province {w} in {country}')
            got += [shapely.make_valid(shape(f['geometry'])).buffer(0.002) for f in l]
    return unary_union(got)


def outline(name, src, natural):
    if src is None:
        line, side = BY_HAND[name]
        return LineString([km(*p) for p in line]).buffer(side).intersection(MAP)
    if isinstance(src, dict):
        return to_map(provinces(src))
    f = natural[src or name]
    return to_map(unary_union([shapely.make_valid(shape(q['geometry'])) for q in (f if isinstance(f, list) else [f])]))


def names(rows, natural):
    out = []
    for name, level, src in rows:
        g = outline(name, src, natural)
        if g.is_empty:
            sys.exit(f'{name} is not on the map')
        q = APPROVED.get(name) if natural is sea else None
        x, y, a = (q['x'], q['y'], q['r']) if q else place(g, name, natural is not land or rows is not ISLANDS or name in LONG_ISLANDS)
        e = {'name': name, 'level': level, 'x': round(x), 'y': round(y), 'length': max(1, round(length(g, x, y, a)))}
        if a:
            e['angle'] = a
        out.append(e)
    return out


def peaks():
    have = {f['properties']['name']: f['geometry']['coordinates'] for f in read('ne_10m_geography_regions_elevation_points')
            if WINDOW.contains(shape(f['geometry']))}      # there is a second Mount Olympus in America
    out = []
    for name, level, src in PEAKS:
        x, y = km(*have[src or name][:2])
        out.append({'name': name, 'level': level, 'x': round(x), 'y': round(y)})
    return out


if __name__ == '__main__':
    d = {'seas': names(SEAS, sea), 'regions': names(REGIONS, land), 'islands': names(ISLANDS, land), 'mountains': names(MOUNTAINS, land), 'peaks': peaks()}
    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    with open(OUT, 'w', encoding='utf8') as f:      # one name on each line, so that it is easy to change by hand
        f.write('{\n' + ',\n'.join(f'"{k}": [\n' + ',\n'.join('  ' + json.dumps(e, ensure_ascii=False) for e in l) + '\n]' for k, l in d.items()) + '\n}\n')
    print(OUT, os.path.getsize(OUT), 'bytes', {k: len(l) for k, l in d.items()})
