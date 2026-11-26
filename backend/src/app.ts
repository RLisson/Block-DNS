import express from 'express';
import cors from 'cors';
import router from './routes/domainRoutes.js';
import authRouter from './routes/authRoutes.js';
import { config } from './config/environment.js';

const app = express();

app.use(cors({
    origin: config.CORS_ORIGIN
}));

// 5mb comporta lotes de até 10.000 domínios (até ~500 bytes cada) em POST /domains/batch
app.use(express.json({ limit: '5mb' }))
app.use(express.urlencoded({ extended: true }));

// Logger simples
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`[REQ] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// Rotas
app.use(`/api/${config.API_VERSION}/domains`, router);
app.use(`/api/${config.API_VERSION}/auth`, authRouter);

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Internal Server Error' });
});

export default app;