import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { siapkanLingkungan, type Lingkungan } from './bantuan.js';

let env: Lingkungan;
let idKertas: string;
let idNasabah: string;

const sebagai = () => ({ Authorization: `Bearer ${env.tokenOperator}` });

async function setor(
  id: string,
  tanggal: string,
  detail: { id_kategori: string; berat_kg: number; sumber_klasifikasi: 'ai' | 'manual' }[],
) {
  const res = await request(env.app)
    .post('/api/v1/transaksi')
    .set(sebagai())
    .send({ id_transaksi: id, id_nasabah: idNasabah, tanggal, detail });
  expect(res.status).toBe(201);
}

beforeEach(async () => {
  env = await siapkanLingkungan();
  const k = await request(env.app)
    .post('/api/v1/kategori-sampah')
    .set(sebagai())
    .send({ nama_kategori: 'Kertas', harga_per_kg: 1500, faktor_co2e_per_kg: 1.3 });
  idKertas = k.body.id_kategori;

  const n = await request(env.app)
    .post('/api/v1/nasabah')
    .set(sebagai())
    .send({ nama: 'Pak Joko' });
  idNasabah = n.body.id_nasabah;

  // 3 bulan historis untuk menguji forecasting & rasio akurasi AI
  await setor('11111111-1111-4111-8111-111111111101', '2026-07-10T08:00:00Z', [
    { id_kategori: env.idKategori, berat_kg: 10, sumber_klasifikasi: 'ai' },
    { id_kategori: idKertas, berat_kg: 5, sumber_klasifikasi: 'manual' },
  ]);
  await setor('11111111-1111-4111-8111-111111111102', '2026-08-10T08:00:00Z', [
    { id_kategori: env.idKategori, berat_kg: 12, sumber_klasifikasi: 'ai' },
    { id_kategori: idKertas, berat_kg: 6, sumber_klasifikasi: 'ai' },
  ]);
  await setor('11111111-1111-4111-8111-111111111103', '2026-09-10T08:00:00Z', [
    { id_kategori: env.idKategori, berat_kg: 15, sumber_klasifikasi: 'ai' },
  ]);
});

describe('Endpoint Analitik AI & Forecasting (/api/v1/laporan/*)', () => {
  it('GET /api/v1/laporan/forecasting menghitung proyeksi 3 bulan ke depan per kategori', async () => {
    const res = await request(env.app)
      .get('/api/v1/laporan/forecasting')
      .query({ bulan_kedepan: 3 })
      .set(sebagai());

    expect(res.status).toBe(200);
    expect(res.body.jumlah_bulan_kedepan).toBe(3);
    expect(res.body.per_kategori).toHaveLength(2);
    expect(res.body.ringkasan.total_prediksi_berat_kg).toBeGreaterThan(0);
    expect(res.body.ringkasan.total_estimasi_rupiah).toBeGreaterThan(0);
    expect(res.body.ringkasan.total_estimasi_co2e).toBeGreaterThan(0);
    expect(res.body.per_kategori[0].proyeksi).toHaveLength(3);
  });

  it('GET /api/v1/laporan/forecasting mendukung filter id_kategori & menolak bulan_kedepan tidak valid', async () => {
    const resFilter = await request(env.app)
      .get('/api/v1/laporan/forecasting')
      .query({ bulan_kedepan: 2, id_kategori: env.idKategori })
      .set(sebagai());

    expect(resFilter.status).toBe(200);
    expect(resFilter.body.per_kategori).toHaveLength(1);
    expect(resFilter.body.per_kategori[0].id_kategori).toBe(env.idKategori);
    expect(resFilter.body.per_kategori[0].proyeksi).toHaveLength(2);

    const resInvalid = await request(env.app)
      .get('/api/v1/laporan/forecasting')
      .query({ bulan_kedepan: 20 })
      .set(sebagai());

    expect(resInvalid.status).toBe(400);
  });

  it('GET /api/v1/laporan/akurasi-ai menghitung rasio penerimaan AI vs koreksi manual', async () => {
    const res = await request(env.app)
      .get('/api/v1/laporan/akurasi-ai')
      .set(sebagai());

    expect(res.status).toBe(200);
    // 5 total item: 4 ai, 1 manual => 80%
    expect(res.body.total_item).toBe(5);
    expect(res.body.diterima_ai).toBe(4);
    expect(res.body.dikoreksi_manual).toBe(1);
    expect(res.body.persentase_ai).toBe(80);
    expect(res.body.per_kategori).toHaveLength(2);
  });
});
