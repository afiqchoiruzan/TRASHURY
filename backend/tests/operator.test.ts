import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { siapkanLingkungan, type Lingkungan } from './bantuan.js';

let env: Lingkungan;

beforeAll(async () => {
  env = await siapkanLingkungan();
});

describe('rute /api/v1/operator', () => {
  it('menolak operator biasa untuk melihat atau membuat akun', async () => {
    const daftar = await request(env.app)
      .get('/api/v1/operator')
      .set('Authorization', `Bearer ${env.tokenOperator}`);
    expect(daftar.status).toBe(403);
    expect(daftar.body.error.code).toBe('TIDAK_BERWENANG');

    const buat = await request(env.app)
      .post('/api/v1/operator')
      .set('Authorization', `Bearer ${env.tokenOperator}`)
      .send({ nama: 'Kasir Baru', username: 'kasir1', password: 'password123', peran: 'operator' });
    expect(buat.status).toBe(403);
    expect(buat.body.error.code).toBe('TIDAK_BERWENANG');
  });

  it('mengizinkan pengurus membuat akun operator dan pengurus serta login dengan akun baru', async () => {
    const buatOp = await request(env.app)
      .post('/api/v1/operator')
      .set('Authorization', `Bearer ${env.tokenPengurus}`)
      .send({ nama: 'Sari Kasir', username: 'sari_op', password: 'password123', peran: 'operator' });
    expect(buatOp.status).toBe(201);
    expect(buatOp.body.username).toBe('sari_op');
    expect(buatOp.body.peran).toBe('operator');
    expect(buatOp.body.password_hash).toBeUndefined();

    const buatPengurus = await request(env.app)
      .post('/api/v1/operator')
      .set('Authorization', `Bearer ${env.tokenPengurus}`)
      .send({ nama: 'Andi Pengurus', username: 'andi_mgr', password: 'password123', peran: 'pengurus' });
    expect(buatPengurus.status).toBe(201);
    expect(buatPengurus.body.peran).toBe('pengurus');

    const loginOp = await request(env.app)
      .post('/api/v1/auth/login')
      .send({ username: 'sari_op', password: 'password123' });
    expect(loginOp.status).toBe(200);
    expect(loginOp.body.operator.peran).toBe('operator');

    const loginPengurus = await request(env.app)
      .post('/api/v1/auth/login')
      .send({ username: 'andi_mgr', password: 'password123' });
    expect(loginPengurus.status).toBe(200);
    expect(loginPengurus.body.operator.peran).toBe('pengurus');

    const daftar = await request(env.app)
      .get('/api/v1/operator')
      .set('Authorization', `Bearer ${env.tokenPengurus}`);
    expect(daftar.status).toBe(200);
    expect(daftar.body.data.length).toBeGreaterThanOrEqual(4);
    expect(daftar.body.data.every((o: Record<string, unknown>) => !('password_hash' in o))).toBe(true);
  });

  it('menolak username yang sudah terdaftar (case-insensitive)', async () => {
    const duplikat = await request(env.app)
      .post('/api/v1/operator')
      .set('Authorization', `Bearer ${env.tokenPengurus}`)
      .send({ nama: 'Duplikat', username: 'OPERATOR', password: 'password123', peran: 'operator' });
    expect(duplikat.status).toBe(409);
    expect(duplikat.body.error.code).toBe('USERNAME_SUDAH_ADA');
  });
});
