import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AntreanIndexedDb } from './antreanIndexedDb.js';
import { Sinkronisasi, type HasilKirimItem, type ItemKirim } from './sinkronisasi.js';

let pabrik: IDBFactory;
let penyimpanan: AntreanIndexedDb;
let sesi: { token: string; id_operator: string } | null;

beforeEach(async () => {
  pabrik = new IDBFactory();
  penyimpanan = await AntreanIndexedDb.buka('uji', pabrik);
  sesi = { token: 't', id_operator: 'op1' };
});

type Penjawab = (antrean: ItemKirim[]) => Response | Promise<Response>;
const json = (hasil: HasilKirimItem[]) => new Response(JSON.stringify({ hasil }));
const terima: Penjawab = (antrean) =>
  json(antrean.map(({ id, jenis, data }) => ({ id, jenis, status: 'diterima', data })));

function buat(jawab: Penjawab, ukuranKiriman = 50) {
  const ambil = vi.fn(async (_alamat: unknown, isi?: RequestInit) =>
    jawab(JSON.parse(String(isi?.body)).antrean),
  );
  const sinkron = new Sinkronisasi({
    penyimpanan,
    alamatApi: 'http://uji/api/v1',
    sesi: () => sesi,
    ambil: ambil as unknown as typeof fetch,
    ukuranKiriman,
  });
  const terkirim = () =>
    ambil.mock.calls.map((c) =>
      (JSON.parse(String(c[1]?.body)).antrean as ItemKirim[]).map((i) => i.id),
    );
  return { sinkron, ambil, terkirim };
}
const setoran = (id: string, nasabah = 'n1') => ({ id_transaksi: id, id_nasabah: nasabah });

describe('antrean IndexedDB', () => {
  it('tetap ada sesudah ditutup dan dibuka lagi, berurutan, tanpa kembar', async () => {
    const { sinkron } = buat(terima);
    await sinkron.antrekan('setoran', setoran('z'), 'op1');
    await sinkron.antrekan('setoran', setoran('a'), 'op1');
    await sinkron.antrekan('setoran', setoran('z'), 'op1');
    penyimpanan.tutup();
    const lagi = await AntreanIndexedDb.buka('uji', pabrik);
    expect((await lagi.menurutStatus('pending')).map((i) => i.id)).toEqual(['z', 'a']);
    await lagi.hapus('z');
    expect((await lagi.menurutStatus('pending')).map((i) => i.id)).toEqual(['a']);
  });
});

