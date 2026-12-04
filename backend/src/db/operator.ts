import type { Peran } from '@trashury/shared';
import type { Basis } from './koneksi.js';

export interface BarisOperator {
  id_operator: string;
  nama: string;
  username: string;
  password_hash: string;
  peran: Peran;
}

export interface AkunOperator {
  id_operator: string;
  nama: string;
  username: string;
  peran: Peran;
  created_at: string;
}

const KOLOM_PUBLIK = `id_operator, nama, username, peran,
  to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at`;

export async function ambilOperatorBerdasarUsername(
  basis: Basis,
  username: string,
): Promise<BarisOperator | null> {
  const hasil = await basis.kueri<BarisOperator>(
    `SELECT id_operator, nama, username, password_hash, peran
       FROM operator WHERE lower(username) = lower($1)`,
    [username],
  );
  return hasil.rows[0] ?? null;
}

export async function daftarOperator(basis: Basis): Promise<AkunOperator[]> {
  const hasil = await basis.kueri<AkunOperator>(
    `SELECT ${KOLOM_PUBLIK} FROM operator ORDER BY peran DESC, lower(nama)`,
  );
  return hasil.rows;
}

export async function buatOperator(
  basis: Basis,
  data: { nama: string; username: string; passwordHash: string; peran: Peran },
): Promise<AkunOperator> {
  const hasil = await basis.kueri<AkunOperator>(
    `INSERT INTO operator (nama, username, password_hash, peran)
       VALUES ($1, $2, $3, $4)
       RETURNING ${KOLOM_PUBLIK}`,
    [data.nama, data.username, data.passwordHash, data.peran],
  );
  return hasil.rows[0]!;
}
