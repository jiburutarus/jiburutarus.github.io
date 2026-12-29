# jiburutarus.github.io

Portofolio pribadi Thoriq Falatehan (Jiburutaru).
HTML, CSS, dan JavaScript murni — **tanpa build step**. Peta memakai
[MapLibre GL JS](https://maplibre.org/) dari CDN (unpkg), tanpa API key.

Situs: <https://jiburutarus.github.io>

## Struktur

```
index.html            halaman tunggal (Hero X, Tentang, Proyek, Telusuri, Kontak)
css/style.css         seluruh gaya
js/main.js            hero X, animasi muncul saat scroll, kartu proyek
js/map.js             peta MapLibre: basemap gaya OSM, 2D/3D, panel layer, popup
assets/logo.svg       logo Jiburutaru (monogram J)
projects.json         daftar proyek (kartu) dan kategorinya
dokumen/              PDF/PPT yang dilampirkan pada proyek
assets/proyek/        gambar sampul kartu proyek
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

Tambahkan objek ke `projects` di `projects.json`:

```json
{
  "title": "Judul",
  "category": "profesional",
  "event": "Nama lomba / kegiatan",
  "year": "2026",
  "result": "Juara 1",
  "image": "assets/proyek/nama.webp",
  "summary": "Satu kalimat untuk kartu.",
  "description": "Teks lebih panjang untuk jendela detail.",
  "highlights": ["Poin 1", "Poin 2"],
  "team": "Nama tim atau anggota",
  "tags": ["QGIS"],
  "documents": [{ "label": "Makalah", "file": "dokumen/profesional/nama.pdf", "size": "1,2 MB" }],
  "link": "https://…"
}
```

- `category`: `profesional`, `lomba`, atau `penghargaan` (daftarnya di `categories`).
  Boleh lebih dari satu: `["lomba", "penghargaan"]`.
  Kategori yang kosong tetap tampil dengan keterangan "Segera menyusul".
- `event`, `result`, `image`, `team`, `documents`, dan `link` boleh dihilangkan.
- `period` (opsional, proyek dan organisasi) berisi rentang bulan, misalnya
  "Juni 2026 – sekarang". `details[]` (opsional, organisasi) berisi poin tugas.
- Organisasi ditambahkan ke `organizations`:
  `{ "role": "Jabatan", "org": "Institusi", "year": "2026" }`. Urutan tampil
  mengikuti urutan di file, dikelompokkan per tahun.
- `documents[].group` (opsional) mengelompokkan dokumen di jendela detail.
- `documents[].preview` (opsional, pengganti `file`) berisi gambar pratinjau untuk
  dokumen terbatas, dengan `pages` dan `unit` sebagai jumlah aslinya. Pengunjung
  diarahkan ke email untuk versi lengkap. Blur harus menyatu di gambar.
- `status` (opsional) tampil sebagai label di sampul, misalnya "Selesai (dialihkan)".
- `gallery[]` (opsional) berisi `title`, `group`, `file`, `thumb` dan tampil sebagai
  galeri di jendela detail. `note` menjadi catatan kecil di bawahnya.
- Gambar sampul: rasio 16:9, 800×450, WebP.
- Sebelum menaruh PDF/PPT di `dokumen/`, hapus NIM, nomor HP, alamat, tanggal
  lahir, dan lembar biodata, termasuk milik anggota tim.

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
