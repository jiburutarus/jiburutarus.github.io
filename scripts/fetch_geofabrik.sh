#!/usr/bin/env bash
# Cadangan bila Overpass tidak bisa diakses:
# unduh shapefile Jawa dari Geofabrik, potong ke bbox dengan ogr2ogr, simpan ke data/.
# Butuh: curl, unzip, ogr2ogr (paket gdal-bin), python3.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${WORK:-$(mktemp -d)}"
BBOX="108.39 -6.71 108.44 -6.635"   # xmin ymin xmax ymax
URL="https://download.geofabrik.de/asia/indonesia/java-latest-free.shp.zip"

echo "Folder kerja: $WORK"
if [ ! -f "$WORK/java.zip" ]; then
  curl -fL --retry 3 -o "$WORK/java.zip" "$URL"
fi
unzip -o -q "$WORK/java.zip" \
  'gis_osm_roads_free_1.*' 'gis_osm_buildings_a_free_1.*' 'gis_osm_landuse_a_free_1.*' \
  'gis_osm_water_a_free_1.*' 'gis_osm_waterways_free_1.*' -d "$WORK/shp"

clip() { # $1 = shapefile, $2 = output, $3 = SQL
  rm -f "$2"
  ogr2ogr -f GeoJSON "$2" "$WORK/shp/$1.shp" -spat $BBOX -clipsrc spat_extent \
    -lco COORDINATE_PRECISION=6 -lco RFC7946=YES -dialect SQLite -sql "$3"
}
clip gis_osm_roads_free_1       "$WORK/roads.geojson"      "SELECT fclass AS kind, name, geometry FROM gis_osm_roads_free_1"
clip gis_osm_buildings_a_free_1 "$WORK/buildings.geojson"  "SELECT COALESCE(type, 'yes') AS kind, name, geometry FROM gis_osm_buildings_a_free_1"
clip gis_osm_landuse_a_free_1   "$WORK/landuse.geojson"    "SELECT fclass AS kind, geometry FROM gis_osm_landuse_a_free_1"
clip gis_osm_water_a_free_1     "$WORK/water_a.geojson"    "SELECT fclass AS kind, name, geometry FROM gis_osm_water_a_free_1"
clip gis_osm_waterways_free_1   "$WORK/water_l.geojson"    "SELECT fclass AS kind, name, geometry FROM gis_osm_waterways_free_1"

python3 - "$WORK" "$ROOT/data" <<'PY'
import json, os, sys
work, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
def load(n):
    with open(os.path.join(work, n), encoding="utf-8") as f:
        fc = json.load(f)
    for ft in fc["features"]:
        ft["properties"] = {k: v for k, v in ft["properties"].items() if v not in (None, "")}
    return fc["features"]
def save(n, feats):
    p = os.path.join(out, n)
    with open(p, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "attribution": "© OpenStreetMap contributors, ODbL",
                   "features": feats}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{n:20s} {len(feats):6d} fitur {os.path.getsize(p)/1024:8.1f} KB")
save("roads.geojson", load("roads.geojson"))
save("buildings.geojson", load("buildings.geojson"))
save("landuse.geojson", load("landuse.geojson"))
save("water.geojson", load("water_a.geojson") + load("water_l.geojson"))
PY
echo "Selesai. Catatan: shapefile Geofabrik tidak menyertakan tinggi bangunan; mode 3D memakai tinggi bawaan 6 m."
