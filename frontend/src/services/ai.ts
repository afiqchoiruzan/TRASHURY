import { prediksiSampahHybrid } from './aiKlasifikasi';
import type { KandidatPrediksiAi, ModeInferensiAi } from '@trashury/shared';

export interface HasilKlasifikasiGambar {
  label: string;
  skor: number;
  mode: ModeInferensiAi;
  latencyMs: number;
  peringatan: string[];
  kandidatTeratas: KandidatPrediksiAi[];
}

function sumberKeBlob(sumber: HTMLImageElement | HTMLCanvasElement): Promise<Blob> {
  if (sumber instanceof HTMLCanvasElement) {
    return new Promise((resolve, reject) => {
      sumber.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Gagal mengonversi kanvas ke gambar'))),
        'image/jpeg',
        0.9,
      );
    });
  }

  const w = sumber.naturalWidth || sumber.width || 384;
  const h = sumber.naturalHeight || sumber.height || 384;
  const kanvas = document.createElement('canvas');
  kanvas.width = w;
  kanvas.height = h;
  const ctx = kanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  ctx.drawImage(sumber, 0, 0, w, h);

  return new Promise((resolve, reject) => {
    kanvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Gagal mengonversi gambar ke blob'))),
      'image/jpeg',
      0.9,
    );
  });
}

/**
 * Mengklasifikasikan gambar sampah menggunakan arsitektur Hybrid Cloud-Edge:
 * Online -> Cloud SigLIP-SO400M (Hugging Face Spaces, timeout 5 detik)
 * Offline / timeout -> fallback otomatis ke Edge EfficientNet-B2 ONNX lokal.
 */
export async function klasifikasiGambar(
  sumber: HTMLImageElement | HTMLCanvasElement,
  beratKg = 1.0,
): Promise<HasilKlasifikasiGambar> {
  const blob = await sumberKeBlob(sumber);
  const hasil = await prediksiSampahHybrid(blob, beratKg);
  return {
    label: hasil.label_model,
    skor: hasil.confidence,
    mode: hasil.mode,
    latencyMs: hasil.latency_ms,
    peringatan: hasil.peringatan_kontaminasi,
    kandidatTeratas: hasil.kandidat_teratas,
  };
}
