export type JenisAntrean = 'nasabah' | 'setoran' | 'penarikan';

export type StatusAntrean = 'pending' | 'synced' | 'conflict';

export interface GalatSinkronisasi {
  code: string;
  message: string;
  field?: string;
  [tambahan: string]: unknown;
}

export interface ItemKirim {
  id: string;
  jenis: JenisAntrean;
  data: Record<string, unknown>;
}

export interface HasilKirimItem {
  id: string;
  jenis: JenisAntrean;
  /** `gagal` dan `ditunda` boleh dikirim ulang, `ditolak` perlu diperiksa operator. */
  status: 'diterima' | 'sudah_ada' | 'ditolak' | 'gagal' | 'ditunda';
  data?: unknown;
  error?: GalatSinkronisasi;
}

export interface ItemAntreanBaru extends ItemKirim {
  id_nasabah: string;
  id_operator: string;
  status: StatusAntrean;
  percobaan: number;
  dibuat_pada: string;
  synced_at: string | null;
  galat: GalatSinkronisasi | null;
  /** Data versi server; angka uang di sini yang berlaku, bukan perkiraan klien. */
  hasil: unknown;
}

export interface ItemAntrean extends ItemAntreanBaru {
  urutan: number;
}

export type PerubahanAntrean = Partial<
  Pick<ItemAntrean, 'status' | 'percobaan' | 'synced_at' | 'galat' | 'hasil'>
>;

export interface PenyimpananAntrean {
  /** Item dengan `id` yang sudah ada tidak boleh ditimpa. */
  tambah(item: ItemAntreanBaru): Promise<void>;
  /** Diurutkan dari `urutan` terkecil. */
  menurutStatus(status: StatusAntrean): Promise<ItemAntrean[]>;
  perbarui(id: string, perubahan: PerubahanAntrean): Promise<void>;
  hapus(id: string): Promise<void>;
}

export type KeadaanSinkronisasi =
  | 'selesai'
  | 'menunggu_operator_lain'
  | 'luring'
  | 'perlu_masuk'
  | 'galat_server';

export interface RingkasanSinkronisasi {
  keadaan: KeadaanSinkronisasi;
  terkirim: number;
  ditolak: number;
  tersisa: number;
}

export interface OpsiSinkronisasi {
  penyimpanan: PenyimpananAntrean;
  /** Contoh: `https://contoh.id/api/v1` */
  alamatApi: string;
  /** Sesi yang sedang aktif, atau `null` bila operator belum masuk. */
  sesi: () => { token: string; id_operator: string } | null;
  ambil?: typeof fetch;
  ukuranKiriman?: number;
  batasWaktuMs?: number;
  saatBerubah?: () => void;
}

const KUNCI_ID = {
  nasabah: 'id_nasabah',
  setoran: 'id_transaksi',
  penarikan: 'id_penarikan',
} as const;

/**
 * Memilih item yang boleh dikirim operator aktif. Server mencatat pelaku dari token,
 * jadi setoran dan penarikan hanya dikirim oleh pencatatnya. Item nasabah yang sama
 * sesudah item yang tertahan ikut ditahan supaya urutan saldonya tetap benar.
 */
export function pilihSiapKirim(antrean: ItemAntrean[], idOperator: string): ItemAntrean[] {
  const tertahan = new Set<string>();
  return antrean.filter((item) => {
    const milikLain = item.jenis !== 'nasabah' && item.id_operator !== idOperator;
    if (milikLain || tertahan.has(item.id_nasabah)) {
      tertahan.add(item.id_nasabah);
      return false;
    }
    return true;
  });
}

export class Sinkronisasi {
  private readonly opsi: OpsiSinkronisasi;
  private berjalan: Promise<RingkasanSinkronisasi> | null = null;

  constructor(opsi: OpsiSinkronisasi) {
    this.opsi = opsi;
  }

  /** Menyimpan ke antrean lokal. Aman dipanggil saat luring. */
  async antrekan(
    jenis: JenisAntrean,
    data: Record<string, unknown>,
    idOperator: string,
  ): Promise<void> {
    const id = data[KUNCI_ID[jenis]];
    const idNasabah = data.id_nasabah;
    if (typeof id !== 'string' || typeof idNasabah !== 'string') {
      throw new Error(`Data ${jenis} wajib memuat ${KUNCI_ID[jenis]} dan id_nasabah.`);
    }
    await this.opsi.penyimpanan.tambah({
      id,
      jenis,
      data,
      id_nasabah: idNasabah,
      id_operator: idOperator,
      status: 'pending',
      percobaan: 0,
      dibuat_pada: new Date().toISOString(),
      synced_at: null,
      galat: null,
      hasil: null,
    });
    this.opsi.saatBerubah?.();
  }

  /** Mengembalikan item yang ditolak ke antrean, misalnya sesudah saldonya cukup. */
  async cobaLagi(id: string): Promise<void> {
    await this.opsi.penyimpanan.perbarui(id, { status: 'pending', galat: null });
    this.opsi.saatBerubah?.();
  }

  /** Mengirim seluruh antrean. Panggilan yang bersamaan berbagi satu proses. */
  jalankan(): Promise<RingkasanSinkronisasi> {
    this.berjalan ??= this.kirimSemua().finally(() => {
      this.berjalan = null;
    });
    return this.berjalan;
  }

