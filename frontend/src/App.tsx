import { useEffect, useRef, useState } from 'react';
import {
  GalatApi,
  ambilBekalLuring,
  antrean,
  api,
  hapusNasabah,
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
import { klasifikasiGambar } from './services/ai';
import {
  bulatkanCo2e,
  type AkunOperator,
  type BarisBukuTabungan,
  type KategoriSampah,
  type Nasabah,
  type RekapBulananApi,
  type SaldoNasabah,
} from '@trashury/shared';

/* ─────────────────────────── tokens ─────────────────────────── */
const C = {
  /* sidebar */
  sidebarBg:   'linear-gradient(180deg, #1a4731 0%, #145a32 60%, #0d3d22 100%)',
  sidebarText: '#d1fae5',
  sidebarActive: 'rgba(255,255,255,0.12)',
  sidebarBorder: 'rgba(255,255,255,0.08)',
  /* page */
  pageBg:   '#f0f4f1',
  surface:  '#ffffff',
  border:   '#e2e8f0',
  /* green brand */
  green:        '#1a7a45',
  greenDark:    '#145a32',
  greenLight:   '#ecfdf5',
  greenMid:     '#bbf7d0',
  /* accent palette — per stat card */
  blue:     '#0ea5e9',
  blueLight:'#e0f2fe',
  violet:   '#7c3aed',
  violetLight:'#ede9fe',
  amber:    '#d97706',
  amberLight:'#fef3c7',
  red:      '#dc2626',
  redLight: '#fee2e2',
  /* text */
  text:      '#0f172a',
  textSub:   '#374151',
  textMuted: '#6b7280',
  textFaint: '#9ca3af',
  /* misc */
  radius:   '12px',
  radiusSm: '8px',
  shadow:   '0 1px 3px rgba(0,0,0,0.08)',
  shadowMd: '0 4px 12px rgba(0,0,0,0.10)',
};

/* ─────────────────────────── shared styles ─────────────────── */
const card: React.CSSProperties = {
  background: C.surface,
  border: `1px solid ${C.border}`,
  borderRadius: C.radius,
  padding: '22px 24px',
  boxShadow: C.shadow,
};

const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 5 };

const fieldLabelStyle: React.CSSProperties = {
  fontSize: 11, fontWeight: 700, color: C.textMuted,
  textTransform: 'uppercase', letterSpacing: '0.07em',
};

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '6px 10px',
  border: `1.5px solid ${C.border}`,
  borderRadius: C.radiusSm, fontSize: 13,
  color: C.text, background: C.surface,
  boxSizing: 'border-box', outline: 'none',
  fontFamily: 'inherit', transition: 'border-color 0.15s',
};

/* ─────────────────────────── buttons ───────────────────────── */
function BtnGreen(p: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} style={{
      background: p.disabled
        ? C.textFaint
        : `linear-gradient(135deg, ${C.green} 0%, ${C.greenDark} 100%)`,
      color: '#fff', border: 'none', borderRadius: C.radiusSm,
      padding: '7px 14px', fontWeight: 600, fontSize: 13,
      cursor: p.disabled ? 'not-allowed' : 'pointer',
      width: '100%', fontFamily: 'inherit',
      boxShadow: p.disabled ? 'none' : '0 2px 8px rgba(26,122,69,0.30)',
      transition: 'opacity 0.15s',
      ...p.style,
    }}>{p.children}</button>
  );
}

function BtnOutlineGreen(p: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} style={{
      background: 'transparent', color: C.green,
      border: `1.5px solid ${C.green}`,
      borderRadius: C.radiusSm, padding: '8px 14px',
      fontWeight: 600, fontSize: 13, cursor: 'pointer',
      fontFamily: 'inherit', transition: 'all 0.15s',
      ...p.style,
    }}>{p.children}</button>
  );
}

function BtnGhost(p: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} style={{
      background: 'transparent', color: C.textMuted,
      border: `1px solid ${C.border}`,
      borderRadius: C.radiusSm, padding: '8px 14px',
      fontWeight: 500, fontSize: 13, cursor: 'pointer',
      fontFamily: 'inherit', transition: 'all 0.15s',
      ...p.style,
    }}>{p.children}</button>
  );
}

function BtnRed(p: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} style={{
      background: `linear-gradient(135deg, #ef4444 0%, #dc2626 100%)`,
      color: '#fff', border: 'none',
      borderRadius: C.radiusSm, padding: '8px 16px',
      fontWeight: 600, fontSize: 13, cursor: 'pointer',
      fontFamily: 'inherit',
      boxShadow: '0 2px 6px rgba(220,38,38,0.28)',
      ...p.style,
    }}>{p.children}</button>
  );
}

/* ─────────────────────────── stat card ─────────────────────── */
function StatCard({ label, value, sub, grad, iconColor }:
  { label: string; value: string; sub?: string; grad: string; iconColor: string }) {
  return (
    <div style={{
      borderRadius: C.radius, padding: '11px 16px',
      background: grad,
      boxShadow: C.shadow,
      position: 'relative', overflow: 'hidden',
      display: 'flex', alignItems: 'center', gap: 14,
    }}>
      {/* decorative circle */}
      <div style={{
        position: 'absolute', right: -12, top: -12,
        width: 56, height: 56, borderRadius: '50%',
        background: 'rgba(255,255,255,0.10)',
      }} />
      <div style={{ minWidth: 0 }}>
        <div style={{
          fontSize: 10, fontWeight: 700, color: iconColor,
          textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 3,
        }}>{label}</div>
        <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', letterSpacing: '-0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
        {sub && <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 1 }}>{sub}</div>}
      </div>
    </div>
  );
}

/* ─────────────────────────── sidebar nav item ───────────────── */
function NavItem({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'block', width: '100%', textAlign: 'left',
        padding: '8px 14px', borderRadius: 7,
        background: active ? C.sidebarActive : 'transparent',
        color: active ? '#fff' : C.sidebarText,
        border: 'none', fontSize: 12.5, fontWeight: active ? 600 : 400,
        cursor: 'pointer', fontFamily: 'inherit',
        transition: 'background 0.15s',
        borderLeft: active ? '3px solid #4ade80' : '3px solid transparent',
      }}
    >{label}</button>
  );
}

/* ─────────────────────────── types & constants ─────────────── */
type TabKey = 'setoran' | 'penarikan' | 'nasabah' | 'dampak' | 'pengurus';
type ModeAI = 'kamera' | 'unggah';
type SumberDampak = 'server' | 'lokal';
type JenisPendaftaran = 'nasabah' | 'operator' | 'pengurus';
type SubTabDaftar = 'nasabah' | 'petugas';

/** Rata-rata serapan karbon 1 pohon dewasa per tahun (≈ 48 lbs / 21,77 kg CO2e). */
const CO2E_PER_POHON_KG = 21.77;

