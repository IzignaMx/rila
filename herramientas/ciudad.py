"""Convierte OpenStreetMap y relieve en cuadros de 1024 m para el juego.

Uso: python ciudad.py carpeta_fuente carpeta_salida
Coordenadas: metros, x al este y z al sur, con el mismo origen que la primera versión del mapa.
Formato de cada cuadro: deflate(uint32 largo + JSON {a:[[clave,tipo,inicio,largo]],...} + bloque binario).
"""
import sys, os, json, zlib, math, io, re, time, random
from collections import defaultdict, Counter
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import get_context
import heapq
import numpy as np, shapely, shapely.ops, osmium, requests
from shapely import STRtree, box, LineString, Point, Polygon
from shapely.ops import unary_union
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
T0 = time.time()
def log(*a): print(f'[{time.time()-T0:6.0f}s]', *a, flush=True)
GX, GY, MP, W_, H_ = 7532356, 14929708, 1.1263251486627937, 5598, 1858
Z17 = 256 * 131072
T = 1024
def proj(lon, lat):
    lon, lat = np.asarray(lon, float), np.radians(np.asarray(lat, float))
    return ((lon + 180) / 360 * Z17 - GX - W_ / 2) * MP, ((.5 - np.log(np.tan(lat) + 1 / np.cos(lat)) / (2 * math.pi)) * Z17 - GY - H_ / 2) * MP
def inv(x, z):
    X = (np.asarray(x) / MP + W_ / 2 + GX) / Z17; Y = (np.asarray(z) / MP + H_ / 2 + GY) / Z17
    return X * 360 - 180, np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * Y))))
def pg(g): return shapely.transform(g, lambda c: np.column_stack(proj(c[:, 0], c[:, 1])))
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [q for p in getattr(g, 'geoms', []) for q in polys(p)]

# ---------- clases de calle: 0 local, 1 secundaria, 2 primaria, 3 peatonal, 4 ciclovía, 5 vía rápida, 6 servicio
CL = {'motorway': 5, 'motorway_link': 5, 'trunk': 5, 'trunk_link': 5, 'primary': 2, 'primary_link': 2, 'secondary': 1, 'secondary_link': 1, 'tertiary': 1, 'tertiary_link': 1,
      'residential': 0, 'unclassified': 0, 'living_street': 0, 'road': 0, 'busway': 1, 'service': 6, 'pedestrian': 3, 'footway': 3, 'path': 3, 'steps': 3, 'cycleway': 4, 'track': 6}
def num(s, d=None):
    m = re.search(r'\d+(\.\d+)?', s or ''); return float(m.group()) if m else d
def yes(t, k): return t.get(k) in ('yes', 'true', '1')

