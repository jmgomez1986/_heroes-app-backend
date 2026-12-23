import express from 'express';
import 'dotenv/config';
import cors from 'cors';
import './models'; // Registra colecciones + índices
import heroesRouter from './routers/heroesRouter';
import { corsConf } from './config/cors';
import { errorHandler } from './middleware/errors';
import authRouter from './routers/authRouter';

export const app = express();

// Healthcheck público para el keep-alive externo (cron-job.org). Se registra
// antes del CORS, de '/api' y de cualquier middleware de JWT: el monitor
// envía un Origin fuera de la whitelist y no debe ser rechazado. Solo
// confirma que el proceso responde, sin consultar Mongo ni Cloudinary.
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Cors
app.use(cors(corsConf));

// Leer datos del body de la request
app.use(express.json());

app.use('/api/heroes', heroesRouter);
app.use('/api/auth', authRouter);

// Error handler global (debe registrarse ultimo)
app.use(errorHandler);
