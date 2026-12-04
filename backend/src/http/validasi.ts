import { z } from 'zod';

export const uuid = z.string().uuid('Identifier harus berupa UUID yang sah.');

export const halaman = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(25),
});

export const buatNasabah = z.object({
  id_nasabah: uuid.optional(),
  nama: z.string().trim().min(1, 'Nama nasabah wajib diisi.').max(120),
  nomor_hp: z.string().trim().max(20).nullish(),
  alamat: z.string().trim().max(255).nullish(),
});

export const ubahNasabah = z
  .object({
    nama: z.string().trim().min(1).max(120).optional(),
    nomor_hp: z.string().trim().max(20).nullish(),
    alamat: z.string().trim().max(255).nullish(),
  })
  .refine((nilai) => Object.keys(nilai).length > 0, {
    message: 'Tidak ada isian yang diubah.',
  });

export const buatKategori = z.object({
  id_kategori: uuid.optional(),
  nama_kategori: z.string().trim().min(1, 'Nama kategori wajib diisi.').max(80),
  harga_per_kg: z.number().int().min(0, 'Harga per kg tidak boleh negatif.'),
  faktor_co2e_per_kg: z.number().min(0, 'Faktor CO2e tidak boleh negatif.'),
  aktif: z.boolean().optional(),
});

export const ubahKategori = z
  .object({
    nama_kategori: z.string().trim().min(1).max(80).optional(),
    harga_per_kg: z.number().int().min(0).optional(),
    faktor_co2e_per_kg: z.number().min(0).optional(),
    aktif: z.boolean().optional(),
  })
  .refine((nilai) => Object.keys(nilai).length > 0, {
    message: 'Tidak ada isian yang diubah.',
  });

const waktuIso = z
  .string()
  .datetime({ offset: false, message: 'Tanggal harus ISO-8601 UTC berakhiran Z.' });

const BATAS_MAJU_JAM = 24;

const tanggalTransaksi = waktuIso.refine(
  (nilai) => new Date(nilai).getTime() <= Date.now() + BATAS_MAJU_JAM * 3600 * 1000,
  { message: `Tanggal tidak boleh lebih dari ${BATAS_MAJU_JAM} jam di masa depan.` },
);

export const detailSetoran = z.object({
  id_detail: uuid.optional(),
  id_kategori: uuid,
  berat_kg: z.number().positive('Berat harus lebih dari nol.').max(10_000),
  url_foto_sampah: z.string().max(500).nullish(),
  sumber_klasifikasi: z.enum(['ai', 'manual']).optional(),
});

export const buatTransaksi = z.object({
  id_transaksi: uuid,
  id_nasabah: uuid,
  tanggal: tanggalTransaksi,
  detail: z.array(detailSetoran).min(1, 'Transaksi harus memiliki setidaknya satu rincian.'),
});

export const buatPenarikan = z.object({
  id_penarikan: uuid,
  id_nasabah: uuid,
  tanggal: tanggalTransaksi,
  jumlah_tarik: z
    .number()
    .int('Jumlah tarik harus bilangan bulat rupiah.')
    .positive('Jumlah tarik harus lebih dari nol.'),
});

export const BATAS_ANTREAN = 100;

export const antreanSinkronisasi = z.object({
  antrean: z
    .array(
      z.object({
        id: uuid,
        jenis: z.enum(['nasabah', 'setoran', 'penarikan']),
        data: z.record(z.unknown()),
      }),
    )
    .min(1, 'Antrean tidak boleh kosong.')
    .max(BATAS_ANTREAN, `Antrean paling banyak ${BATAS_ANTREAN} item sekali kirim.`),
});

export const nasabahAntrean = buatNasabah.extend({ id_nasabah: uuid });

export const saringWaktu = z.object({
  dari: waktuIso.optional(),
  sampai: waktuIso.optional(),
});

export const masuk = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

export const buatOperator = z.object({
  nama: z.string().trim().min(1, 'Nama wajib diisi.').max(120),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter.')
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128),
  peran: z.enum(['operator', 'pengurus']),
});

export const saringLaporan = z.object({
  bulan: z
    .string({ required_error: 'Bulan wajib diisi dalam bentuk YYYY-MM.' })
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Bulan harus berbentuk YYYY-MM.'),
  format: z.enum(['json', 'csv', 'pdf']).default('json'),
});

export const saringFormatPdf = z.object({
  format: z.enum(['json', 'pdf']).default('json'),
});

export const saringForecasting = z.object({
  bulan_kedepan: z.coerce.number().int().min(1).max(12).default(3),
  id_kategori: uuid.optional(),
});