COM = {'restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'pharmacy', 'bank', 'bureau_de_change', 'clinic', 'dentist', 'internet_cafe', 'ice_cream', 'nightclub', 'cinema', 'veterinary', 'post_office', 'marketplace', 'doctors'}
class H(osmium.SimpleHandler):
    def __init__(s):
        super().__init__(); s.f = osmium.geom.WKBFactory(); s.ways = []; s.areas = []; s.bld = []; s.adm = []; s.pt = defaultdict(list); s.poi = []; s.col = []; s.bad = 0; s.lin = []; s.fb = set()
    def node(s, n):
        if not n.tags: return
        t = dict(n.tags); p = (n.location.lon, n.location.lat); h = t.get('highway')
        if h == 'traffic_signals': s.pt['sg'].append(p)
        elif h == 'bus_stop': s.pt['bu'].append(p)
        elif h == 'stop': s.pt['al'].append(p)
        if t.get('power') == 'tower': s.pt['tw'].append(p)
        if t.get('aerialway') in ('pylon', 'station'): s.pt['py'].append(p)
        if t.get('railway') == 'subway_entrance': s.pt['me'].append(p)
        if t.get('amenity') == 'fuel': s.pt['ga'].append(p)
        if 'shop' in t or t.get('amenity') in COM: s.pt['co'].append(p)
        if 'traffic_calming' in t: s.pt['to'].append(p)
        if t.get('natural') == 'tree': s.pt['tr'].append(p)
        if t.get('amenity') == 'bicycle_rental': s.pt['ec'].append(p)
        if t.get('place') in ('suburb', 'neighbourhood', 'quarter', 'village', 'town', 'hamlet') and 'name' in t: s.col.append((t['name'], t['place'], p))
        s.lugar(t, p)
    def lugar(s, t, p):
        n = t.get('name')
        if not n: return
        k = None; w = 'wikidata' in t or 'wikipedia' in t
        if t.get('railway') == 'station' or t.get('station') == 'subway': k = 'estacion'
        elif t.get('amenity') == 'marketplace': k = 'mercado'
        elif t.get('place') == 'square': k = 'plaza'
        elif w and (t.get('historic') or t.get('tourism') in ('museum', 'attraction', 'artwork', 'viewpoint')): k = 'sitio'
        elif w and t.get('leisure') in ('park', 'nature_reserve', 'stadium', 'garden'): k = 'parque' if t['leisure'] != 'stadium' else 'estadio'
        elif w and t.get('amenity') in ('university', 'theatre'): k = 'cultura'
        elif w and (t.get('aeroway') == 'aerodrome'): k = 'sitio'
        elif t.get('natural') in ('peak', 'volcano'): k = 'cerro'
        if k: s.poi.append((n, k, p))
    def way(s, w):
        h = w.tags.get('highway'); g = w.tags
        if h not in CL:
            # infraestructura lineal: vías, teleférico, alta tensión, bardas y rejas
            lay = num(g.get('layer'), 0) * (-1 if (g.get('layer') or '').startswith('-') else 1); alto = g.get('bridge') in ('yes', 'viaduct') or lay > 0; rw = g.get('railway'); k = 0
            if g.get('tunnel') in ('yes', 'covered') or lay < 0: return
            if rw in ('subway', 'light_rail', 'monorail'): k = 4 if alto else 3
            elif rw in ('rail', 'narrow_gauge') and g.get('service') not in ('yard', 'spur'): k = 2 if alto else 1
            elif g.get('aerialway') in ('gondola', 'cable_car'): k = 5
            elif g.get('power') == 'line': k = 6
            elif g.get('barrier') in ('wall', 'city_wall', 'retaining_wall'): k = 7
            elif g.get('barrier') == 'fence': k = 8
            if k:
                P = [(n.ref, n.lon, n.lat) for n in w.nodes if n.location.valid()]
                if len(P) > 1: s.lin.append((k, max(1, int(lay)) if alto else 0, P))
            return
        t = dict(g)
        if h in ('footway', 'path', 'cycleway', 'pedestrian', 'steps', 'corridor') and yes(t, 'bridge') and num(t.get('layer'), 1) > 0 and not (t.get('layer') or '').startswith('-'):
            P = [(n.ref, n.lon, n.lat) for n in w.nodes if n.location.valid()]
            if len(P) > 1: s.lin.append((9, int(num(t.get('layer'), 1)), P)); s.fb.update(p[0] for p in P)
            return
        if yes(t, 'area') or t.get('indoor') == 'yes': return
        if h == 'service' and (t.get('service') in ('driveway', 'parking_aisle', 'drive-through', 'emergency_access') or t.get('access') in ('private', 'no')): return
        if h == 'track' and t.get('access') in ('private', 'no'): return
        if h == 'footway' and t.get('footway') in ('sidewalk', 'crossing'): return
        try: P = [(n.ref, n.lon, n.lat) for n in w.nodes if n.location.valid()]
        except osmium.InvalidLocationError: s.bad += 1; return
        if len(P) > 1: s.ways.append((h, t, P))
    def area(s, a):
        t = dict(a.tags); b = 'building' in t and t['building'] != 'no'; adm = t.get('boundary') == 'administrative'
        l, n, u, q = t.get('leisure'), t.get('natural'), t.get('landuse'), t.get('amenity')
        k = 0
        if l in ('park', 'garden', 'playground', 'dog_park', 'pitch', 'golf_course'): k = 1
        elif n in ('wood', 'grassland', 'scrub', 'heath') or u in ('forest', 'grass', 'meadow', 'village_green', 'recreation_ground'): k = 2
        elif u in ('commercial', 'retail'): k = 3
        elif u == 'industrial': k = 4
        elif u in ('farmland', 'orchard', 'farmyard', 'greenhouse_horticulture', 'plant_nursery'): k = 5
        elif u == 'cemetery': k = 6
        elif q in ('school', 'university', 'college', 'hospital', 'kindergarten') or u == 'military': k = 7
        elif u == 'residential': k = 8
        elif n in ('bare_rock', 'sand', 'scree') or u in ('quarry', 'landfill', 'construction', 'brownfield'): k = 9
        elif n in ('water', 'wetland') or t.get('waterway') == 'riverbank' or u in ('basin', 'reservoir'): k = 20 if n != 'wetland' else 21
        elif t.get('place') == 'square' or (t.get('highway') == 'pedestrian'): k = 22
        elif t.get('aeroway') in ('runway', 'taxiway', 'apron', 'aerodrome'): k = 23
        elif t.get('railway') == 'platform' or t.get('public_transport') == 'platform': k = 24
        if q == 'fuel': c = a.outer_rings(); c = [(n.lon, n.lat) for r_ in c for n in r_]; s.pt['ga'].append((sum(p[0] for p in c) / len(c), sum(p[1] for p in c) / len(c)))
        if not (b or k or adm or t.get('historic') or t.get('tourism')): return
        try: g = shapely.from_wkb(bytes.fromhex(s.f.create_multipolygon(a)))
        except Exception: s.bad += 1; return
        if adm:
            if t.get('admin_level') in ('4', '6'): s.adm.append((t.get('admin_level'), t.get('name', ''), g))
            return
        c = g.representative_point(); s.lugar(t, (c.x, c.y))
        if b: s.bld.append((t, g))
        elif k: s.areas.append((k, t.get('name', ''), g))

log('leyendo OSM'); h = H(); h.apply_file(f'{SRC}/cdmx.osm.pbf', locations=True, idx='flex_mem')
log('vías', len(h.ways), 'áreas', len(h.areas), 'edificios', len(h.bld), 'límites', [(a, n) for a, n, _ in h.adm][:40], 'descartes', h.bad)
CD = [g for l, n, g in h.adm if l == '4' and n == 'Ciudad de México']
assert CD, 'no encontré el límite de la Ciudad de México'
CD = pg(shapely.make_valid(CD[0])); AL = []
for l, n, g in h.adm:
    if l == '6':
        g = pg(shapely.make_valid(g))
        if CD.buffer(50).contains(g.representative_point()): AL.append((n, g))
AL.sort(key=lambda a: a[0]); log('alcaldías', len(AL), [a[0] for a in AL], 'km2', round(CD.area / 1e6))
assert len(AL) == 16, f'esperaba 16 alcaldías y hay {len(AL)}'
ZONA = CD.buffer(260).simplify(20); shapely.prepare(ZONA)

# ---------- red de calles
W = []; SINT = 0
for hw, t, P in h.ways:
    x, z = proj([p[1] for p in P], [p[2] for p in P]); L = LineString(np.column_stack([x, z]))
    if not ZONA.intersects(L): continue
    # ningún tramo pasa de unos 130 m: así cada bloque del juego dibuja solo lo suyo
    ids = [P[0][0]]; pt = [(x[0], z[0])]
    for q in range(1, len(P)):
        d = math.hypot(x[q] - x[q - 1], z[q] - z[q - 1]); m = math.ceil(d / 125)
        for u in range(1, m): SINT -= 1; ids.append(SINT); pt.append((x[q - 1] + (x[q] - x[q - 1]) * u / m, z[q - 1] + (z[q] - z[q - 1]) * u / m))
        ids.append(P[q][0]); pt.append((x[q], z[q]))
    W.append((hw, t, ids, np.array(pt)))
use = Counter()
for hw, t, ids, xy in W:
    use.update(ids); use[ids[0]] += 1; use[ids[-1]] += 1
def ancho(hw, t, c, ow):
    ln = num(t.get('lanes')); 
    if c in (3, 4): return 1, 2.2 if hw == 'pedestrian' else 1.2
    if c == 6: return 1, 2.6
    if not ln: ln = {5: 3 if ow else 6, 2: 3 if ow else 4, 1: 2, 0: 1 if ow else 2}[c]
    if hw.endswith('_link') and not t.get('lanes'): ln = 1
    ln = int(max(1, min(8, ln))); w = ln * (3.4 if c == 5 else 3.2 if c in (1, 2) else 2.9)
    if c == 0: w += 2.4 if ln < 3 else 1.2      # estacionamiento en la orilla
    elif not hw.endswith('_link') and c < 5: w += .8
    q = num(t.get('width'))
    if q and 3 <= q <= 45: w = q
    per = ln if ow else max(1, ln // 2)
    return per, max(w, 4.4) / 2
def ciclo(t):
    v = 0; ok = ('lane', 'track', 'opposite_lane', 'opposite_track'); bus = ('share_busway',)
    for k, b in (('cycleway:right', 1), ('cycleway:left', 2), ('cycleway:both', 3), ('cycleway', 1)):
        if t.get(k) in ok: v |= b
        if t.get(k) in bus: v |= 4
    return v
E = []; NP = {}; ALI = defaultdict(set)
for hw, t, ids, xy in W:
    c = CL[hw]; rd = t.get('junction') in ('roundabout', 'circular'); o = t.get('oneway'); ow = o in ('yes', 'true', '1', '-1') or rd or (hw == 'motorway' and o != 'no')
    if o == '-1': ids = ids[::-1]; xy = xy[::-1]
    ln, hf = ancho(hw, t, c, ow); fl = (1 if yes(t, 'bridge') or t.get('bridge') == 'viaduct' else 0) | (2 if yes(t, 'tunnel') else 0) | (4 if rd else 0) | (32 if yes(t, 'covered') or t.get('tunnel') == 'building_passage' or t.get('indoor') == 'yes' else 0) | (8 if hw == 'steps' else 0) | (16 if hw.endswith('_link') else 0)
    lay = int(max(-3, min(4, num(t.get('layer'), 0) * (-1 if (t.get('layer') or '').startswith('-') else 1)))); nm = t.get('name', '') if c != 6 or 'name' in t else ''
    bk = 0 if c > 2 else ciclo(t); v = num(t.get('maxspeed'), 0); nobici = c == 5 or t.get('bicycle') == 'no'
    if nm and c in (1, 2, 5):
        for k in ('alt_name', 'loc_name', 'official_name', 'short_name', 'old_name', 'ref'):
            for q in re.split(r'[;/]', t.get(k, '')):
                if len(q.strip()) > 4 and q.strip() != nm: ALI[nm].add(q.strip()[:44])
    cu = 0; i0 = 0
    for i in range(1, len(ids)):
        cu += float(np.hypot(*(xy[i] - xy[i - 1])))
        if use[ids[i]] > 1 or i == len(ids) - 1 or cu > 95 or (ids[i0] == ids[0] == ids[-1] and i == len(ids) // 2):
            seg = xy[i0:i + 1]; a, b = ids[i0], ids[i]
            if cu > .5 and a != b:
                NP[a] = seg[0]; NP[b] = seg[-1]; g = LineString(seg).simplify(.35)
                E.append((a, b, c, int(ow), ln, hf, nm, fl, lay, bk, int(min(v, 110)), int(nobici), g, cu))
            i0 = i; cu = 0
log('tramos', len(E), 'nodos', len(NP), 'km', round(sum(e[13] for e in E) / 1000))
nid = {k: i for i, k in enumerate(NP)}; NX = np.array(list(NP.values())); deg = Counter()
for e in E:
    if e[2] in (0, 1, 2, 5, 6): deg[e[0]] += 1; deg[e[1]] += 1
def ptsm(k):
    v = h.pt[k]
    if not v: return np.zeros((0, 2))
    x, z = proj([p[0] for p in v], [p[1] for p in v]); return np.column_stack([x, z])
PT = {k: ptsm(k) for k in ('sg', 'bu', 'tr', 'ec', 'to', 'al', 'tw', 'py', 'me', 'ga')}; CO = ptsm('co')
d, _ = cKDTree(PT['sg']).query(NX); NS = np.array([int(d[i] < 14 and deg[k] >= 3) for i, k in enumerate(NP)], np.uint8)
log('puntos', {k: len(v) for k, v in PT.items()}, 'cruces con semáforo', int(NS.sum()))

# ---------- edificios, usos y agua
B = []; BT = []
KB = {'house': 1, 'detached': 1, 'terrace': 1, 'residential': 1, 'apartments': 2, 'dormitory': 2, 'commercial': 3, 'office': 3, 'retail': 3, 'hotel': 3, 'supermarket': 3, 'industrial': 4, 'warehouse': 4, 'hangar': 4,
      'church': 5, 'cathedral': 5, 'chapel': 5, 'mosque': 5, 'temple': 5, 'school': 6, 'university': 6, 'hospital': 6, 'public': 6, 'government': 6, 'civic': 6, 'train_station': 6, 'stadium': 6, 'roof': 7, 'garage': 1, 'garages': 1}
for t, g in h.bld:
    g = pg(g)
    for p in polys(g):
        if p.area < 10 or not ZONA.intersects(p.centroid): continue
        lv = num(t.get('building:levels')); q = num(t.get('height')); H0 = q if q and 2 < q < 320 else (lv * 3.15 + .8 if lv and lv < 90 else 0); k = KB.get(t['building'], 5 if t.get('amenity') == 'place_of_worship' else 0)
        n = t.get('name', '') if k in (5, 6) or H0 > 45 or t.get('historic') or t.get('tourism') in ('museum', 'attraction') else ''
        B.append(p); BT.append((H0, k, n))
AR = [(k, n, p) for k, n, g in h.areas for p in polys(shapely.make_valid(pg(g))) if p.area > 25 and ZONA.intersects(p)]
log('edificios', len(B), 'con altura', sum(1 for b in BT if b[0]), 'áreas', len(AR), Counter(a[0] for a in AR))
# infraestructura en tramos de 125 m
SUBE = defaultdict(int)
for hw, t, P in h.ways:
    if hw in ('steps', 'footway', 'path') and not yes(t, 'bridge'):
        a, b = P[0][0] in h.fb, P[-1][0] in h.fb
        if a != b and (hw == 'steps' or t.get('ramp') or t.get('incline')): h.lin.append((10, 1, P if b else P[::-1])); SUBE[(P[0] if a else P[-1])[0]] += 1
# altura de las vías: los viaductos mandan y bajan con pendiente suave hasta el suelo
RH = {}; RA = defaultdict(list)
for k, l, P in h.lin:
    if k > 4: continue
    x, z = proj([p[1] for p in P], [p[2] for p in P]); D = np.hypot(np.diff(x), np.diff(z))
    for q in range(1, len(P)): RA[P[q - 1][0]].append((P[q][0], D[q - 1])); RA[P[q][0]].append((P[q - 1][0], D[q - 1]))
    if k in (2, 4):
        for q in P: RH[q[0]] = max(RH.get(q[0], 0), min(5.8 * l, 17.4) + 1.2)
cola = [(-v, n) for n, v in RH.items()]; heapq.heapify(cola)
while cola:
    v, n = heapq.heappop(cola); v = -v
    if v < RH.get(n, 0) - 1e-6: continue
    for m_, d in RA[n]:
        w = v - d * .045
        if w > RH.get(m_, 0) + .01: RH[m_] = w; heapq.heappush(cola, (-w, m_))
del RA; PYE = [h.pt['py'][q] for q in range(len(h.pt['py']))]
V = []; fin = Counter(q for k, l, P in h.lin if k == 9 for q in (P[0][0], P[-1][0]))
for k, l, P in h.lin:
    x, z = proj([p[1] for p in P], [p[2] for p in P]); xy = np.column_stack([x, z]); L = LineString(xy)
    if not ZONA.intersects(L) or (k in (7, 8) and L.length < 12): continue
    f0 = int(k == 9 and fin[P[0][0]] == 1 and not SUBE[P[0][0]]); f1 = int(k == 9 and fin[P[-1][0]] == 1 and not SUBE[P[-1][0]]); m = max(1, math.ceil(L.length / (60 if k < 5 else 125))) if k not in (5, 6, 9, 10) else 1; cu = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]; hh_ = np.array([RH.get(p[0], 0) for p in P]) if k < 5 else None
    if k in (5, 6):
        for q in range(1, len(xy)): V.append((k, l, 0, LineString(xy[q - 1:q + 1]), 9 if q == 1 else 25, 9 if q == len(xy) - 1 else 25))
        continue
    for q in range(m):
        g = shapely.ops.substring(L, q / m, (q + 1) / m, normalized=True) if m > 1 else L
        if g.geom_type == 'LineString' and g.length > .5: V.append((k, l, f0 | f1 << 1, g.simplify(.3), *(np.interp([cu[-1] * q / m, cu[-1] * (q + 1) / m], cu, hh_) if k < 5 else (5.9 * min(l, 3), 0 if k == 10 else 5.9 * min(l, 3)))))
log('infraestructura', Counter(v[0] for v in V))
del h.ways, h.bld, h.areas

# ---------- huellas reales de Overture (Google Open Buildings y Microsoft) y alturas por satélite
import pyarrow.parquet as pq
tb = pq.read_table(f'{SRC}/edificios.parquet', columns=['geometry', 'height', 'num_floors', 'class', 'sources']); so = [(q[0]['dataset'] if q else '') for q in tb['sources'].to_pylist()]; log('Overture', tb.num_rows, Counter(so))
ok = np.array([q != 'OpenStreetMap' for q in so]); OG = pg(shapely.from_wkb(tb['geometry'].to_numpy(zero_copy_only=False)[ok])); OH = np.nan_to_num(np.array(tb['height'].to_numpy(zero_copy_only=False), float)[ok]); del tb, so
OG = np.array([max(polys(g), key=lambda p: p.area, default=None) if g.geom_type != 'Polygon' else g for g in OG], object); ar = shapely.area(OG); k = (ar > 11) & (ar < 60000) & shapely.is_valid(OG) & shapely.intersects(ZONA, shapely.centroid(OG)); OG, OH = OG[k], OH[k]
if len(B):
    t_ = STRtree(B); i, j = t_.query(OG, predicate='intersects'); a = shapely.area(shapely.intersection(OG[i], np.array(B, object)[j])); s_ = np.zeros(len(OG)); np.add.at(s_, i, a); k = s_ < shapely.area(OG) * .18; OG, OH = OG[k], OH[k]
log('huellas nuevas', len(OG), 'km2', round(float(shapely.area(OG).sum()) / 1e6, 1))
z_ = np.load(f'{SRC}/alturas.npz'); log('alturas', open(f'{SRC}/alturas.txt').read().strip().replace('\n', ' | ')); AH = z_['h']; AX, AY, AR_ = z_['g']
def alt_ed(p):
    # altura del edificio: cuartil alto de los pixeles de 4 m que caen dentro
    b = p.bounds; n = max(1, min(9, int((b[2] - b[0]) / 3.2))); m = max(1, min(9, int((b[3] - b[1]) / 3.2))); X, Z = np.meshgrid(b[0] + (np.arange(n) + .5) * (b[2] - b[0]) / n, b[1] + (np.arange(m) + .5) * (b[3] - b[1]) / m); X, Z = X.ravel(), Z.ravel(); d = shapely.contains_xy(p, X, Z)
    if not d.any(): c = p.representative_point(); X, Z, d = np.array([c.x]), np.array([c.y]), np.array([True])
    lo, la = inv(X[d], Z[d]); c = np.clip(((np.radians(lo) * 6378137 - AX) / AR_).astype(int), 0, AH.shape[1] - 1); r_ = np.clip(((AY - np.log(np.tan(np.pi / 4 + np.radians(la) / 2)) * 6378137) / AR_).astype(int), 0, AH.shape[0] - 1); v = AH[r_, c] / 2; v = v[v > 1.8]; return float(np.percentile(v, 75)) if v.size >= max(1, d.sum() * .25) else 0
def lotes(p, r):
    # las huellas automáticas unen varias casas: se separan en predios de 7 a 10 m por 13 a 17 m
    q = np.asarray(p.minimum_rotated_rectangle.exterior.coords); e0, e1 = q[1] - q[0], q[2] - q[1]; l0, l1 = np.hypot(*e0), np.hypot(*e1); o = q[0]
    if l0 < l1: o, e0, e1, l0, l1 = q[1], q[2] - q[1], q[0] - q[1], l1, l0
    if l1 < 1: return [p]
    e0, e1 = e0 / l0, e1 / l1; nv = max(1, round(l1 / 15)); R = []
    for j in range(nv):
        u = 0
        while u < l0:
            w = 7 + r.random() * 3.4
            if l0 - u - w < 4.5: w = l0 - u
            c = [o + e0 * a + e1 * b for a, b in ((u, l1 * j / nv), (u + w, l1 * j / nv), (u + w, l1 * (j + 1) / nv), (u, l1 * (j + 1) / nv))]; u += w; R += [g for g in polys(p.intersection(Polygon(c))) if g.area > 16]
    return R or [p]
OB = np.column_stack([shapely.get_x(shapely.centroid(OG)), shapely.get_y(shapely.centroid(OG))])

# ---------- relieve: mosaico Terrarium z13, sin techos en zonas planas
x0, z0, x1, z1 = [float(v) for v in ZONA.bounds]; I0, J0, I1, J1 = math.floor(x0 / T), math.floor(z0 / T), math.floor(x1 / T), math.floor(z1 / T); ZT = 13
lo0, la0 = inv(I0 * T - 11000, J0 * T - 11000); lo1, la1 = inv((I1 + 1) * T + 11000, (J1 + 1) * T + 11000)
def tl(lo, la): r = math.radians(la); return (lo + 180) / 360 * 2 ** ZT, (.5 - math.log(math.tan(r) + 1 / math.cos(r)) / 2 / math.pi) * 2 ** ZT
a0, b0 = tl(lo0, la0); a1, b1 = tl(lo1, la1); tx0, ty0, tx1, ty1 = int(a0), int(b0), int(a1), int(b1)
def baja(q):
    u = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZT}/{q[0]}/{q[1]}.png'
    for i in range(5):
        try:
            r = requests.get(u, timeout=40); r.raise_for_status(); m = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(float); return q, m[..., 0] * 256 + m[..., 1] + m[..., 2] / 256 - 32768
        except Exception as e:
            if i == 4: raise
            time.sleep(2 * i + 1)
D = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256))
with ThreadPoolExecutor(12) as ex:
    for (i, j), m in ex.map(baja, [(i, j) for i in range(tx0, tx1 + 1) for j in range(ty0, ty1 + 1)]): D[(j - ty0) * 256:(j - ty0 + 1) * 256, (i - tx0) * 256:(i - tx0 + 1) * 256] = m
