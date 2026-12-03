import { Router } from 'express';
import { hitungAkurasiAi, hitungForecastingSetoran } from '../db/analitik.js';
import type { Basis } from '../db/koneksi.js';
import { rekapBulanan } from '../db/laporan.js';
import { kirimObjek } from '../http/balasan.js';
import { saringForecasting, saringLaporan } from '../http/validasi.js';
import { rekapKeCsv } from '../laporan/csv.js';
import { rekapKePdf } from '../laporan/pdf.js';

export function ruteLaporan(basis: Basis): Router {
  const router = Router();

  router.get('/bulanan', async (req, res, next) => {
    try {
      const { bulan, format } = saringLaporan.parse(req.query);
      const rekap = await rekapBulanan(basis, bulan);
      const berkas = `rekap-bulanan-${bulan}`;

      if (format === 'csv') {
        res
          .status(200)
          .type('text/csv; charset=utf-8')
          .attachment(`${berkas}.csv`)
          .send(rekapKeCsv(rekap));
        return;
      }
      if (format === 'pdf') {
        res
          .status(200)
          .type('application/pdf')
          .attachment(`${berkas}.pdf`)
          .send(await rekapKePdf(rekap));
        return;
      }
      kirimObjek(res, rekap);
    } catch (kesalahan) {
      next(kesalahan);
    }
  });

  router.get('/forecasting', async (req, res, next) => {
    try {
      const { bulan_kedepan, id_kategori } = saringForecasting.parse(req.query);
      const hasil = await hitungForecastingSetoran(basis, {
        jumlahBulanKedepan: bulan_kedepan,
        idKategori: id_kategori,
      });
      kirimObjek(res, hasil);
    } catch (kesalahan) {
      next(kesalahan);
    }
  });

  router.get('/akurasi-ai', async (_req, res, next) => {
    try {
      const hasil = await hitungAkurasiAi(basis);
      kirimObjek(res, hasil);
    } catch (kesalahan) {
      next(kesalahan);
    }
  });

  return router;
}
