import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // jwt.ts hace fail-fast al importarse: el suite necesita un secreto de test
    // (nunca el de produccion) para poder cargar la app y firmar/verificar tokens.
    env: { JWT_SECRET: 'test-secret' },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'], // 'text' imprime resumen en consola, 'html' genera el sitio
      reportsDirectory: 'coverage',
    },
  },
});
