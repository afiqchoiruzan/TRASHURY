---
title: Panduan Integrasi Frontend dan API
---

# Panduan Integrasi Frontend dan API (#31)

Aturan utamanya:

- **Nasabah baru, setoran, dan penarikan** selalu lewat antrean, baik online maupun offline.
- **Data lain** (daftar, saldo, laporan) lewat `KlienApi`.
- **Foto dan AI** mengikuti [panduan AI](panduan-integrasi-ai-frontend.md).

## 1. Persiapan

Buat proyek di folder `frontend/` dengan nama paket `@trashury/frontend`, lalu:

1. Tambahkan `"frontend"` ke `workspaces` di `package.json` utama.
2. Tambahkan `"@trashury/shared": "*"` ke dependensi frontend.
3. Di `.github/workflows/main.yml`, hapus `working-directory` pada langkah
   *Install dependency* frontend, isi dengan `npm ci`, lalu tambahkan langkah
   `npm run build --workspace shared`. Keduanya sebelum *Lint*.
4. Jalankan `npm install` dan `npm run build --workspace shared` dari folder utama.
5. Di `backend/.env`, isi `ASAL_DIIZINKAN` dengan alamat frontend. API membacanya
   dari variabel lingkungan, jadi jalankan dari folder utama dengan
   `set -a; . backend/.env; set +a; npm run dev:api`.

## 2. Sambungan

Contoh ini memakai Vite, dengan `VITE_ALAMAT_API=http://localhost:3000/api/v1`.

```ts
// src/services/layanan.ts
import { AntreanIndexedDb, KlienApi, Sinkronisasi, type Sesi } from '@trashury/shared';

const alamatApi = import.meta.env.VITE_ALAMAT_API;
let sesi: Sesi | null = JSON.parse(localStorage.getItem('sesi') ?? 'null');
export const sesiAktif = () => sesi;

export const api = new KlienApi({ alamatApi, token: () => sesi?.token ?? null });
export const antrean = await AntreanIndexedDb.buka();
export const sinkron = new Sinkronisasi({
  penyimpanan: antrean,
  alamatApi,
  sesi: () => sesi && { token: sesi.token, id_operator: sesi.operator.id_operator },
  saatBerubah: () => window.dispatchEvent(new Event('antrean-berubah')),
});
sinkron.mulaiOtomatis();

export async function masuk(username: string, password: string) {
  sesi = await api.masuk(username, password);
  localStorage.setItem('sesi', JSON.stringify(sesi));
  void sinkron.jalankan();
}

/** Panggil setelah masuk dan secara berkala, supaya kasir tetap punya data saat offline. */
export async function simpanBekalLuring() {
  const [nasabah, kategori] = await Promise.all([api.semuaNasabah(), api.daftarKategori()]);
  localStorage.setItem('bekal', JSON.stringify({ nasabah, kategori }));
}
```

Login pertama dan `simpanBekalLuring` butuh internet. Jangan hapus IndexedDB
saat operator keluar, karena antreannya mungkin belum terkirim.

## 3. Menyimpan setoran

```ts
export async function simpanSetoran(
  idNasabah: string,
  detail: { id_kategori: string; berat_kg: number; sumber_klasifikasi: 'ai' | 'manual' }[],
) {
  if (!sesi) throw new Error('Belum masuk');
  const id = crypto.randomUUID();
  await sinkron.antrekan('setoran', {
    id_transaksi: id,
    id_nasabah: idNasabah,
    tanggal: new Date().toISOString(),
    detail: detail.map((d) => ({ ...d, id_detail: crypto.randomUUID() })),
  }, sesi.operator.id_operator);
  void sinkron.jalankan();
  return id;
}
```

Penarikan: jenis `'penarikan'`, isi `id_penarikan`, `id_nasabah`, `tanggal`, `jumlah_tarik`.
Nasabah baru: jenis `'nasabah'`, isi `id_nasabah` dan `nama`.

Buat ID satu kali per transaksi. Nonaktifkan tombol simpan setelah ditekan.

Sebelum terkirim, hitung total dengan `hitungSetoran` dan beri label
**perkiraan**. Setelah `synced`, pakai angka di `item.hasil`.

## 4. Tampilan status

Ambil dengan `antrean.menurutStatus(...)` setiap ada `antrean-berubah`.

| Status | Tampilkan |
|---|---|
| `pending` | Menunggu sinkronisasi |
| `synced` | Tersinkronisasi |
| `conflict` | Perlu diperiksa, beserta `galat.message` dan tombol `sinkron.cobaLagi(id)` |

Bila `sinkron.jalankan()` membalas `perlu_masuk`, minta operator login lagi.
Bila `menunggu_operator_lain`, ada catatan yang menunggu pencatatnya login.

## 5. Menangani galat

`KlienApi` melempar `GalatApi`. Tampilkan `galat.message`, dan periksa
`galat.code` untuk kasus khusus. `status === 0` berarti server tidak terjangkau,
jadi pakai data bekal. `status === 401` berarti harus login lagi.

## 6. Selesai bila

- [ ] Login, nasabah, kategori, saldo, buku tabungan, dan laporan memakai data server.
- [ ] Setoran saat online langsung berstatus `synced`.
- [ ] Setoran saat offline tetap ada setelah tab ditutup, lalu terkirim saat online.
- [ ] Saldo tidak bertambah dua kali.
- [ ] Penarikan melebihi saldo tampil sebagai `conflict` beserta alasannya.
- [ ] Foto bisa diambil dari webcam, dan kategori usulan AI bisa dikoreksi.
