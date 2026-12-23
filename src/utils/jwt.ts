// src/utils/jwt.ts
import jwt from 'jsonwebtoken';

const jwtSecret = process.env.JWT_SECRET;

// Fail fast: sin JWT_SECRET la app se niega a arrancar, igual que
// config/cors.ts y config/db.ts. El deploy lo detecta en el boot.
if (!jwtSecret) {
  throw new Error(
    'JWT_SECRET no definida: revisá tu archivo .env y que dotenv esté cargado',
  );
}

export const generateJWT = (id: string) =>
  jwt.sign({ id }, jwtSecret, { expiresIn: '30d' });

export const decodedJWT = (token: string) => jwt.verify(token, jwtSecret);
