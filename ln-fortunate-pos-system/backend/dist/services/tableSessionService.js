import { withTransaction } from '../db/pool.js';
import { generateSecureToken, timingSafeEqualString } from '../utils/crypto.js';
export const TABLE_SESSION_TTL_MINUTES = 30;
export class TableSessionConflictError extends Error {
    statusCode = 409;
    code;
    holderName;
    hasActiveOrder;
    expiresAt;
    serverNow;
    constructor(code, message, extra) {
        super(message);
        this.name = 'TableSessionConflictError';
        this.code = code;
        this.holderName = extra?.holderName;
        this.hasActiveOrder = extra?.hasActiveOrder;
        this.expiresAt = extra?.expiresAt ?? null;
        this.serverNow = new Date().toISOString();
    }
}
let ensureTableSessionsPromise = null;
export function ensureTableSessionsSchema() {
    if (!ensureTableSessionsPromise) {
        ensureTableSessionsPromise = withTransaction(async (client) => {
            await client.query(`
        CREATE TABLE IF NOT EXISTS table_sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          table_id UUID UNIQUE NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
          session_token VARCHAR(128) NOT NULL,
          customer_name VARCHAR(100) NOT NULL,
          customer_phone VARCHAR(30) NOT NULL,
          order_id VARCHAR(40) NULL REFERENCES orders(id) ON DELETE SET NULL,
          started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          expires_at TIMESTAMPTZ NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
            await client.query(`
        CREATE INDEX IF NOT EXISTS idx_table_sessions_unorder_expiry
          ON table_sessions(expires_at)
          WHERE order_id IS NULL
      `);
        }).catch((err) => {
            ensureTableSessionsPromise = null;
            throw err;
        });
    }
    return ensureTableSessionsPromise;
}
function toIsoString(val) {
    if (!val)
        return null;
    return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}
function normalizePhoneStrict(raw) {
    const cleaned = (raw ?? '').trim().replace(/[\s\-()]/g, '');
    if (!cleaned)
        return null;
    let digits = cleaned.replace(/\D/g, '');
    if (digits.startsWith('62')) {
        digits = digits.slice(2);
    }
    else if (digits.startsWith('0')) {
        digits = digits.replace(/^0+/, '');
    }
    if (!/^[1-9]\d{8,12}$/.test(digits)) {
        return null;
    }
    return `+62${digits}`;
}
export async function clearExpiredUnorderedSessions(client, tableId) {
    await client.query(`DELETE FROM table_sessions
     WHERE table_id = $1
       AND order_id IS NULL
       AND expires_at IS NOT NULL
       AND expires_at <= NOW()`, [tableId]);
}
export async function clearTableSession(client, tableId) {
    await client.query(`DELETE FROM table_sessions WHERE table_id = $1`, [tableId]);
}
export async function linkTableSessionToOrder(client, tableId, orderId) {
    await client.query(`UPDATE table_sessions
     SET order_id = $1,
         expires_at = NULL,
         updated_at = NOW()
     WHERE table_id = $2`, [orderId, tableId]);
}
export async function getTableSessionSnapshot(params) {
    await ensureTableSessionsSchema();
    const cleanToken = (params.sessionToken ?? '').trim();
    return withTransaction(async (client) => {
        await clearExpiredUnorderedSessions(client, params.tableId);
        const activeOrderRes = await client.query(`SELECT id, session_token, customer_name
       FROM orders
       WHERE table_id = $1 AND status = 'Diproses'
       ORDER BY created_at ASC
       LIMIT 1`, [params.tableId]);
        const serverNow = new Date().toISOString();
        if (activeOrderRes.rowCount && activeOrderRes.rowCount > 0) {
            const ord = activeOrderRes.rows[0];
            const holderName = (ord.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
            const isAuthorized = Boolean(cleanToken && timingSafeEqualString(ord.session_token, cleanToken));
            return {
                hasActiveSession: true,
                hasActiveOrder: true,
                holderName,
                isSessionAuthorized: isAuthorized,
                expiresAt: null,
                serverNow,
                activeOrderId: ord.id,
            };
        }
        const sessionRes = await client.query(`SELECT * FROM table_sessions WHERE table_id = $1 LIMIT 1`, [params.tableId]);
        if (sessionRes.rowCount && sessionRes.rowCount > 0) {
            const sess = sessionRes.rows[0];
            const holderName = (sess.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
            const isAuthorized = Boolean(cleanToken && timingSafeEqualString(sess.session_token, cleanToken));
            return {
                hasActiveSession: true,
                hasActiveOrder: false,
                holderName,
                isSessionAuthorized: isAuthorized,
                expiresAt: toIsoString(sess.expires_at),
                serverNow,
                activeOrderId: null,
            };
        }
        return {
            hasActiveSession: false,
            hasActiveOrder: false,
            holderName: null,
            isSessionAuthorized: false,
            expiresAt: null,
            serverNow,
            activeOrderId: null,
        };
    });
}
export async function claimTableSession(params) {
    const cleanName = (params.customerName ?? '').trim();
    if (!cleanName) {
        throw Object.assign(new Error('Nama pelanggan wajib diisi.'), {
            statusCode: 400,
        });
    }
    if (cleanName.length > 100) {
        throw Object.assign(new Error('Nama pelanggan maksimal 100 karakter.'), {
            statusCode: 400,
        });
    }
    const normalizedPhone = normalizePhoneStrict(params.customerPhone);
    if (!normalizedPhone) {
        throw Object.assign(new Error('Nomor telepon wajib diisi (format +62, 9–13 digit).'), { statusCode: 400 });
    }
    await ensureTableSessionsSchema();
    return withTransaction(async (client) => {
        await client.query(`SELECT id FROM tables WHERE id = $1 FOR UPDATE`, [
            params.tableId,
        ]);
        await clearExpiredUnorderedSessions(client, params.tableId);
        const activeOrderRes = await client.query(`SELECT customer_name
       FROM orders
       WHERE table_id = $1 AND status = 'Diproses'
       ORDER BY created_at ASC
       LIMIT 1
       FOR UPDATE`, [params.tableId]);
        if (activeOrderRes.rowCount && activeOrderRes.rowCount > 0) {
            const holderName = (activeOrderRes.rows[0].customer_name ?? '').trim() ||
                `Meja ${params.tableNumber}`;
            throw new TableSessionConflictError('SESSION_EXISTS', `Meja ${params.tableNumber} sudah memiliki pesanan atas nama ${holderName}.`, { holderName, hasActiveOrder: true, expiresAt: null });
        }
        const existingSessionRes = await client.query(`SELECT * FROM table_sessions WHERE table_id = $1 FOR UPDATE`, [params.tableId]);
        if (existingSessionRes.rowCount && existingSessionRes.rowCount > 0) {
            const sess = existingSessionRes.rows[0];
            const holderName = (sess.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
            throw new TableSessionConflictError('SESSION_EXISTS', `Meja ${params.tableNumber} sudah memiliki sesi aktif atas nama ${holderName}.`, {
                holderName,
                hasActiveOrder: false,
                expiresAt: toIsoString(sess.expires_at),
            });
        }
        const sessionToken = generateSecureToken(24);
        const insertedRes = await client.query(`INSERT INTO table_sessions
         (table_id, session_token, customer_name, customer_phone, order_id, started_at, expires_at, updated_at)
       VALUES ($1, $2, $3, $4, NULL, NOW(), NOW() + ($5::int * INTERVAL '1 minute'), NOW())
       RETURNING *`, [
            params.tableId,
            sessionToken,
            cleanName,
            normalizedPhone,
            TABLE_SESSION_TTL_MINUTES,
        ]);
        const created = insertedRes.rows[0];
        return {
            sessionToken: created.session_token,
            holderName: created.customer_name,
            hasActiveOrder: false,
            expiresAt: toIsoString(created.expires_at),
            serverNow: new Date().toISOString(),
        };
    });
}
export async function joinTableSession(params) {
    await ensureTableSessionsSchema();
    return withTransaction(async (client) => {
        await client.query(`SELECT id FROM tables WHERE id = $1 FOR UPDATE`, [
            params.tableId,
        ]);
        await clearExpiredUnorderedSessions(client, params.tableId);
        const activeOrderRes = await client.query(`SELECT id, session_token, customer_name
       FROM orders
       WHERE table_id = $1 AND status = 'Diproses'
       ORDER BY created_at ASC
       LIMIT 1
       FOR UPDATE`, [params.tableId]);
        const serverNow = new Date().toISOString();
        if (activeOrderRes.rowCount && activeOrderRes.rowCount > 0) {
            const ord = activeOrderRes.rows[0];
            const holderName = (ord.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
            return {
                sessionToken: ord.session_token,
                holderName,
                hasActiveOrder: true,
                expiresAt: null,
                serverNow,
                activeOrderId: ord.id,
            };
        }
        const sessionRes = await client.query(`SELECT * FROM table_sessions WHERE table_id = $1 FOR UPDATE`, [params.tableId]);
        if (sessionRes.rowCount && sessionRes.rowCount > 0) {
            const sess = sessionRes.rows[0];
            const holderName = (sess.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
            return {
                sessionToken: sess.session_token,
                holderName,
                hasActiveOrder: false,
                expiresAt: toIsoString(sess.expires_at),
                serverNow,
                activeOrderId: null,
            };
        }
        throw new TableSessionConflictError('SESSION_EXPIRED', 'Sesi meja sebelumnya sudah berakhir. Silakan isi data Anda untuk memulai pesanan.');
    });
}
