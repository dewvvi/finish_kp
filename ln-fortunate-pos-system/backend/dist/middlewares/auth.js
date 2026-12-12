import crypto from 'crypto';
import { signSessionId, timingSafeEqualString } from '../utils/crypto.js';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam
const activeSessions = new Map();
export function createCashierSession(username) {
    const sessionId = crypto.randomBytes(24).toString('hex');
    const signature = signSessionId(sessionId);
    activeSessions.set(sessionId, {
        username,
        expiresAt: Date.now() + SESSION_TTL_MS,
    });
    return `${sessionId}.${signature}`;
}
export function verifyCashierToken(token) {
    if (!token || typeof token !== 'string')
        return null;
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0)
        return null;
    const sessionId = token.slice(0, dotIdx);
    const signature = token.slice(dotIdx + 1);
    const expectedSig = signSessionId(sessionId);
    if (!timingSafeEqualString(signature, expectedSig))
        return null;
    const session = activeSessions.get(sessionId);
    if (!session)
        return null;
    if (session.expiresAt <= Date.now()) {
        activeSessions.delete(sessionId);
        return null;
    }
    return { sessionId, username: session.username };
}
export function revokeCashierToken(token) {
    const verified = verifyCashierToken(token);
    if (verified) {
        activeSessions.delete(verified.sessionId);
    }
}
export function extractBearerToken(req) {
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
export function requireCashierAuth(req, res, next) {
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