PXM = Z17 / (256 * 2 ** ZT) * MP   # metros por pixel del mosaico
D = ndi.median_filter(D, 3); fino = ndi.gaussian_filter(D, 70 / PXM); bajo = ndi.gaussian_filter(ndi.percentile_filter(D, 28, size=int(420 / PXM) | 1), 260 / PXM)
gr = ndi.gaussian_filter(D, 210 / PXM); gy_, gx_ = np.gradient(gr, PXM); pend = ndi.gaussian_filter(np.hypot(gx_, gy_), 200 / PXM); w = np.clip((pend - .016) / .03, 0, 1); REL = bajo * (1 - w) + fino * w
def alt(x, z):
    x, z = np.atleast_1d(x, z); X = (np.asarray(x) / MP + W_ / 2 + GX) / Z17 * 2 ** ZT; Y = (np.asarray(z) / MP + H_ / 2 + GY) / Z17 * 2 ** ZT
    return ndi.map_coordinates(REL, [(Y - ty0) * 256 - .5, (X - tx0) * 256 - .5], order=1, mode='nearest')
# la zona original ya tenía un relieve afinado a mano: se conserva y se funde en 500 m
def previo():
    q = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'relieve_centro.npz')); return q['h'].astype(int).cumsum(1) / 100 + 2200, float(q['gs']), float(q['W']), float(q['H'])