  /**
   * Menyinkronkan saat koneksi pulih dan secara berkala. Jeda berlipat dua selama
   * gagal. Mengembalikan fungsi untuk menghentikannya.
   */
  mulaiOtomatis(
    opsi: { target?: EventTarget; jedaMs?: number; jedaMaksMs?: number } = {},
  ): () => void {
    const jedaMs = opsi.jedaMs ?? 15_000;
    const jedaMaksMs = opsi.jedaMaksMs ?? 300_000;
    const target = opsi.target ?? (typeof window === 'undefined' ? undefined : window);
    let jeda = jedaMs;
    let berhenti = false;
    let giliran = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const putar = async (): Promise<void> => {
      const milik = ++giliran;
      clearTimeout(timer);
      let gagal = true;
      try {
        const { keadaan } = await this.jalankan();
        gagal = keadaan === 'luring' || keadaan === 'galat_server';
      } catch (kesalahan) {
        console.error('[sinkronisasi]', kesalahan);
      }
      if (berhenti || milik !== giliran) return;
      jeda = gagal ? Math.min(jeda * 2, jedaMaksMs) : jedaMs;
      timer = setTimeout(() => void putar(), jeda);
    };
    const saatDaring = (): void => {
      jeda = jedaMs;
      void putar();
    };

    target?.addEventListener('online', saatDaring);
    void putar();
    return () => {
      berhenti = true;
      clearTimeout(timer);
      target?.removeEventListener('online', saatDaring);
    };
  }

  private async kirimSemua(): Promise<RingkasanSinkronisasi> {
    const { penyimpanan } = this.opsi;
    let ukuran = this.opsi.ukuranKiriman ?? 50;
    let terkirim = 0;
    let ditolak = 0;

    const akhiri = async (keadaan: KeadaanSinkronisasi): Promise<RingkasanSinkronisasi> => {
      const tersisa = (await penyimpanan.menurutStatus('pending')).length;
      return { keadaan, terkirim, ditolak, tersisa };
    };

    for (;;) {
      const menunggu = await penyimpanan.menurutStatus('pending');
      if (menunggu.length === 0) return akhiri('selesai');

      const sesi = this.opsi.sesi();
      if (!sesi) return akhiri('perlu_masuk');

      const kiriman = pilihSiapKirim(menunggu, sesi.id_operator).slice(0, ukuran);
      if (kiriman.length === 0) return akhiri('menunggu_operator_lain');

      const balasan = await this.kirim(kiriman, sesi.token);
      for (const item of kiriman) {
        await penyimpanan.perbarui(item.id, { percobaan: item.percobaan + 1 });
      }

      if (balasan === 'terlalu_besar') {
        if (kiriman.length > 1) {
          ukuran = Math.max(1, Math.floor(kiriman.length / 2));
          continue;
        }
        await penyimpanan.perbarui(kiriman[0]!.id, {
          status: 'conflict',
          galat: { code: 'BADAN_TERLALU_BESAR', message: 'Data terlalu besar untuk dikirim.' },
        });
        ditolak += 1;
        this.opsi.saatBerubah?.();
        continue;
      }
      if (typeof balasan === 'string') return akhiri(balasan);

      const peta = new Map(balasan.map((h) => [h.id, h]));
      let tuntas = true;
      for (const item of kiriman) {
        const hasil = peta.get(item.id);
        if (hasil?.status === 'diterima' || hasil?.status === 'sudah_ada') {
          await penyimpanan.perbarui(item.id, {
            status: 'synced',
            synced_at: new Date().toISOString(),
            galat: null,
            hasil: hasil.data ?? null,
          });
          terkirim += 1;
        } else if (hasil?.status === 'ditolak') {
          await penyimpanan.perbarui(item.id, {
            status: 'conflict',
            galat: hasil.error ?? { code: 'DITOLAK', message: 'Data ditolak server.' },
          });
          ditolak += 1;
        } else {
          tuntas = false;
        }
      }
      this.opsi.saatBerubah?.();
      if (!tuntas) return akhiri('galat_server');
    }
  }

  private async kirim(
    kiriman: ItemAntrean[],
    token: string,
  ): Promise<HasilKirimItem[] | 'luring' | 'perlu_masuk' | 'galat_server' | 'terlalu_besar'> {
    const ambil = this.opsi.ambil ?? fetch;
    const pembatal = new AbortController();
    const timer = setTimeout(() => pembatal.abort(), this.opsi.batasWaktuMs ?? 30_000);
    try {
      const balasan = await ambil(`${this.opsi.alamatApi}/sinkronisasi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          antrean: kiriman.map(({ id, jenis, data }) => ({ id, jenis, data })),
        }),
        signal: pembatal.signal,
      });
      if (balasan.status === 401) return 'perlu_masuk';
      if (balasan.status === 413) return 'terlalu_besar';
      if (!balasan.ok) return 'galat_server';

      const teks = await balasan.text();
      try {
        const isi = JSON.parse(teks) as { hasil?: HasilKirimItem[] };
        return Array.isArray(isi.hasil) ? isi.hasil : 'galat_server';
      } catch {
        return 'galat_server';
      }
    } catch {
      return 'luring';
    } finally {
      clearTimeout(timer);
    }
  }
}
