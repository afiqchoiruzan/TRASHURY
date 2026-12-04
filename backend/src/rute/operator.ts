import { Router } from 'express';
import bcrypt from 'bcryptjs';
import type { Basis } from '../db/koneksi.js';
import {
  ambilOperatorBerdasarUsername,
  buatOperator as simpanOperator,
  daftarOperator,
} from '../db/operator.js';
import { galat } from '../galat.js';
import { kirimObjek } from '../http/balasan.js';
import { buatOperator } from '../http/validasi.js';
import { butuhPeran } from '../middleware/autentikasi.js';

export function ruteOperator(basis: Basis): Router {
  const router = Router();

  router.use(butuhPeran('pengurus'));

  router.get('/', async (_req, res, next) => {
    try {
      const baris = await daftarOperator(basis);
      res.status(200).json({ data: baris, meta: { total: baris.length } });
    } catch (kesalahan) {
      next(kesalahan);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const isi = buatOperator.parse(req.body);
      const kembar = await ambilOperatorBerdasarUsername(basis, isi.username);
      if (kembar) throw galat.usernameSudahAda(isi.username);

      const passwordHash = await bcrypt.hash(isi.password, 10);
      const baris = await simpanOperator(basis, {
        nama: isi.nama,
        username: isi.username,
        passwordHash,
        peran: isi.peran,
      });
      kirimObjek(res, baris, 201);
    } catch (kesalahan) {
      next(kesalahan);
    }
  });

  return router;
}