PV, PG, PW, PH = previo(); alt0 = alt
def alt(x, z):
    x, z = np.atleast_1d(x, z); a = alt0(x, z); b = ndi.map_coordinates(PV, [(z + PH / 2) / PG, (x + PW / 2) / PG], order=1, mode='nearest')
    d = np.minimum(PW / 2 - np.abs(x), PH / 2 - np.abs(z)); f = np.clip(d / 420, 0, 1); f = f * f * (3 - 2 * f); return a * (1 - f) + b * f
log('relieve', D.shape, 'm/px', round(PXM, 1), 'Zócalo', alt(*proj(-99.1332, 19.4326)).round(1), 'Castillo', alt(*proj(-99.1819, 19.4204)).round(1), 'Ajusco', alt(*proj(-99.2581, 19.2062)).round(1))

# ---------- cuadros
RB = [e[12].buffer(e[5], quad_segs=3, cap_style='round') if e[2] in (0, 1, 2, 5, 6) and not (e[7] & 2 and (e[2] == 5 or e[13] > 260)) and not (e[7] & 1 and e[8] > 0 and e[2] in (1, 2, 5)) else None for e in E]
ri = [i for i, g in enumerate(RB) if g is not None]; RT = STRtree([RB[i] for i in ri])
# tableros de puente y andadores descubiertos: ningún edificio puede invadirlos
UP = STRtree([e[12].buffer(e[5] + 1.3, quad_segs=2) for e in E if e[2] in (1, 2, 5) and e[7] & 1 and e[8] > 0]); VUP = STRtree([v[3].buffer(4 if max(v[4], v[5]) > 1 else 2.8, quad_segs=2) for v in V if v[0] < 5])
AND = STRtree([e[12].buffer(1.2, quad_segs=1, cap_style='flat') for e in E if e[2] in (3, 4) and not e[7] & 35])
AT = STRtree([a[2] for a in AR]); BS = STRtree(B)
BC = shapely.get_coordinates(shapely.centroid(np.array(B))); EM = np.array([e[12].interpolate(.5, normalized=True).coords[0] for e in E])
def bucket(xy):
    d = defaultdict(list)
    for i, (a, b) in enumerate(np.floor(xy / T).astype(int)): d[(a, b)].append(i)
    return d
