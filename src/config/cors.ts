import { CorsOptions } from 'cors';

const frontendUrl = process.env.FRONTEND_URL;

// Fail fast: sin FRONTEND_URL la whitelist quedaria con un undefined
// "accidental" y los clientes sin Origin pasarian SIEMPRE (bug latente
// que el suite destapo). Espeja el patron de config/db.ts para
// MONGODB_URI: la app se niega a arrancar con config indispensable
// ausente, el problema se detecta en el deploy y no a las 2 AM
if (!frontendUrl) {
  throw new Error(
    'FRONTEND_URL no definida: revisá tu archivo .env y que dotenv esté cargado',
  );
}

// Clientes sin header Origin (Postman, curl, health checks): se habilitan
// por env var explicita, nunca por el flag CLI `--api`, que solo existe en
// desarrollo. Comparacion estricta: un valor ambiguo ("TRUE", "1") NO abre
// la whitelist, porque es un toggle de seguridad y falla cerrado.
const allowNoOrigin =
  process.env.ALLOW_NO_ORIGIN === 'true' || process.env.NODE_ENV === 'test';

export const corsConf: CorsOptions = {
  origin: function (origin, callback) {
    // `undefined` en la whitelist representa a los clientes SIN Origin
    // (curl, Postman): por eso el array no es string[], sino la union con
    // undefined, que tambien es el tipo del param `origin` que cors pasa
    const whitelist: (string | undefined)[] = [frontendUrl];
    if (allowNoOrigin) {
      whitelist.push(undefined);
    }
    if (whitelist.includes(origin)) {
      callback(null, true);
    } else {
      // Status adjunto: el errorHandler global lo mapea a 403
      const err: Error & { status?: number } = new Error('Error de CORS');
      err.status = 403;
      callback(err);
    }
  },
};
