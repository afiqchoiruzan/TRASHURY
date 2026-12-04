import express, { type Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import type { Basis } from './db/koneksi.js';
import { penanganGalat, rutaTidakDitemukan } from './middleware/penanganGalat.js';
import { izinkanAsal } from './middleware/asal.js';
import { butuhToken } from './middleware/autentikasi.js';
import { ruteAuth } from './rute/auth.js';
import { ruteKategori } from './rute/kategori.js';
import { ruteLaporan } from './rute/laporan.js';
import { ruteNasabah } from './rute/nasabah.js';
import { ruteOperator } from './rute/operator.js';
import { rutePenarikan } from './rute/penarikan.js';
import { ruteSinkronisasi } from './rute/sinkronisasi.js';
import { ruteTransaksi } from './rute/transaksi.js';
import { dokumenOpenApi } from './openapi.js';

export interface OpsiAplikasi {
  basis: Basis;
  jwtSecret: string;
  jwtTtlJam: number;
  asalDiizinkan?: string[];
}

export function buatAplikasi({
  basis,
  jwtSecret,
  jwtTtlJam,
  asalDiizinkan = [],
}: OpsiAplikasi): Express {
  const app = express();
  app.use(izinkanAsal(asalDiizinkan));
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/health/siap', async (_req, res) => {
    try {
      await basis.kueri('SELECT 1');
      res.status(200).json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'basis_data_tidak_terjangkau' });
    }
  });

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(dokumenOpenApi));

  const api = express.Router();
  api.use('/auth', ruteAuth(basis, jwtSecret, jwtTtlJam));
  api.use(butuhToken(jwtSecret));
  api.use('/nasabah', ruteNasabah(basis));
  api.use('/operator', ruteOperator(basis));
  api.use('/kategori-sampah', ruteKategori(basis));
  api.use('/transaksi', ruteTransaksi(basis));
  api.use('/penarikan', rutePenarikan(basis));
  api.use('/sinkronisasi', ruteSinkronisasi(basis));
  api.use('/laporan', ruteLaporan(basis));

  app.use('/api/v1', api);
  app.use(rutaTidakDitemukan);
  app.use(penanganGalat);

  return app;
}
