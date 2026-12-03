import { useEffect, useState } from 'react';
import {
  GalatApi,
  ambilBekalLuring,
  antrean,
  hitungSetoran,
  keluar,
  masuk,
  sesiAktif,
  simpanBekalLuring,
  simpanNasabahBaru,
  simpanPenarikan,
  simpanSetoran,
  sinkron,
} from './services/layanan';
import type { KategoriSampah, Nasabah } from '@trashury/shared';

export default function App() {
  const [user, setUser] = useState(sesiAktif());
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pesan, setPesan] = useState('');
  const [sedangKirim, setSedangKirim] = useState(false);

  const [daftarNasabah, setDaftarNasabah] = useState<Nasabah[]>([]);
  const [daftarKategori, setDaftarKategori] = useState<KategoriSampah[]>([]);

  // Form Setoran
  const [idNasabahSetor, setIdNasabahSetor] = useState('');
  const [idKategori, setIdKategori] = useState('');
  const [beratKg, setBeratKg] = useState('1');

  // Form Penarikan & Nasabah Baru
  const [idNasabahTarik, setIdNasabahTarik] = useState('');
  const [jumlahTarik, setJumlahTarik] = useState('5000');
  const [namaNasabahBaru, setNamaNasabahBaru] = useState('');

  // Status Antrean
  const [jumlahPending, setJumlahPending] = useState(0);
  const [jumlahSynced, setJumlahSynced] = useState(0);
  const [daftarKonflik, setDaftarKonflik] = useState<any[]>([]);

  async function muatDataMaster() {
    try {
      const data = await simpanBekalLuring();
      setDaftarNasabah(data.nasabah);
      setDaftarKategori(data.kategori);
      if (data.nasabah[0]) {
        setIdNasabahSetor((prev) => prev || data.nasabah[0].id_nasabah);
        setIdNasabahTarik((prev) => prev || data.nasabah[0].id_nasabah);
      }
      if (data.kategori[0]) {
        setIdKategori((prev) => prev || data.kategori[0].id_kategori);
      }
    } catch (err) {
      if (err instanceof GalatApi && err.status === 401) {
        keluar();
        setUser(null);
        setPesan('Sesi habis, silakan login kembali.');
        return;
      }
      const bekal = ambilBekalLuring();
      setDaftarNasabah(bekal.nasabah);
      setDaftarKategori(bekal.kategori);
    }
  }

  async function perbaruiStatusAntrean() {
    const [pending, synced, conflict] = await Promise.all([
      antrean.menurutStatus('pending'),
      antrean.menurutStatus('synced'),
      antrean.menurutStatus('conflict'),
    ]);
    setJumlahPending(pending.length);
    setJumlahSynced(synced.length);
    setDaftarKonflik(conflict);
  }

  useEffect(() => {
    void perbaruiStatusAntrean();
    const handler = () => void perbaruiStatusAntrean();
    window.addEventListener('antrean-berubah', handler);
    return () => window.removeEventListener('antrean-berubah', handler);
  }, []);

  useEffect(() => {
    if (user) {
      void muatDataMaster();
    }
  }, [user]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setPesan('');
    try {
      await masuk(username, password);
      setUser(sesiAktif());
    } catch (err) {
      setPesan(err instanceof Error ? err.message : 'Gagal masuk');
    }
  }

  async function handleSetoran(e: React.FormEvent) {
    e.preventDefault();
    if (!idNasabahSetor || !idKategori || sedangKirim) return;
    setSedangKirim(true);
    try {
      await simpanSetoran(idNasabahSetor, [
        {
          id_kategori: idKategori,
          berat_kg: Number(beratKg),
          sumber_klasifikasi: 'manual',
        },
      ]);
      setBeratKg('1');
      setPesan('Setoran masuk antrean sinkronisasi.');
    } finally {
      setSedangKirim(false);
    }
  }

  async function handlePenarikan(e: React.FormEvent) {
    e.preventDefault();
    if (!idNasabahTarik || sedangKirim) return;
    setSedangKirim(true);
    try {
      await simpanPenarikan(idNasabahTarik, Number(jumlahTarik));
      setPesan('Penarikan masuk antrean sinkronisasi.');
    } finally {
      setSedangKirim(false);
    }
  }

  async function handleNasabahBaru(e: React.FormEvent) {
    e.preventDefault();
    if (!namaNasabahBaru.trim() || sedangKirim) return;
    setSedangKirim(true);
    try {
      await simpanNasabahBaru(namaNasabahBaru.trim());
      setNamaNasabahBaru('');
      setPesan('Nasabah baru masuk antrean sinkronisasi.');
    } finally {
      setSedangKirim(false);
    }
  }

  const kategoriDipilih = daftarKategori.find((k) => k.id_kategori === idKategori);
  const perkiraanTotal = kategoriDipilih
  ? hitungSetoran([
      {
        berat_kg: Number(beratKg) || 0,
        harga_per_kg: kategoriDipilih.harga_per_kg,
        faktor_co2e_per_kg: kategoriDipilih.faktor_co2e_per_kg,
      },
    ])
  : 0;
  if (!user) {
    return (
      <div style={{ maxWidth: 400, margin: '60px auto', fontFamily: 'sans-serif' }}>
        <h2>TRASHURY — Masuk Operator</h2>
        {pesan && <p style={{ color: 'crimson' }}>{pesan}</p>}
        <form onSubmit={handleLogin} style={{ display: 'grid', gap: 12 }}>
          <input
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit">Masuk</button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 900, margin: '24px auto', fontFamily: 'sans-serif', padding: '0 16px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0 }}>TRASHURY — Kasir Bank Sampah</h2>
          <small>Operator: {user.operator.nama}</small>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span>Menunggu: <strong>{jumlahPending}</strong></span>
          <span>Tersinkron: <strong>{jumlahSynced}</strong></span>
          <button onClick={() => void sinkron.jalankan()}>Sinkronkan Sekarang</button>
          <button onClick={() => { keluar(); setUser(null); }}>Keluar</button>
        </div>
      </header>

      {pesan && <div style={{ padding: 10, background: '#e8f5e9', marginBottom: 16 }}>{pesan}</div>}

      {daftarKonflik.length > 0 && (
        <div style={{ padding: 12, background: '#ffebee', marginBottom: 16 }}>
          <strong>Perlu diperiksa ({daftarKonflik.length} konflik):</strong>
          <ul>
            {daftarKonflik.map((item) => (
              <li key={item.id}>
                {item.jenis}: {item.galat?.message ?? 'Terjadi konflik'}{' '}
                <button onClick={() => void sinkron.cobaLagi(item.id)}>Coba Lagi</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <section style={{ border: '1px solid #ddd', padding: 16, borderRadius: 8 }}>
          <h3>Setoran Sampah</h3>
          <form onSubmit={handleSetoran} style={{ display: 'grid', gap: 10 }}>
            <label>
              Nasabah
              <select value={idNasabahSetor} onChange={(e) => setIdNasabahSetor(e.target.value)} style={{ width: '100%' }}>
                {daftarNasabah.map((n) => (
                  <option key={n.id_nasabah} value={n.id_nasabah}>{n.nama}</option>
                ))}
              </select>
            </label>
            <label>
              Kategori Sampah
              <select value={idKategori} onChange={(e) => setIdKategori(e.target.value)} style={{ width: '100%' }}>
                {daftarKategori.map((k) => (
                  <option key={k.id_kategori} value={k.id_kategori}>
                    {k.nama_kategori} (Rp {k.harga_per_kg}/kg)
                  </option>
                ))}
              </select>
            </label>
            <label>
              Berat (kg)
              <input type="number" step="0.1" min="0.1" value={beratKg} onChange={(e) => setBeratKg(e.target.value)} style={{ width: '100%' }} />
            </label>
            <p style={{ margin: 0 }}>Perkiraan Total: <strong>Rp {perkiraanTotal.toLocaleString('id-ID')}</strong></p>
            <button type="submit" disabled={sedangKirim}>Simpan Setoran</button>
          </form>
        </section>

        <div style={{ display: 'grid', gap: 20 }}>
          <section style={{ border: '1px solid #ddd', padding: 16, borderRadius: 8 }}>
            <h3>Penarikan Saldo</h3>
            <form onSubmit={handlePenarikan} style={{ display: 'grid', gap: 10 }}>
              <select value={idNasabahTarik} onChange={(e) => setIdNasabahTarik(e.target.value)}>
                {daftarNasabah.map((n) => (
                  <option key={n.id_nasabah} value={n.id_nasabah}>{n.nama}</option>
                ))}
              </select>
              <input type="number" min="1000" step="500" value={jumlahTarik} onChange={(e) => setJumlahTarik(e.target.value)} />
              <button type="submit" disabled={sedangKirim}>Simpan Penarikan</button>
            </form>
          </section>

          <section style={{ border: '1px solid #ddd', padding: 16, borderRadius: 8 }}>
            <h3>Nasabah Baru</h3>
            <form onSubmit={handleNasabahBaru} style={{ display: 'grid', gap: 10 }}>
              <input placeholder="Nama lengkap nasabah" value={namaNasabahBaru} onChange={(e) => setNamaNasabahBaru(e.target.value)} />
              <button type="submit" disabled={sedangKirim}>Daftarkan Nasabah</button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}