import type { GalatSinkronisasi } from './sinkronisasi.js';
import type { KategoriSampah, Nasabah, Peran } from './tipe.js';

export interface Sesi {
  token: string;
  expires_at: string;
  operator: { id_operator: string; nama: string; peran: Peran };
}

export interface AkunOperator {
  id_operator: string;
  nama: string;
  username: string;
  peran: Peran;
  created_at: string;
}

export interface Halaman<T> {
  data: T[];
  meta: { page: number; per_page: number; total: number };
}

export interface SaldoNasabah {
  id_nasabah: string;
  nama: string;
  total_saldo: number;
  total_co2e: number;
  diperbarui_pada: string;
}

export interface BarisBukuTabungan {
  tanggal: string;
  jenis: 'setoran' | 'penarikan';
  nominal: number;
  co2e: number;
  id_acuan: string;
}

export interface RekapBulananApi {
  bulan: string;
  zona_waktu: string;
  dari: string;
  sampai: string;
  ringkasan: {
    jumlah_setoran: number;
    jumlah_nasabah_menyetor: number;
    total_berat_kg: number;
    total_nilai_rupiah: number;
    total_co2e_kg: number;
    jumlah_penarikan: number;
    total_penarikan_rupiah: number;
  };
  per_kategori: {
    nama_kategori: string;
    jumlah_setoran: number;
    total_berat_kg: number;
    total_nilai_rupiah: number;
    total_co2e_kg: number;
  }[];
  dibuat_pada: string;
}

type Kueri = Record<string, string | number | undefined>;

/** `status` bernilai 0 bila server tidak dapat dihubungi. */
export class GalatApi extends Error {
  readonly status: number;
  readonly galat: GalatSinkronisasi;

  constructor(status: number, galat: GalatSinkronisasi) {
    super(galat.message);
    this.status = status;
    this.galat = galat;
  }
}

export class KlienApi {
  private readonly opsi: {
    alamatApi: string;
    token: () => string | null;
    ambil?: typeof fetch;
  };

  /** `alamatApi` contohnya `https://contoh.id/api/v1`. */
  constructor(opsi: { alamatApi: string; token: () => string | null; ambil?: typeof fetch }) {
    this.opsi = opsi;
  }

  masuk(username: string, password: string): Promise<Sesi> {
    return this.json('POST', '/auth/login', { username, password });
  }

  daftarNasabah(kueri: { q?: string; page?: number; per_page?: number } = {}) {
    return this.json<Halaman<Nasabah>>('GET', `/nasabah${susunKueri(kueri)}`);
  }

  /** Seluruh nasabah, untuk disimpan sebagai bekal saat luring. */
  async semuaNasabah(): Promise<Nasabah[]> {
    const semua: Nasabah[] = [];
    for (let page = 1; ; page += 1) {
      const { data, meta } = await this.daftarNasabah({ page, per_page: 100 });
      semua.push(...data);
      if (data.length === 0 || page * meta.per_page >= meta.total) return semua;
    }
  }

  ubahNasabah(id: string, data: Partial<Pick<Nasabah, 'nama' | 'nomor_hp' | 'alamat'>>) {
    return this.json<Nasabah>('PATCH', `/nasabah/${id}`, data);
  }

  async hapusNasabah(id: string): Promise<void> {
    await this.panggil('DELETE', `/nasabah/${id}`);
  }

  async daftarOperator(): Promise<AkunOperator[]> {
    return (await this.json<{ data: AkunOperator[] }>('GET', '/operator')).data;
  }

  buatOperator(data: { nama: string; username: string; password: string; peran: Peran }) {
    return this.json<AkunOperator>('POST', '/operator', data);
  }

  async daftarKategori(termasukNonaktif = false): Promise<KategoriSampah[]> {
    const jalur = `/kategori-sampah${termasukNonaktif ? '?aktif=semua' : ''}`;
    return (await this.json<{ data: KategoriSampah[] }>('GET', jalur)).data;
  }

  buatKategori(data: Omit<KategoriSampah, 'id_kategori' | 'aktif'>) {
    return this.json<KategoriSampah>('POST', '/kategori-sampah', data);
  }

  ubahKategori(id: string, data: Partial<Omit<KategoriSampah, 'id_kategori'>>) {
    return this.json<KategoriSampah>('PATCH', `/kategori-sampah/${id}`, data);
  }

  saldo(idNasabah: string) {
    return this.json<SaldoNasabah>('GET', `/nasabah/${idNasabah}/saldo`);
  }

  bukuTabungan(
    idNasabah: string,
    kueri: { dari?: string; sampai?: string; page?: number; per_page?: number } = {},
  ) {
    return this.json<Halaman<BarisBukuTabungan>>(
      'GET',
      `/nasabah/${idNasabah}/buku-tabungan${susunKueri(kueri)}`,
    );
  }

  rekapBulanan(bulan: string) {
    return this.json<RekapBulananApi>('GET', `/laporan/bulanan${susunKueri({ bulan })}`);
  }

  unduhRekap(bulan: string, format: 'csv' | 'pdf'): Promise<Blob> {
    return this.berkas(`/laporan/bulanan${susunKueri({ bulan, format })}`);
  }

  unduhBukuTabungan(idNasabah: string): Promise<Blob> {
    return this.berkas(`/nasabah/${idNasabah}/buku-tabungan?format=pdf`);
  }

  unduhBuktiSetoran(idTransaksi: string): Promise<Blob> {
    return this.berkas(`/transaksi/${idTransaksi}/bukti-pdf`);
  }

  private async json<T>(metode: string, jalur: string, badan?: unknown): Promise<T> {
    return (await (await this.panggil(metode, jalur, badan)).json()) as T;
  }

  private async berkas(jalur: string): Promise<Blob> {
    return (await this.panggil('GET', jalur)).blob();
  }

  private async panggil(metode: string, jalur: string, badan?: unknown): Promise<Response> {
    const ambil = this.opsi.ambil ?? fetch;
    const token = this.opsi.token();
    let balasan: Response;
    try {
      balasan = await ambil(`${this.opsi.alamatApi}${jalur}`, {
        method: metode,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(badan === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(badan === undefined ? {} : { body: JSON.stringify(badan) }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new GalatApi(0, { code: 'LURING', message: 'Server tidak dapat dihubungi.' });
    }
    if (balasan.ok) return balasan;

    const isi = (await balasan.json().catch(() => null)) as { error?: GalatSinkronisasi } | null;
    throw new GalatApi(
      balasan.status,
      isi?.error ?? { code: 'GALAT_SERVER', message: 'Terjadi kesalahan pada server.' },
    );
  }
}

function susunKueri(kueri: Kueri): string {
  const isi = Object.entries(kueri).filter(([, nilai]) => nilai !== undefined);
  if (isi.length === 0) return '';
  return `?${new URLSearchParams(isi.map(([k, v]) => [k, String(v)]))}`;
}
