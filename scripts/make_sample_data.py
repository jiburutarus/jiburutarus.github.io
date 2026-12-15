#!/usr/bin/env python3
"""Buat data contoh KECIL di data/ (dipakai hanya bila Overpass & Geofabrik tidak bisa diakses).

Geometrinya skematis, BUKAN data OSM asli. Ganti dengan:
    python3 scripts/fetch_osm.py
"""
import json
import math
import os
import random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data")
random.seed(7)

P = {
    "itb": (108.416003, -6.664872),
    "nafa": (108.418414, -6.660764),
    "alfazza": (108.418230, -6.672651),
    "arnes": (108.429201, -6.691945),
    "zurafe": (108.410840, -6.648133),
    "warung": (108.410440, -6.650529),
    "print": (108.404597, -6.656653),
}


def fc(features):
    return {"type": "FeatureCollection", "sample": True,
            "note": "Data contoh skematis, bukan data OSM asli.", "features": features}


def line(kind, coords, name=None):
    props = {"kind": kind}
    if name:
        props["name"] = name
    return {"type": "Feature", "properties": props,
            "geometry": {"type": "LineString", "coordinates": [[round(x, 6), round(y, 6)] for x, y in coords]}}


def poly(kind, ring, **extra):
    ring = [[round(x, 6), round(y, 6)] for x, y in ring]
    if ring[0] != ring[-1]:
        ring.append(ring[0])
    return {"type": "Feature", "properties": {"kind": kind, **extra},
            "geometry": {"type": "Polygon", "coordinates": [ring]}}


def rect(cx, cy, w, h, ang=0.0):
    c, s = math.cos(ang), math.sin(ang)
    pts = []
    for dx, dy in ((-w, -h), (w, -h), (w, h), (-w, h)):
        pts.append((cx + dx * c - dy * s, cy + dx * s + dy * c))
    return pts


roads = [
    line("primary", [(108.392, -6.700), (108.405, -6.690), (108.418, -6.684), (108.429, -6.6915), (108.438, -6.698)], "Jalan Raya (contoh)"),
    line("secondary", [(108.4135, -6.709), (108.4150, -6.690), (108.4162, -6.668), (108.4165, -6.655), (108.4140, -6.640)], "Jalan Kampus (contoh)"),
    line("tertiary", [(108.4040, -6.6565), (108.4100, -6.6560), (108.4165, -6.6585), (108.4250, -6.6600), (108.4380, -6.6590)]),
    line("tertiary", [(108.4045, -6.6505), (108.4104, -6.6505), (108.4165, -6.6500)]),
    line("residential", [(108.4165, -6.6620), (108.4184, -6.6608), (108.4200, -6.6600)]),
    line("residential", [(108.4162, -6.6726), (108.4182, -6.6727), (108.4210, -6.6730)]),
    line("residential", [(108.4108, -6.6481), (108.4108, -6.6505)]),
    line("residential", [(108.4046, -6.6566), (108.4046, -6.6620)]),
    line("service", [(108.4162, -6.6640), (108.4150, -6.6650), (108.4150, -6.6660)]),
    line("footway", [(108.4152, -6.6645), (108.4170, -6.6652)]),
]

landuse = [
    poly("farmland", [(108.392, -6.708), (108.412, -6.708), (108.412, -6.690), (108.392, -6.694)]),
    poly("farmland", [(108.420, -6.680), (108.438, -6.680), (108.438, -6.665), (108.420, -6.668)]),
    poly("residential", [(108.402, -6.660), (108.422, -6.660), (108.422, -6.646), (108.402, -6.646)]),
    poly("residential", [(108.414, -6.676), (108.424, -6.676), (108.424, -6.669), (108.414, -6.669)]),
    poly("residential", [(108.424, -6.696), (108.434, -6.696), (108.434, -6.688), (108.424, -6.688)]),
    poly("university", [(108.4138, -6.6668), (108.4182, -6.6668), (108.4182, -6.6630), (108.4138, -6.6630)]),
    poly("forest", [(108.430, -6.650), (108.438, -6.650), (108.438, -6.640), (108.430, -6.640)]),
]

water = [
    line("canal", [(108.390, -6.676), (108.405, -6.674), (108.420, -6.6785), (108.440, -6.676)], "Saluran (contoh)"),
    poly("pond", rect(108.4065, -6.6680, 0.0012, 0.0008)),
]

buildings = []
# kampus: beberapa gedung besar
for i, (cx, cy) in enumerate([(108.4150, -6.6650), (108.4168, -6.6650), (108.4150, -6.6640), (108.4170, -6.6638)]):
    buildings.append(poly("university", rect(cx, cy, 0.00045, 0.00022), h=[16, 12, 9.6, 12.8][i]))
# rumah-rumah kecil di sepanjang jalan dekat setiap titik
for key, (px, py) in P.items():
    for _ in range(14):
        cx = px + random.uniform(-0.0018, 0.0018)
        cy = py + random.uniform(-0.0012, 0.0012)
        if key == "itb" and abs(cx - 108.416) < 0.0022 and abs(cy + 6.6649) < 0.0019:
            continue
        buildings.append(poly("house", rect(cx, cy, random.uniform(0.00005, 0.00010),
                                            random.uniform(0.00004, 0.00008), random.uniform(-0.3, 0.3)),
                              h=round(random.choice([3.2, 3.2, 6.4]), 1)))

os.makedirs(OUT, exist_ok=True)
for name, feats in (("roads", roads), ("landuse", landuse), ("water", water), ("buildings", buildings)):
    with open(os.path.join(OUT, f"{name}.geojson"), "w", encoding="utf-8") as f:
        json.dump(fc(feats), f, separators=(",", ":"))
    print(name, len(feats))
