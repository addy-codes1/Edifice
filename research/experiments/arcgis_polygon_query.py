import json, sys, urllib.request, urllib.parse
# usage: arcq.py <layer_query_url> <polygon_geojson> <outFields> <out.json> [countOnly]
url, polyf, fields, out = sys.argv[1:5]
count_only = len(sys.argv) > 5
g = json.load(open(polyf, encoding="utf-8"))["features"][0]["geometry"]
esri = json.dumps({"rings": g["coordinates"], "spatialReference": {"wkid": 4326}})
feats, offset = [], 0
while True:
    params = {"geometry": esri, "geometryType": "esriGeometryPolygon", "inSR": "4326",
              "spatialRel": "esriSpatialRelIntersects", "outFields": fields, "returnGeometry": "true",
              "outSR": "4326", "f": "json"}
    if count_only:
        params.update({"returnCountOnly": "true", "returnGeometry": "false"})
    else:
        params.update({"resultOffset": str(offset), "resultRecordCount": "1000"})
    data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(url, data=data, headers={"User-Agent": "zoning-research-script/0.1"})
    r = json.load(urllib.request.urlopen(req, timeout=120))
    if "error" in r:
        print("ERROR", r["error"]); break
    if count_only:
        print("count:", r.get("count")); break
    feats += r.get("features", [])
    if r.get("exceededTransferLimit") and r.get("features"):
        offset += len(r["features"])
    else:
        break
if not count_only:
    json.dump({"features": feats}, open(out, "w", encoding="utf-8"), ensure_ascii=False)
    print("saved", len(feats), "features to", out)
