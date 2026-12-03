import cors from 'cors';
import express from 'express';
import { api } from './routes.js';

export const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/api', api);
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada.' });
});
app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  const message = status >= 500 && !error.expose ? 'Error interno del servidor.' : error.message;
  res.status(status).json({ error: message });
});
