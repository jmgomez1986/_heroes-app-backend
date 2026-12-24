import { describe, it, expect, vi, afterEach } from 'vitest';
import { decodedJWT, generateJWT } from '../../utils/jwt';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('jwt utils', () => {
  it('signs and verifies a token carrying the user id', () => {
    const id = '507f1f77bcf86cd799439011';
    const token = generateJWT(id);
    const decoded = decodedJWT(token);

    expect(typeof decoded).toBe('object');
    expect((decoded as { id: string }).id).toBe(id);
  });

  it('fails fast at import when JWT_SECRET is missing', async () => {
    vi.resetModules();
    vi.stubEnv('JWT_SECRET', '');

    await expect(import('../../utils/jwt.js')).rejects.toThrow(
      'JWT_SECRET no definida: revisá tu archivo .env y que dotenv esté cargado',
    );
  });
});
