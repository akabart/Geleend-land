#!/usr/bin/env python3
"""Tekent de land/water-vormen voor de tijdkaart van punt 3 na uit de bronkaarten.

Bron: Van Popta, Cohen, Vos & Spek (2020), fig. 8 (rond 1100) en fig. 9 (rond 1400),
in assets/bewijs/p3-kaart-1100.jpg en p3-kaart-1400.jpg (zelfde uitsnede, zelfde pixels).
Land = veen, terpen, oeverwallen, stuwwallen; water = open water en verdronken veen.
1859 = 1400 met Schokland als smalle strook (met de hand, naar de kaart van 1825) en een kleiner Urk.

Geen onderdeel van de app (die heeft geen bouwstap). Opnieuw draaien:
  pip install numpy opencv-python-headless
  python3 tools/tijdkaart-trace.py      → schrijft data/tijdkaart-punt3.json (alleen de vormen)
"""
import json, sys
from pathlib import Path
import numpy as np, cv2

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'tijdkaart-punt3.json'
CROP = (14, 62, 1150, 1150)          # x0, y0, x1, y1 in bronpixels
SCALE = 0.5                          # viewBox = bronpixels × 0,5

# Kader van de bronkaart. Erbuiten: rechts/rechtsonder vasteland, linksonder zee.
NE = [(568, 62), (1356, 965), (940, 1328)]

def side(p, a, b):
    return (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0])

def segment(year):
    im = cv2.imread(str(ROOT / f'assets/bewijs/p3-kaart-{year}.jpg'))[:, :, ::-1].astype(int)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    land = ((r > 80) & (r < 190) & (r > g+20) & (r > b+25) & (g < 140)) \
         | ((r > 180) & (g < 170) & (b < 90)) | ((r > 180) & (b > 150) & (g < 120)) \
         | ((abs(r-g) < 12) & (abs(g-b) < 12) & (r > 170) & (r < 235)) \
         | ((g > r+40) & (g > b+40) & (g < 190) & (r < 140)) | ((r > 190) & (g > 190) & (b < 120))
    H, W = r.shape
    yy, xx = np.mgrid[0:H, 0:W]
    outside_ne = (side((xx, yy), NE[0], NE[1]) < 0) | (side((xx, yy), NE[1], NE[2]) < 0)
    outside_ne |= (xx > 1356)
    inside = (yy >= 62) & (yy <= 1328) & (xx >= 14) & ~outside_ne
    land &= inside
    land |= outside_ne & (yy >= 62)
    m = land.astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(255 - m)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 4000: m[lab == i] = 255
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 1500: m[lab == i] = 0
    m = cv2.GaussianBlur(m, (9, 9), 0); m = np.where(m > 127, 255, 0).astype(np.uint8)
    return m

def make_1859(m1400):
    m = m1400.copy()
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    for i in range(1, n):
        x, y, w, h = st[i, :4]
        cx, cy = x + w/2, y + h/2
        if 420 < cx < 560 and 650 < cy < 950:          # Schokland-strook 1400 → weg
            m[lab == i] = 0
        if cx < 220 and 600 < cy < 820:                # Urk → kleiner
            comp = (lab == i).astype(np.uint8) * 255
            m[lab == i] = 0
            m |= cv2.erode(comp, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    # Schokland rond 1859: smalle, iets gebogen strook van Emmeloord tot Zuidert (±4 km × 400 m)
    strook = np.array([(521, 742), (528, 765), (530, 798), (527, 830), (521, 860), (512, 886), (502, 904),
                       (495, 899), (505, 873), (512, 842), (515, 808), (514, 776), (514, 752)], np.int32)
    cv2.fillPoly(m, [strook], 255)
    return m

def to_path(m):
    x0, y0, x1, y1 = CROP
    sub = np.zeros((y1 - y0 + 2, x1 - x0 + 2), np.uint8)
    sub[1:-1, 1:-1] = m[y0:y1, x0:x1]
    cs, _ = cv2.findContours(sub, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    parts = []
    for c in cs:
        c = cv2.approxPolyDP(c, 1.2, True).reshape(-1, 2)
        if len(c) < 3: continue
        pts = [f'{(px-1)*SCALE:.1f} {(py-1)*SCALE:.1f}'.replace('.0 ', ' ').replace('.0', '') for px, py in c]
        parts.append('M' + 'L'.join(pts) + 'Z')
    return ''.join(parts)

def main():
    m = {y: segment(y) for y in (1100, 1400)}
    m[1859] = make_1859(m[1400])
    data = json.loads(OUT.read_text()) if OUT.exists() else {}
    x0, y0, x1, y1 = CROP
    data['breed'] = (x1 - x0) * SCALE
    data['hoog'] = (y1 - y0) * SCALE
    vormen = {str(y): to_path(v) for y, v in m.items()}
    for s in data.get('standen', []):
        s['land'] = vormen[str(s['jaar'])]
    if not data.get('standen'): data['_vormen'] = vormen
    data.pop('_vormen', None) if data.get('standen') else None
    if '--debug' in sys.argv:
        for y, v in m.items(): cv2.imwrite(f'/tmp/tijdkaart-{y}.png', v)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    print({y: len(v) for y, v in vormen.items()})

main()
