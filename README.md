# jiburutarus.github.io

Portofolio pribadi dengan peta WebGIS sekitar ITB Cirebon.
HTML, CSS, dan JavaScript murni — **tanpa build step**. Peta memakai
[MapLibre GL JS](https://maplibre.org/) dari CDN (unpkg), tanpa API key.

Situs: <https://jiburutarus.github.io>

## Struktur

```
index.html            halaman tunggal (Hero X, Tentang, Proyek, Peta, Kontak)
css/style.css         seluruh gaya
js/main.js            hero X, animasi muncul saat scroll, kartu proyek
js/map.js             peta MapLibre: basemap gaya OSM, 2D/3D, panel layer, popup
assets/logo.svg       logo Jiburutaru (monogram J)
projects.json         daftar proyek (kartu)
places.json           daftar titik di peta
data/*.geojson        basemap OSM: roads, buildings, landuse, water
scripts/fetch_osm.py  unduh ulang data/ dari Overpass API
scripts/fetch_geofabrik.sh   cadangan: shapefile Geofabrik + ogr2ogr
scripts/make_sample_data.py  data contoh kecil (hanya bila dua cara di atas gagal)
```

## Menjalankan situs secara lokal

`fetch()` tidak berjalan dari `file://`, jadi pakai server lokal sederhana:

```bash
python3 -m http.server 8000
```

Lalu buka <http://localhost:8000>. (Alternatif: `npx serve .`)

## Identitas & data pribadi

Nama, username (Jiburutaru), tagline, paragraf Tentang, email, dan LinkedIn
ditulis langsung di `index.html`. Logo ada di `assets/logo.svg` (dipakai di
topbar, favicon, chip username di hero, dan tengah huruf X).

Jangan menaruh data pribadi sensitif (alamat rumah, nomor HP, NIM).

## Menambah proyek

Tambahkan objek ke `projects.json`:

```json
{
  "title": "Judul",
  "category": "WebGIS",
  "year": "2026",
  "summary": "Satu kalimat untuk kartu.",
  "description": "Teks lebih panjang untuk jendela detail.",
  "highlights": ["Poin 1", "Poin 2"],
  "tags": ["QGIS", "Python"],
  "link": "https://…",
  "repo": "https://github.com/…"
}
```

Tombol filter dibuat otomatis dari `category`. Hapus `"sample": true` setelah
mengganti proyek contoh.

## Menambah titik di peta

Tambahkan objek ke `places.json` → `places`:

```json
{ "id": "unik", "name": "Nama Tempat", "category": "kuliner",
  "lat": -6.66, "lng": 108.41, "description": "Keterangan singkat." }
```

- `category` harus ada di `categories` (label + warna); tambah kategori baru bila perlu.
- `"initial": true` = tampil sejak awal dan ikut menentukan tampilan awal peta
  (saat ini ITB Cirebon – Gedung Multifungsi A – dan Nafa Kost). Titik lain muncul bergantian setelah
  tombol **Lihat lebih luas**.
- Titik harus berada di dalam bbox data (lat −6,71…−6,635, lng 108,39…108,44),
  sebaiknya ±1 km dari tepi karena tepi data dibuat memudar.
- Zoom out dibatasi (`minZoom` dan `maxBounds` di `js/map.js`) agar kamera
  tetap di sekitar data.

## Memperbarui data/ (basemap OSM)

bbox: selatan −6,71, barat 108,39, utara −6,635, timur 108,44.

**Cara utama – Overpass API** (hanya butuh Python 3):

```bash
python3 scripts/fetch_osm.py
```

Skrip mengambil jalan, bangunan, penggunaan lahan, dan air, mengubahnya
menjadi GeoJSON ringkas (hanya atribut yang dipakai peta, koordinat 6 desimal),
lalu menimpa `data/*.geojson` dan mencetak ukuran tiap file.

**Cadangan – Geofabrik + ogr2ogr** (butuh `gdal-bin`, unduhan ±1 GB):

```bash
sudo apt-get install -y gdal-bin unzip
bash scripts/fetch_geofabrik.sh
```

**Batas ukuran:** total `data/` sebaiknya ≤ 3–5 MB. Bila lebih besar, ubah
`PRECISION = 5` di `scripts/fetch_osm.py` (±1 m) lalu jalankan ulang.

Setelah memperbarui, cek di server lokal, lalu commit:

```bash
git add data && git commit -m "Perbarui data OSM" && git push
```

Data © kontributor OpenStreetMap, lisensi ODbL — atribusi sudah tampil di peta
dan footer.

## Deploy

GitHub Pages dari branch `main`, folder root. Setiap push ke `main` langsung
terbit dalam 1–2 menit (cek tab **Actions** → *pages build and deployment*).
