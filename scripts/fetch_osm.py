#!/usr/bin/env python3
"""Ambil data OSM dari Overpass API lalu simpan sebagai GeoJSON ringkas di data/.

Hanya memakai pustaka standar Python 3.9+.

Pemakaian:
    python3 scripts/fetch_osm.py                 # unduh dari Overpass
    python3 scripts/fetch_osm.py --input raw.json  # pakai hasil Overpass yang sudah diunduh

Keluaran (semua di data/):
    roads.geojson, buildings.geojson, landuse.geojson, water.geojson
"""
import argparse
import json
import os
import sys
import urllib.parse
import urllib.request

# bbox: selatan, barat, utara, timur
BBOX = (-6.71, 108.39, -6.635, 108.44)
OVERPASS_URL = "https://overpass-api.de/api/interpreter"
PRECISION = 6  # ~0,1 m; turunkan ke 5 bila data/ terlalu besar

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "data")

QUERY = """
[out:json][timeout:180];
(
  way["highway"]({b});
  way["building"]({b});
  relation["building"]["type"="multipolygon"]({b});
  way["landuse"]({b});
  relation["landuse"]["type"="multipolygon"]({b});
  way["leisure"~"^(park|pitch|playground|garden|sports_centre|stadium)$"]({b});
  way["natural"~"^(water|wood|scrub|grassland|wetland)$"]({b});
  relation["natural"="water"]({b});
  way["waterway"]({b});
  way["amenity"~"^(university|college|school|hospital|place_of_worship)$"]({b});
);
out body;
>;
out skel qt;
"""

ROAD_KEEP = {
    "motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link",
    "secondary", "secondary_link", "tertiary", "tertiary_link", "unclassified",
    "residential", "living_street", "service", "track", "pedestrian", "footway",
    "path", "cycleway", "steps",
}


def fetch(query):
    data = urllib.parse.urlencode({"data": query}).encode()
    req = urllib.request.Request(OVERPASS_URL, data=data,
                                 headers={"User-Agent": "portfolio-webgis-fetch/1.0"})
    with urllib.request.urlopen(req, timeout=240) as r:
        return json.load(r)


def rnd(pt):
    return [round(pt[0], PRECISION), round(pt[1], PRECISION)]


def ring_area(ring):
    a = 0.0
    for i in range(len(ring) - 1):
        a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return a / 2.0


def orient(ring, ccw=True):
    if (ring_area(ring) > 0) != ccw:
        ring = ring[::-1]
    return ring


def join_rings(segments):
    """Sambung potongan garis (list titik) menjadi cincin tertutup."""
    segs = [list(s) for s in segments if len(s) >= 2]
    rings = []
    while segs:
        cur = segs.pop(0)
        changed = True
        while cur[0] != cur[-1] and changed:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == cur[-1]:
                    cur += s[1:]
                elif s[-1] == cur[-1]:
                    cur += s[::-1][1:]
                elif s[-1] == cur[0]:
                    cur = s[:-1] + cur
                elif s[0] == cur[0]:
                    cur = s[::-1][:-1] + cur
                else:
                    continue
                segs.pop(i)
                changed = True
                break
        if cur[0] == cur[-1] and len(cur) >= 4:
            rings.append(cur)
    return rings