bB, bE, bO, bV, bC = bucket(BC), bucket(EM), bucket(OB), bucket(np.array([v[3].interpolate(.5, normalized=True).coords[0] for v in V])), bucket(CO); bP = {k: bucket(v) for k, v in PT.items()}
DT = {'b': np.int8, 'B': np.uint8, 'h': np.int16, 'H': np.uint16, 'I': np.uint32}
def pack(hdr, out):
    blob = b''; hdr['a'] = []
    for k, (t, a) in out.items():
        a = np.asarray(a); ii = np.iinfo(DT[t])
        if a.size and (a.min() < ii.min or a.max() > ii.max): raise ValueError(f'desborde en {k}: {a.min()} a {a.max()}')
        blob += b'\0' * (-len(blob) % 4); hdr['a'].append([k, t, len(blob), int(a.size)]); blob += a.astype(DT[t]).tobytes()
    js = json.dumps(hdr, ensure_ascii=False, separators=(',', ':')).encode(); raw = len(js).to_bytes(4, 'little') + js; raw += b'\0' * (-len(raw) % 4) + blob
    c = zlib.compressobj(9, zlib.DEFLATED, -15); return c.compress(raw) + c.flush()
def rings(out, k, lst, o, s=10):
    n = []; X = []
    for p in lst:
        v = np.round((np.asarray(p)[:, :2] - o) * s).astype(int); n.append(len(v)); X.append(np.vstack([v[:1], np.diff(v, axis=0)]))
    q = np.vstack(X) if X else np.zeros((0, 2), int); out[k + 'n'] = ('H', n); out[k + 'x'] = ('h', q[:, 0]); out[k + 'y'] = ('h', q[:, 1])
