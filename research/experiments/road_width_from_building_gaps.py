"""Estimate road width from the gap between building footprints on either side of the centreline,
and compare with the BMA ROAD_WIDTH (right-of-way) field. Inputs: BMA road + building JSON (EPSG:4326)."""
import json, math, statistics as st, sys, collections
LAT0 = 13.723
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
def xy(lon, lat): return ((lon - 100.588) * KX, (lat - LAT0) * KY)
bld = json.load(open("buildings_bma.json", encoding="utf-8"))["features"]
edges = []
for f in bld:
    for ring in f["geometry"]["rings"]:
        pts = [xy(*p) for p in ring]
        for a, b in zip(pts, pts[1:]): edges.append((a, b))
CELL = 10.0
grid = collections.defaultdict(list)
for i, (a, b) in enumerate(edges):
    x0, x1 = sorted((a[0], b[0])); y0, y1 = sorted((a[1], b[1]))
    for gx in range(int(math.floor(x0 / CELL)), int(math.floor(x1 / CELL)) + 1):
        for gy in range(int(math.floor(y0 / CELL)), int(math.floor(y1 / CELL)) + 1):
            grid[(gx, gy)].append(i)
def ray(p, d, maxd=40.0):
    best = None; seen = set(); t = 0.0
    while t <= maxd:
        cx, cy = int(math.floor((p[0] + d[0] * t) / CELL)), int(math.floor((p[1] + d[1] * t) / CELL))
        for i in grid.get((cx, cy), ()):
            if i in seen: continue
            seen.add(i); (a, b) = edges[i]
            ex, ey = b[0] - a[0], b[1] - a[1]
            den = d[0] * ey - d[1] * ex
            if abs(den) < 1e-12: continue
            s = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den
            u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den
            if s > 0.3 and 0 <= u <= 1 and (best is None or s < best): best = s
        if best is not None and best < t: break
        t += CELL / 2
    return best
rows = []
for L in (0, 1):
    for f in json.load(open(f"roads_bma_{L}.json", encoding="utf-8"))["features"]:
        a = f["attributes"]; row = a.get("ROAD_WIDTH")
        if not row: continue
        gaps = []
        for path in f["geometry"]["paths"]:
            pts = [xy(*p) for p in path]
            for p0, p1 in zip(pts, pts[1:]):
                L_ = math.dist(p0, p1)
                if L_ < 1: continue
                tx, ty = (p1[0] - p0[0]) / L_, (p1[1] - p0[1]) / L_
                n = (-ty, tx)
                k = 2.5
                while k < L_ - 2.5:
                    p = (p0[0] + tx * k, p0[1] + ty * k)
                    l = ray(p, n); r = ray(p, (-n[0], -n[1]))
                    if l is not None and r is not None: gaps.append(l + r)
                    k += 5.0
        if len(gaps) >= 5:
            rows.append((a["ROAD_NAME"], L, row, a.get("SURFACE_WIDTH"), len(gaps), st.median(gaps), sorted(gaps)[len(gaps) // 10]))
print(f"{'road':45s} L  ROW   surf  n   gap_med gap_p10  delta(med-ROW)")
for r in sorted(rows, key=lambda r: -r[2]):
    print(f"{r[0][:45]:45s} {r[1]} {r[2]:5.2f} {str(r[3]):5s} {r[4]:3d} {r[5]:7.2f} {r[6]:7.2f} {r[5]-r[2]:+7.2f}")
d = [r[5] - r[2] for r in rows]; d10 = [r[6] - r[2] for r in rows]
print(f"\nroads compared: {len(rows)}")
print(f"median-gap minus BMA ROW: median {st.median(d):+.2f} m, mean {st.mean(d):+.2f} m, MAE {st.mean(abs(x) for x in d):.2f} m")
print(f"within ±1 m: {sum(abs(x)<=1 for x in d)}/{len(d)}, ±2 m: {sum(abs(x)<=2 for x in d)}/{len(d)}, ±4 m: {sum(abs(x)<=4 for x in d)}/{len(d)}")
print(f"p10-gap minus ROW (tighter estimate): median {st.median(d10):+.2f} m, MAE {st.mean(abs(x) for x in d10):.2f} m, within ±2 m: {sum(abs(x)<=2 for x in d10)}/{len(d10)}")
# classification test at the legal thresholds 10 m and 18 m
for thr in (10, 18):
    agree = sum(((r[2] >= thr) == (r[6] >= thr)) for r in rows)
    print(f"same side of the {thr} m threshold (p10 gap vs BMA ROW): {agree}/{len(rows)}")
