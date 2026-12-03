import PDFDocument from 'pdfkit';
import type { BarisBuku, RingkasanSaldo } from '../db/bukuTabungan.js';
import type { BarisTransaksi } from '../db/transaksi.js';

const TEPI = 50;
const TINGGI_BARIS = 18;

function angka(nilai: number, desimal = 0): string {
  return nilai.toLocaleString('id-ID', {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });
}

function waktuWib(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
}

function buatDokumenPdf(judul: string): { doc: PDFKit.PDFDocument; selesai: Promise<Buffer> } {
  const doc = new PDFDocument({
    size: 'A4',
    margin: TEPI,
    info: { Title: judul, Author: 'TRASHURY' },
  });
  const potongan: Buffer[] = [];
  doc.on('data', (b: Buffer) => potongan.push(b));
  const selesai = new Promise<Buffer>((terima, tolak) => {
    doc.on('end', () => terima(Buffer.concat(potongan)));
    doc.on('error', tolak);
  });
  return { doc, selesai };
}

export function bukuTabunganKePdf(
  ringkasan: RingkasanSaldo,
  baris: BarisBuku[],
  dibuatPada = new Date().toISOString(),
): Promise<Buffer> {
  const { doc, selesai } = buatDokumenPdf(`Buku Tabungan - ${ringkasan.nama}`);
  const lebarHalaman = doc.page.width - TEPI * 2;

  doc.font('Helvetica-Bold').fontSize(16).text('Buku Tabungan Nasabah Bank Sampah');
  doc.font('Helvetica').fontSize(10).text('TRASHURY — Sistem Bank Sampah Digital');
  doc.moveDown();

  const info: [string, string][] = [
    ['Nama Nasabah', ringkasan.nama],
    ['ID Nasabah', ringkasan.id_nasabah],
    ['Total Saldo Saat Ini', `Rp${angka(ringkasan.total_saldo)}`],
    ['Total Reduksi CO2e', `${angka(ringkasan.total_co2e, 4)} kg CO2e`],
  ];

  doc.fontSize(10);
  for (const [label, nilai] of info) {
    const y = doc.y;
    doc.font('Helvetica').text(label, TEPI, y, { width: 160, lineBreak: false });
    doc.font('Helvetica-Bold').text(nilai, TEPI + 160, y, { width: lebarHalaman - 160, lineBreak: false });
    doc.y = y + 15;
  }
  doc.moveDown();

  doc.x = TEPI;
  doc.font('Helvetica-Bold').fontSize(12).text('Riwayat Mutasi Tabungan');
  doc.moveDown(0.3);
  doc.fontSize(9.5);

  const kolom = [
    { judul: 'Tanggal (WIB)', lebar: 155, rata: 'left' as const },
    { judul: 'Jenis', lebar: 95, rata: 'left' as const },
    { judul: 'Nominal (Rp)', lebar: 130, rata: 'right' as const },
    { judul: 'CO2e (kg)', lebar: 115, rata: 'right' as const },
  ];

  const tulisBaris = (sel: string[], tebal: boolean) => {
    if (doc.y + TINGGI_BARIS > doc.page.height - TEPI) {
      doc.addPage();
      tulisKepala();
    }
    const y = doc.y;
    let x = TEPI;
    doc.font(tebal ? 'Helvetica-Bold' : 'Helvetica');
    kolom.forEach((k, i) => {
      doc.text(sel[i] ?? '', x + 4, y + 4, {
        width: k.lebar - 8,
        align: k.rata,
        lineBreak: false,
        ellipsis: true,
        height: TINGGI_BARIS,
      });
      x += k.lebar;
    });
    doc
      .moveTo(TEPI, y + TINGGI_BARIS)
      .lineTo(TEPI + lebarHalaman, y + TINGGI_BARIS)
      .lineWidth(0.5)
      .strokeColor('#999999')
      .stroke();
    doc.y = y + TINGGI_BARIS;
  };

  const tulisKepala = () => tulisBaris(kolom.map((k) => k.judul), true);
  tulisKepala();

  if (baris.length === 0) {
    doc.font('Helvetica-Oblique').text('Belum ada riwayat transaksi pada periode ini.', TEPI + 4, doc.y + 4);
    doc.y += TINGGI_BARIS;
  } else {
    for (const b of baris) {
      const tanda = b.nominal >= 0 ? '+' : '-';
      tulisBaris(
        [
          waktuWib(b.tanggal),
          b.jenis === 'setoran' ? 'Setoran' : 'Penarikan',
          `${tanda}Rp${angka(Math.abs(b.nominal))}`,
          angka(b.co2e, 4),
        ],
        false,
      );
    }
  }

  doc.moveDown(1.5);
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#555555')
    .text(`Dicetak oleh TRASHURY pada ${waktuWib(dibuatPada)} WIB.`, TEPI, doc.y, {
      width: lebarHalaman,
    });

  doc.end();
  return selesai;
}

