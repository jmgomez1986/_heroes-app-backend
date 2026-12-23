// Guarda fail-fast para el seed destructivo: corre ANTES de connectDB() para
// que una MONGODB_URI apuntando a producción falle en 0 ms sin tocar la DB.
export const PRODUCTION_DB_NAME = 'heroesapp_node';

// `new URL()` rechaza las URIs de replica set de Atlas (hosts separados por
// comas), así que el nombre de la DB se extrae del path luego del último '@'
// y antes del '?'.
export const databaseNameOf = (uri: string): string | undefined => {
  const withoutScheme = uri.replace(/^mongodb(?:\+srv)?:\/\//i, '');
  const afterCredentials = withoutScheme.slice(
    withoutScheme.lastIndexOf('@') + 1,
  );
  const path = afterCredentials.split('?')[0];
  const slash = path.indexOf('/');
  return slash === -1 ? undefined : path.slice(slash + 1) || undefined;
};

export const assertSafeSeedTarget = (
  uri: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): void => {
  if (databaseNameOf(uri ?? '') !== PRODUCTION_DB_NAME) return;
  // Comparación estricta, mismo patrón que ALLOW_NO_ORIGIN en config/cors.ts:
  // un valor ambiguo ("TRUE", "1") NO habilita el seed sobre producción.
  if (env.ALLOW_DESTRUCTIVE_SEED === 'true') return;
  throw new Error(
    `MONGODB_URI apunta a la base de producción "${PRODUCTION_DB_NAME}": seed bloqueado. ` +
      'Usá una DB de desarrollo o seteá ALLOW_DESTRUCTIVE_SEED=true explícitamente.',
  );
};
