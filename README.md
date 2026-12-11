# BKT Runners — Official Website

Kita lari, kita happy. Website resmi komunitas lari BKT Runners (East Jakarta).
Static site (HTML + CSS + vanilla JS), tanpa build step dan tanpa dependency.

## Deploy ke GitHub Pages
1. Upload semua isi folder ini ke root repository (index.html harus di root).
2. Settings → Pages → Source: `Deploy from a branch` → branch `main`, folder `/ (root)`.
3. Website live di `https://<username>.github.io/<repo>/`.

## Struktur
- `index.html` — semua konten
- `css/style.css` — desain & animasi
- `js/main.js` — preloader, scroll animation, marquee, galeri horizontal, counter
- `assets/img` — foto & logo dari ComPro 2026
- `assets/fonts` — Archivo & Montserrat (lokal, tanpa Google Fonts)

## Edit konten
Teks ada di `index.html`. Daftar brand kolaborasi: bagian `#collab` (brandwall + gcard).
Untuk menambah brand: salin satu `<figure class="gcard">`, ganti foto & nama.
