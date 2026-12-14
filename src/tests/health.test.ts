import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../server';

// El healthcheck es público: lo llama el monitor externo (cron-job.org)
// sin credenciales. Debe seguir respondiendo 200 cuando se agregue el
// middleware de JWT, por eso va registrado antes de '/api'.
describe('GET /health', () => {
  it('responde 200 con un body mínimo y sin autenticación', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