describe('Sinkronisasi', () => {
  it('mengirim per kelompok dan menyimpan hasil server', async () => {
    const { sinkron, terkirim } = buat(terima, 2);
    for (const id of ['a', 'b', 'c']) await sinkron.antrekan('setoran', setoran(id), 'op1');
    expect(await sinkron.jalankan()).toEqual({
      keadaan: 'selesai',
      terkirim: 3,
      ditolak: 0,
      tersisa: 0,
    });
    expect(terkirim()).toEqual([['a', 'b'], ['c']]);
    const [pertama] = await penyimpanan.menurutStatus('synced');
    expect(pertama?.synced_at).not.toBeNull();
    expect(pertama?.hasil).toEqual(setoran('a'));
  });

  it('tetap mengantre saat luring lalu terkirim saat pulih', async () => {
    let luring = true;
    const { sinkron } = buat((a) => {
      if (luring) throw new TypeError('Failed to fetch');
      return terima(a);
    });
    await sinkron.antrekan('setoran', setoran('a'), 'op1');
    expect(await sinkron.jalankan()).toMatchObject({ keadaan: 'luring', tersisa: 1 });
    luring = false;
    expect(await sinkron.jalankan()).toMatchObject({ keadaan: 'selesai', terkirim: 1 });
  });

  it('memindahkan yang ditolak ke conflict dan bisa dicoba lagi', async () => {
    let tolak = true;
    const { sinkron } = buat((a) =>
      tolak
        ? json([
            {
              id: a[0]!.id,
              jenis: 'setoran',
              status: 'ditolak',
              error: { code: 'SALDO_TIDAK_CUKUP', message: 'x' },
            },
          ])
        : terima(a),
    );
    await sinkron.antrekan('setoran', setoran('a'), 'op1');
    expect(await sinkron.jalankan()).toMatchObject({ keadaan: 'selesai', ditolak: 1 });
    expect((await penyimpanan.menurutStatus('conflict'))[0]?.galat?.code).toBe(
      'SALDO_TIDAK_CUKUP',
    );
    tolak = false;
    await sinkron.cobaLagi('a');
    expect(await sinkron.jalankan()).toMatchObject({ terkirim: 1, tersisa: 0 });
  });

  it('berhenti tanpa mengulang terus saat server terganggu', async () => {
    const { sinkron, ambil } = buat((a) =>
      json(a.map(({ id, jenis }, i) => ({ id, jenis, status: i ? 'ditunda' : 'gagal' }))),
    );
    await sinkron.antrekan('setoran', setoran('a'), 'op1');
    await sinkron.antrekan('setoran', setoran('b'), 'op1');
    expect(await sinkron.jalankan()).toMatchObject({ keadaan: 'galat_server', tersisa: 2 });
    expect(ambil).toHaveBeenCalledTimes(1);
  });

  it('meminta masuk lagi bila sesi habis, antrean tidak hilang', async () => {
    const { sinkron } = buat(() => new Response(null, { status: 401 }));
    await sinkron.antrekan('setoran', setoran('a'), 'op1');
    expect(await sinkron.jalankan()).toMatchObject({ keadaan: 'perlu_masuk', tersisa: 1 });
    sesi = null;
    expect(await sinkron.jalankan()).toMatchObject({ keadaan: 'perlu_masuk', tersisa: 1 });
  });

  it('membagi kiriman yang terlalu besar', async () => {
    const { sinkron } = buat((a) =>
      a.some((i) => i.id === 'besar') ? new Response(null, { status: 413 }) : terima(a),
    );
    for (const id of ['a', 'besar', 'c']) await sinkron.antrekan('setoran', setoran(id), 'op1');
    expect(await sinkron.jalankan()).toMatchObject({ terkirim: 2, ditolak: 1, tersisa: 0 });
  });

  it('menahan catatan operator lain dan item sesudahnya pada nasabah yang sama', async () => {
    const { sinkron, terkirim } = buat(terima);
    await sinkron.antrekan('nasabah', { id_nasabah: 'n1' }, 'op2');
    await sinkron.antrekan('setoran', setoran('milik2'), 'op2');
    await sinkron.antrekan('penarikan', { id_penarikan: 'p', id_nasabah: 'n1' }, 'op1');
    await sinkron.antrekan('setoran', setoran('lain', 'n2'), 'op1');
    expect(await sinkron.jalankan()).toMatchObject({
      keadaan: 'menunggu_operator_lain',
      tersisa: 2,
    });
    expect(terkirim()).toEqual([['n1', 'lain']]);
    sesi = { token: 't', id_operator: 'op2' };
    await sinkron.jalankan();
    sesi = { token: 't', id_operator: 'op1' };
    expect(await sinkron.jalankan()).toMatchObject({ keadaan: 'selesai', terkirim: 1 });
  });

  it('panggilan bersamaan berbagi satu pengiriman', async () => {
    const { sinkron, ambil } = buat(terima);
    await sinkron.antrekan('setoran', setoran('a'), 'op1');
    await Promise.all([sinkron.jalankan(), sinkron.jalankan()]);
    expect(ambil).toHaveBeenCalledTimes(1);
  });

  it('mengirim otomatis ketika koneksi pulih', async () => {
    let luring = true;
    const { sinkron } = buat((a) => {
      if (luring) throw new TypeError('Failed to fetch');
      return terima(a);
    });
    await sinkron.antrekan('setoran', setoran('a'), 'op1');
    const target = new EventTarget();
    const henti = sinkron.mulaiOtomatis({ target, jedaMs: 60_000 });
    await sinkron.jalankan();
    luring = false;
    target.dispatchEvent(new Event('online'));
    await vi.waitFor(async () =>
      expect(await penyimpanan.menurutStatus('synced')).toHaveLength(1),
    );
    henti();
  });
});
