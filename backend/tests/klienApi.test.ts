import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { GalatApi, KlienApi, type Sesi } from '@trashury/shared';
import { siapkanLingkungan, type Lingkungan } from './bantuan.js';

let env: Lingkungan;
let server: Server;
let sesi: Sesi | null = null;
let klien: KlienApi;

beforeAll(async () => {
  env = await siapkanLingkungan();
  server = env.app.listen(0);
  const { port } = server.address() as AddressInfo;
  klien = new KlienApi({
    alamatApi: `http://127.0.0.1:${port}/api/v1`,
    token: () => sesi?.token ?? null,
  });
});
afterAll(() => server.close());

it('menjalankan alur frontend terhadap API sungguhan', async () => {
  await expect(klien.masuk('operator', 'salah')).rejects.toMatchObject({
    status: 401,
    galat: { code: 'KREDENSIAL_SALAH' },
  });
  sesi = await klien.masuk('pengurus', 'rahasia');
  expect(sesi.operator.peran).toBe('pengurus');

  await env.basis.kueri(
    "INSERT INTO nasabah (nama) SELECT 'Nasabah ' || n FROM generate_series(1, 105) n",
  );
  const semua = await klien.semuaNasabah();
  expect(new Set(semua.map((n) => n.id_nasabah)).size).toBe(105);
  const id = semua[0]!.id_nasabah;
  expect((await klien.ubahNasabah(id, { nama: 'Baru' })).nama).toBe('Baru');
  expect((await klien.daftarNasabah({ q: 'Baru' })).meta.total).toBe(1);

  const kategori = await klien.buatKategori({
    nama_kategori: 'Besi',
    harga_per_kg: 4000,
    faktor_co2e_per_kg: 1,
  });
  await klien.ubahKategori(kategori.id_kategori, { aktif: false });
  expect(await klien.daftarKategori()).toHaveLength(1);
  expect(await klien.daftarKategori(true)).toHaveLength(2);

  expect((await klien.saldo(id)).total_saldo).toBe(0);
  expect((await klien.bukuTabungan(id)).data).toEqual([]);
  expect((await klien.rekapBulanan('2026-09')).ringkasan.jumlah_setoran).toBe(0);
  for (const berkas of [await klien.unduhRekap('2026-09', 'pdf'), await klien.unduhBukuTabungan(id)]) {
    expect((await berkas.text()).slice(0, 5)).toBe('%PDF-');
  }
  await klien.hapusNasabah(id);
  await expect(klien.saldo(id)).rejects.toBeInstanceOf(GalatApi);
});

it('memberi tanda luring bila server tidak terjangkau', async () => {
  const mati = new KlienApi({ alamatApi: 'http://127.0.0.1:1/api/v1', token: () => null });
  await expect(mati.daftarKategori()).rejects.toMatchObject({ status: 0, galat: { code: 'LURING' } });
});
