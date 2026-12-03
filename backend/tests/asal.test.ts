import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { buatAplikasi } from '../src/aplikasi.js';
import { JWT_SECRET, siapkanLingkungan, type Lingkungan } from './bantuan.js';

let env: Lingkungan;
const opsi = { jwtSecret: JWT_SECRET, jwtTtlJam: 1, asalDiizinkan: ['https://kasir.uji'] };
beforeAll(async () => {
  env = await siapkanLingkungan();
});

describe('asal lintas domain', () => {
  const pra = (asal: string) =>
    request(buatAplikasi({ ...opsi, basis: env.basis }))
      .options('/api/v1/sinkronisasi')
      .set('Origin', asal)
      .set('Access-Control-Request-Method', 'POST');

  it('mengizinkan asal terdaftar', async () => {
    const balasan = await pra('https://kasir.uji');
    expect(balasan.status).toBe(204);
    expect(balasan.headers['access-control-allow-origin']).toBe('https://kasir.uji');
  });

  it('tidak mengizinkan asal lain', async () => {
    const balasan = await pra('https://lain.uji');
    expect(balasan.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('GET /health/siap', () => {
  it('membedakan basis data hidup dan mati', async () => {
    expect((await request(env.app).get('/health/siap')).status).toBe(200);
    const mati = { ...env.basis, kueri: () => Promise.reject(new Error('mati')) };
    const app = buatAplikasi({ ...opsi, basis: mati });
    expect((await request(app).get('/health/siap')).status).toBe(503);
  });
});
