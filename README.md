# TRASHURY

Aplikasi kasir dan manajemen database lokal untuk memodernisasi operasional
bank sampah kalurahan tanpa ketergantungan internet penuh. Berbentuk aplikasi
web progresif yang dapat dipasang di komputer operator.

[![CI TRASHURY](https://github.com/afiqchoiruzan/TRASHURY/actions/workflows/main.yml/badge.svg)](https://github.com/afiqchoiruzan/TRASHURY/actions/workflows/main.yml)

Bank sampah tingkat RW umumnya masih mencatat setoran di buku atau spreadsheet:
rawan salah catat, tidak ada rekap otomatis, dan tidak ada data dampak
lingkungan untuk dilaporkan ke Dinas Lingkungan Hidup. Platform nasional yang
ada terlalu kompleks untuk unit sekecil itu dan mengandaikan koneksi internet
yang stabil.

TRASHURY menjawabnya dengan tiga hal sekaligus dalam satu produk:

1. Tetap jalan tanpa internet. Transaksi dicatat ke basis data lokal, lalu
   menyusul terkirim ke server begitu koneksi tersedia.
2. Klasifikasi sampah dibantu AI. Petugas memotret sampah, model computer
   vision mengusulkan kategorinya.
3. Estimasi CO2e otomatis. Berat setoran dikonversi menjadi estimasi
   pengurangan emisi memakai faktor acuan IPCC, siap dipakai untuk pelaporan
   bulanan ke DLH.

## Status

Seluruh komponen inti dan pengembangan lanjutan **TRASHURY** telah selesai dan live di VM Azure DTETI ([https://trashury-18.southeastasia.cloudapp.azure.com](https://trashury-18.southeastasia.cloudapp.azure.com), Swagger API `/docs`), serta lulus **110 pengujian otomatis** (`npm test`: `31` `@trashury/shared` + `79` `@trashury/backend`). Rincian per bidang ada di [status pekerjaan](docs/dokumentasi-proyek.md#7-status-pekerjaan).

| Sudah ada | Belum ada |
|---|---|
| Perancangan SDLC tahap 1-3, ERD 7 entitas, skema database lokal & Azure, Backend API (auth, nasabah, kategori, transaksi, penarikan, buku tabungan PDF, bukti setoran PDF, laporan DLH CSV/PDF, forecasting, akurasi AI), sinkronisasi offline-online IndexedDB (`#16`), Frontend Web Kasir & dashboard CO2e (`#26–#31`), Model AI Hybrid Cloud-Edge (`SigLIP-SO400M` live di [Hugging Face Spaces](https://huggingface.co/spaces/afiqmc777/trashury-siglip-api) + `EfficientNet-B2` ONNX offline), deployment VM Azure DTETI (`#18`), 110 tes otomatis, CI, & GitHub Pages | Pengujian lapangan langsung bersama pengurus bank sampah RW & video demo akhir |

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [Halaman produk](https://afiqmir.github.io/TRASHURY/) | Latar belakang, analisis kompetitor, use case, functional requirement, ERD, Gantt chart |
| [Dokumentasi proyek](docs/dokumentasi-proyek.md) | Arsitektur, struktur repositori, keputusan desain, alur kerja tim |
| [Panduan demo](docs/panduan-demo.md) | Naskah peragaan, checklist persiapan, rencana cadangan |
| [ERD](docs/design/erd-trashury.drawio) | Diagram relasi antarentitas (buka di [app.diagrams.net](https://app.diagrams.net)) |
| [Skema database lokal](docs/design/schema-lokal.sql) | DDL SQLite untuk basis data di mesin operator |
| [Skema database server](docs/design/schema-azure.sql) | DDL PostgreSQL untuk basis data terpusat di Azure |
| [Panduan deployment](docs/panduan-deployment.md) | Memasang API dan PostgreSQL di VM Azure, mengisi data awal dan data demo |
| [Panduan integrasi frontend](docs/panduan-integrasi-frontend.md) | Menyambungkan PWA dengan API dan antrean luring |
| [Kontrak API](docs/design/kontrak-api.md) | Spesifikasi endpoint, aturan validasi, dan bentuk galat |
| [Metodologi AI](docs/metodologi-ai.md) | Sumber dataset, arsitektur Hybrid Cloud-Edge (SigLIP-SO400M + EfficientNet-B2), evaluasi model, dan faktor CO2e |
| [Panduan integrasi AI frontend](docs/panduan-integrasi-ai-frontend.md) | Kode siap pakai integrasi Hybrid Cloud-Edge AI dan forecasting di Frontend PWA |

## Menjalankan API

```bash
npm install
cp backend/.env.example backend/.env
npm run dev:api
```

Dokumentasi endpoint terbuka di `http://localhost:3000/docs`.

Pengujian dijalankan dua lapis. `npm test` memanggil aplikasi di dalam proses
dan tidak membutuhkan PostgreSQL terpasang. `npm run smoke` menjalankan server
sungguhan lewat HTTP terhadap PostgreSQL sungguhan, dan itulah yang menangkap
keadaan berebut antarpermintaan.

## Mencoba skema database

```bash
sqlite3 trashury.db < docs/design/schema-lokal.sql
sqlite3 trashury.db ".tables"
```

## Berkontribusi

Pekerjaan berangkat dari issue, satu branch per anggota (dinamai NIM), lalu
pull request ke `main` dengan keterangan `Closes #<nomor issue>`. CI wajib hijau
sebelum di-merge. Selengkapnya di
[alur kerja tim](docs/dokumentasi-proyek.md#6-alur-kerja-tim).

## Tim

Kelompok Keren, Senior Project TI, Departemen Teknologi Elektro dan Teknologi
Informasi, Fakultas Teknik, Universitas Gadjah Mada.

| Peran | Nama | NIM | Fokus |
|---|---|---|---|
| Ketua | Muhammad Afiq Mirza Choiruzan | 24/537942/TK/59646 | Model AI, logika CO2e, Backend API & Cloud AI |
| Anggota | Wangsit Nursyahada | 24/545092/TK/60594 | Basis data, API, sinkronisasi, deployment |
| Anggota | Bintang Daneswara | 24/541599/TK/60084 | Desain UI, frontend, pengujian |
