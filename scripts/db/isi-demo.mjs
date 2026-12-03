import { MASTER_KATEGORI_SAMPAH } from '@trashury/shared';

const { DEMO_API = 'http://127.0.0.1:3000', SANDI_OPERATOR } = process.env;
if (!SANDI_OPERATOR) throw new Error('SANDI_OPERATOR belum diatur');
const API = `${DEMO_API}/api/v1`;

async function panggil(jalur, badan, token) {
  const balasan = await fetch(API + jalur, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(badan),
  });
  if (!balasan.ok) throw new Error(`${jalur}: ${balasan.status} ${await balasan.text()}`);
  return balasan.json();
}

// Identifier tetap, sehingga menjalankan ulang tidak menggandakan data.
const id = (jenis, n) => `de000000-0000-4000-8000-${jenis}${String(n).padStart(11, '0')}`;
const NAMA = ['Contoh Sri', 'Contoh Budi', 'Contoh Wati', 'Contoh Joko', 'Contoh Rini', 'Contoh Tono'];
const JUMLAH_HARI = 75;

const { token } = await panggil('/auth/login', { username: 'operator', password: SANDI_OPERATOR });
const antrean = NAMA.map((nama, i) => ({
  id: id(1, i), jenis: 'nasabah', data: { id_nasabah: id(1, i), nama },
}));

for (let n = 0; n * 2 < JUMLAH_HARI; n += 1) {
  const tanggal = new Date(Date.now() - (JUMLAH_HARI - n * 2) * 86_400_000).toISOString();
  antrean.push({
    id: id(2, n),
    jenis: 'setoran',
    data: {
      id_transaksi: id(2, n),
      id_nasabah: id(1, n % NAMA.length),
      tanggal,
      detail: [0, 1].map((j) => ({
        id_detail: id(3 + j, n),
        id_kategori: MASTER_KATEGORI_SAMPAH[(n * 5 + j * 3) % 11].id_kategori,
        berat_kg: 1 + ((n * 7 + j * 4) % 9) / 2,
        sumber_klasifikasi: (n + j) % 4 === 0 ? 'manual' : 'ai',
      })),
    },
  });
}
for (const n of [0, 1]) {
  antrean.push({
    id: id(5, n),
    jenis: 'penarikan',
    data: {
      id_penarikan: id(5, n),
      id_nasabah: id(1, n),
      tanggal: new Date(Date.now() - 86_400_000).toISOString(),
      jumlah_tarik: 5000,
    },
  });
}

const { hasil } = await panggil('/sinkronisasi', { antrean }, token);
const jumlah = Object.groupBy(hasil, (h) => h.status);
for (const [status, baris] of Object.entries(jumlah)) console.log(`${status}: ${baris.length}`);
const bermasalah = hasil.filter((h) => !['diterima', 'sudah_ada'].includes(h.status));
for (const h of bermasalah) console.log(h.id, h.status, h.error?.message ?? '');
process.exit(bermasalah.length ? 1 : 0);
