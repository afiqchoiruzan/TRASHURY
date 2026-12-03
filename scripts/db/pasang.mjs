import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { MASTER_KATEGORI_SAMPAH } from '@trashury/shared';

const { DATABASE_URL, SANDI_OPERATOR, SANDI_PENGURUS } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL belum diatur');
for (const sandi of [SANDI_OPERATOR, SANDI_PENGURUS]) {
  if (sandi && sandi.length < 8) throw new Error('Kata sandi minimal 8 karakter');
}

const klien = new pg.Client({ connectionString: DATABASE_URL });
await klien.connect();
try {
  await klien.query('BEGIN');
  await klien.query(readFileSync(new URL('../../docs/design/schema-azure.sql', import.meta.url), 'utf8'));

  for (const k of MASTER_KATEGORI_SAMPAH) {
    await klien.query(
      `INSERT INTO kategori_sampah (id_kategori, nama_kategori, harga_per_kg, faktor_co2e_per_kg)
         VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [k.id_kategori, k.nama_kategori, k.harga_per_kg, k.faktor_co2e_per_kg],
    );
  }

  for (const [username, nama, sandi] of [
    ['operator', 'Operator', SANDI_OPERATOR],
    ['pengurus', 'Pengurus', SANDI_PENGURUS],
  ]) {
    if (!sandi) {
      console.log(`Akun ${username} dilewati, kata sandinya tidak diberikan`);
      continue;
    }
    const hasil = await klien.query(
      `INSERT INTO operator (nama, username, password_hash, peran)
         VALUES ($1, $2, $3, $2) ON CONFLICT (username) DO NOTHING`,
      [nama, username, bcrypt.hashSync(sandi, 10)],
    );
    console.log(`Akun ${username} ${hasil.rowCount ? 'dibuat' : 'sudah ada, tidak diubah'}`);
  }
  await klien.query('COMMIT');
  console.log('Basis data siap.');
} catch (kesalahan) {
  await klien.query('ROLLBACK');
  throw kesalahan;
} finally {
  await klien.end();
}
