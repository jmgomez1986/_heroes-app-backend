import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../server';

// El healthcheck es público: lo llama el monitor externo (cron-job.org)
// sin credenciales. Debe seguir respondiendo 200 cuando se agregue el
// middleware de JWT, por eso va registrado antes de '/api'. Tampoco puede
// ser rechazado por CORS: el monitor envía un Origin que no está en la
// whitelist y el healthcheck tiene que quedar fuera de ese middleware.
describe('GET /health', () => {
  it('responde 200 con un body mínimo y sin autenticación', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('responde 200 aunque la request traiga un Origin no whitelisteado', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'https://cron-job.org');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('responde 200 a HEAD con un Origin no whitelisteado', async () => {
    const res = await request(app)
      .head('/health')
      .set('Origin', 'https://cron-job.org');

    expect(res.status).toBe(200);
  });
});