def aro(r):
    c = np.asarray(r.coords)[:-1]; return c[::-1] if Polygon(c).exterior.is_ccw else c
def cuadro(ij):
    i, j = ij; o = np.array([i * T, j * T], float); bx = box(*o, *(o + T))
    if not ZONA.intersects(bx): return None
    rnd = random.Random(i * 7919 + j); out = {}; hdr = {'i': i, 'j': j, 'dentro': int(CD.contains(bx))}
    # manzanas: lo que queda entre calles, con esquinas redondeadas
    R = [RB[ri[q]] for q in RT.query(bx.buffer(8), predicate='intersects')]; m = bx.buffer(8); U = unary_union(R) if R else None
    if U is not None: m = m.difference(U).buffer(-1.7, quad_segs=2).buffer(1.7, quad_segs=2)
    M = [p for p in polys(shapely.make_valid(m.intersection(bx).simplify(.3))) if p.area > 14]
    us = [AR[q] for q in AT.query(bx, predicate='intersects')]; ut = STRtree([a[2] for a in us]) if us else None; mt = []
    for p in M:
        s = Counter()
        if ut is not None:
            for q in ut.query(p, predicate='intersects'):
                if us[q][0] < 20 or us[q][0] == 23:
                    try: s[us[q][0]] += p.intersection(us[q][2]).area
                    except shapely.GEOSException: pass
        k, a = s.most_common(1)[0] if s else (0, 0); mt.append(k if a > p.area * .45 else 0)
    rings(out, 'm', [aro(p.exterior) for p in M], o); out['mt'] = ('B', mt); hh = [(n, q) for n, p in enumerate(M) for q in p.interiors if Polygon(q).area > 9]
    out['hi'] = ('H', [n for n, _ in hh]); rings(out, 'h', [aro(q) for _, q in hh], o)
    # verdes, agua y plazas, recortados al cuadro y sin pisar calles
    for key, ks in (('g', (1, 2)), ('w', (20,)), ('s', (22,)), ('r', (23,))):
        G = [a[2] for a in us if a[0] in ks]; g = unary_union(G).intersection(bx) if G else None
        if g is not None and U is not None and key != 'w': g = g.difference(U)
        P = [p for p in polys(shapely.make_valid(g.simplify(.6))) if p.area > 12] if g is not None else []; rings(out, key, [aro(p.exterior) for p in P], o)
        q = [(n, r) for n, p in enumerate(P) for r in p.interiors if Polygon(r).area > 20]; out[key + 'i'] = ('H', [n for n, _ in q]); rings(out, key + 'h', [aro(r) for _, r in q], o)
    # edificios: primero los de OpenStreetMap, luego las huellas automáticas separadas en predios
    bl = []; bn = {}; tot = 0; caja = bx.buffer(120); LIB = unary_union([g for t_ in (UP, VUP) for g in t_.geometries[t_.query(caja, predicate='intersects')]]) if len(UP.query(caja)) or len(VUP.query(caja)) else None; PA = [AND.geometries[q] for q in AND.query(caja, predicate='intersects')]; PT_ = STRtree(PA) if PA else None; CL_ = cKDTree(CO[[q for a in (-1, 0, 1) for b in (-1, 0, 1) for q in bC.get((i + a, j + b), [])]]) if any(bC.get((i + a, j + b)) for a in (-1, 0, 1) for b in (-1, 0, 1)) else None
    U0, U1 = (U.buffer(.4, quad_segs=2), U.buffer(1.5, quad_segs=2)) if U is not None else (None, None)
    def mete(p, H0, k, n, U=U0):
        nonlocal tot
        if U is not None and p.intersects(U):
            a = p.area; p = max(polys(p.difference(U)), key=lambda v: v.area, default=None)
            if p is None or p.area < a * .4: return
        if LIB is not None and p.intersects(LIB):
            a = p.area; p = max(polys(p.difference(LIB)), key=lambda v: v.area, default=None)
            if p is None or p.area < max(18, a * .3): return
        ps = [p]
        if PT_ is not None:
            q = [PA[v] for v in PT_.query(p, predicate='intersects')]; q = [v for v in q if v.intersection(p).area > 1.5]
            if q: ps = [v for v in polys(p.difference(unary_union(q))) if v.area > 14]
        for p in ps:
            p = p.simplify(.3)
            if p.geom_type != 'Polygon' or p.area < 10 or len(p.exterior.coords) < 4: continue
            a = p.area; r = rnd.random(); h_ = H0 or alt_ed(p); com = CL_ is not None and any(p.distance(Point(CL_.data[w])) < 5 for w in CL_.query_ball_point(p.centroid.coords[0], 34)); uso = 0
            if not k and ut is not None: uso = next((us[w][0] for w in ut.query(p.centroid, predicate='within') if us[w][0] in (3, 4)), 0)
            k1 = k or (4 if uso == 4 and a > 150 else 3 if uso == 3 and a > 120 else 0)
            if H0: H1 = H0
            elif h_ and k1 in (4, 5, 7): H1 = max(4, h_)
            elif h_: H1 = max(1, round((h_ - .4) / 2.95)) * 2.85 + .8
            else: H1 = (1 + (r > .45) + (r > .93)) * 2.85 + .8 if k1 not in (4, 5) else 6 + r * 4
            if n: bn[len(bl)] = n
            bl.append((p, round(H1 * 10), k1 + (16 if H0 or h_ else 0) + (32 if com else 0))); tot += a
    for q in bB.get(ij, []): mete(B[q], *BT[q])
    # camellones y franjas angostas entre calles: ahí las huellas automáticas son camiones, puestos o sombras
    UM = [RB[ri[q]] for q in RT.query(bx.buffer(8), predicate='intersects') if E[ri[q]][2] in (1, 2, 5) and E[ri[q]][3]]; UM = unary_union(UM).buffer(2.4) if UM else None; ANG = []
    for p in M:
        e_ = p.exterior.difference(bx.exterior.buffer(.2)); w_ = 2 * p.area / max(1, e_.length)
        if w_ < 8.5 or w_ < 32 and UM is not None and e_.intersection(UM).length > e_.length * .7: ANG.append(p)
    ANT = STRtree(ANG) if ANG else None
    for q in bO.get(ij, []):
        p = OG[q]
        if ANT is not None and len(ANT.query(shapely.centroid(p), predicate='within')): continue
        pub = ut is not None and any(us[w][0] in (3, 4, 7) for w in ut.query(shapely.centroid(p), predicate='within')); h_ = OH[q]
        for g in ([p] if p.area < 190 or pub or (p.area > 900 and alt_ed(p) > 13) else lotes(p, rnd)): mete(g, h_ if h_ > 2.5 else 0, 0, '', U1)
    hdr['ml'] = 1
    rings(out, 'b', [aro(b[0].exterior) for b in bl], o); out['bh'] = ('H', [b[1] for b in bl]); out['bk'] = ('B', [b[2] for b in bl]); hdr['bn'] = bn
    # calles
    nl = {}; ns = []; nm = {}; names = []; es = bE.get(ij, [])
    def nd(k):
        q = nid[k]
        if q not in nl: nl[q] = len(ns); ns.append(q)
        return nl[q]
    def ni(s):
        if not s: return -1
        if s not in nm: nm[s] = len(names); names.append(s)
        return nm[s]
    A = [(nd(E[q][0]), nd(E[q][1]), *E[q][2:6], ni(E[q][6]), *E[q][7:12]) for q in es]; rings(out, 'e', [E[q][12].coords for q in es], o); hdr['n'] = names
    for key, c, t in (('ea', 0, 'H'), ('eb', 1, 'H'), ('ec', 2, 'B'), ('eo', 3, 'B'), ('el', 4, 'B'), ('em', 6, 'h'), ('ef', 7, 'B'), ('ey_', 8, 'b'), ('ek', 9, 'B'), ('ev', 10, 'B'), ('en_', 11, 'B')): out[key] = (t, [a[c] for a in A])
    out['eh'] = ('B', [round(a[5] * 10) for a in A]); out['ni'] = ('I', ns); v = np.round((NX[ns] - o) * 10).astype(int) if ns else np.zeros((0, 2), int); out['nx'] = ('h', v[:, 0]); out['ny'] = ('h', v[:, 1]); out['ns'] = ('B', NS[ns] if ns else [])
    for k in PT:
        q = bP[k].get(ij, []); v = np.round((PT[k][q] - o) * 10).astype(int) if q else np.zeros((0, 2), int); out[k + 'x'] = ('h', v[:, 0]); out[k + 'y'] = ('h', v[:, 1])
    q = []; UA = unary_union([U.buffer(.4)] + PA) if U is not None else None
    for v in (V[v] for v in bV.get(ij, [])):
        if v[0] in (7, 8) and UA is not None:
            g = v[3].difference(UA); q += [(*v[:3], w, 0, 0) for w in getattr(g, 'geoms', [g]) if w.geom_type == 'LineString' and w.length > 3]
        else: q.append(v)
    rings(out, 'v', [v[3].coords for v in q], o); out['va'] = ('B', [round(v[4] * 10) for v in q]); out['vb'] = ('B', [round(v[5] * 10) for v in q])
    out['vt'] = ('B', [v[0] for v in q]); out['vl'] = ('B', [min(5, v[1]) for v in q]); out['vf'] = ('B', [v[2] for v in q])
    G = [a[2] for a in us if a[0] == 24]; rings(out, 'p', [aro(p.exterior) for g in G for p in polys(g.intersection(bx).simplify(.3)) if p.area > 12], o)
    # relieve cada 32 m, en decímetros, con diferencias por renglón
    g = np.arange(33) * 32.; gx, gz = np.meshgrid(o[0] + g, o[1] + g); hz = np.round(alt(gx, gz) * 10).astype(int); hdr['h0'] = int(hz[0, 0]); hz -= hdr['h0']; out['hz'] = ('h', np.diff(np.c_[np.zeros(33, int), hz], axis=1).ravel())
    z = pack(hdr, out); open(f'{OUT}/t/{i}_{j}.bin', 'wb').write(z)
    return i, j, len(z), len(M), len(bl), round(tot), len(es), hdr['dentro']