export function buktiSetoranKePdf(
  transaksi: BarisTransaksi,
  namaNasabah: string,
  dibuatPada = new Date().toISOString(),
): Promise<Buffer> {
  const { doc, selesai } = buatDokumenPdf(`Bukti Setoran - ${transaksi.id_transaksi}`);
  const lebarHalaman = doc.page.width - TEPI * 2;

  doc.font('Helvetica-Bold').fontSize(16).text('Bukti Setoran Sampah');
  doc.font('Helvetica').fontSize(10).text('TRASHURY — Sistem Bank Sampah Digital');
  doc.moveDown();

  const info: [string, string][] = [
    ['ID Transaksi', transaksi.id_transaksi],
    ['Nama Nasabah', namaNasabah],
    ['Tanggal Setoran', `${waktuWib(transaksi.tanggal)} WIB`],
    ['Total Nilai Setoran', `Rp${angka(transaksi.total_nominal)}`],
    ['Estimasi Reduksi CO2e', `${angka(transaksi.total_co2e, 4)} kg CO2e`],
  ];

  doc.fontSize(10);
  for (const [label, nilai] of info) {
    const y = doc.y;
    doc.font('Helvetica').text(label, TEPI, y, { width: 160, lineBreak: false });
    doc.font('Helvetica-Bold').text(nilai, TEPI + 160, y, { width: lebarHalaman - 160, lineBreak: false });
    doc.y = y + 15;
  }
  doc.moveDown();

  doc.x = TEPI;
  doc.font('Helvetica-Bold').fontSize(12).text('Rincian Sampah Disetor');
  doc.moveDown(0.3);
  doc.fontSize(9.5);

  const kolom = [
    { judul: 'Kategori', lebar: 165, rata: 'left' as const },
    { judul: 'Berat (kg)', lebar: 70, rata: 'right' as const },
    { judul: 'Klasifikasi', lebar: 70, rata: 'left' as const },
    { judul: 'Subtotal (Rp)', lebar: 105, rata: 'right' as const },
    { judul: 'CO2e (kg)', lebar: 85, rata: 'right' as const },
  ];

  const tulisBaris = (sel: string[], tebal: boolean) => {
    if (doc.y + TINGGI_BARIS > doc.page.height - TEPI) {
      doc.addPage();
      tulisKepala();
    }
    const y = doc.y;
    let x = TEPI;
    doc.font(tebal ? 'Helvetica-Bold' : 'Helvetica');
    kolom.forEach((k, i) => {
      doc.text(sel[i] ?? '', x + 4, y + 4, {
        width: k.lebar - 8,
        align: k.rata,
        lineBreak: false,
        ellipsis: true,
        height: TINGGI_BARIS,
      });
      x += k.lebar;
    });
    doc
      .moveTo(TEPI, y + TINGGI_BARIS)
      .lineTo(TEPI + lebarHalaman, y + TINGGI_BARIS)
      .lineWidth(0.5)
      .strokeColor('#999999')
      .stroke();
    doc.y = y + TINGGI_BARIS;
  };

  const tulisKepala = () => tulisBaris(kolom.map((k) => k.judul), true);
  tulisKepala();

  let totalBerat = 0;
  for (const d of transaksi.detail) {
    totalBerat += d.berat_kg;
    tulisBaris(
      [
        d.nama_kategori,
        angka(d.berat_kg, 2),
        d.sumber_klasifikasi === 'ai' ? 'AI' : 'Manual',
        angka(d.subtotal_harga),
        angka(d.subtotal_co2e, 4),
      ],
      false,
    );
  }

  tulisBaris(
    ['Total', angka(totalBerat, 2), '', angka(transaksi.total_nominal), angka(transaksi.total_co2e, 4)],
    true,
  );

  doc.moveDown(1.5);
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#555555')
    .text(`Bukti sah dicetak oleh TRASHURY pada ${waktuWib(dibuatPada)} WIB.`, TEPI, doc.y, {
      width: lebarHalaman,
    });

  doc.end();
  return selesai;
}
