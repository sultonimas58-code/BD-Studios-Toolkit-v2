# BD Studios Media Toolkit v2

Aplikasi web profesional untuk mengolah gambar dan video langsung di browser. Dibuat untuk **BD STUDIOS BLITAR** dengan gaya dashboard media studio sinematik.

## Prinsip utama

- Tanpa AI dan tanpa API AI.
- File pengguna diproses lokal di browser jika memungkinkan.
- Tidak ada upload otomatis ke server aplikasi.
- Hasil dapat langsung diunduh.
- FFmpeg.wasm dipakai untuk pemrosesan video di perangkat pengguna.

## Modul

- **Dashboard** — ringkasan tool, format yang didukung, dan status local processing.
- **Grid Overlay** — grid 2×2 sampai 10×10, warna, opacity, label koordinat, dan ekspor PNG.
- **Kompres Gambar** — resize, format JPG/PNG/WebP, kualitas, serta sharpen dasar.
- **Resize & Crop** — memakai pipeline Canvas yang sama untuk kontrol ukuran dan rasio.
- **Upscale Non-AI** — pembesaran 2×/4× dengan interpolasi browser; tidak menciptakan detail baru.
- **Kompres Video** — FFmpeg.wasm dengan CRF, lebar keluaran, FPS, dan format MP4/WebM/GIF.
- **Resize / Upscale Video** — preset resolusi melalui pipeline FFmpeg.
- **Konversi Format, FPS, dan Trim/Crop** — tersedia melalui workspace video dan konfigurasi FFmpeg.
- **Media Inspector** — informasi nama file, MIME, ukuran, resolusi, rasio, dan durasi video.
- **Settings dan About** — theme toggle, privasi, teknologi, dan identitas BD Studios.

## Menjalankan lokal

```bash
npm install
npm run dev
```

## Build produksi

```bash
npm run build
npm run preview
```

## Deployment Cloudflare Pages

Repository ini adalah versi v2 khusus Cloudflare Pages. Hubungkan repository `sultonimas58-code/BD-Studios-Toolkit-v2` di Cloudflare Pages dengan konfigurasi berikut:

- Framework preset: **Vite**
- Build command: `npm run build`
- Build output directory: `dist`
- Production branch: `main`

File `wrangler.jsonc` mengatur asset directory `dist` dan fallback SPA native Cloudflare. Jalankan `npm run deploy` untuk deployment Cloudflare Workers dengan static assets.

## Catatan browser

FFmpeg.wasm membutuhkan browser modern dan koneksi internet pertama kali untuk memuat core WebAssembly dari CDN. Video 4K atau durasi panjang dapat membutuhkan RAM besar. File media tetap diproses di browser.

## Stack

React, Vite, JavaScript, CSS3, Canvas API, WebAssembly, FFmpeg.wasm, dan Lucide icons.

© 2026 BD STUDIOS BLITAR — ALL RIGHTS RESERVED.

Cloudflare Pages edition — v2.
