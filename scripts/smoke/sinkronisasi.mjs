import { IDBFactory } from 'fake-indexeddb';
import { AntreanIndexedDb, Sinkronisasi } from '@trashury/shared';

const API = `${process.env.SMOKE_API ?? 'http://127.0.0.1:3100'}/api/v1`;

const masuk = await (await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'operator', password: process.env.SMOKE_PASSWORD ?? 'rahasia123' }),
})).json();
const kepala = { Authorization: `Bearer ${masuk.token}` };
const kategori = await (await fetch(`${API}/kategori-sampah`, {
  method: 'POST',
  headers: { ...kepala, 'Content-Type': 'application/json' },
  body: JSON.stringify({ nama_kategori: `Uji ${crypto.randomUUID()}`, harga_per_kg: 3000, faktor_co2e_per_kg: 1.5 }),
})).json();
const idOperator = masuk.operator.id_operator;

let gagal = 0;
const periksa = (nama, harap, dapat) => {
  if (harap !== dapat) gagal += 1;
  console.log(`${harap === dapat ? 'LOLOS' : 'GAGAL'}  ${nama} (harap ${harap}, dapat ${dapat})`);
};

let jaringan = 'putus';
const ambil = async (...argumen) => {
  if (jaringan === 'putus') throw new TypeError('jaringan putus');
  const balasan = await fetch(...argumen);
  if (jaringan === 'balasan_hilang') throw new TypeError('balasan hilang');
  return balasan;
};
const penyimpanan = await AntreanIndexedDb.buka('smoke', new IDBFactory());
const sinkron = new Sinkronisasi({
  penyimpanan,
  alamatApi: API,
  sesi: () => ({ token: masuk.token, id_operator: idOperator }),
  ambil,
});

const idNasabah = crypto.randomUUID();
const tanggal = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
await sinkron.antrekan('nasabah', { id_nasabah: idNasabah, nama: 'Uji Luring' }, idOperator);
await sinkron.antrekan('setoran', {
  id_transaksi: crypto.randomUUID(),
  id_nasabah: idNasabah,
  tanggal,
  detail: [{ id_kategori: kategori.id_kategori, berat_kg: 3 }],
}, idOperator);
for (const jumlah_tarik of [1000, 99_999_999]) {
  await sinkron.antrekan('penarikan', {
    id_penarikan: crypto.randomUUID(), id_nasabah: idNasabah, tanggal, jumlah_tarik,
  }, idOperator);
}

let r = await sinkron.jalankan();
periksa('luring: keadaan', 'luring', r.keadaan);
periksa('luring: semua tetap mengantre', 4, r.tersisa);

jaringan = 'balasan_hilang';
r = await sinkron.jalankan();
periksa('balasan hilang: semua tetap mengantre', 4, r.tersisa);

jaringan = 'pulih';
r = await sinkron.jalankan();
periksa('pulih: terkirim', 3, r.terkirim);
periksa('pulih: penarikan berlebih ditolak', 1, r.ditolak);
periksa('pulih: antrean habis', 0, r.tersisa);

const [tertolak] = await penyimpanan.menurutStatus('conflict');
periksa('alasan penolakan tersimpan', 'SALDO_TIDAK_CUKUP', tertolak?.galat?.code);

const setoran = (await penyimpanan.menurutStatus('synced')).find((i) => i.jenis === 'setoran');
const saldo = await (await fetch(`${API}/nasabah/${idNasabah}/saldo`, { headers: kepala })).json();
periksa('saldo tidak tercatat dua kali', setoran.hasil.total_nominal - 1000, saldo.total_saldo);

process.exit(gagal === 0 ? 0 : 1);
