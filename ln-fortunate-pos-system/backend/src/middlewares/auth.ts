import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { signSessionId, timingSafeEqualString } from '../utils/crypto.js';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam

interface CashierSession {
  username: string;
  expiresAt: number;
}

const activeSessions = new Map<string, CashierSession>();

export function createCashierSession(username: string): string {
  const sessionId = crypto.randomBytes(24).toString('hex');
  const signature = signSessionId(sessionId);
  activeSessions.set(sessionId, {
    username,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return `${sessionId}.${signature}`;
}

export function verifyCashierToken(
  token?: string | null
): { sessionId: string; username: string } | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const sessionId = token.slice(0, dotIdx);
  const signature = token.slice(dotIdx + 1);
  const expectedSig = signSessionId(sessionId);

  if (!timingSafeEqualString(signature, expectedSig)) return null;

  const session = activeSessions.get(sessionId);
  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    activeSessions.delete(sessionId);
    return null;
  }

  return { sessionId, username: session.username };
}

export function revokeCashierToken(token?: string | null): void {
  const verified = verifyCashierToken(token);
  if (verified) {
    activeSessions.delete(verified.sessionId);
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length).trim();
  }
  // Mendukung query ?token= khusus untuk koneksi EventSource (SSE)
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

export interface AuthenticatedRequest extends Request {
  cashier?: { sessionId: string; username: string };
}

export function requireCashierAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  const verified = verifyCashierToken(token);
  if (!verified) {
    res.status(401).json({
      error: 'Sesi kasir tidak valid atau telah berakhir. Silakan login kembali.',
    });
    return;
  }
  req.cashier = verified;
  next();
}
