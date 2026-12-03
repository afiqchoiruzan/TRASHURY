import {
  AntreanIndexedDb,
  GalatApi,
  KlienApi,
  Sinkronisasi,
  hitungSetoran,
  type KategoriSampah,
  type Nasabah,
  type Sesi,
} from '@trashury/shared';

const alamatApi = import.meta.env.VITE_ALAMAT_API;
let sesi: Sesi | null = JSON.parse(localStorage.getItem('sesi') ?? 'null');

export const sesiAktif = () => sesi;
export { GalatApi, hitungSetoran };

export const api = new KlienApi({
  alamatApi,
  token: () => sesi?.token ?? null,
});

export const antrean = await AntreanIndexedDb.buka();

export const sinkron = new Sinkronisasi({
  penyimpanan: antrean,
  alamatApi,
  sesi: () => sesi && { token: sesi.token, id_operator: sesi.operator.id_operator },
  saatBerubah: () => window.dispatchEvent(new Event('antrean-berubah')),
});

sinkron.mulaiOtomatis();

export async function masuk(username: string, password: string) {
  sesi = await api.masuk(username, password);
  localStorage.setItem('sesi', JSON.stringify(sesi));
  await simpanBekalLuring();
  void sinkron.jalankan();
}

export function keluar() {
  // Jangan hapus IndexedDB saat operator keluar karena antrean mungkin belum terkirim
  sesi = null;
  localStorage.removeItem('sesi');
}

export async function simpanBekalLuring() {
  const [nasabah, kategori] = await Promise.all([
    api.semuaNasabah(),
    api.daftarKategori(),
  ]);
  localStorage.setItem('bekal', JSON.stringify({ nasabah, kategori }));
  return { nasabah, kategori };
}

export function ambilBekalLuring(): { nasabah: Nasabah[]; kategori: KategoriSampah[] } {
  return JSON.parse(localStorage.getItem('bekal') ?? '{"nasabah":[],"kategori":[]}');
}

export async function simpanSetoran(
  idNasabah: string,
  detail: { id_kategori: string; berat_kg: number; sumber_klasifikasi: 'ai' | 'manual' }[],
) {
  if (!sesi) throw new Error('Belum masuk');
  const id = crypto.randomUUID();
  await sinkron.antrekan(
    'setoran',
    {
      id_transaksi: id,
      id_nasabah: idNasabah,
      tanggal: new Date().toISOString(),
      detail: detail.map((d) => ({ ...d, id_detail: crypto.randomUUID() })),
    },
    sesi.operator.id_operator,
  );
  void sinkron.jalankan();
  return id;
}

export async function simpanPenarikan(idNasabah: string, jumlahTarik: number) {
  if (!sesi) throw new Error('Belum masuk');
  const id = crypto.randomUUID();
  await sinkron.antrekan(
    'penarikan',
    {
      id_penarikan: id,
      id_nasabah: idNasabah,
      tanggal: new Date().toISOString(),
      jumlah_tarik: jumlahTarik,
    },
    sesi.operator.id_operator,
  );
  void sinkron.jalankan();
  return id;
}

export async function simpanNasabahBaru(nama: string) {
  if (!sesi) throw new Error('Belum masuk');
  const id = crypto.randomUUID();
  await sinkron.antrekan(
    'nasabah',
    {
      id_nasabah: id,
      nama,
    },
    sesi.operator.id_operator,
  );
  void sinkron.jalankan();
  return id;
}

export async function hapusNasabah(idNasabah: string): Promise<void> {
  if (!sesi) throw new Error('Belum masuk');
  await api.hapusNasabah(idNasabah);
}
