---
title: Panduan Deployment TRASHURY
---

# Panduan Deployment TRASHURY

Panduan ini memasang API dan PostgreSQL di satu VM Azure. Caddy mengurus HTTPS.

## 1. Siapkan VM

1. Buat VM Ubuntu 24.04. Ukuran `Standard_B1ms` (RAM 2 GB) adalah titik awal yang wajar.
2. Beri DNS name label pada IP publiknya. Hasilnya dipakai sebagai `DOMAIN`.
3. Buka port 80 dan 443. Batasi port 22 ke alamat IP tim. Jangan membuka 5432.
4. Pasang Docker Engine dan plugin Compose: <https://docs.docker.com/engine/install/ubuntu/>

## 2. Jalankan

```bash
git clone https://github.com/afiqchoiruzan/TRASHURY.git
cd TRASHURY/deploy
cp .env.example .env
chmod 600 .env
```

Isi `.env`, lalu:

```bash
docker compose up -d --build
```

## 3. Isi data awal

Ketik kata sandinya saat diminta, supaya tidak tersimpan di riwayat terminal:

```bash
read -rsp 'Sandi operator: ' SANDI_OPERATOR; echo
read -rsp 'Sandi pengurus: ' SANDI_PENGURUS; echo
export SANDI_OPERATOR SANDI_PENGURUS
docker compose exec -e SANDI_OPERATOR -e SANDI_PENGURUS api node scripts/db/pasang.mjs
```

Perintah ini memasang tabel, 12 kategori, dan dua akun. Aman diulang: data dan
kata sandi yang sudah ada tidak diubah.

Untuk data demo (6 nasabah contoh dan riwayat 75 hari):

```bash
docker compose exec -e SANDI_OPERATOR api node scripts/db/isi-demo.mjs
unset SANDI_OPERATOR SANDI_PENGURUS
```

Data demo tidak boleh diisi ke basis data yang dipakai sungguhan, karena
transaksi tidak dapat dihapus lewat aplikasi.

## 4. Periksa

```bash
curl https://DOMAIN/health/siap
```

Balasan `{"status":"ok"}` berarti API dan basis data hidup. Dokumentasi endpoint
ada di `https://DOMAIN/docs`.

## 5. Memperbarui dan mencadangkan

```bash
docker compose exec -T db pg_dump -U trashury trashury > cadangan.sql
git pull
docker compose build api
docker compose run --rm api node scripts/db/pasang.mjs
docker compose up -d
```

Skema diperbarui sebelum API baru dinyalakan. Jangan menjalankan
`docker compose down -v`, karena `-v` menghapus seluruh data.

## Memakai Azure Database for PostgreSQL

Ganti `DATABASE_URL` pada layanan `api` dengan alamat Azure yang diakhiri
`?sslmode=verify-full`, lalu hapus layanan `db` dan bagian `depends_on`-nya.
Izinkan ekstensi `pgcrypto` lewat parameter server `azure.extensions`.
