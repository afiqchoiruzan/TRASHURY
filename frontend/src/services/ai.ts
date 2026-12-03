import * as ort from 'onnxruntime-web';

let sesiOnnx: ort.InferenceSession | null = null;
let daftarLabel: string[] = [];

async function muatModel() {
  if (!sesiOnnx) {
    sesiOnnx = await ort.InferenceSession.create('/models/klasifikasi-sampah-v3.onnx', {
      executionProviders: ['wasm'],
      extra: { session: { inter_op_num_threads: 1, intra_op_num_threads: 1 } },
    } as ort.InferenceSession.SessionOptions);
    const res = await fetch('/models/labels.txt');
    if (!res.ok) {
      throw new Error(`Gagal memuat labels.txt (HTTP ${res.status})`);
    }
    const teks = await res.text();
    daftarLabel = teks.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }
  return { sesiOnnx, daftarLabel };
}

export async function klasifikasiGambar(sumber: HTMLImageElement | HTMLCanvasElement) {
  const { sesiOnnx, daftarLabel } = await muatModel();
  const ukuran = 260;
  const kanvas = document.createElement('canvas');
  kanvas.width = ukuran;
  kanvas.height = ukuran;
  const ctx = kanvas.getContext('2d')!;
  ctx.drawImage(sumber, 0, 0, ukuran, ukuran);

  const { data } = ctx.getImageData(0, 0, ukuran, ukuran);
  const tensorData = new Float32Array(3 * ukuran * ukuran);
  for (let i = 0; i < ukuran * ukuran; i++) {
    tensorData[i] = data[i * 4] / 255;
    tensorData[ukuran * ukuran + i] = data[i * 4 + 1] / 255;
    tensorData[2 * ukuran * ukuran + i] = data[i * 4 + 2] / 255;
  }

  const inputName = sesiOnnx.inputNames[0];
  const tensor = new ort.Tensor('float32', tensorData, [1, 3, ukuran, ukuran]);
  const hasil = await sesiOnnx.run({ [inputName]: tensor });
  const output = hasil[sesiOnnx.outputNames[0]].data as Float32Array;

  // Softmax agar skor menjadi probabilitas (0–1)
  const maxLogit = Math.max(...Array.from(output));
  const exps = Array.from(output).map((v) => Math.exp(v - maxLogit));
  const sumExps = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((v) => v / sumExps);

  let indeksTerbaik = 0;
  for (let i = 1; i < probs.length; i++) {
    if (probs[i] > probs[indeksTerbaik]) indeksTerbaik = i;
  }

  return {
    label: daftarLabel[indeksTerbaik] ?? 'Tidak diketahui',
    skor: probs[indeksTerbaik] ?? 0,
  };
}