function bulanSekarang(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function unduhBlob(blob: Blob, namaBerkas: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaBerkas;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ═══════════════════════════════ APP ═══════════════════════════════════ */
export default function App() {
  const [user, setUser]         = useState(sesiAktif());
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pesan, setPesan]       = useState('');
  const [modeOffline, setModeOffline]   = useState(false);
  const [sedangKirim, setSedangKirim]   = useState(false);
  const [tabAktif, setTabAktif]         = useState<TabKey>('setoran');

  const [daftarNasabah, setDaftarNasabah]     = useState<Nasabah[]>([]);
  const [daftarPetugas, setDaftarPetugas]     = useState<AkunOperator[]>([]);
  const [daftarKategori, setDaftarKategori]   = useState<KategoriSampah[]>([]);
  const [daftarKategoriSemua, setDaftarKategoriSemua] = useState<KategoriSampah[]>([]);
  const [ringkasanServer, setRingkasanServer] = useState<RekapBulananApi | null>(null);
  const [bulanLaporan, setBulanLaporan]       = useState<string>(bulanSekarang);
  const [sumberDampak, setSumberDampak]       = useState<SumberDampak>('server');
  const [sedangUnduh, setSedangUnduh]         = useState<'csv' | 'pdf' | null>(null);

  /* setoran & AI */
  const [idNasabahSetor, setIdNasabahSetor]           = useState('');
  const [idKategori, setIdKategori]                   = useState('');
  const [beratKg, setBeratKg]                         = useState('1');
  const [sumberKlasifikasi, setSumberKlasifikasi]     = useState<'ai' | 'manual'>('manual');
  const [hasilAiTeks, setHasilAiTeks]                 = useState('');
  const [kameraAktif, setKameraAktif]                 = useState(false);
  const [modeAI, setModeAI]                           = useState<ModeAI>('kamera');
  const [sedangAnalisis, setSedangAnalisis]           = useState(false);
  const [previewUnggah, setPreviewUnggah]             = useState<string | null>(null);
  const videoRef      = useRef<HTMLVideoElement | null>(null);
  const kanvasFotoRef = useRef<HTMLCanvasElement | null>(null);
  const inputFileRef  = useRef<HTMLInputElement | null>(null);
  const imgUnggahRef  = useRef<HTMLImageElement | null>(null);

  /* penarikan & nasabah */
  const [idNasabahTarik, setIdNasabahTarik]   = useState('');
  const [jumlahTarik, setJumlahTarik]         = useState('5000');
  const [jenisDaftar, setJenisDaftar]         = useState<JenisPendaftaran>('nasabah');
  const [subTabDaftar, setSubTabDaftar]       = useState<SubTabDaftar>('nasabah');
  const [namaNasabahBaru, setNamaNasabahBaru] = useState('');
  const [namaAkunBaru, setNamaAkunBaru]       = useState('');
  const [usernameAkunBaru, setUsernameAkunBaru] = useState('');
  const [passwordAkunBaru, setPasswordAkunBaru] = useState('');
  const [detailSaldoNasabah, setDetailSaldoNasabah] = useState<{
    saldo: SaldoNasabah;
    buku: BarisBukuTabungan[];
  } | null>(null);
  const [sedangMuatSaldo, setSedangMuatSaldo] = useState(false);

  /* pengurus: atur harga & kategori */
  const [idKategoriEdit, setIdKategoriEdit]           = useState<string | null>(null);
  const [hargaEdit, setHargaEdit]                     = useState('');
  const [co2eEdit, setCo2eEdit]                       = useState('');
  const [tampilTambahKategori, setTampilTambahKategori] = useState(false);
  const [namaKategoriBaru, setNamaKategoriBaru]       = useState('');
  const [hargaKategoriBaru, setHargaKategoriBaru]     = useState('1000');
  const [co2eKategoriBaru, setCo2eKategoriBaru]       = useState('1');

  /* antrean */
  const [itemPending, setItemPending]   = useState<any[]>([]);
  const [itemSynced, setItemSynced]     = useState<any[]>([]);
  const [itemKonflik, setItemKonflik]   = useState<any[]>([]);

  /* ── data ── */
  async function muatRekapBulanan(bulan: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(bulan)) return;
    try {
      setRingkasanServer(await api.rekapBulanan(bulan));
    } catch (err) {
      if (err instanceof GalatApi && err.status === 401) {
        keluar(); setUser(null);
        setPesan('Sesi habis, silakan login kembali.');
        return;
      }
      if (err instanceof GalatApi && err.status === 0) setModeOffline(true);
      setRingkasanServer(null);
    }
  }

  async function muatDataMaster(bulan = bulanLaporan) {
    try {
      const data = await simpanBekalLuring();
      setDaftarNasabah(data.nasabah);
      setDaftarKategori(data.kategori);
      setModeOffline(false);
      if (data.nasabah[0]) {
        setIdNasabahSetor((p) => p || data.nasabah[0].id_nasabah);
        setIdNasabahTarik((p) => p || data.nasabah[0].id_nasabah);
      }
      if (data.kategori[0]) setIdKategori((p) => p || data.kategori[0].id_kategori);
      const aktifPengurus = (sesiAktif()?.operator as any)?.peran === 'pengurus';
      const [semuaKat, petugas] = await Promise.all([
        api.daftarKategori(true).catch(() => data.kategori),
        aktifPengurus ? api.daftarOperator().catch(() => []) : Promise.resolve([]),
        muatRekapBulanan(bulan),
      ]);
      setDaftarKategoriSemua(semuaKat);
      if (aktifPengurus) setDaftarPetugas(petugas);
    } catch (err) {
      if (err instanceof GalatApi && err.status === 401) {
        keluar(); setUser(null);
        setPesan('Sesi habis, silakan login kembali.');
        return;
      }
      if (err instanceof GalatApi && err.status === 0) setModeOffline(true);
      const bekal = ambilBekalLuring();
      setDaftarNasabah(bekal.nasabah);
      setDaftarKategori(bekal.kategori);
      setDaftarKategoriSemua(bekal.kategori);
      setRingkasanServer(null);
    }
  }

  async function jalankanSinkronAman() {
    const hasil = await (sinkron.jalankan() as Promise<any>);
    if (hasil === 'perlu_masuk' || hasil?.status === 'perlu_masuk') {
      keluar(); setUser(null);
      setPesan('Token kedaluwarsa, silakan login lagi.');
      return;
    }
    if (hasil === 'menunggu_operator_lain' || hasil?.status === 'menunggu_operator_lain') {
      setPesan('Ada antrean milik operator lain yang menunggu pencatatnya login.');
      return;
    }
    await muatDataMaster();
  }

  async function perbaruiStatusAntrean() {
    const [pending, synced, conflict] = await Promise.all([
      antrean.menurutStatus('pending'),
      antrean.menurutStatus('synced'),
      antrean.menurutStatus('conflict'),
    ]);
    setItemPending(pending);
    setItemSynced(synced);
    setItemKonflik(conflict);
  }

  useEffect(() => {
    void perbaruiStatusAntrean();
    const h = () => void perbaruiStatusAntrean();
    window.addEventListener('antrean-berubah', h);
    return () => window.removeEventListener('antrean-berubah', h);
  }, []);

  useEffect(() => { if (user) void muatDataMaster(); }, [user]);

  /* ── AI helpers ── */
  const petaLabel: Record<string, string> = {
    'cardboard boxes': 'kardus', 'glass bottles': 'kaca', 'glass shards': 'kaca',
    'jug': 'kaca', 'metal can': 'kaleng', 'paper': 'kertas', 'paper bag': 'kertas',
    'paper cup': 'kertas', 'plastic bottle': 'plastik', 'plastic cup': 'plastik',
    'plastic bag': 'plastik', 'food waste': 'organik',
  };

  async function terapkanPrediksi(sumber: HTMLCanvasElement | HTMLImageElement) {
    setSedangAnalisis(true);
    try {
      const prediksi = await klasifikasiGambar(sumber, Number(beratKg) || 1);
      const labelMode = prediksi.mode === 'cloud-siglip' ? 'Cloud SigLIP' : 'Offline Edge ONNX';
      const catatanPeringatan = prediksi.peringatan.length > 0 ? ` · ⚠️ ${prediksi.peringatan[0]}` : '';
      setHasilAiTeks(
        `Usulan AI [${labelMode}]: ${prediksi.label} (${(prediksi.skor * 100).toFixed(1)}%)${catatanPeringatan}`,
      );
      const kataKunci = petaLabel[prediksi.label.toLowerCase()] ?? prediksi.label.toLowerCase();
      const cocok = daftarKategori.find((k) => k.nama_kategori.toLowerCase().includes(kataKunci));
      if (cocok) { setIdKategori(cocok.id_kategori); setSumberKlasifikasi('ai'); }
    } catch (err) {
      console.error('[AI klasifikasi]', err);
      setHasilAiTeks('Analisis gagal, pilih kategori secara manual.');
    } finally {
      setSedangAnalisis(false);
    }
  }

  async function mulaiKamera() {
    setHasilAiTeks(''); setPreviewUnggah(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setKameraAktif(true);
      setTimeout(() => {
        if (videoRef.current) { videoRef.current.srcObject = stream; void videoRef.current.play(); }
      }, 50);
    } catch { setPesan('Tidak dapat mengakses webcam. Pastikan izin kamera aktif.'); }
  }

  function hentikanKamera() {
    const s = videoRef.current?.srcObject as MediaStream | null;
    s?.getTracks().forEach((t) => t.stop());
    setKameraAktif(false);
  }

  async function ambilFotoDanPrediksi() {
    if (!videoRef.current || !kanvasFotoRef.current) return;
    const v = videoRef.current; const k = kanvasFotoRef.current;
    k.width = v.videoWidth || 320; k.height = v.videoHeight || 240;
    k.getContext('2d')?.drawImage(v, 0, 0, k.width, k.height);
    hentikanKamera();
    await terapkanPrediksi(k);
  }

  function handlePilihFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setHasilAiTeks('');
    setPreviewUnggah(URL.createObjectURL(file));
  }

  async function analisaGambarUnggah() {
    if (!imgUnggahRef.current) return;
    await terapkanPrediksi(imgUnggahRef.current);
  }

  /* ── form handlers ── */
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault(); setPesan('');
    try {
      await masuk(username, password);
      setUser(sesiAktif());
      void jalankanSinkronAman();
    } catch (err) { setPesan(err instanceof Error ? err.message : 'Gagal masuk'); }
  }

  async function handleSetoran(e: React.FormEvent) {
    e.preventDefault();
    if (!idNasabahSetor || !idKategori || sedangKirim) return;
    setSedangKirim(true);
    try {
      await simpanSetoran(idNasabahSetor, [{
        id_kategori: idKategori, berat_kg: Number(beratKg), sumber_klasifikasi: sumberKlasifikasi,
      }]);
      setBeratKg('1'); setSumberKlasifikasi('manual');
      setHasilAiTeks(''); setPreviewUnggah(null);
      setPesan('Setoran masuk antrean sinkronisasi.');
      void jalankanSinkronAman();
    } finally { setSedangKirim(false); }
  }

  async function handlePenarikan(e: React.FormEvent) {
    e.preventDefault();
    if (!idNasabahTarik || sedangKirim) return;
    setSedangKirim(true);
    try {
      await simpanPenarikan(idNasabahTarik, Number(jumlahTarik));
      setPesan('Penarikan masuk antrean sinkronisasi.');
      void jalankanSinkronAman();
    } finally { setSedangKirim(false); }
  }

  async function handleNasabahBaru(e: React.FormEvent) {
    e.preventDefault();
    if (!namaNasabahBaru.trim() || sedangKirim) return;
    setSedangKirim(true);
    try {
      await simpanNasabahBaru(namaNasabahBaru.trim());
      setNamaNasabahBaru('');
      setPesan('Nasabah baru masuk antrean sinkronisasi.');
      void jalankanSinkronAman();
    } finally { setSedangKirim(false); }
  }

  async function handleAkunBaru(e: React.FormEvent) {
    e.preventDefault();
    if (jenisDaftar === 'nasabah' || sedangKirim) return;
    const nama = namaAkunBaru.trim();
    const uname = usernameAkunBaru.trim();
    if (!nama || uname.length < 3 || passwordAkunBaru.length < 8) {
      setPesan('Nama wajib diisi, username minimal 3 karakter, dan kata sandi minimal 8 karakter.');
      return;
    }
    setSedangKirim(true);
    try {
      const baru = await api.buatOperator({
        nama,
        username: uname,
        password: passwordAkunBaru,
        peran: jenisDaftar,
      });
      setNamaAkunBaru('');
      setUsernameAkunBaru('');
      setPasswordAkunBaru('');
      setSubTabDaftar('petugas');
      setPesan(`Akun ${baru.peran} "${baru.nama}" (@${baru.username}) berhasil didaftarkan.`);
      await muatDataMaster();
    } catch (err) {
      if (err instanceof GalatApi && err.status === 401) {
        keluar(); setUser(null);
        setPesan('Sesi habis, silakan login kembali.');
        return;
      }
      const pesanGalat = err instanceof GalatApi
        ? err.galat.message
        : (err instanceof Error ? err.message : 'Gagal mendaftarkan akun');
      setPesan(`Gagal: ${pesanGalat}`);
    } finally { setSedangKirim(false); }
  }

  async function handleHapusNasabah(id: string, nama: string) {
    if (!confirm(`Hapus nasabah "${nama}"? Tindakan ini tidak dapat dibatalkan.`)) return;
    setSedangKirim(true);
    try {
      await hapusNasabah(id);
      if (detailSaldoNasabah?.saldo.id_nasabah === id) setDetailSaldoNasabah(null);
      setPesan(`Nasabah "${nama}" berhasil dihapus.`);
      await muatDataMaster();
    } catch (err) {
      const pesanGalat = err instanceof GalatApi
        ? err.galat.message
        : (err instanceof Error ? err.message : 'Gagal menghapus nasabah');
      setPesan(`Gagal: ${pesanGalat}`);
    } finally { setSedangKirim(false); }
  }

  async function handleLihatSaldo(n: Nasabah) {
    setSedangMuatSaldo(true);
    try {
      const [saldo, buku] = await Promise.all([
        api.saldo(n.id_nasabah),
        api.bukuTabungan(n.id_nasabah, { per_page: 20 }),
      ]);
      setDetailSaldoNasabah({ saldo, buku: buku.data });
    } catch (err) {
      if (err instanceof GalatApi && err.status === 401) {
        keluar(); setUser(null);
        setPesan('Sesi habis, silakan login kembali.');
        return;
      }
      setDetailSaldoNasabah({
        saldo: {
          id_nasabah: n.id_nasabah,
          nama: n.nama,
          total_saldo: Number(n.total_saldo ?? 0),
          total_co2e: 0,
          diperbarui_pada: n.updated_at,
        },
        buku: [],
      });
      if (err instanceof GalatApi && err.status === 0) {
        setModeOffline(true);
        setPesan('Mode offline: menampilkan saldo tersimpan tanpa riwayat buku tabungan.');
      }
    } finally { setSedangMuatSaldo(false); }
  }

  async function handleUnduhBukuTabungan(idNasabah: string, nama: string) {
    try {
      const blob = await api.unduhBukuTabungan(idNasabah);
      const slug = nama.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || idNasabah.slice(0, 8);
      unduhBlob(blob, `buku-tabungan-${slug}.pdf`);
    } catch (err) {
      const pesanGalat = err instanceof GalatApi ? err.galat.message : 'Gagal mengunduh buku tabungan';
      setPesan(`Gagal: ${pesanGalat}`);
    }
  }

  async function handleUnduhLaporanDlh(format: 'csv' | 'pdf') {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(bulanLaporan) || sedangUnduh) return;
    setSedangUnduh(format);
    try {
      const blob = await api.unduhRekap(bulanLaporan, format);
      unduhBlob(blob, `laporan-dlh-${bulanLaporan}.${format}`);
      setPesan(`Laporan DLH (${format.toUpperCase()}) periode ${bulanLaporan} berhasil diunduh.`);
    } catch (err) {
      if (err instanceof GalatApi && err.status === 401) {
        keluar(); setUser(null);
        setPesan('Sesi habis, silakan login kembali.');
        return;
      }
      const pesanGalat = err instanceof GalatApi ? err.galat.message : 'Gagal mengunduh laporan DLH';
      setPesan(`Gagal: ${pesanGalat}`);
    } finally { setSedangUnduh(null); }
  }

  function mulaiEditKategori(k: KategoriSampah) {
    setIdKategoriEdit(k.id_kategori);
    setHargaEdit(String(k.harga_per_kg));
    setCo2eEdit(String(k.faktor_co2e_per_kg));
  }

  async function handleSimpanKategori(k: KategoriSampah) {
    const harga = Math.round(Number(hargaEdit));
    const faktor = Number(co2eEdit);
    if (!Number.isFinite(harga) || harga < 0 || !Number.isFinite(faktor) || faktor < 0) {
      setPesan('Harga dan faktor CO₂e harus berupa angka tidak negatif.');
      return;
    }
    setSedangKirim(true);
    try {
      await api.ubahKategori(k.id_kategori, { harga_per_kg: harga, faktor_co2e_per_kg: faktor });
      setIdKategoriEdit(null);
      setPesan(`Harga kategori "${k.nama_kategori}" berhasil diperbarui.`);
      await muatDataMaster();
    } catch (err) {
      const pesanGalat = err instanceof GalatApi ? err.galat.message : 'Gagal memperbarui kategori';
      setPesan(`Gagal: ${pesanGalat}`);
    } finally { setSedangKirim(false); }
  }

  async function handleToggleAktifKategori(k: KategoriSampah) {
    setSedangKirim(true);
    try {
      await api.ubahKategori(k.id_kategori, { aktif: !k.aktif });
      setPesan(`Kategori "${k.nama_kategori}" ${!k.aktif ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await muatDataMaster();
    } catch (err) {
      const pesanGalat = err instanceof GalatApi ? err.galat.message : 'Gagal mengubah status kategori';
      setPesan(`Gagal: ${pesanGalat}`);
    } finally { setSedangKirim(false); }
  }

  async function handleTambahKategori(e: React.FormEvent) {
    e.preventDefault();
    const nama = namaKategoriBaru.trim();
    const harga = Math.round(Number(hargaKategoriBaru));
    const faktor = Number(co2eKategoriBaru);
    if (!nama || !Number.isFinite(harga) || harga < 0 || !Number.isFinite(faktor) || faktor < 0 || sedangKirim) {
      setPesan('Nama kategori wajib diisi dan harga/faktor CO₂e tidak boleh negatif.');
      return;
    }
    setSedangKirim(true);
    try {
      await api.buatKategori({ nama_kategori: nama, harga_per_kg: harga, faktor_co2e_per_kg: faktor });
      setNamaKategoriBaru('');
      setHargaKategoriBaru('1000');
      setCo2eKategoriBaru('1');
      setTampilTambahKategori(false);
      setPesan(`Kategori "${nama}" berhasil ditambahkan.`);
      await muatDataMaster();
    } catch (err) {
      const pesanGalat = err instanceof GalatApi ? err.galat.message : 'Gagal menambah kategori';
      setPesan(`Gagal: ${pesanGalat}`);
    } finally { setSedangKirim(false); }
  }

  /* ── computed ── */
  const kategoriDipilih = daftarKategori.find((k) => k.id_kategori === idKategori);
  const perkiraanTotal  = kategoriDipilih
    ? hitungSetoran([{
        berat_kg: Number(beratKg) || 0,
        harga_per_kg: kategoriDipilih.harga_per_kg,
        faktor_co2e_per_kg: kategoriDipilih.faktor_co2e_per_kg,
      }]).total_nominal
    : 0;

  const totalNilaiSynced = itemSynced.reduce((acc, s) => {
    const h = s.hasil as any;
    const nilai = h?.total_nominal ?? h?.jumlah_tarik ?? 0;
    return acc + Number(nilai);
  }, 0);
  const isPengurus = (user?.operator as any)?.peran === 'pengurus';

  const modeDampakEfektif: SumberDampak =
    sumberDampak === 'server' && ringkasanServer ? 'server' : 'lokal';

  interface BarisDampakCo2e {
    idKategori: string;
    namaKategori: string;
    jumlahSetoran: number;
    beratKg: number;
    faktorCo2e: number;
    emisiCo2eKg: number;
    ekuivalenPohon: number;
  }

  const rincianDampakCo2e: BarisDampakCo2e[] = (() => {
    if (modeDampakEfektif === 'server' && ringkasanServer) {
      const petaServer = new Map(
        ringkasanServer.per_kategori.map((p) => [p.nama_kategori, p]),
      );
      const baris: BarisDampakCo2e[] = daftarKategori.map((k) => {
        const s = petaServer.get(k.nama_kategori);
        const beratKg = Number(s?.total_berat_kg ?? 0);
        const emisiCo2eKg = bulatkanCo2e(beratKg * k.faktor_co2e_per_kg);
        return {
          idKategori: k.id_kategori,
          namaKategori: k.nama_kategori,
          jumlahSetoran: s?.jumlah_setoran ?? 0,
          beratKg,
          faktorCo2e: k.faktor_co2e_per_kg,
          emisiCo2eKg,
          ekuivalenPohon: emisiCo2eKg / CO2E_PER_POHON_KG,
        };
      });
      for (const p of ringkasanServer.per_kategori) {
        if (!daftarKategori.some((k) => k.nama_kategori === p.nama_kategori)) {
          const beratKg = Number(p.total_berat_kg);
          const faktor = beratKg > 0 ? Number(p.total_co2e_kg) / beratKg : 0;
          const emisiCo2eKg = bulatkanCo2e(Number(p.total_co2e_kg));
          baris.push({
            idKategori: p.nama_kategori,
            namaKategori: p.nama_kategori,
            jumlahSetoran: p.jumlah_setoran,
            beratKg,
            faktorCo2e: faktor,
            emisiCo2eKg,
            ekuivalenPohon: emisiCo2eKg / CO2E_PER_POHON_KG,
          });
        }
      }
      return baris.sort((a, b) =>
        b.emisiCo2eKg - a.emisiCo2eKg
        || b.beratKg - a.beratKg
        || a.namaKategori.localeCompare(b.namaKategori, 'id'),
      );
    }

    const akumulasi = new Map<string, { beratKg: number; jumlahSetoran: number }>();
    for (const item of [...itemSynced, ...itemPending]) {
      if (item.jenis !== 'setoran') continue;
      const detail = ((item.hasil as any)?.detail ?? (item.data as any)?.detail ?? []) as Array<{
        id_kategori?: string;
        berat_kg?: number;
      }>;
      const kategoriDalamTransaksi = new Set<string>();
      for (const d of detail) {
        if (!d.id_kategori) continue;
        const saatIni = akumulasi.get(d.id_kategori) ?? { beratKg: 0, jumlahSetoran: 0 };
        saatIni.beratKg += Number(d.berat_kg) || 0;
        if (!kategoriDalamTransaksi.has(d.id_kategori)) {
          saatIni.jumlahSetoran += 1;
          kategoriDalamTransaksi.add(d.id_kategori);
        }
        akumulasi.set(d.id_kategori, saatIni);
      }
    }

    return daftarKategori
      .map((k) => {
        const stats = akumulasi.get(k.id_kategori);
        const beratKg = stats?.beratKg ?? 0;
        const emisiCo2eKg = bulatkanCo2e(beratKg * k.faktor_co2e_per_kg);
        return {
          idKategori: k.id_kategori,
          namaKategori: k.nama_kategori,
          jumlahSetoran: stats?.jumlahSetoran ?? 0,
          beratKg,
          faktorCo2e: k.faktor_co2e_per_kg,
          emisiCo2eKg,
          ekuivalenPohon: emisiCo2eKg / CO2E_PER_POHON_KG,
        };
      })
      .sort((a, b) =>
        b.emisiCo2eKg - a.emisiCo2eKg
        || b.beratKg - a.beratKg
        || a.namaKategori.localeCompare(b.namaKategori, 'id'),
      );
  })();

  const totalBeratDampak = rincianDampakCo2e.reduce((acc, b) => acc + b.beratKg, 0);
  const totalEmisiDampak = bulatkanCo2e(rincianDampakCo2e.reduce((acc, b) => acc + b.emisiCo2eKg, 0));
  const totalPohonDampak = totalEmisiDampak / CO2E_PER_POHON_KG;

  /* ══════════════════════════ LOGIN ══════════════════════════════════ */
  if (!user) {
    return (
      <div style={{
        minHeight: '100vh',
        background: `linear-gradient(135deg, #0d3d22 0%, #1a7a45 50%, #22c55e 100%)`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}>
        <div style={{ ...card, width: 380, padding: '40px 36px', boxShadow: C.shadowMd }}>
          {/* logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: `linear-gradient(135deg, ${C.green} 0%, ${C.greenDark} 100%)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(26,122,69,0.4)',
            }}>
              <span style={{ fontSize: 20, color: '#fff' }}>♻</span>
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: '-0.03em', color: C.text }}>TRASHURY</div>
              <div style={{ fontSize: 11, color: C.textMuted, marginTop: 1 }}>Smart Waste Bank System</div>
            </div>
          </div>

          <p style={{ margin: '16px 0 20px', fontSize: 13, color: C.textMuted }}>Masuk untuk memulai sesi kasir</p>

          {pesan && (
            <div style={{
              background: C.redLight, color: C.red,
              padding: '10px 12px', borderRadius: C.radiusSm,
              fontSize: 13, marginBottom: 16,
              borderLeft: `3px solid ${C.red}`,
            }}>{pesan}</div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'grid', gap: 14 }}>
            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Username</span>
              <input style={inputStyle} placeholder="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </label>
            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Password</span>
              <input style={inputStyle} type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            <BtnGreen type="submit" style={{ marginTop: 4 }}>Masuk</BtnGreen>
          </form>
        </div>
      </div>
    );
  }

  /* ══════════════════════════ MAIN LAYOUT ════════════════════════════ */
  const navItems: { key: TabKey; label: string; show: boolean }[] = [
    { key: 'setoran',   label: 'Setoran Sampah',    show: true },
    { key: 'penarikan', label: 'Penarikan Saldo',   show: true },
    { key: 'nasabah',   label: 'Nasabah',            show: true },
    { key: 'dampak',    label: 'Dampak CO2e',        show: true },
    { key: 'pengurus',  label: 'Laporan & Kategori', show: isPengurus },
  ];

  return (
    <div style={{
      height: '100vh', display: 'flex', overflow: 'hidden', maxWidth: '100vw',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      color: C.text, background: C.pageBg,
    }}>

      {/* ── SIDEBAR ── */}
      <aside style={{
        width: 220, flexShrink: 0,
        background: C.sidebarBg,
        display: 'flex', flexDirection: 'column',
        position: 'sticky', top: 0, height: '100vh',
        overflowY: 'auto',
      }}>
        {/* brand */}
        <div style={{ padding: '16px 14px 12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 9,
              background: 'rgba(255,255,255,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '1px solid rgba(255,255,255,0.20)',
            }}>
              <span style={{ fontSize: 18, color: '#4ade80' }}>♻</span>
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#fff', letterSpacing: '-0.02em' }}>TRASHURY</div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', marginTop: 1 }}>Smart Waste Bank</div>
            </div>
          </div>
        </div>

        {/* operator info */}
        <div style={{
          margin: '0 12px 16px',
          padding: '10px 12px',
          background: 'rgba(255,255,255,0.07)',
          borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)',
        }}>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', marginBottom: 2 }}>Operator</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{user.operator.nama}</div>
          {isPengurus && (
            <span style={{
              display: 'inline-block', marginTop: 4,
              background: 'rgba(74,222,128,0.20)', color: '#4ade80',
              borderRadius: 4, padding: '1px 7px', fontSize: 10, fontWeight: 700,
            }}>Pengurus</span>
          )}
        </div>

        {/* status */}
        <div style={{ padding: '0 12px 16px' }}>
          <div style={{
            padding: '7px 10px', borderRadius: 7,
            background: modeOffline ? 'rgba(251,191,36,0.15)' : 'rgba(74,222,128,0.12)',
            border: modeOffline ? '1px solid rgba(251,191,36,0.3)' : '1px solid rgba(74,222,128,0.2)',
            fontSize: 12, fontWeight: 600,
            color: modeOffline ? '#fbbf24' : '#4ade80',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span>{modeOffline ? 'Mode Offline' : 'Terhubung'}</span>
            <span style={{ background: modeOffline ? '#fbbf24' : '#4ade80', color: '#000', borderRadius: 4, padding: '1px 6px', fontSize: 10, fontWeight: 700 }}>
              {itemPending.length} antri
            </span>
          </div>
        </div>

        {/* nav */}
        <nav style={{ padding: '0 8px', flex: 1 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '0 8px', marginBottom: 6 }}>Menu</div>
          {navItems.filter((n) => n.show).map((n) => (
            <NavItem key={n.key} label={n.label} active={tabAktif === n.key} onClick={() => setTabAktif(n.key)} />
          ))}
        </nav>

        {/* footer actions */}
        <div style={{ padding: '16px 8px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <button
            onClick={() => void jalankanSinkronAman()}
            style={{
              display: 'block', width: '100%', textAlign: 'center',
              padding: '8px 12px', borderRadius: 8, marginBottom: 6,
              background: 'rgba(74,222,128,0.15)', color: '#4ade80',
              border: '1px solid rgba(74,222,128,0.25)', fontSize: 13,
              fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
              transition: 'background 0.15s',
            }}
          >Sinkronkan</button>
          <button
            onClick={() => void muatDataMaster()}
            style={{
              display: 'block', width: '100%', textAlign: 'center',
              padding: '8px 12px', borderRadius: 8, marginBottom: 6,
              background: 'transparent', color: 'rgba(255,255,255,0.45)',
              border: '1px solid rgba(255,255,255,0.1)', fontSize: 12,
              fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >Muat Ulang Data</button>
          <button
            onClick={() => { keluar(); setUser(null); }}
            style={{
              display: 'block', width: '100%', textAlign: 'center',
              padding: '8px 12px', borderRadius: 8,
              background: 'rgba(239,68,68,0.12)', color: '#f87171',
              border: '1px solid rgba(239,68,68,0.2)', fontSize: 12,
              fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >Keluar</button>
        </div>
      </aside>

      {/* ── MAIN AREA ── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>

        {/* top bar */}
        <div style={{
          background: `linear-gradient(90deg, #1a4731 0%, #1a7a45 100%)`,
          padding: '16px 20px', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#fff', letterSpacing: '-0.01em' }}>
              {navItems.find((n) => n.key === tabAktif)?.label ?? 'Dashboard'}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 1 }}>
              {new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>
            {itemSynced.length} transaksi tersinkron
          </div>
        </div>

        {/* content */}
        <div style={{ flex: 1, padding: '12px 16px', overflowY: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0 }}>

          {/* notifikasi */}
          {pesan && (
            <div style={{
              background: C.greenLight, color: C.green,
              padding: '8px 12px', borderRadius: C.radiusSm, marginBottom: 10,
              fontSize: 13, fontWeight: 500, flexShrink: 0,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              border: `1px solid ${C.greenMid}`,
            }}>
              {pesan}
              <button onClick={() => setPesan('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.green, fontSize: 18, lineHeight: 1, padding: '0 2px' }}>×</button>
            </div>
          )}

          {/* konflik */}
          {itemKonflik.length > 0 && (
            <div style={{
              background: C.redLight, color: C.red, padding: '8px 12px',
              borderRadius: C.radiusSm, marginBottom: 10, fontSize: 13, flexShrink: 0,
              borderLeft: `3px solid ${C.red}`,
            }}>
              <strong>{itemKonflik.length} konflik perlu diperiksa</strong>
              <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                {itemKonflik.map((item) => (
                  <li key={item.id} style={{ marginBottom: 4 }}>
                    [{item.jenis}] {item.galat?.message ?? 'Terjadi konflik'}{' '}
                    <button onClick={() => void sinkron.cobaLagi(item.id)} style={{
                      marginLeft: 8, background: C.red, color: '#fff', border: 'none',
                      borderRadius: 4, padding: '2px 8px', cursor: 'pointer', fontSize: 11, fontFamily: 'inherit',
                    }}>Coba Lagi</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* stat cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 12, flexShrink: 0 }}>
            <StatCard
              label="Nasabah" value={daftarNasabah.length.toString()} sub="terdaftar"
              grad="linear-gradient(135deg, #1a7a45 0%, #059669 100%)"
              iconColor="rgba(255,255,255,0.75)"
            />
            <StatCard
              label="Kategori" value={daftarKategori.length.toString()} sub="jenis sampah"
              grad="linear-gradient(135deg, #0369a1 0%, #0ea5e9 100%)"
              iconColor="rgba(255,255,255,0.75)"
            />
            <StatCard
              label="Tersinkronisasi" value={itemSynced.length.toString()} sub="transaksi"
              grad="linear-gradient(135deg, #5b21b6 0%, #7c3aed 100%)"
              iconColor="rgba(255,255,255,0.75)"
            />
            <StatCard
              label="Total Tersinkron" value={`Rp ${totalNilaiSynced.toLocaleString('id-ID')}`} sub="nilai transaksi"
              grad="linear-gradient(135deg, #b45309 0%, #f59e0b 100%)"
              iconColor="rgba(255,255,255,0.75)"
            />
          </div>

          {/* ════════ TAB: SETORAN ════════ */}
          {tabAktif === 'setoran' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, flex: 1, minHeight: 0 }}>

              {/* form setoran */}
              <div style={{ ...card, padding: '12px 14px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 0, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 8 }}>Setoran Sampah</div>

                {/* panel AI */}
                <div style={{ marginBottom: 10, border: `1px solid ${C.border}`, borderRadius: C.radiusSm, flexShrink: 0 }}>
                  <div style={{
                    padding: '9px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: `linear-gradient(90deg, #f0fdf4 0%, #dcfce7 100%)`,
                    borderBottom: `1px solid ${C.greenMid}`,
                    borderTopLeftRadius: C.radiusSm, borderTopRightRadius: C.radiusSm,
                  }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: C.green, textTransform: 'uppercase', letterSpacing: '0.07em' }}>Klasifikasi AI</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {(['kamera', 'unggah'] as ModeAI[]).map((m) => (
                        <button key={m} onClick={() => { setModeAI(m); setHasilAiTeks(''); setPreviewUnggah(null); if (kameraAktif) hentikanKamera(); }} style={{
                          background: modeAI === m ? C.green : 'transparent',
                          color: modeAI === m ? '#fff' : C.textMuted,
                          border: `1px solid ${modeAI === m ? C.green : C.border}`,
                          borderRadius: 5, padding: '3px 10px',
                          fontSize: 11, fontWeight: 600, cursor: 'pointer',
                          fontFamily: 'inherit', transition: 'all 0.15s',
                        }}>
                          {m === 'kamera' ? 'Webcam' : 'Unggah'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ padding: 10 }}>
                    {modeAI === 'kamera' && (
                      !kameraAktif
                        ? <BtnOutlineGreen type="button" onClick={() => void mulaiKamera()} style={{ width: '100%' }}>Buka Webcam</BtnOutlineGreen>
                        : (
                          <div style={{ display: 'grid', gap: 8 }}>
                            <video ref={videoRef} style={{ width: '100%', borderRadius: C.radiusSm, background: '#000', display: 'block' }} />
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                              <BtnGreen type="button" onClick={() => void ambilFotoDanPrediksi()} disabled={sedangAnalisis}>
                                {sedangAnalisis ? 'Menganalisis…' : 'Ambil Foto & Analisis'}
                              </BtnGreen>
                              <BtnGhost type="button" onClick={hentikanKamera}>Tutup</BtnGhost>
                            </div>
                          </div>
                        )
                    )}

                    {modeAI === 'unggah' && (
                      <div style={{ display: 'grid', gap: 10 }}>
                        <input ref={inputFileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePilihFile} />
                        {!previewUnggah
                          ? (
                            <button type="button" onClick={() => inputFileRef.current?.click()} style={{
                              width: '100%', padding: '16px 16px',
                              border: `2px dashed ${C.greenMid}`,
                              borderRadius: C.radiusSm, background: '#f0fdf4',
                              color: C.textMuted, fontSize: 12, cursor: 'pointer',
                              fontFamily: 'inherit', textAlign: 'center',
                            }}>
                              Klik untuk memilih gambar
                              <br /><span style={{ fontSize: 11, color: C.textFaint }}>JPG, PNG, WEBP</span>
                            </button>
                          )
                          : (
                            <div style={{ display: 'grid', gap: 8 }}>
                              <div style={{
                                maxHeight: 220, overflowY: 'auto', borderRadius: C.radiusSm,
                                border: `1px solid ${C.border}`, background: '#0f172a',
                              }}>
                                <img ref={imgUnggahRef} src={previewUnggah} alt="pratinjau"
                                  style={{ width: '100%', height: 'auto', display: 'block' }}
                                  crossOrigin="anonymous" />
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                                <BtnGreen type="button" onClick={() => void analisaGambarUnggah()} disabled={sedangAnalisis}>
                                  {sedangAnalisis ? 'Menganalisis…' : 'Analisis Gambar'}
                                </BtnGreen>
                                <BtnGhost type="button" onClick={() => { setPreviewUnggah(null); setHasilAiTeks(''); if (inputFileRef.current) inputFileRef.current.value = ''; }}>Ganti</BtnGhost>
                              </div>
                            </div>
                          )}
                      </div>
                    )}

                    <canvas ref={kanvasFotoRef} style={{ display: 'none' }} />

                    {hasilAiTeks && (
                      <div style={{
                        marginTop: 10, padding: '8px 12px', borderRadius: C.radiusSm,
                        fontSize: 13, fontWeight: 600,
                        background: hasilAiTeks.startsWith('Usulan') ? C.greenLight : C.redLight,
                        color: hasilAiTeks.startsWith('Usulan') ? C.green : C.red,
                        border: `1px solid ${hasilAiTeks.startsWith('Usulan') ? C.greenMid : '#fecaca'}`,
                      }}>{hasilAiTeks}</div>
                    )}
                  </div>
                </div>

                <form onSubmit={handleSetoran} style={{ display: 'grid', gap: 8, flexShrink: 0 }}>
                  <label style={fieldStyle}>
                    <span style={fieldLabelStyle}>Nasabah</span>
                    <select style={inputStyle} value={idNasabahSetor} onChange={(e) => setIdNasabahSetor(e.target.value)}>
                      {daftarNasabah.map((n) => (
                        <option key={n.id_nasabah} value={n.id_nasabah}>
                          {n.nama}{n.total_saldo !== undefined ? ` — Saldo Rp ${Number(n.total_saldo).toLocaleString('id-ID')}` : ''}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={fieldStyle}>
                    <span style={{ ...fieldLabelStyle, display: 'flex', alignItems: 'center', gap: 6 }}>
                      Kategori Sampah
                      <span style={{
                        background: sumberKlasifikasi === 'ai' ? C.greenLight : C.pageBg,
                        color: sumberKlasifikasi === 'ai' ? C.green : C.textFaint,
                        border: `1px solid ${sumberKlasifikasi === 'ai' ? C.green : C.border}`,
                        borderRadius: 4, padding: '1px 6px', fontSize: 10, fontWeight: 700,
                      }}>{sumberKlasifikasi === 'ai' ? 'AI' : 'Manual'}</span>
                    </span>
                    <select style={inputStyle} value={idKategori} onChange={(e) => { setIdKategori(e.target.value); setSumberKlasifikasi('manual'); }}>
                      {daftarKategori.map((k) => (
                        <option key={k.id_kategori} value={k.id_kategori}>
                          {k.nama_kategori} — Rp {Number(k.harga_per_kg).toLocaleString('id-ID')}/kg
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={fieldStyle}>
                    <span style={fieldLabelStyle}>Berat (kg)</span>
                    <input style={inputStyle} type="number" step="0.1" min="0.1" value={beratKg} onChange={(e) => setBeratKg(e.target.value)} />
                  </label>

                  <div style={{
                    background: `linear-gradient(90deg, #f0fdf4, #dcfce7)`,
                    borderRadius: C.radiusSm, padding: '8px 12px',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    border: `1px solid ${C.greenMid}`,
                  }}>
                    <span style={{ fontSize: 13, color: C.textMuted, fontWeight: 500 }}>Total Perkiraan</span>
                    <span style={{ fontSize: 16, fontWeight: 800, color: C.green, letterSpacing: '-0.02em' }}>
                      Rp {perkiraanTotal.toLocaleString('id-ID')}
                    </span>
                  </div>

                  <BtnGreen type="submit" disabled={sedangKirim}>
                    {sedangKirim ? 'Menyimpan…' : 'Simpan Setoran'}
                  </BtnGreen>
                </form>
              </div>

              {/* riwayat */}
              <div style={{ ...card, padding: '12px 14px', overflowY: 'auto', minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 10 }}>Riwayat Transaksi</div>

                {ringkasanServer && (
                  <div style={{ fontSize: 12, color: C.green, background: C.greenLight, padding: '6px 10px', borderRadius: C.radiusSm, marginBottom: 14, border: `1px solid ${C.greenMid}` }}>
                    Laporan server tersedia
                  </div>
                )}

                {itemPending.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: C.amber, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 8 }}>Menunggu Sinkronisasi</div>
                    {itemPending.map((p) => (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', background: C.amberLight, borderRadius: 6, marginBottom: 4, fontSize: 13, border: '1px solid #fde68a' }}>
                        <span style={{ fontWeight: 600, color: C.textSub, textTransform: 'capitalize' }}>{p.jenis}</span>
                        <span style={{ color: C.textFaint, fontSize: 12 }}>menunggu…</span>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: C.green, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 8 }}>Tersinkronisasi</div>
                  {itemSynced.length === 0 && <p style={{ fontSize: 13, color: C.textFaint, margin: 0 }}>Belum ada transaksi.</p>}
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: C.pageBg }}>
                        <th style={{ textAlign: 'left', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Jenis</th>
                        <th style={{ textAlign: 'left', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Nasabah</th>
                        <th style={{ textAlign: 'right', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itemSynced.slice().reverse().slice(0, 10).map((s) => {
                        const h = s.hasil as any;
                        const idNasabah = h?.id_nasabah ?? (s.data as any)?.id_nasabah;
                        const namaNasabah = idNasabah
                          ? (daftarNasabah.find((n) => n.id_nasabah === idNasabah)?.nama ?? idNasabah.slice(0, 8) + '…')
                          : '—';
                        const nilai = h?.total_nominal ?? h?.jumlah_tarik;
                        return (
                        <tr key={s.id} style={{ borderTop: `1px solid ${C.border}` }}>
                          <td style={{ padding: '8px', color: C.textSub, fontWeight: 500, textTransform: 'capitalize' }}>{s.jenis}</td>
                          <td style={{ padding: '8px', color: C.textMuted, fontSize: 12 }}>{namaNasabah}</td>
                          <td style={{ padding: '8px', textAlign: 'right', color: s.jenis === 'penarikan' ? C.red : C.green, fontWeight: 600 }}>
                            {nilai !== undefined
                              ? `${s.jenis === 'penarikan' ? '−' : '+'}Rp ${Number(nilai).toLocaleString('id-ID')}`
                              : '—'}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ════════ TAB: PENARIKAN ════════ */}
          {tabAktif === 'penarikan' && (
            <div style={{ maxWidth: 460 }}>
              <div style={card}>
                <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 18 }}>Penarikan Saldo</div>
                <form onSubmit={handlePenarikan} style={{ display: 'grid', gap: 14 }}>
                  <label style={fieldStyle}>
                    <span style={fieldLabelStyle}>Nasabah</span>
                    <select style={inputStyle} value={idNasabahTarik} onChange={(e) => setIdNasabahTarik(e.target.value)}>
                      {daftarNasabah.map((n) => (
                        <option key={n.id_nasabah} value={n.id_nasabah}>{n.nama}</option>
                      ))}
                    </select>
                  </label>
                  <label style={fieldStyle}>
                    <span style={fieldLabelStyle}>Jumlah (Rp)</span>
                    <input style={inputStyle} type="number" min="1000" step="500" value={jumlahTarik} onChange={(e) => setJumlahTarik(e.target.value)} />
                  </label>
                  <div style={{
                    background: 'linear-gradient(90deg, #fef2f2, #fee2e2)',
                    borderRadius: C.radiusSm, padding: '12px 14px',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    border: '1px solid #fecaca',
                  }}>
                    <span style={{ fontSize: 13, color: C.textMuted, fontWeight: 500 }}>Jumlah Ditarik</span>
                    <span style={{ fontSize: 20, fontWeight: 800, color: C.red, letterSpacing: '-0.02em' }}>
                      Rp {Number(jumlahTarik || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <BtnRed type="submit" disabled={sedangKirim} style={{ width: '100%', padding: '10px 16px', fontSize: 14 }}>
                    {sedangKirim ? 'Menyimpan…' : 'Simpan Penarikan'}
                  </BtnRed>
                </form>
              </div>
            </div>
          )}

          {/* ════════ TAB: NASABAH ════════ */}
          {tabAktif === 'nasabah' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 16, flex: 1, minHeight: 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0, overflowY: 'auto' }}>
                <div style={card}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 14 }}>
                    {jenisDaftar === 'nasabah'
                      ? 'Daftarkan Nasabah Baru'
                      : jenisDaftar === 'operator'
                        ? 'Daftarkan Akun Operator'
                        : 'Daftarkan Akun Pengurus'}
                  </div>

                  {isPengurus && (
                    <label style={{ ...fieldStyle, marginBottom: 12 }}>
                      <span style={fieldLabelStyle}>Jenis Pendaftaran</span>
                      <select
                        style={inputStyle}
                        value={jenisDaftar}
                        onChange={(e) => setJenisDaftar(e.target.value as JenisPendaftaran)}
                      >
                        <option value="nasabah">Nasabah</option>
                        <option value="operator">Akun Operator</option>
                        <option value="pengurus">Akun Pengurus</option>
                      </select>
                    </label>
                  )}

                  {(!isPengurus || jenisDaftar === 'nasabah') ? (
                    <form onSubmit={handleNasabahBaru} style={{ display: 'grid', gap: 14 }}>
                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Nama Lengkap</span>
                        <input style={inputStyle} placeholder="Contoh: Budi Santoso" value={namaNasabahBaru} onChange={(e) => setNamaNasabahBaru(e.target.value)} />
                      </label>
                      <BtnGreen type="submit" disabled={sedangKirim}>
                        {sedangKirim ? 'Mendaftarkan…' : 'Daftarkan Nasabah'}
                      </BtnGreen>
                    </form>
                  ) : (
                    <form onSubmit={handleAkunBaru} style={{ display: 'grid', gap: 12 }}>
                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Nama Lengkap</span>
                        <input
                          style={inputStyle}
                          placeholder={jenisDaftar === 'operator' ? 'Contoh: Sari Kasir' : 'Contoh: Andi Pengurus'}
                          value={namaAkunBaru}
                          onChange={(e) => setNamaAkunBaru(e.target.value)}
                          required
                        />
                      </label>
                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Username</span>
                        <input
                          style={inputStyle}
                          placeholder="Minimal 3 karakter (huruf/angka)"
                          value={usernameAkunBaru}
                          onChange={(e) => setUsernameAkunBaru(e.target.value)}
                          minLength={3}
                          required
                        />
                      </label>
                      <label style={fieldStyle}>
                        <span style={fieldLabelStyle}>Kata Sandi</span>
                        <input
                          style={inputStyle}
                          type="password"
                          placeholder="Minimal 8 karakter"
                          value={passwordAkunBaru}
                          onChange={(e) => setPasswordAkunBaru(e.target.value)}
                          minLength={8}
                          required
                        />
                      </label>
                      <BtnGreen type="submit" disabled={sedangKirim}>
                        {sedangKirim
                          ? 'Mendaftarkan…'
                          : jenisDaftar === 'operator'
                            ? 'Daftarkan Akun Operator'
                            : 'Daftarkan Akun Pengurus'}
                      </BtnGreen>
                    </form>
                  )}
                </div>

                {detailSaldoNasabah && (
                  <div style={card}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 12 }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{detailSaldoNasabah.saldo.nama}</div>
                        <div style={{ fontSize: 12, color: C.textMuted }}>Rincian Saldo & Buku Tabungan</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailSaldoNasabah(null)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textMuted, fontSize: 18, lineHeight: 1 }}
                      >×</button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                      <div style={{ background: C.greenLight, border: `1px solid ${C.greenMid}`, borderRadius: C.radiusSm, padding: '8px 10px' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: C.green, textTransform: 'uppercase' }}>Saldo</div>
                        <div style={{ fontSize: 15, fontWeight: 800, color: C.greenDark }}>
                          Rp {Number(detailSaldoNasabah.saldo.total_saldo).toLocaleString('id-ID')}
                        </div>
                      </div>
                      <div style={{ background: C.blueLight, border: '1px solid #bae6fd', borderRadius: C.radiusSm, padding: '8px 10px' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: '#0369a1', textTransform: 'uppercase' }}>Total CO₂e</div>
                        <div style={{ fontSize: 15, fontWeight: 800, color: '#0c4a6e' }}>
                          {Number(detailSaldoNasabah.saldo.total_co2e).toLocaleString('id-ID', { maximumFractionDigits: 4 })} kg
                        </div>
                      </div>
                    </div>
                    <BtnOutlineGreen
                      type="button"
                      onClick={() => void handleUnduhBukuTabungan(detailSaldoNasabah.saldo.id_nasabah, detailSaldoNasabah.saldo.nama)}
                      style={{ width: '100%', padding: '6px 10px', fontSize: 12, marginBottom: 10 }}
                    >Unduh Buku Tabungan (PDF)</BtnOutlineGreen>
                    {detailSaldoNasabah.buku.length === 0 ? (
                      <div style={{ fontSize: 12, color: C.textFaint }}>Belum ada riwayat buku tabungan.</div>
                    ) : (
                      <div style={{ maxHeight: 160, overflowY: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <tbody>
                            {detailSaldoNasabah.buku.map((b) => (
                              <tr key={`${b.jenis}-${b.id_acuan}`} style={{ borderTop: `1px solid ${C.border}` }}>
                                <td style={{ padding: '6px 4px', color: C.textMuted }}>
                                  {new Date(b.tanggal).toLocaleDateString('id-ID')}
                                </td>
                                <td style={{ padding: '6px 4px', textTransform: 'capitalize', color: C.textSub }}>{b.jenis}</td>
                                <td style={{ padding: '6px 4px', textAlign: 'right', fontWeight: 600, color: b.jenis === 'penarikan' ? C.red : C.green }}>
                                  {b.jenis === 'penarikan' ? '−' : '+'}Rp {Number(b.nominal).toLocaleString('id-ID')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div style={{ ...card, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14, flexShrink: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setSubTabDaftar('nasabah')}
                      style={{
                        background: (!isPengurus || subTabDaftar === 'nasabah') ? C.green : 'transparent',
                        color: (!isPengurus || subTabDaftar === 'nasabah') ? '#fff' : C.textMuted,
                        border: `1px solid ${(!isPengurus || subTabDaftar === 'nasabah') ? C.green : C.border}`,
                        borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 700,
                        cursor: 'pointer', fontFamily: 'inherit',
                      }}
                    >
                      Daftar Nasabah ({daftarNasabah.length})
                    </button>
                    {isPengurus && (
                      <button
                        type="button"
                        onClick={() => setSubTabDaftar('petugas')}
                        style={{
                          background: subTabDaftar === 'petugas' ? C.green : 'transparent',
                          color: subTabDaftar === 'petugas' ? '#fff' : C.textMuted,
                          border: `1px solid ${subTabDaftar === 'petugas' ? C.green : C.border}`,
                          borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 700,
                          cursor: 'pointer', fontFamily: 'inherit',
                        }}
                      >
                        Akun Petugas ({daftarPetugas.length})
                      </button>
                    )}
                  </div>
                  {(!isPengurus || subTabDaftar === 'nasabah') && (
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.green, background: C.greenLight, border: `1px solid ${C.greenMid}`, borderRadius: 6, padding: '4px 10px' }}>
                      Total Saldo: Rp {daftarNasabah.reduce((acc, n) => acc + Number(n.total_saldo ?? 0), 0).toLocaleString('id-ID')}
                    </div>
                  )}
                </div>
                <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
                  {isPengurus && subTabDaftar === 'petugas' ? (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead style={{ position: 'sticky', top: 0 }}>
                        <tr style={{ background: C.surface }}>
                          <th style={{ textAlign: 'left', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: `1px solid ${C.border}` }}>#</th>
                          <th style={{ textAlign: 'left', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: `1px solid ${C.border}` }}>Nama</th>
                          <th style={{ textAlign: 'left', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: `1px solid ${C.border}` }}>Username</th>
                          <th style={{ textAlign: 'center', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: `1px solid ${C.border}` }}>Peran</th>
                        </tr>
                      </thead>
                      <tbody>
                        {daftarPetugas.map((p, i) => (
                          <tr key={p.id_operator} style={{ borderTop: i > 0 ? `1px solid ${C.border}` : 'none' }}>
                            <td style={{ padding: '9px 8px', color: C.textFaint }}>{i + 1}</td>
                            <td style={{ padding: '9px 8px', fontWeight: 500, color: C.textSub }}>{p.nama}</td>
                            <td style={{ padding: '9px 8px', color: C.textMuted }}>@{p.username}</td>
                            <td style={{ padding: '9px 8px', textAlign: 'center' }}>
                              <span style={{
                                display: 'inline-block', padding: '2px 8px', borderRadius: 5, fontSize: 11, fontWeight: 700,
                                textTransform: 'capitalize',
                                background: p.peran === 'pengurus' ? C.violetLight : C.greenLight,
                                color: p.peran === 'pengurus' ? C.violet : C.green,
                              }}>{p.peran}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead style={{ position: 'sticky', top: 0 }}>
                        <tr style={{ background: C.surface }}>
                          <th style={{ textAlign: 'left', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: `1px solid ${C.border}` }}>#</th>
                          <th style={{ textAlign: 'left', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: `1px solid ${C.border}` }}>Nama</th>
                          <th style={{ textAlign: 'right', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: `1px solid ${C.border}` }}>Saldo</th>
                          <th style={{ textAlign: 'center', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: `1px solid ${C.border}` }}>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {daftarNasabah.map((n, i) => (
                          <tr key={n.id_nasabah} style={{ borderTop: i > 0 ? `1px solid ${C.border}` : 'none' }}>
                            <td style={{ padding: '9px 8px', color: C.textFaint }}>{i + 1}</td>
                            <td style={{ padding: '9px 8px', fontWeight: 500, color: C.textSub }}>{n.nama}</td>
                            <td style={{ padding: '9px 8px', textAlign: 'right', color: C.green, fontWeight: 600 }}>
                              {`Rp ${Number(n.total_saldo ?? 0).toLocaleString('id-ID')}`}
                            </td>
                            <td style={{ padding: '9px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              <button
                                type="button"
                                onClick={() => void handleLihatSaldo(n)}
                                disabled={sedangMuatSaldo}
                                title="Lihat saldo dan buku tabungan"
                                style={{
                                  background: 'none', border: `1px solid ${C.green}`,
                                  color: C.green, borderRadius: 5,
                                  padding: '2px 8px', fontSize: 11,
                                  fontWeight: 600, cursor: sedangMuatSaldo ? 'wait' : 'pointer',
                                  fontFamily: 'inherit', marginRight: isPengurus ? 6 : 0,
                                }}
                              >Buku</button>
                              {isPengurus && (
                                <button
                                  onClick={() => void handleHapusNasabah(n.id_nasabah, n.nama)}
                                  disabled={sedangKirim}
                                  title="Hapus nasabah"
                                  style={{
                                    background: 'none', border: `1px solid ${C.red}`,
                                    color: C.red, borderRadius: 5,
                                    padding: '2px 10px', fontSize: 11,
                                    fontWeight: 600, cursor: sedangKirim ? 'not-allowed' : 'pointer',
                                    fontFamily: 'inherit',
                                  }}
                                >Hapus</button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ════════ TAB: DAMPAK CO2E ════════ */}
          {tabAktif === 'dampak' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, minHeight: 0 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, flexShrink: 0 }}>
                <StatCard
                  label="Total Sampah Disetor"
                  value={`${totalBeratDampak.toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg`}
                  sub={modeDampakEfektif === 'server' ? `rekap server ${bulanLaporan}` : 'antrean lokal'}
                  grad="linear-gradient(135deg, #0369a1 0%, #0ea5e9 100%)"
                  iconColor="rgba(255,255,255,0.75)"
                />
                <StatCard
                  label="Emisi CO₂e Dihindari"
                  value={`${totalEmisiDampak.toLocaleString('id-ID', { maximumFractionDigits: 4 })} kg`}
                  sub="berat × faktor emisi kategori"
                  grad="linear-gradient(135deg, #1a7a45 0%, #10b981 100%)"
                  iconColor="rgba(255,255,255,0.75)"
                />
                <StatCard
                  label="Pohon Diselamatkan"
                  value={`${totalPohonDampak.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} pohon`}
                  sub={`asumsi 1 pohon ≈ ${CO2E_PER_POHON_KG.toLocaleString('id-ID')} kg CO₂e/thn`}
                  grad="linear-gradient(135deg, #15803d 0%, #22c55e 100%)"
                  iconColor="rgba(255,255,255,0.75)"
                />
              </div>

              <div style={{ ...card, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14, flexShrink: 0 }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Rincian Dampak CO₂e per Kategori</div>
                    <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>
                      {modeDampakEfektif === 'server'
                        ? `Menghitung total berat setoran server (${bulanLaporan}) × faktor emisi kategori`
                        : 'Menghitung total berat setoran antrean lokal (tersinkron + menunggu) × faktor emisi kategori'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        disabled={!ringkasanServer}
                        onClick={() => setSumberDampak('server')}
                        style={{
                          background: modeDampakEfektif === 'server' ? C.green : 'transparent',
                          color: modeDampakEfektif === 'server' ? '#fff' : (!ringkasanServer ? C.textFaint : C.textMuted),
                          border: `1px solid ${modeDampakEfektif === 'server' ? C.green : C.border}`,
                          borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 600,
                          cursor: ringkasanServer ? 'pointer' : 'not-allowed', fontFamily: 'inherit',
                        }}
                      >Rekap Server</button>
                      <button
                        type="button"
                        onClick={() => setSumberDampak('lokal')}
                        style={{
                          background: modeDampakEfektif === 'lokal' ? C.green : 'transparent',
                          color: modeDampakEfektif === 'lokal' ? '#fff' : C.textMuted,
                          border: `1px solid ${modeDampakEfektif === 'lokal' ? C.green : C.border}`,
                          borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 600,
                          cursor: 'pointer', fontFamily: 'inherit',
                        }}
                      >Antrean Lokal</button>
                    </div>
                    {modeDampakEfektif === 'server' && (
                      <input
                        type="month"
                        value={bulanLaporan}
                        onChange={(e) => {
                          const baru = e.target.value;
                          setBulanLaporan(baru);
                          void muatRekapBulanan(baru);
                        }}
                        style={{ ...inputStyle, width: 'auto' }}
                      />
                    )}
                  </div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead style={{ position: 'sticky', top: 0 }}>
                      <tr style={{ background: C.pageBg }}>
                        <th style={{ textAlign: 'left', padding: '7px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Kategori</th>
                        <th style={{ textAlign: 'right', padding: '7px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Setoran</th>
                        <th style={{ textAlign: 'right', padding: '7px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Berat (kg)</th>
                        <th style={{ textAlign: 'right', padding: '7px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Faktor CO₂e/kg</th>
                        <th style={{ textAlign: 'right', padding: '7px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>CO₂e Dihindari</th>
                        <th style={{ textAlign: 'right', padding: '7px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Ekuivalen Pohon</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rincianDampakCo2e.map((b) => (
                        <tr key={b.idKategori} style={{ borderTop: `1px solid ${C.border}` }}>
                          <td style={{ padding: '9px 8px', fontWeight: 500, color: C.textSub }}>{b.namaKategori}</td>
                          <td style={{ padding: '9px 8px', textAlign: 'right', color: C.textMuted }}>{b.jumlahSetoran.toLocaleString('id-ID')}</td>
                          <td style={{ padding: '9px 8px', textAlign: 'right', color: C.textSub, fontWeight: 500 }}>
                            {b.beratKg.toLocaleString('id-ID', { maximumFractionDigits: 2 })}
                          </td>
                          <td style={{ padding: '9px 8px', textAlign: 'right', color: C.textMuted }}>
                            {b.faktorCo2e.toLocaleString('id-ID', { maximumFractionDigits: 4 })}
                          </td>
                          <td style={{ padding: '9px 8px', textAlign: 'right', color: C.green, fontWeight: 700 }}>
                            {b.emisiCo2eKg.toLocaleString('id-ID', { maximumFractionDigits: 4 })} kg
                          </td>
                          <td style={{ padding: '9px 8px', textAlign: 'right', color: C.greenDark, fontWeight: 600 }}>
                            {b.ekuivalenPohon.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} pohon
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ borderTop: `2px solid ${C.border}`, background: C.greenLight }}>
                        <td style={{ padding: '10px 8px', fontWeight: 700, color: C.text }}>Total</td>
                        <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, color: C.textMuted }}>—</td>
                        <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, color: C.text }}>
                          {totalBeratDampak.toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg
                        </td>
                        <td style={{ padding: '10px 8px', textAlign: 'right', color: C.textMuted }}>—</td>
                        <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 800, color: C.green }}>
                          {totalEmisiDampak.toLocaleString('id-ID', { maximumFractionDigits: 4 })} kg
                        </td>
                        <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 800, color: C.greenDark }}>
                          {totalPohonDampak.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} pohon
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ════════ TAB: PENGURUS ════════ */}
          {tabAktif === 'pengurus' && isPengurus && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr', gap: 16, flex: 1, minHeight: 0 }}>
              <div style={{ ...card, overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Ringkasan Laporan</div>
                  <input
                    type="month"
                    value={bulanLaporan}
                    onChange={(e) => {
                      const baru = e.target.value;
                      setBulanLaporan(baru);
                      void muatRekapBulanan(baru);
                    }}
                    style={{ ...inputStyle, width: 'auto' }}
                  />
                </div>

                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap',
                  padding: '10px 12px', borderRadius: C.radiusSm, background: C.greenLight,
                  border: `1px solid ${C.greenMid}`, marginBottom: 14,
                }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.greenDark }}>Unduh Laporan DLH</div>
                    <div style={{ fontSize: 11, color: C.textMuted }}>Rekap bulanan periode {bulanLaporan}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <BtnOutlineGreen
                      type="button"
                      disabled={sedangUnduh !== null}
                      onClick={() => void handleUnduhLaporanDlh('csv')}
                      style={{ padding: '5px 10px', fontSize: 12 }}
                    >
                      {sedangUnduh === 'csv' ? 'Mengunduh…' : 'Unduh CSV'}
                    </BtnOutlineGreen>
                    <BtnGreen
                      type="button"
                      disabled={sedangUnduh !== null}
                      onClick={() => void handleUnduhLaporanDlh('pdf')}
                      style={{ width: 'auto', padding: '5px 12px', fontSize: 12 }}
                    >
                      {sedangUnduh === 'pdf' ? 'Mengunduh…' : 'Unduh PDF'}
                    </BtnGreen>
                  </div>
                </div>

                {ringkasanServer ? (
                  <>
                    <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 10 }}>
                      Periode {ringkasanServer.bulan} ({ringkasanServer.zona_waktu})
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <tbody>
                        {([
                          ['Jumlah setoran', `${ringkasanServer.ringkasan.jumlah_setoran.toLocaleString('id-ID')} transaksi`],
                          ['Nasabah yang menyetor', `${ringkasanServer.ringkasan.jumlah_nasabah_menyetor.toLocaleString('id-ID')} nasabah`],
                          ['Total berat sampah', `${ringkasanServer.ringkasan.total_berat_kg.toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg`],
                          ['Total nilai setoran', `Rp ${ringkasanServer.ringkasan.total_nilai_rupiah.toLocaleString('id-ID')}`],
                          ['Estimasi emisi CO₂e', `${ringkasanServer.ringkasan.total_co2e_kg.toLocaleString('id-ID', { maximumFractionDigits: 4 })} kg`],
                          ['Jumlah penarikan', `${ringkasanServer.ringkasan.jumlah_penarikan.toLocaleString('id-ID')} transaksi`],
                          ['Total penarikan saldo', `Rp ${ringkasanServer.ringkasan.total_penarikan_rupiah.toLocaleString('id-ID')}`],
                        ] as const).map(([label, nilai]) => (
                          <tr key={label} style={{ borderTop: `1px solid ${C.border}` }}>
                            <td style={{ padding: '10px 8px', color: C.textMuted, fontWeight: 500 }}>{label}</td>
                            <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, color: C.text }}>{nilai}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <p style={{ color: C.textFaint, fontSize: 13, margin: 0 }}>Data laporan server tidak tersedia.</p>
                )}
              </div>

              <div style={{ ...card, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14, flexShrink: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Kategori Sampah & Atur Harga</div>
                  <BtnOutlineGreen
                    type="button"
                    onClick={() => setTampilTambahKategori((v) => !v)}
                    style={{ padding: '5px 10px', fontSize: 12 }}
                  >
                    {tampilTambahKategori ? 'Tutup' : '+ Tambah Kategori'}
                  </BtnOutlineGreen>
                </div>

                {tampilTambahKategori && (
                  <form onSubmit={handleTambahKategori} style={{
                    display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr auto', gap: 8, alignItems: 'end',
                    padding: 10, marginBottom: 12, borderRadius: C.radiusSm, background: C.pageBg, border: `1px solid ${C.border}`,
                    flexShrink: 0,
                  }}>
                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Nama</span>
                      <input style={inputStyle} placeholder="Misal: Kardus" value={namaKategoriBaru} onChange={(e) => setNamaKategoriBaru(e.target.value)} required />
                    </label>
                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Harga/kg</span>
                      <input style={inputStyle} type="number" min="0" step="100" value={hargaKategoriBaru} onChange={(e) => setHargaKategoriBaru(e.target.value)} required />
                    </label>
                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>CO₂e/kg</span>
                      <input style={inputStyle} type="number" min="0" step="0.01" value={co2eKategoriBaru} onChange={(e) => setCo2eKategoriBaru(e.target.value)} required />
                    </label>
                    <BtnGreen type="submit" disabled={sedangKirim} style={{ width: 'auto', padding: '7px 12px' }}>
                      Tambah
                    </BtnGreen>
                  </form>
                )}

                <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead style={{ position: 'sticky', top: 0 }}>
                      <tr style={{ background: C.pageBg }}>
                        <th style={{ textAlign: 'left', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Kategori</th>
                        <th style={{ textAlign: 'right', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Harga/kg</th>
                        <th style={{ textAlign: 'right', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>CO₂e/kg</th>
                        <th style={{ textAlign: 'center', padding: '6px 8px', color: C.textMuted, fontWeight: 600, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(daftarKategoriSemua.length > 0 ? daftarKategoriSemua : daftarKategori).map((k) => {
                        const sedangEdit = idKategoriEdit === k.id_kategori;
                        return (
                          <tr key={k.id_kategori} style={{ borderTop: `1px solid ${C.border}`, opacity: k.aktif ? 1 : 0.55 }}>
                            <td style={{ padding: '9px 8px', fontWeight: 500, color: C.textSub }}>
                              {k.nama_kategori}
                              {!k.aktif && (
                                <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 5px', borderRadius: 4, background: C.redLight, color: C.red, fontWeight: 700 }}>
                                  Nonaktif
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '9px 8px', textAlign: 'right', color: C.green, fontWeight: 600 }}>
                              {sedangEdit ? (
                                <input
                                  type="number" min="0" step="50"
                                  value={hargaEdit}
                                  onChange={(e) => setHargaEdit(e.target.value)}
                                  style={{ ...inputStyle, width: 92, textAlign: 'right', padding: '4px 6px' }}
                                />
                              ) : (
                                `Rp ${Number(k.harga_per_kg).toLocaleString('id-ID')}`
                              )}
                            </td>
                            <td style={{ padding: '9px 8px', textAlign: 'right', color: C.textMuted }}>
                              {sedangEdit ? (
                                <input
                                  type="number" min="0" step="0.01"
                                  value={co2eEdit}
                                  onChange={(e) => setCo2eEdit(e.target.value)}
                                  style={{ ...inputStyle, width: 72, textAlign: 'right', padding: '4px 6px' }}
                                />
                              ) : (
                                k.faktor_co2e_per_kg
                              )}
                            </td>
                            <td style={{ padding: '9px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              {sedangEdit ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={sedangKirim}
                                    onClick={() => void handleSimpanKategori(k)}
                                    style={{
                                      background: C.green, border: 'none', color: '#fff',
                                      borderRadius: 5, padding: '3px 8px', fontSize: 11,
                                      fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', marginRight: 4,
                                    }}
                                  >Simpan</button>
                                  <button
                                    type="button"
                                    onClick={() => setIdKategoriEdit(null)}
                                    style={{
                                      background: 'none', border: `1px solid ${C.border}`, color: C.textMuted,
                                      borderRadius: 5, padding: '2px 8px', fontSize: 11,
                                      fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                                    }}
                                  >Batal</button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => mulaiEditKategori(k)}
                                    style={{
                                      background: 'none', border: `1px solid ${C.green}`, color: C.green,
                                      borderRadius: 5, padding: '2px 8px', fontSize: 11,
                                      fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', marginRight: 4,
                                    }}
                                  >Atur Harga</button>
                                  <button
                                    type="button"
                                    disabled={sedangKirim}
                                    onClick={() => void handleToggleAktifKategori(k)}
                                    style={{
                                      background: 'none', border: `1px solid ${k.aktif ? C.amber : C.green}`,
                                      color: k.aktif ? C.amber : C.green,
                                      borderRadius: 5, padding: '2px 7px', fontSize: 11,
                                      fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                                    }}
                                  >{k.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>{/* end content */}
      </div>{/* end main area */}
    </div>
  );
}
