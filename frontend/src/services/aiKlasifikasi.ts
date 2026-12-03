import { Client, handle_file } from '@gradio/client';
import * as ort from 'onnxruntime-web';
import {
  KONFIGURASI_HYBRID_AI,
  KONFIGURASI_PREPROCESSING_AI,
  klasifikasiHybridAi,
  terjemahkanLogitsKlasifikasi,
  validasiResponCloudAi,
  type HasilKlasifikasiAi,
  type HasilKlasifikasiHybrid,
  type KategoriSampah,
} from '@trashury/shared';

let sesiEdgeCache: ort.InferenceSession | null = null;
let klienGradioCache: Client | null = null;

async function dapatkanSesiEdge(): Promise<ort.InferenceSession> {
  if (!sesiEdgeCache) {
    sesiEdgeCache = await ort.InferenceSession.create(
      KONFIGURASI_HYBRID_AI.edgeModelPath,
      { executionProviders: ['wasm'] },
    );
  }
  return sesiEdgeCache;
}

async function gambarKeTensorEdge(blob: Blob): Promise<ort.Tensor> {
  const { lebar, tinggi, mean, std } = KONFIGURASI_PREPROCESSING_AI.klasifikasi;
  const bitmap = await createImageBitmap(blob);

  const canvas = document.createElement('canvas');
  canvas.width = lebar;
  canvas.height = tinggi;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  ctx.drawImage(bitmap, 0, 0, lebar, tinggi);
  bitmap.close();

  const { data } = ctx.getImageData(0, 0, lebar, tinggi);
  const luas = lebar * tinggi;
  const floatData = new Float32Array(3 * luas);

  for (let i = 0; i < luas; i++) {
    const r = data[i * 4]! / 255;
    const g = data[i * 4 + 1]! / 255;
    const b = data[i * 4 + 2]! / 255;
    floatData[i] = (r - mean[0]) / std[0];
    floatData[luas + i] = (g - mean[1]) / std[1];
    floatData[2 * luas + i] = (b - mean[2]) / std[2];
  }

  return new ort.Tensor('float32', floatData, [1, 3, tinggi, lebar]);
}

async function jalankanCloudSiglip(blob: Blob, beratKg: number): Promise<HasilKlasifikasiAi> {
  if (!klienGradioCache) {
    klienGradioCache = await Client.connect(KONFIGURASI_HYBRID_AI.cloudSpaceId);
  }
  const res = await klienGradioCache.predict(KONFIGURASI_HYBRID_AI.cloudApiEndpoint, {
    image: handle_file(blob),
    berat_kg: beratKg,
  });
  const data = res.data as unknown[];
  return validasiResponCloudAi(data[1]);
}

async function jalankanEdgeOnnx(blob: Blob): Promise<HasilKlasifikasiAi> {
  const sesi = await dapatkanSesiEdge();
  const tensor = await gambarKeTensorEdge(blob);
  const inputName = sesi.inputNames[0] ?? 'input';
  const outputMap = await sesi.run({ [inputName]: tensor });
  const outputName = sesi.outputNames[0] ?? 'output';
  const logits = Array.from(outputMap[outputName]!.data as Float32Array);
  return terjemahkanLogitsKlasifikasi(logits, 3);
}

/**
 * Menjalankan klasifikasi sampah Hybrid Cloud-Edge:
 * Online -> Hugging Face Spaces (SigLIP-SO400M, timeout 5 detik)
 * Offline / timeout -> fallback otomatis ke Edge EfficientNet-B2 ONNX lokal.
 */
export async function prediksiSampahHybrid(
  fotoBlob: Blob,
  beratKg = 1.0,
): Promise<HasilKlasifikasiHybrid> {
  return klasifikasiHybridAi({
    isOnline: navigator.onLine,
    timeoutMs: KONFIGURASI_HYBRID_AI.cloudTimeoutMs,
    panggilCloud: () => jalankanCloudSiglip(fotoBlob, beratKg),
    panggilEdge: () => jalankanEdgeOnnx(fotoBlob),
  });
}

/**
 * Mencocokkan kategori hasil AI ke daftar kategori aktif dari server (berdasarkan UUID atau nama).
 */
export function cocokkanKategoriSistem(
  daftarKategori: KategoriSampah[],
  idKategoriAi: string,
  namaKategoriAi: string,
): KategoriSampah | undefined {
  return (
    daftarKategori.find((k) => k.id_kategori === idKategoriAi) ??
    daftarKategori.find(
      (k) => k.nama_kategori.toLowerCase() === namaKategoriAi.toLowerCase(),
    )
  );
}
