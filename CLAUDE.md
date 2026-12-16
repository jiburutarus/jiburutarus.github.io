# Aturan proyek

Situs portofolio pribadi di GitHub Pages (`main`, folder root) →
https://jiburutarus.github.io

## Teknologi
- HTML, CSS, JS murni. **Tanpa build step**, tanpa bundler, tanpa framework,
  tanpa `package.json`. File di repo = file yang disajikan.
- Peta: MapLibre GL JS dari CDN unpkg dengan versi dipatok (saat ini 5.24.2).
  **Tanpa API key** dan tanpa layanan tile berbayar. Basemap dibangun dari
  GeoJSON lokal di `data/`.
- Bahasa antarmuka dan komentar: Bahasa Indonesia.
- Identitas: Thoriq Falatehan, username **Jiburutaru**. Logo = `assets/logo.svg`
  (monogram J dari empat potongan warna sayap X + titik hijau). Jangan
  membuat logo kedua; pakai file ini di mana pun.

## Data
- `data/` hanya berisi GeoJSON hasil `scripts/fetch_osm.py` (atau cadangan
  `scripts/fetch_geofabrik.sh`). Total maksimal beberapa MB (target ≤ 5 MB).
  Simpan hanya atribut yang dipakai gaya peta (`kind`, `name`, `h`).
- Semua titik peta dibaca dari `places.json`; jangan menulis titik langsung di JS.
- Proyek dibaca dari `projects.json`.
- Atribusi "© OpenStreetMap contributors" wajib tetap tampil.

## Privasi
- Jangan memasukkan data pribadi sensitif: alamat rumah, nomor HP, NIM,
  tanggal lahir, foto dokumen. Email/LinkedIn/GitHub publik boleh.
- Deskripsi titik tetap netral (jangan menandai tempat tinggal pribadi).

## Interaksi & aksesibilitas
- Hero berbentuk X dari empat sayap diagonal (Tentang, Proyek, Peta, Kontak);
  hover/fokus menggeser layer dengan ease-out ±300 ms; di layar sentuh: ketuk
  sekali membuka, ketuk lagi menuju bagian.
- Semua animasi wajib menghormati `prefers-reduced-motion`
  (CSS media query + cek `matchMedia` di JS untuk flyTo/animasi marker).
- Elemen interaktif harus bisa diakses keyboard dan punya label.

## Alur kerja
- Uji lokal: `python3 -m http.server 8000` lalu buka http://localhost:8000.
- Setelah mengubah `places.json`/`projects.json`, pastikan JSON valid
  (`python3 -m json.tool places.json`).
- Commit langsung ke `main` (GitHub Pages terbit otomatis).
