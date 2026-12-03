---
title: Panduan Demo TRASHURY
---

# Panduan Demo TRASHURY

Status terkini: Backend API (`@trashury/backend`), paket bersama (`@trashury/shared`), dan layanan **Hybrid Cloud-Edge AI** (`SigLIP-SO400M` live di [Hugging Face Spaces](https://huggingface.co/spaces/afiqmc777/trashury-siglip-api) + Edge `EfficientNet-B2` ONNX) sudah selesai dan teruji (80/80 test lulus). Bagian yang masih dalam penyelesaian adalah Frontend PWA (`#26–#30`), sinkronisasi offline-online klien (`#16`), serta deployment VM Azure DTETI (`#18`). Dokumen ini memuat skenario yang sudah bisa didemokan sekarang maupun naskah demo akhir lengkap.

## Demo Saat Ini (Backend API + Live Cloud AI + Skema DB)

Durasi: ±5 menit. Semuanya sudah bisa dijalankan hari ini.

1. Halaman publik proyek. Buka <https://afiqmir.github.io/TRASHURY/>,
   tunjukkan profil produk, analisis kompetitor, functional requirement, dan
   Gantt chart satu semester.
2. Live Cloud AI (`SigLIP-SO400M`). Buka <https://huggingface.co/spaces/afiqmc777/trashury-siglip-api>,
   unggah foto sampah asli (misal botol plastik PET atau kardus) dan masukkan berat;
   tunjukkan **Top-3 Smart Suggestion**, estimasi Rupiah, reduksi emisi CO2e (IPCC/KLHK),
   dan peringatan kontaminasi otomatis.
3. Pengujian otomatis & Backend API. Jalankan `npm test` (80/80 lulus: 21 `@trashury/shared`
   termasuk router Hybrid Cloud-Edge & forecasting + 59 `@trashury/backend` pada PGlite),
   serta tunjukkan dokumentasi Swagger API di `http://localhost:3000/docs`.
4. Papan kerja & CI berjalan. Buka GitHub Project kelompok serta tab Actions untuk
   menunjukkan workflow `CI TRASHURY` hijau pada commit terakhir.
4. ERD. Buka `docs/design/erd-trashury.drawio` di draw.io, telusuri enam
   entitas dan relasinya.
5. Skema database hidup. Jalankan di terminal:

   ```bash
   sqlite3 /tmp/demo-trashury.db < docs/design/schema-lokal.sql
   sqlite3 /tmp/demo-trashury.db ".tables"
   ```

   Lalu peragakan bahwa saldo nasabah dijaga otomatis oleh database:

   ```bash
   sqlite3 /tmp/demo-trashury.db <<'SQL'
   INSERT INTO nasabah  (id_nasabah, nama) VALUES ('n1', 'Bu Sri');
   INSERT INTO operator (id_operator, nama, username, password_hash)
        VALUES ('o1', 'Wangsit', 'wangsit', 'hash-contoh');
   INSERT INTO kategori_sampah
        VALUES ('k1', 'Plastik PET', 3000, 1.5, 1);
   INSERT INTO transaksi (id_transaksi, id_nasabah, id_operator, tanggal,
                          total_nominal, total_co2e)
        VALUES ('t1', 'n1', 'o1', '2026-09-17T08:00:00Z', 9000, 4.5);
   INSERT INTO detail_transaksi
        VALUES ('d1', 't1', 'k1', 3.0, NULL, 'ai', 9000, 4.5);
   SELECT nama, total_saldo FROM nasabah;      -- Bu Sri | 9000
   SELECT * FROM v_buku_tabungan;              -- baris setoran
   SELECT * FROM v_rekap_bulanan;              -- rekap per kategori
   SQL
   ```

   Poin yang ditekankan: saldo bertambah sendiri lewat *trigger*, dan rekap
   bulanan untuk DLH sudah tersedia sebagai view sejak tahap skema.

## Naskah Demo Akhir (target akhir semester)

Durasi: ±10 menit. Perbarui daftar ini setiap kali satu fitur selesai.

### Persiapan sebelum tampil

- [ ] Database lokal terisi data contoh: minimal 5 nasabah, 6 kategori sampah
      beserta harga dan faktor CO2e, serta riwayat transaksi 2 bulan terakhir
      supaya dashboard dan rekap tidak tampil kosong.
- [ ] Satu foto sampah disiapkan di layar utama untuk peragaan klasifikasi AI,
      ditambah satu foto cadangan yang sudah diuji dikenali dengan benar.
- [ ] Akun operator dan akun pengurus siap, kata sandinya dicatat.
- [ ] Mode pesawat / pemutus Wi-Fi siap dipakai untuk peragaan offline.
- [ ] **Warmup Cloud AI:** Buka <https://huggingface.co/spaces/afiqmc777/trashury-siglip-api>
      3–5 menit sebelum presentasi agar Space `SigLIP-SO400M` sudah dalam kondisi aktif (*warm*).
- [ ] Aplikasi sudah terpasang sebagai PWA dan dibuka satu kali sebelum demo
      agar service worker selesai memuat aset (termasuk `models/klasifikasi-sampah-v3.onnx`).
- [ ] Dashboard / VM Azure DTETI sudah terbuka di tab terpisah.

### Alur peragaan

| No | Langkah | Yang ditunjukkan | FR |
|---|---|---|---|
| 1 | Masuk sebagai operator | Autentikasi operator | |
| 2 | Tambah satu nasabah baru | Kelola data nasabah | FR 1 |
| 3 | Buka master kategori sampah | Harga per kg dan faktor CO2e per kategori | FR 2 |
| 4 | Mulai transaksi setoran (online), foto sampah | **Cloud AI (`SigLIP-SO400M`)** mengusulkan Top-3 Smart Suggestion + peringatan kontaminasi, operator konfirmasi 1-klik atau koreksi | FR 3, FR 4 |
| 5 | Masukkan berat, simpan transaksi | Total rupiah dan CO2e dihitung otomatis | FR 3 |
| 6 | Putuskan koneksi internet, foto sampah & catat transaksi lagi | **Edge AI (`EfficientNet-B2` ONNX)** otomatis mengambil alih (*fallback*) secara offline; transaksi tetap tersimpan dengan indikator "menunggu sinkronisasi" | FR 3, FR 4 |
| 7 | Sambungkan kembali internet | Antrian terkirim sendiri, status berubah menjadi tersinkronisasi | |
| 8 | Buka dashboard Azure | Transaksi offline tadi sudah muncul di server | |
| 9 | Proses penarikan saldo nasabah | Saldo berkurang, tercatat di buku tabungan | FR 5 |
| 10 | Buka buku tabungan nasabah | Riwayat setoran dan penarikan berurutan | FR 6 |
| 11 | Buka dashboard CO2e | Estimasi pengurangan emisi per periode | FR 7 |
| 12 | Ekspor laporan bulanan | Berkas rekap siap diserahkan ke DLH | FR 8 |

Langkah 6 sampai 8 adalah inti pembeda produk ini; beri waktu paling lama di situ dan
sebutkan bahwa inilah bentuk nyata komponen Jaringan Komputer. Langkah 4
mewakili komponen Kecerdasan Buatan, langkah 8 mewakili Komputasi Awan.

### Rencana cadangan

| Risiko | Antisipasi |
|---|---|
| Model AI salah mengenali sampah | Segera koreksi manual di layar, lalu jelaskan bahwa koreksi ini memang dicatat (`sumber_klasifikasi`) sebagai bahan evaluasi akurasi |
| Internet lokasi demo tidak stabil | Justru manfaatkan: fitur utama produk ini memang jalan tanpa internet |
| Backend Azure lambat merespons | Tunjukkan data lokal dulu, jelaskan sinkronisasi bersifat asinkron dan tidak memblokir kasir |
| Aplikasi gagal dibuka | Sediakan rekaman layar demo lengkap sebagai cadangan |

### Pembagian peran saat tampil

| Bagian | Penanggung jawab |
|---|---|
| Pembuka, latar belakang, penutup | Wangsit (ketua) |
| Peragaan alur kasir dan buku tabungan | Bintang (frontend) |
| Penjelasan model AI dan perhitungan CO2e | Afiq (AI) |
| Peragaan offline ke online dan dashboard Azure | Wangsit (backend) |
