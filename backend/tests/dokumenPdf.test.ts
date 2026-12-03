import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { siapkanLingkungan, type Lingkungan } from './bantuan.js';

let env: Lingkungan;
let idNasabah: string;
const idTransaksi = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const sebagai = () => ({ Authorization: `Bearer ${env.tokenOperator}` });

function biner(res: request.Response, selesai: (galat: Error | null, isi: Buffer) => void) {
  const potongan: Buffer[] = [];
  res.on('data', (b: Buffer) => potongan.push(b));
  res.on('end', () => selesai(null, Buffer.concat(potongan)));
}

beforeEach(async () => {
  env = await siapkanLingkungan();
  const buat = await request(env.app)
    .post('/api/v1/nasabah')
    .set(sebagai())
    .send({ nama: 'Ibu Siti Rahayu' });
  idNasabah = buat.body.id_nasabah;

  const setor = await request(env.app)
    .post('/api/v1/transaksi')
    .set(sebagai())
    .send({
      id_transaksi: idTransaksi,
      id_nasabah: idNasabah,
      tanggal: '2026-09-10T08:00:00Z',
      detail: [
        { id_kategori: env.idKategori, berat_kg: 3.5, sumber_klasifikasi: 'ai' },
      ],
    });
  expect(setor.status).toBe(201);

  const tarik = await request(env.app)
    .post('/api/v1/penarikan')
    .set(sebagai())
    .send({
      id_penarikan: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      id_nasabah: idNasabah,
      tanggal: '2026-09-12T09:00:00Z',
      jumlah_tarik: 2000,
    });
  expect(tarik.status).toBe(201);
});

describe('Ekspor Dokumen PDF (Buku Tabungan & Bukti Setoran)', () => {
  it('mengekspor buku tabungan nasabah dalam format PDF valid', async () => {
    const res = await request(env.app)
      .get(`/api/v1/nasabah/${idNasabah}/buku-tabungan`)
      .query({ format: 'pdf' })
      .set(sebagai())
      .buffer(true)
      .parse(biner);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.headers['content-disposition']).toMatch(/buku-tabungan-/);
    const buf = res.body as Buffer;
    expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(500);
  });

  it('menolak format tidak dikenal pada buku tabungan', async () => {
    const res = await request(env.app)
      .get(`/api/v1/nasabah/${idNasabah}/buku-tabungan`)
      .query({ format: 'xlsx' })
      .set(sebagai());

    expect(res.status).toBe(400);
  });

  it('mengekspor struk bukti setoran transaksi dalam format PDF valid', async () => {
    const res = await request(env.app)
      .get(`/api/v1/transaksi/${idTransaksi}/bukti-pdf`)
      .set(sebagai())
      .buffer(true)
      .parse(biner);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.headers['content-disposition']).toMatch(/bukti-setoran-/);
    const buf = res.body as Buffer;
    expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(500);
  });

  it('mengembalikan 404 untuk bukti setoran transaksi yang tidak ada', async () => {
    const res = await request(env.app)
      .get('/api/v1/transaksi/99999999-9999-4999-8999-999999999999/bukti-pdf')
      .set(sebagai());

    expect(res.status).toBe(404);
  });
});
