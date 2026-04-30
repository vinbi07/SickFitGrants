import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { grantsRouter } from './routes/grants.js';
import { scanGrantsRouter } from './routes/scanGrants.js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 8787;
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/grants', grantsRouter);

const scanLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'GET',
});

app.use('/api/scan-grants', scanLimiter, scanGrantsRouter);

app.listen(port, () => {
  console.log(`SickFit backend listening on port ${port}`);
});
