import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { buatAplikasi } from '../src/aplikasi.js';
import type { Basis } from '../src/db/koneksi.js';
import { JWT_SECRET, siapkanLingkungan, type Lingkungan } from './bantuan.js';

let env: Lingkungan;
beforeEach(async () => {
  env = await siapkanLingkungan();
});

const kini = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const kirim = (antrean: unknown, app = env.app) =>
  request(app)
    .post('/api/v1/sinkronisasi')
    .set({ Authorization: `Bearer ${env.tokenOperator}` })
    .send({ antrean });

const nasabah = (id: string) => ({
  id,
  jenis: 'nasabah',
  data: { id_nasabah: id, nama: 'Sri Wahyuni' },
});
const setoran = (id: string, idNasabah: string, berat = 3, tambahan = {}) => ({
  id,
  jenis: 'setoran',
  data: {
    id_transaksi: id,
    id_nasabah: idNasabah,
    tanggal: kini(),
    detail: [{ id_kategori: env.idKategori, berat_kg: berat, ...tambahan }],
  },
});
const penarikan = (id: string, idNasabah: string, jumlah: number) => ({
  id,
  jenis: 'penarikan',
  data: { id_penarikan: id, id_nasabah: idNasabah, tanggal: kini(), jumlah_tarik: jumlah },
});
const baru = () => crypto.randomUUID();
const status = (balasan: { body: { hasil: { status: string }[] } }) =>
  balasan.body.hasil.map((h) => h.status);
const saldo = async (id: string) =>
  (
    await request(env.app)
      .get(`/api/v1/nasabah/${id}/saldo`)
      .set({ Authorization: `Bearer ${env.tokenOperator}` })
  ).body.total_saldo;

describe('POST /api/v1/sinkronisasi', () => {
  it('menyimpan nasabah baru, setoran, dan penarikan berurutan', async () => {
    const n = baru();
    const balasan = await kirim([
      nasabah(n),
      setoran(baru(), n),
      penarikan(baru(), n, 4000),
    ]);
    expect(balasan.status).toBe(200);
    expect(status(balasan)).toEqual(['diterima', 'diterima', 'diterima']);
    expect(balasan.body.hasil[1].data.total_nominal).toBe(9000);
    expect(await saldo(n)).toBe(5000);
  });

  it('aman dikirim ulang', async () => {
    const n = baru();
    const antrean = [nasabah(n), setoran(baru(), n), penarikan(baru(), n, 4000)];
    await kirim(antrean);
    const ulang = await kirim(antrean);
    expect(status(ulang)).toEqual(['sudah_ada', 'sudah_ada', 'sudah_ada']);
    expect(await saldo(n)).toBe(5000);
  });

  it('satu item ditolak tidak menggagalkan item lain', async () => {
    const n = baru();
    const balasan = await kirim([
      nasabah(n),
      penarikan(baru(), n, 4000),
      setoran(baru(), n, -1),
      setoran(baru(), n),
    ]);
    expect(status(balasan)).toEqual(['diterima', 'ditolak', 'ditolak', 'diterima']);
    expect(balasan.body.hasil[1].error.code).toBe('SALDO_TIDAK_CUKUP');
    expect(balasan.body.hasil[2].error.code).toBe('PERMINTAAN_TIDAK_SAH');
    expect(await saldo(n)).toBe(9000);
  });

  it('menolak identifier yang tidak cocok dengan datanya', async () => {
    const balasan = await kirim([{ ...nasabah(baru()), id: baru() }]);
    expect(balasan.body.hasil[0].error.code).toBe('ID_TIDAK_COCOK');
  });

  it('menolak data yang bentrok di basis data dan membatalkan seluruh setorannya', async () => {
    const n = baru();
    const idDetail = baru();
    const balasan = await kirim([
      nasabah(n),
      setoran(baru(), n, 3, { id_detail: idDetail }),
      setoran(baru(), n, 3, { id_detail: idDetail }),
      setoran(baru(), n),
    ]);
    expect(status(balasan)).toEqual(['diterima', 'diterima', 'ditolak', 'diterima']);
    expect(balasan.body.hasil[2].error.code).toBe('DATA_BENTROK');
    expect(await saldo(n)).toBe(18000);
  });

  it('menunda item sesudah gangguan server, bukan menolaknya', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    let panggilan = 0;
    const rusak: Basis = {
      ...env.basis,
      dalamTransaksi: async (jalankan) => {
        panggilan += 1;
        if (panggilan === 2) throw new Error('koneksi basis data putus');
        return env.basis.dalamTransaksi(jalankan);
      },
    };
    const app = buatAplikasi({ basis: rusak, jwtSecret: JWT_SECRET, jwtTtlJam: 1 });
    const n = baru();
    const antrean = [nasabah(n), setoran(baru(), n), setoran(baru(), n), penarikan(baru(), n, 1)];
    expect(status(await kirim(antrean, app))).toEqual([
      'diterima',
      'diterima',
      'gagal',
      'ditunda',
    ]);
    expect(status(await kirim(antrean))).toEqual([
      'sudah_ada',
      'sudah_ada',
      'diterima',
      'diterima',
    ]);
    expect(await saldo(n)).toBe(17999);
    log.mockRestore();
  });

  it('memakai harga pada tanggal setoran, bukan saat diterima', async () => {
    await env.basis.kueri("UPDATE riwayat_harga SET berlaku_sejak = now() - interval '10 days'");
    await env.basis.kueri('UPDATE kategori_sampah SET harga_per_kg = 5000');
    await env.basis.kueri(
      "UPDATE riwayat_harga SET berlaku_sejak = now() - interval '5 days' WHERE harga_per_kg = 5000",
    );
    await env.basis.kueri('UPDATE kategori_sampah SET harga_per_kg = 7000');
    await env.basis.kueri(
      "UPDATE riwayat_harga SET berlaku_sejak = now() - interval '1 day' WHERE harga_per_kg = 7000",
    );
    const n = baru();
    const pada = (hari: number) => {
      const item = setoran(baru(), n, 1);
      item.data.tanggal = new Date(Date.now() - hari * 86_400_000).toISOString();
      return item;
    };
    const balasan = await kirim([nasabah(n), pada(20), pada(7), pada(3), pada(0)]);
    expect(
      balasan.body.hasil.slice(1).map((h: { data: { total_nominal: number } }) => h.data.total_nominal),
    ).toEqual([3000, 3000, 5000, 7000]);
  });

  it('menolak antrean kosong, terlalu panjang, dan tanpa token', async () => {
    expect((await kirim([])).status).toBe(400);
    expect((await kirim(Array.from({ length: 101 }, () => nasabah(baru())))).status).toBe(400);
    expect((await request(env.app).post('/api/v1/sinkronisasi').send({})).status).toBe(401);
  });
});