def point_in_ring(pt, ring):
    x, y = pt
    inside = False
    for i in range(len(ring) - 1):
        x1, y1 = ring[i]
        x2, y2 = ring[i + 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def classify(tags):
    """Kembalikan (layer, properti) atau None."""
    if "building" in tags:
        lv = tags.get("building:levels", "")
        h = tags.get("height", "")
        props = {"kind": tags.get("building")}
        try:
            props["h"] = round(float(h.replace("m", "").strip()), 1)
        except ValueError:
            try:
                props["h"] = round(float(lv) * 3.2, 1)
            except ValueError:
                pass
        if tags.get("name"):
            props["name"] = tags["name"]
        return "buildings", props
    if tags.get("natural") == "water" or tags.get("landuse") in ("reservoir", "basin") \
            or "waterway" in tags and tags.get("waterway") in ("riverbank", "dock"):
        return "water_area", {"kind": tags.get("water") or tags.get("landuse") or "water",
                              **({"name": tags["name"]} if tags.get("name") else {})}
    if "waterway" in tags:
        return "water_line", {"kind": tags["waterway"],
                              **({"name": tags["name"]} if tags.get("name") else {})}
    if "landuse" in tags:
        return "landuse", {"kind": tags["landuse"]}
    if "leisure" in tags:
        return "landuse", {"kind": tags["leisure"]}
    if "natural" in tags:
        return "landuse", {"kind": tags["natural"]}
    if "amenity" in tags:
        return "landuse", {"kind": tags["amenity"],
                           **({"name": tags["name"]} if tags.get("name") else {})}
    if tags.get("highway") in ROAD_KEEP:
        props = {"kind": tags["highway"]}
        if tags.get("name"):
            props["name"] = tags["name"]
        return "roads", props
    return None


def convert(osm):
    nodes = {}
    ways = {}
    rels = []
    for el in osm["elements"]:
        t = el["type"]
        if t == "node":
            nodes[el["id"]] = (el["lon"], el["lat"])
        elif t == "way":
            ways[el["id"]] = el
        elif t == "relation":
            rels.append(el)

    def way_coords(w):
        pts = [nodes[n] for n in w.get("nodes", []) if n in nodes]
        return [rnd(p) for p in pts]

    out = {k: [] for k in ("roads", "buildings", "landuse", "water")}
    used_as_inner_only = set()

    for rel in rels:
        tags = rel.get("tags", {})
        c = classify(tags)
        if not c:
            continue
        layer, props = c
        outer, inner = [], []
        for m in rel.get("members", []):
            if m["type"] != "way" or m["ref"] not in ways:
                continue
            coords = way_coords(ways[m["ref"]])
            (inner if m.get("role") == "inner" else outer).append(coords)
            if not ways[m["ref"]].get("tags"):
                used_as_inner_only.add(m["ref"])
        outers = [orient(r, True) for r in join_rings(outer)]
        inners = [orient(r, False) for r in join_rings(inner)]
        if not outers:
            continue
        polys = [[o] for o in outers]
        for r in inners:
            for p in polys:
                if point_in_ring(r[0], p[0]):
                    p.append(r)
                    break
        geom = ({"type": "Polygon", "coordinates": polys[0]} if len(polys) == 1
                else {"type": "MultiPolygon", "coordinates": polys})
        target = "water" if layer.startswith("water") else layer
        out[target].append({"type": "Feature", "properties": props, "geometry": geom})

    for w in ways.values():
        tags = w.get("tags")
        if not tags:
            continue
        c = classify(tags)
        if not c:
            continue
        layer, props = c
        coords = way_coords(w)
        if len(coords) < 2:
            continue
        closed = coords[0] == coords[-1] and len(coords) >= 4
        if layer in ("buildings", "landuse", "water_area"):
            if not closed:
                continue
            geom = {"type": "Polygon", "coordinates": [orient(coords, True)]}
        else:
            geom = {"type": "LineString", "coordinates": coords}
        target = "water" if layer.startswith("water") else layer
        out[target].append({"type": "Feature", "properties": props, "geometry": geom})

    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", help="file JSON Overpass yang sudah diunduh")
    ap.add_argument("--save-raw", help="simpan respons Overpass mentah ke file ini")
    args = ap.parse_args()

    if args.input:
        with open(args.input, encoding="utf-8") as f:
            osm = json.load(f)
    else:
        b = ",".join(str(v) for v in BBOX)
        print("Mengunduh dari Overpass…", file=sys.stderr)
        osm = fetch(QUERY.format(b=b))
        if args.save_raw:
            with open(args.save_raw, "w", encoding="utf-8") as f:
                json.dump(osm, f)

    layers = convert(osm)
    # area besar digambar lebih dulu agar area kecil (sekolah, taman) tetap terlihat di atasnya
    layers["landuse"].sort(key=lambda f: -abs(ring_area(
        f["geometry"]["coordinates"][0] if f["geometry"]["type"] == "Polygon"
        else f["geometry"]["coordinates"][0][0])))
    os.makedirs(OUT_DIR, exist_ok=True)
    total = 0
    for name, feats in layers.items():
        path = os.path.join(OUT_DIR, f"{name}.geojson")
        fc = {"type": "FeatureCollection",
              "attribution": "© OpenStreetMap contributors, ODbL",
              "features": feats}
        with open(path, "w", encoding="utf-8") as f:
            json.dump(fc, f, ensure_ascii=False, separators=(",", ":"))
        size = os.path.getsize(path)
        total += size
        print(f"{name:10s} {len(feats):6d} fitur  {size / 1024:8.1f} KB", file=sys.stderr)
    print(f"Total data/: {total / 1024 / 1024:.2f} MB", file=sys.stderr)


if __name__ == "__main__":
    main()
