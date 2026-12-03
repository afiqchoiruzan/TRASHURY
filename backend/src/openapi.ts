import { zodToJsonSchema } from 'zod-to-json-schema';
import type { ZodTypeAny } from 'zod';
import {
  antreanSinkronisasi,
  buatKategori,
  buatNasabah,
  buatPenarikan,
  buatTransaksi,
  masuk,
  ubahKategori,
  ubahNasabah,
} from './http/validasi.js';

function badan(skema: ZodTypeAny) {
  return {
    required: true,
    content: {
      'application/json': { schema: zodToJsonSchema(skema, { target: 'openApi3' }) },
    },
  };
}

const galatResponse = {
  description: 'Galat',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              field: { type: 'string' },
            },
            required: ['code', 'message'],
          },
        },
      },
    },
  },
};

const bearer = [{ bearerAuth: [] }];

export const dokumenOpenApi = {
  openapi: '3.0.3',
  info: {
    title: 'TRASHURY API',
    version: '0.1.0',
    description:
      'Endpoint master data dan transaksi bank sampah. Acuan lengkap ada di docs/design/kontrak-api.md.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths: {
    '/auth/login': {
      post: {
        summary: 'Masuk sebagai operator',
        requestBody: badan(masuk),
        responses: { 200: { description: 'Token diterbitkan' }, 401: galatResponse },
      },
    },
    '/nasabah': {
      get: {
        summary: 'Daftar nasabah',
        security: bearer,
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
          {
            name: 'per_page',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
          },
        ],
        responses: { 200: { description: 'Daftar nasabah beserta metadata halaman' } },
      },
      post: {
        summary: 'Tambah nasabah',
        security: bearer,
        requestBody: badan(buatNasabah),
        responses: {
          201: { description: 'Nasabah baru dibuat' },
          200: { description: 'Nasabah dengan identifier itu sudah ada' },
          400: galatResponse,
        },
      },
    },
    '/nasabah/{id}': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
      ],
      get: {
        summary: 'Detail nasabah',
        security: bearer,
        responses: { 200: { description: 'Detail nasabah' }, 404: galatResponse },
      },
      patch: {
        summary: 'Ubah nasabah',
        security: bearer,
        requestBody: badan(ubahNasabah),
        responses: { 200: { description: 'Nasabah diperbarui' }, 404: galatResponse },
      },
      delete: {
        summary: 'Hapus nasabah, hanya peran pengurus',
        security: bearer,
        responses: {
          204: { description: 'Nasabah dihapus' },
          403: galatResponse,
          409: galatResponse,
        },
      },
    },
    '/kategori-sampah': {
      get: {
        summary: 'Daftar kategori sampah',
        security: bearer,
        parameters: [
          { name: 'aktif', in: 'query', schema: { type: 'string', enum: ['semua'] } },
        ],
        responses: { 200: { description: 'Daftar kategori' } },
      },
      post: {
        summary: 'Tambah kategori sampah',
        security: bearer,
        requestBody: badan(buatKategori),
        responses: {
          201: { description: 'Kategori baru dibuat' },
          409: galatResponse,
        },
      },
    },
    '/kategori-sampah/{id}': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
      ],
      patch: {
        summary: 'Ubah kategori sampah, termasuk menonaktifkan',
        security: bearer,
        requestBody: badan(ubahKategori),
        responses: { 200: { description: 'Kategori diperbarui' }, 404: galatResponse },
      },
    },
    '/nasabah/{id}/saldo': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
      ],
      get: {
        summary: 'Saldo dan total CO2e nasabah',
        security: bearer,
        responses: { 200: { description: 'Ringkasan saldo' }, 404: galatResponse },
      },
    },
    '/nasabah/{id}/buku-tabungan': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        { name: 'dari', in: 'query', schema: { type: 'string', format: 'date-time' } },
        { name: 'sampai', in: 'query', schema: { type: 'string', format: 'date-time' } },
      ],
      get: {
        summary: 'Riwayat setoran dan penarikan dalam satu urutan waktu',
        security: bearer,
        responses: { 200: { description: 'Buku tabungan' }, 404: galatResponse },
      },
    },
    '/transaksi': {
      get: {
        summary: 'Daftar transaksi setoran',
        security: bearer,
        parameters: [
          { name: 'id_nasabah', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'dari', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'sampai', in: 'query', schema: { type: 'string', format: 'date-time' } },
        ],
        responses: { 200: { description: 'Daftar transaksi beserta rinciannya' } },
      },
      post: {
        summary: 'Catat transaksi setoran, seluruh nilai uang dihitung server',
        security: bearer,
        requestBody: badan(buatTransaksi),
        responses: {
          201: { description: 'Transaksi tercatat' },
          200: { description: 'Transaksi dengan identifier itu sudah tercatat' },
          404: galatResponse,
          422: galatResponse,
        },
      },
    },
    '/transaksi/{id}': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
      ],
      get: {
        summary: 'Detail transaksi beserta rinciannya',
        security: bearer,
        responses: { 200: { description: 'Detail transaksi' }, 404: galatResponse },
      },
    },
    '/transaksi/{id}/bukti-pdf': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
      ],
      get: {
        summary: 'Unduh struk bukti setoran transaksi dalam format PDF',
        security: bearer,
        responses: {
          200: { description: 'Berkas PDF bukti setoran', content: { 'application/pdf': {} } },
          404: galatResponse,
        },
      },
    },
    '/penarikan': {
      post: {
        summary: 'Proses penarikan saldo, ditolak bila melebihi saldo',
        security: bearer,
        requestBody: badan(buatPenarikan),
        responses: {
          201: { description: 'Penarikan tercatat' },
          200: { description: 'Penarikan dengan identifier itu sudah tercatat' },
          404: galatResponse,
          422: galatResponse,
        },
      },
    },
    '/sinkronisasi': {
      post: {
        summary: 'Kirim antrean transaksi luring, setiap item dibalas sendiri-sendiri',
        security: bearer,
        requestBody: badan(antreanSinkronisasi),
        responses: {
          200: { description: 'Hasil per item sesuai urutan kiriman' },
          400: galatResponse,
          401: galatResponse,
          413: galatResponse,
        },
      },
    },
    '/laporan/bulanan': {
      get: {
        summary: 'Rekap bulanan untuk DLH, batas bulan dihitung dalam WIB',
        security: bearer,
        parameters: [
          {
            name: 'bulan',
            in: 'query',
            required: true,
            schema: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$', example: '2026-09' },
          },
          {
            name: 'format',
            in: 'query',
            schema: { type: 'string', enum: ['json', 'csv', 'pdf'], default: 'json' },
          },
        ],
        responses: {
          200: {
            description: 'Rekap bulanan dalam format yang diminta',
            content: {
              'application/json': {},
              'text/csv': {},
              'application/pdf': {},
            },
          },
          400: galatResponse,
        },
      },
    },
    '/laporan/forecasting': {
      get: {
        summary: 'Proyeksi volume setoran, estimasi dana kas, dan target reduksi CO2e',
        security: bearer,
        parameters: [
          {
            name: 'bulan_kedepan',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 12, default: 3 },
          },
          {
            name: 'id_kategori',
            in: 'query',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: { description: 'Hasil peramalan per kategori dan ringkasan total' },
          400: galatResponse,
        },
      },
    },
    '/laporan/akurasi-ai': {
      get: {
        summary: 'Rekap rasio penerimaan klasifikasi AI vs koreksi manual di lapangan',
        security: bearer,
        responses: {
          200: { description: 'Ringkasan persentase penerimaan AI total dan per kategori' },
        },
      },
    },
  },
} as const;