if __name__ == '__main__':
    os.makedirs(f'{OUT}/t', exist_ok=True); L = [(i, j) for i in range(I0, I1 + 1) for j in range(J0, J1 + 1)]; TS = []
    with get_context('fork').Pool(os.cpu_count()) as pool:
        for n, r in enumerate(pool.imap_unordered(cuadro, L, chunksize=4)):
            if r: TS.append(r)
            if n % 400 == 0: log('cuadros', n, '/', len(L))
    TS.sort(); peso = sum(t[2] for t in TS); log('cuadros con datos', len(TS), 'MB', round(peso / 1e6, 1), 'mayor KB', max(t[2] for t in TS) // 1000)
    # ---------- mapa general: avenidas, límites, parques y agua, en pasos de 2 m
    def alc(p):
        q = Point(p); return next((n for n, a in enumerate(AL) if a[1].contains(q)), -1)
    for a in AL: shapely.prepare(a[1])
    out = {}; O = np.zeros(2); nm = {}; names = []
    G = [e for e in E if e[2] in (1, 2, 5) and not (e[7] & 16)]; rings(out, 'e', [e[12].simplify(4).coords for e in G], O, .5); em = []
    for e in G:
        if e[6] and e[6] not in nm: nm[e[6]] = len(names); names.append(e[6])
        em.append(nm.get(e[6], -1))
    out['ec'] = ('B', [e[2] for e in G]); out['em'] = ('h', em)
    ap = [(n, p) for n, (_, g) in enumerate(AL) for p in polys(g.simplify(12)) if p.area > 1e4]; out['ai'] = ('B', [n for n, _ in ap]); rings(out, 'a', [aro(p.exterior) for _, p in ap], O, .5)
    ct = max(polys(CD), key=lambda p: p.area).simplify(6); rings(out, 'c', [aro(ct.exterior)], O, .5)
    # relieve de toda la cuenca cada 256 m, para el horizonte
    m = 40; nx = (I1 - I0 + 1 + 2 * m // 4) * 4 + 1; ny = (J1 - J0 + 1 + 2 * m // 4) * 4 + 1; rx, rz = (I0 - m // 4) * T, (J0 - m // 4) * T
    qx, qz = np.meshgrid(rx + np.arange(nx) * 256., rz + np.arange(ny) * 256.); q = np.round(alt(qx, qz)).astype(int); out['r'] = ('h', np.diff(np.c_[np.zeros(ny, int), q], axis=1).ravel()); RG = [rx, rz, nx, ny, 256]
    for key, ks, mn in (('g', (1, 2), 15000), ('w', (20,), 8000)):
        q = [p for k, _, a in AR if k in ks and a.area > mn for p in polys(a.simplify(8)) if p.area > mn]; rings(out, key, [aro(p.exterior) for p in q], O, .5)
    z = pack({'n': names, 'alc': [a[0] for a in AL], 'T': T, 'paso': 2, 'rel': RG, 'geo': [GX, GY, MP, W_, H_], 'caja': [I0, J0, I1, J1]}, out); open(f'{OUT}/mapa.bin', 'wb').write(z); log('mapa general KB', len(z) // 1000)
    # ---------- buscador: calles por zona, colonias y lugares
    col = []
    for n, k, p in h.col:
        x, z_ = proj(*p); 
        if CD.contains(Point(x, z_)): col.append([n, alc((x, z_)), round(float(x)), round(float(z_))])
    CT = cKDTree([c[2:] for c in col]); by = defaultdict(list)
    for n, e in enumerate(E):
        if e[6] and e[2] in (0, 1, 2, 5) and CD.contains(Point(EM[n])): by[e[6]].append(n)
    calles = []
    for n, l in by.items():
        cel = defaultdict(list)
        for q in l: cel[tuple(np.floor(EM[q] / 500).astype(int))].append(q)
        ven = set(cel)
        while ven:
            st = [ven.pop()]; g = []
            while st:
                a, b = st.pop(); g += cel[(a, b)]
                for q in [(a + u, b + v) for u in (-1, 0, 1) for v in (-1, 0, 1)]:
                    if q in ven: ven.remove(q); st.append(q)
            c = EM[g].mean(0); q = g[int(np.argmin(np.hypot(*(EM[g] - c).T)))]; al = sorted(ALI.get(n, ())) if max(E[w][2] for w in g) in (1, 2, 5) else []; calles.append([n, int(CT.query(EM[q])[1]), round(float(EM[q][0])), round(float(EM[q][1]))] + ([' '.join(al)[:90]] if al else []))
    calles.sort(key=lambda c: c[0]); lug = []; vis = set()
    for n, k, p in h.poi:
        x, z_ = proj(*p); q = (n, round(float(x) / 400), round(float(z_) / 400))
        if q in vis or not CD.contains(Point(x, z_)): continue
        vis.add(q); lug.append([n, k, alc((x, z_)), round(float(x)), round(float(z_))])
    json.dump({'alcaldias': [a[0] for a in AL], 'colonias': col, 'calles': calles, 'lugares': lug}, open(f'{OUT}/lugares.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    log('buscador: calles', len(calles), 'colonias', len(col), 'lugares', len(lug), Counter(l[1] for l in lug))
    # ---------- informe por alcaldía
    ne = sum(t[4] for t in TS); log('edificios finales', ne, 'huella km2', round(sum(t[5] for t in TS) / 1e6, 1))
    par = list(range(len(NX)))
    def fnd(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for e in E:
        if e[2] in (0, 1, 2, 6): par[fnd(nid[e[0]])] = fnd(nid[e[1]])
    roots = [fnd(nid[e[0]]) for e in E]; big = Counter(r for r, e in zip(roots, E) if e[2] in (0, 1, 2)).most_common(1)[0][0]; inf = {}
    ea = np.array([alc(p) for p in EM]); ba = np.array([alc(p) for p in BC])
    for n, (nom, g) in enumerate(AL):
        q = [k for k in np.nonzero(ea == n)[0] if E[k][2] in (0, 1, 2)]; km = sum(E[k][13] for k in q) / 1000; b = np.nonzero(ba == n)[0]; x0, z0, x1, z1 = g.bounds; s = [p for p in np.random.default_rng(1).uniform((x0, z0), (x1, z1), (900, 2)) if g.contains(Point(p))]; al = alt(*np.array(s).T)
        inf[nom] = {'km2': round(g.area / 1e6, 1), 'km_calles': round(km), 'conectado_pct': round(100 * sum(E[k][13] for k in q if roots[k] == big) / 1000 / max(km, .001), 1), 'con_nombre_pct': round(100 * sum(E[k][13] for k in q if E[k][6]) / 1000 / max(km, .001)), 'edificios': len(b), 'huella_pct': round(100 * sum(B[k].area for k in b) / g.area, 1), 'altura_min': round(float(al.min())), 'altura_max': round(float(al.max()))}
    json.dump({'fecha_osm': open(f'{SRC}/fecha.txt').read().strip() if os.path.exists(f'{SRC}/fecha.txt') else '', 'cuadros': len(TS), 'bytes': peso, 'alcaldias': inf}, open(f'{OUT}/informe.json', 'w'), ensure_ascii=False, indent=1)
    json.dump([t[:3] + (t[7],) for t in TS], open(f'{OUT}/cuadros.json', 'w'), separators=(',', ':'))
    open(f'{OUT}/LEEME.md', 'w').write('Datos generados por `herramientas/ciudad.py`. Calles, edificios y usos: © colaboradores de OpenStreetMap, licencia ODbL 1.0. Huellas adicionales: Overture Maps Foundation, con datos de Google Open Buildings y Microsoft, ODbL. Alturas: Google Open Buildings 2.5D Temporal, CC BY 4.0. Relieve: Terrain Tiles en AWS, con datos de SRTM y otras fuentes.\n')
    for k, v in inf.items(): log(k, v)
