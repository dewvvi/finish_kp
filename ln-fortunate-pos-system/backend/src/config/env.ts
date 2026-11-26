import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/ln_fortunate_pos',
  sessionSecret:
    process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  cashierUsername: (process.env.CASHIER_USERNAME || '').trim(),
  cashierPassword: process.env.CASHIER_PASSWORD || '',
  qrMenuBaseUrl: (process.env.QR_MENU_BASE_URL || 'http://localhost:5174').replace(
    /\/+$/,
    ''
  ),
  corsOrigins: (
    process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  qris: {
    mode: (process.env.QRIS_MODE || 'MANUAL_QRIS') as 'MANUAL_QRIS' | 'GATEWAY_QRIS',
    merchantName: process.env.QRIS_MERCHANT_NAME || 'LN Fortunate Coffee',
    merchantNmid: process.env.QRIS_MERCHANT_NMID || '',
    staticImageUrl:
      process.env.QRIS_STATIC_IMAGE_URL || '/assets/qris/merchant-qris.png',
    staticPayload: process.env.QRIS_STATIC_PAYLOAD || '',
    gatewayProvider: process.env.PAYMENT_GATEWAY_PROVIDER || 'NONE',
    gatewayServerKey: process.env.PAYMENT_GATEWAY_SERVER_KEY || '',
    gatewayWebhookSecret: process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET || '',
  },
};
