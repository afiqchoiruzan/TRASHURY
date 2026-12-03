import { Router } from 'express';
import { ZodError } from 'zod';
import type { HasilKirimItem, ItemKirim } from '@trashury/shared';
import type { Basis } from '../db/koneksi.js';
import { simpanNasabah } from '../db/nasabah.js';
import { simpanPenarikan } from '../db/penarikan.js';
import { simpanTransaksi } from '../db/transaksi.js';
import { GalatAplikasi, galat } from '../galat.js';
import { kirimObjek } from '../http/balasan.js';
import {
  antreanSinkronisasi,
  buatPenarikan,
  buatTransaksi,
  nasabahAntrean,
} from '../http/validasi.js';
import { isiGalat } from '../middleware/penanganGalat.js';

async function simpanItem(
  basis: Basis,
  item: ItemKirim,
  idOperator: string,
): Promise<{ baru: boolean; data: unknown }> {
  const cocokkan = (id: string) => {
    if (id.toLowerCase() !== item.id.toLowerCase()) throw galat.idTidakCocok();
  };

  if (item.jenis === 'nasabah') {
    const isi = nasabahAntrean.parse(item.data);
    cocokkan(isi.id_nasabah);
    const { baris, baru } = await simpanNasabah(basis, isi);
    return { baru, data: baris };
  }

  if (item.jenis === 'setoran') {
    const isi = buatTransaksi.parse(item.data);
    cocokkan(isi.id_transaksi);
    const hasil = await simpanTransaksi(basis, { ...isi, id_operator: idOperator });
    if (hasil.keadaan === 'nasabah_tidak_ada') throw galat.nasabahTidakDitemukan();
    if (hasil.keadaan === 'kategori_tidak_aktif') throw galat.kategoriTidakAktif(hasil.idKategori);
    return { baru: hasil.keadaan === 'dibuat', data: hasil.transaksi };
  }

  const isi = buatPenarikan.parse(item.data);
  cocokkan(isi.id_penarikan);
  const hasil = await simpanPenarikan(basis, { ...isi, id_operator: idOperator });
  if (hasil.keadaan === 'nasabah_tidak_ada') throw galat.nasabahTidakDitemukan();
  if (hasil.keadaan === 'saldo_kurang') {
    throw galat.saldoTidakCukup(hasil.saldoTersedia, isi.jumlah_tarik);
  }
  return { baru: hasil.keadaan === 'dibuat', data: hasil.penarikan };
}

// SQLSTATE kelas 22 dan 23: datanya yang salah, jadi mengirim ulang tidak akan menolong.
function galatData(kesalahan: unknown): boolean {
  const kode = (kesalahan as { code?: unknown } | null)?.code;
  return typeof kode === 'string' && /^2[23][0-9A-Z]{3}$/.test(kode);
}

export function ruteSinkronisasi(basis: Basis): Router {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const { antrean } = antreanSinkronisasi.parse(req.body);
      const hasil: HasilKirimItem[] = [];
      let berhenti = false;

      for (const item of antrean) {
        const { id, jenis } = item;
        // Item sesudahnya bisa bergantung pada item yang gagal, misalnya setoran nasabah baru.
        if (berhenti) {
          hasil.push({ id, jenis, status: 'ditunda' });
          continue;
        }
        try {
          const { baru, data } = await simpanItem(basis, item, req.operator!.id_operator);
          hasil.push({ id, jenis, status: baru ? 'diterima' : 'sudah_ada', data });
        } catch (kesalahan) {
          if (kesalahan instanceof GalatAplikasi || kesalahan instanceof ZodError) {
            hasil.push({ id, jenis, status: 'ditolak', error: isiGalat(kesalahan) });
          } else if (galatData(kesalahan)) {
            console.error('[sinkronisasi-ditolak-basis-data]', { id, jenis, kesalahan });
            hasil.push({ id, jenis, status: 'ditolak', error: isiGalat(galat.dataBentrok()) });
          } else {
            console.error('[sinkronisasi-gagal]', { id, jenis, kesalahan });
            hasil.push({ id, jenis, status: 'gagal' });
            berhenti = true;
          }
        }
      }

      kirimObjek(res, { hasil });
    } catch (kesalahan) {
      next(kesalahan);
    }
  });

  return router;
}
