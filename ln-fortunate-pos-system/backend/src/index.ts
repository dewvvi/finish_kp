import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { publicRouter } from './routes/public.routes.js';
import { adminRouter } from './routes/admin.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrap() {
  await runMigrations();

  const app = express();

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, true); // Fleksibel untuk akses perangkat seluler di jaringan LAN cafe
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '10mb' }));

  // Menyajikan satu sumber gambar menu & aset QRIS untuk kedua frontend
  const publicAssetsDir = path.resolve(__dirname, '../public');
  app.use(express.static(publicAssetsDir));

  // Grup Route Publik (QR Menu Customer) & Terproteksi (Kasir)
  app.use('/api', publicRouter);
  app.use('/api', adminRouter);

  // Global Error Handler terstruktur
  app.use(
    (
      err: Error & { statusCode?: number; code?: string },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      // Tangani error unique violation PostgreSQL (mis. jika ada anomali konkurensi)
      if (err.code === '23505') {
        res.status(409).json({
          error: 'Terjadi konflik data bersamaan. Silakan muat ulang dan coba lagi.',
        });
        return;
      }

      const status = err.statusCode || 500;
      if (status >= 500) {
        console.error('[Server Error]', err);
      }
      res.status(status).json({
        error: err.message || 'Terjadi kesalahan internal pada server.',
      });
    }
  );

  app.listen(env.port, '0.0.0.0', () => {
    console.log(
      `[LN Fortunate POS Backend] Running on http://0.0.0.0:${env.port}`
    );
    console.log(`[LN Fortunate POS Backend] QR Menu Base URL: ${env.qrMenuBaseUrl}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
