import {
  ramalVolumeSetoran,
  type DataHistorisBulanan,
  type HasilForecastingKategori,
} from '@trashury/shared';
import type { Basis } from './koneksi.js';
import { ZONA_LAPORAN } from './laporan.js';

export interface RingkasanForecasting {
  jumlah_bulan_kedepan: number;
  ringkasan: {
    total_prediksi_berat_kg: number;
    total_estimasi_rupiah: number;
    total_estimasi_co2e: number;
  };
  per_kategori: (HasilForecastingKategori & { id_kategori: string })[];
}

export interface AkurasiAiKategori {
  id_kategori: string;
  nama_kategori: string;
  total_item: number;
  diterima_ai: number;
  dikoreksi_manual: number;
  persentase_ai: number;
}

export interface RingkasanAkurasiAi {
  total_item: number;
  diterima_ai: number;
  dikoreksi_manual: number;
  persentase_ai: number;
  per_kategori: AkurasiAiKategori[];
}

interface BarisHistorisKategori {
  id_kategori: string;
  nama_kategori: string;
  harga_per_kg: number;
  faktor_co2e_per_kg: number;
  bulan: string;
  total_berat_kg: number;
}

export async function hitungForecastingSetoran(
  basis: Basis,
  opsi: { jumlahBulanKedepan: number; idKategori?: string },
): Promise<RingkasanForecasting> {
  const hasil = await basis.kueri<BarisHistorisKategori>(
    `SELECT k.id_kategori,
            k.nama_kategori,
            k.harga_per_kg::int AS harga_per_kg,
            k.faktor_co2e_per_kg::float8 AS faktor_co2e_per_kg,
            to_char(t.tanggal AT TIME ZONE '${ZONA_LAPORAN}', 'YYYY-MM') AS bulan,
            round(sum(d.berat_kg), 2)::float8 AS total_berat_kg
       FROM detail_transaksi d
       JOIN transaksi t ON t.id_transaksi = d.id_transaksi
       JOIN kategori_sampah k ON k.id_kategori = d.id_kategori
      WHERE ($1::uuid IS NULL OR k.id_kategori = $1)
      GROUP BY k.id_kategori, k.nama_kategori, k.harga_per_kg, k.faktor_co2e_per_kg, bulan
      ORDER BY k.nama_kategori, bulan`,
    [opsi.idKategori ?? null],
  );

  const grup = new Map<
    string,
    {
      id_kategori: string;
      nama_kategori: string;
      harga_per_kg: number;
      faktor_co2e_per_kg: number;
      historis: DataHistorisBulanan[];
    }
  >();

  for (const row of hasil.rows) {
    let entri = grup.get(row.id_kategori);
    if (!entri) {
      entri = {
        id_kategori: row.id_kategori,
        nama_kategori: row.nama_kategori,
        harga_per_kg: row.harga_per_kg,
        faktor_co2e_per_kg: row.faktor_co2e_per_kg,
        historis: [],
      };
      grup.set(row.id_kategori, entri);
    }
    entri.historis.push({ bulan: row.bulan, total_berat_kg: row.total_berat_kg });
  }

  const perKategori: (HasilForecastingKategori & { id_kategori: string })[] = [];
  let totalBerat = 0;
  let totalRupiah = 0;
  let totalCo2e = 0;

  for (const entri of grup.values()) {
    const ramalan = ramalVolumeSetoran(entri.historis, {
      namaKategori: entri.nama_kategori,
      hargaPerKg: entri.harga_per_kg,
      faktorCo2ePerKg: entri.faktor_co2e_per_kg,
      jumlahBulanKedepan: opsi.jumlahBulanKedepan,
    });
    perKategori.push({ id_kategori: entri.id_kategori, ...ramalan });
    totalBerat += ramalan.total_prediksi_berat_kg;
    totalRupiah += ramalan.total_estimasi_rupiah;
    totalCo2e += ramalan.total_estimasi_co2e;
  }

  return {
    jumlah_bulan_kedepan: opsi.jumlahBulanKedepan,
    ringkasan: {
      total_prediksi_berat_kg: Math.round(totalBerat * 100) / 100,
      total_estimasi_rupiah: Math.round(totalRupiah),
      total_estimasi_co2e: Math.round(totalCo2e * 10000) / 10000,
    },
    per_kategori: perKategori,
  };
}

export async function hitungAkurasiAi(basis: Basis): Promise<RingkasanAkurasiAi> {
  const hasil = await basis.kueri<{
    id_kategori: string;
    nama_kategori: string;
    total_item: number;
    diterima_ai: number;
    dikoreksi_manual: number;
  }>(
    `SELECT k.id_kategori,
            k.nama_kategori,
            count(*)::int AS total_item,
            count(*) FILTER (WHERE d.sumber_klasifikasi = 'ai')::int AS diterima_ai,
            count(*) FILTER (WHERE d.sumber_klasifikasi = 'manual')::int AS dikoreksi_manual
       FROM detail_transaksi d
       JOIN kategori_sampah k ON k.id_kategori = d.id_kategori
      GROUP BY k.id_kategori, k.nama_kategori
      ORDER BY k.nama_kategori`,
  );

  let totalItem = 0;
  let diterimaAi = 0;
  let dikoreksiManual = 0;

  const perKategori: AkurasiAiKategori[] = hasil.rows.map((r) => {
    totalItem += r.total_item;
    diterimaAi += r.diterima_ai;
    dikoreksiManual += r.dikoreksi_manual;
    const persen = r.total_item > 0 ? Math.round((r.diterima_ai / r.total_item) * 10000) / 100 : 0;
    return {
      ...r,
      persentase_ai: persen,
    };
  });

  return {
    total_item: totalItem,
    diterima_ai: diterimaAi,
    dikoreksi_manual: dikoreksiManual,
    persentase_ai: totalItem > 0 ? Math.round((diterimaAi / totalItem) * 10000) / 100 : 0,
    per_kategori: perKategori,
  };
}
