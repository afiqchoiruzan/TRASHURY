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
import type { HasilKlasifikasiHybrid, KategoriSampah, Nasabah } from '@trashury/shared';
import { cocokkanKategoriSistem, prediksiSampahHybrid } from './services/aiKlasifikasi';

export default function App() {
  const [user, setUser] = useState(sesiAktif());
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pesan, setPesan] = useState('');
  const [sedangKirim, setSedangKirim] = useState(false);

  const [daftarNasabah, setDaftarNasabah] = useState<Nasabah[]>([]);
  const [daftarKategori, setDaftarKategori] = useState<KategoriSampah[]>([]);

  // Form Setoran & Klasifikasi AI Hybrid
  const [idNasabahSetor, setIdNasabahSetor] = useState('');
  const [idKategori, setIdKategori] = useState('');
  const [beratKg, setBeratKg] = useState('1');
  const [sumberKlasifikasi, setSumberKlasifikasi] = useState<'ai' | 'manual'>('manual');
  const [pratinjauFoto, setPratinjauFoto] = useState<string | null>(null);
  const [sedangAnalisisAi, setSedangAnalisisAi] = useState(false);
  const [hasilAi, setHasilAi] = useState<HasilKlasifikasiHybrid | null>(null);
  const [galatAi, setGalatAi] = useState('');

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

  async function handlePilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setGalatAi('');
    setHasilAi(null);
    setSedangAnalisisAi(true);
    setPratinjauFoto((lama) => {
      if (lama) URL.revokeObjectURL(lama);
      return URL.createObjectURL(file);
    });

    try {
      const hasil = await prediksiSampahHybrid(file, Number(beratKg) || 1);
      setHasilAi(hasil);
      const cocok = cocokkanKategoriSistem(
        daftarKategori,
        hasil.kategori.id_kategori,
        hasil.kategori.nama_kategori,
      );
      if (cocok) {
        setIdKategori(cocok.id_kategori);
        setSumberKlasifikasi('ai');
      }
    } catch (err) {
      setGalatAi(err instanceof Error ? err.message : 'Gagal menganalisis foto sampah.');
    } finally {
      setSedangAnalisisAi(false);
    }
  }

  function handlePilihKandidatAi(idKategoriAi: string, namaKategoriAi: string) {
    const cocok = cocokkanKategoriSistem(daftarKategori, idKategoriAi, namaKategoriAi);
    if (cocok) {
      setIdKategori(cocok.id_kategori);
      setSumberKlasifikasi('ai');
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
          sumber_klasifikasi: sumberKlasifikasi,
        },
      ]);
      setBeratKg('1');
      setSumberKlasifikasi('manual');
      setHasilAi(null);
      setGalatAi('');
      setPratinjauFoto((lama) => {
        if (lama) URL.revokeObjectURL(lama);
        return null;
      });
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
  const perkiraan = kategoriDipilih
    ? hitungSetoran([
        {
          berat_kg: Number(beratKg) || 0,
          harga_per_kg: kategoriDipilih.harga_per_kg,
          faktor_co2e_per_kg: kategoriDipilih.faktor_co2e_per_kg,
        },
      ])
    : { total_nominal: 0, total_co2e: 0 };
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
              Foto Sampah (Klasifikasi AI Otomatis)
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handlePilihFoto(e)}
                disabled={sedangAnalisisAi}
                style={{ width: '100%', marginTop: 4 }}
              />
            </label>

            {pratinjauFoto && (
              <img
                src={pratinjauFoto}
                alt="Pratinjau sampah"
                style={{ width: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 6 }}
              />
            )}

            {sedangAnalisisAi && (
              <div style={{ padding: 8, background: '#e3f2fd', borderRadius: 6, fontSize: 13 }}>
                Menganalisis foto sampah (Cloud AI / Edge ONNX)...
              </div>
            )}

            {galatAi && (
              <div style={{ padding: 8, background: '#ffebee', color: '#b71c1c', borderRadius: 6, fontSize: 13 }}>
                {galatAi}
              </div>
            )}

            {hasilAi && (
              <div style={{ padding: 10, background: '#f5f7fa', border: '1px solid #d0d7de', borderRadius: 6, display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      fontWeight: 600,
                      background: hasilAi.mode === 'cloud-siglip' ? '#e6f4ea' : '#fff3e0',
                      color: hasilAi.mode === 'cloud-siglip' ? '#137333' : '#b06000',
                    }}
                  >
                    {hasilAi.mode === 'cloud-siglip' ? 'Cloud AI (SigLIP)' : 'Offline Edge AI (ONNX)'}
                  </span>
                  <span style={{ color: '#555' }}>{hasilAi.latency_ms} ms</span>
                </div>

                {hasilAi.peringatan_kontaminasi.map((p, idx) => (
                  <div
                    key={idx}
                    style={{ padding: 8, background: '#fff8e1', border: '1px solid #ffe082', color: '#795548', borderRadius: 4, fontSize: 12 }}
                  >
                    ⚠️ {p}
                  </div>
                ))}

                <div style={{ fontSize: 12, fontWeight: 600 }}>Top-3 Smart Suggestion (klik untuk pilih):</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {hasilAi.kandidat_teratas.map((k, idx) => {
                    const terpilih = kategoriDipilih?.nama_kategori.toLowerCase() === k.kategori.nama_kategori.toLowerCase();
                    return (
                      <button
                        key={k.index}
                        type="button"
                        onClick={() => handlePilihKandidatAi(k.kategori.id_kategori, k.kategori.nama_kategori)}
                        style={{
                          fontSize: 12,
                          padding: '4px 8px',
                          borderRadius: 6,
                          border: terpilih ? '2px solid #1b5e20' : '1px solid #ccc',
                          background: terpilih ? '#e8f5e9' : '#fff',
                          cursor: 'pointer',
                        }}
                      >
                        #{idx + 1} {k.kategori.nama_kategori} ({Math.round(k.confidence * 100)}%)
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <label>
              Kategori Sampah ({sumberKlasifikasi === 'ai' ? 'Usulan AI' : 'Manual'})
              <select
                value={idKategori}
                onChange={(e) => {
                  setIdKategori(e.target.value);
                  setSumberKlasifikasi('manual');
                }}
                style={{ width: '100%' }}
              >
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
            <p style={{ margin: 0 }}>
              Perkiraan Total: <strong>Rp {perkiraan.total_nominal.toLocaleString('id-ID')}</strong> ·{' '}
              <span>{perkiraan.total_co2e.toFixed(4)} kg CO2e</span>
            </p>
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