"""Descarga huellas de edificios (Overture Maps) y alturas estimadas (Google Open Buildings 2.5D Temporal, 2023).

Uso: python fuentes.py carpeta_fuente
Licencias: Overture, ODbL. Open Buildings 2.5D Temporal, CC BY 4.0 u ODbL.
"""
import sys, os, re, json, math, subprocess
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
REG = []
def di(*a): t = ' '.join(map(str, a)); REG.append(t); print(t, flush=True)
SRC = sys.argv[1]; W, S, E, N = -99.38, 19.03, -98.92, 19.61
if not os.path.exists(f'{SRC}/edificios.parquet'):
    subprocess.run(['overturemaps', 'download', f'--bbox={W},{S},{E},{N}', '-f', 'geoparquet', '-t', 'building', '-o', f'{SRC}/edificios.parquet'], check=True)
    print('edificios', os.path.getsize(f'{SRC}/edificios.parquet') // 10**6, 'MB', flush=True)
if not os.path.exists(f'{SRC}/alturas.npz'):
    import rasterio; from rasterio.vrt import WarpedVRT; from rasterio.transform import from_origin; from rasterio.warp import transform_bounds
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='2')
    B = 'https://storage.googleapis.com/storage/v1/b/open-buildings-temporal-data/o'; man = []
    for p in ('85_',):
        tok = None
        while True:
            r = requests.get(B, params={'prefix': 'v1/manifests/' + p, 'maxResults': 1000, 'fields': 'items(name),nextPageToken', **({'pageToken': tok} if tok else {})}, timeout=60); r.raise_for_status(); r = r.json()
            man += [i['name'] for i in r.get('items', []) if re.search(r'32614.*2023', i['name'])]; tok = r.get('nextPageToken')
            if not tok: break
    di('manifiestos', len(man), man[:3])
    def uris(n):
        t = requests.get('https://storage.googleapis.com/open-buildings-temporal-data/' + n, timeout=120).text; di('manifiesto', n, len(t), re.sub(r'\s+', ' ', t[:700])); g = re.search(r'"uriPrefix"\s*:\s*"([^"]*)"', t); g = g.group(1) if g else ''
        return [u if u.startswith('gs://') else g + u for u in re.findall(r'"([^"\s]+\.tif)"', t)]
    with ThreadPoolExecutor(16) as ex: U = sorted({u for l in ex.map(uris, man) for u in l})
    N0 = len(U); U = [u for u in U if re.search(r'/85(cd|ce|cf|d0|d1|d2|d3)', u)] or U; di('mosaicos', N0, len(U), U[:2]); K = 6378137.0
    mx = lambda lo: math.radians(lo) * K; my = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2)) * K
    RES = 4.0; x0, y1 = mx(W), my(N); nx, ny = int((mx(E) - x0) / RES) + 1, int((y1 - my(S)) / RES) + 1; H = np.zeros((ny, nx), np.uint8); box = (W, S, E, N)
    def cab(u):
        v = '/vsicurl/' + u.replace('gs://', 'https://storage.googleapis.com/')
        for i in range(4):
            try:
                with rasterio.open(v) as d: b = transform_bounds(d.crs, 'EPSG:4326', *d.bounds); return v, b, d.descriptions, d.count
            except Exception as e:
                if i == 3: print('sin cabecera', u, e); return None
    with ThreadPoolExecutor(24) as ex: C = [c for c in ex.map(cab, U) if c and c[1][0] < E and c[1][2] > W and c[1][1] < N and c[1][3] > S]
    di('mosaicos en la zona', len(C), C[0][1:] if C else '')
    T = from_origin(x0, y1, RES, RES)
    def lee(c):
        d_ = [str(q).lower() for q in c[2]]; bh = next((i + 1 for i, q in enumerate(d_) if 'height' in q), 2); bp = next((i + 1 for i, q in enumerate(d_) if 'presence' in q), 3)
        X0, X1 = max(0, int((mx(c[1][0]) - x0) / RES) - 4), min(nx, int((mx(c[1][2]) - x0) / RES) + 4); Y0, Y1 = max(0, int((y1 - my(c[1][3])) / RES) - 4), min(ny, int((y1 - my(c[1][1])) / RES) + 4)
        if X1 <= X0 or Y1 <= Y0: return
        t = from_origin(x0 + X0 * RES, y1 - Y0 * RES, RES, RES)
        for i in range(4):
            try:
                with rasterio.open(c[0]) as d, WarpedVRT(d, crs='EPSG:3857', transform=t, width=X1 - X0, height=Y1 - Y0, src_nodata=-99, nodata=-99, resampling=rasterio.enums.Resampling.average) as v: a = v.read([bh, bp]); break
            except Exception as e:
                if i == 3: print('falló', c[0], e, flush=True); return
        h = np.where((a[1] > .28) & (a[0] > 0), np.clip(a[0] * 2, 0, 255), 0).astype(np.uint8); H[Y0:Y1, X0:X1] = np.maximum(H[Y0:Y1, X0:X1], h)
    with ThreadPoolExecutor(8) as ex: list(ex.map(lee, C))
    q = H[H > 0] / 2; di('con altura', round(H.astype(bool).mean() * 100, 1), '%', 'percentiles', np.percentile(q, [5, 25, 50, 75, 95, 99.9]) if q.size else ''); open(f'{SRC}/alturas.txt', 'w').write('\n'.join(REG))
    np.savez_compressed(f'{SRC}/alturas.npz', h=H, g=[x0, y1, RES])
