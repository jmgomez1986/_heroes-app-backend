import express from 'express';
import 'dotenv/config';
import cors from 'cors';
import { router } from './routers/router';
import { corsConf } from './config/cors';
import { errorHandler } from './middleware/errors';

export const app = express();

// Cors
app.use(cors(corsConf));

// Leer datos del body de la request
app.use(express.json());

// Healthcheck público para el keep-alive externo (cron-job.org). Se registra
// antes de '/api' y antes de cualquier middleware de JWT: solo confirma que
// el proceso responde, sin consultar Mongo ni Cloudinary.
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api', router);

// Error handler global (debe registrarse ultimo)
app.use(errorHandler);
