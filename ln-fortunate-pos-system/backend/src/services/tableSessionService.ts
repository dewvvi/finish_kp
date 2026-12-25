import type { PoolClient } from 'pg';
import { withTransaction } from '../db/pool.js';
import { generateSecureToken, timingSafeEqualString } from '../utils/crypto.js';

export const TABLE_SESSION_TTL_MINUTES = 30;

export type TableSessionConflictCode =
  | 'SESSION_EXISTS'
  | 'JOIN_REQUIRED'
  | 'SESSION_EXPIRED';

export class TableSessionConflictError extends Error {
  statusCode = 409;
  code: TableSessionConflictCode;
  holderName?: string;
  hasActiveOrder?: boolean;
  expiresAt?: string | null;
  serverNow: string;

  constructor(
    code: TableSessionConflictCode,
    message: string,
    extra?: {
      holderName?: string;
      hasActiveOrder?: boolean;
      expiresAt?: string | null;
    }
  ) {
    super(message);
    this.name = 'TableSessionConflictError';
    this.code = code;
    this.holderName = extra?.holderName;
    this.hasActiveOrder = extra?.hasActiveOrder;
    this.expiresAt = extra?.expiresAt ?? null;
    this.serverNow = new Date().toISOString();
  }
}

export interface TableSessionRow {
  id: string;
  table_id: string;
  session_token: string;
  customer_name: string;
  customer_phone: string;
  order_id: string | null;
  started_at: Date | string;
  expires_at: Date | string | null;
  updated_at: Date | string;
}

let ensureTableSessionsPromise: Promise<void> | null = null;

export function ensureTableSessionsSchema(): Promise<void> {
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

function toIsoString(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

function normalizePhoneStrict(raw?: string): string | null {
  const cleaned = (raw ?? '').trim().replace(/[\s\-()]/g, '');
  if (!cleaned) return null;
  let digits = cleaned.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }
  if (!/^[1-9]\d{8,12}$/.test(digits)) {
    return null;
  }
  return `+62${digits}`;
}

export async function clearExpiredUnorderedSessions(
  client: PoolClient,
  tableId: string
): Promise<void> {
  await client.query(
    `DELETE FROM table_sessions
     WHERE table_id = $1
       AND order_id IS NULL
       AND expires_at IS NOT NULL
       AND expires_at <= NOW()`,
    [tableId]
  );
}

export async function clearTableSession(
  client: PoolClient,
  tableId: string
): Promise<void> {
  await client.query(`DELETE FROM table_sessions WHERE table_id = $1`, [tableId]);
}

export async function linkTableSessionToOrder(
  client: PoolClient,
  tableId: string,
  orderId: string
): Promise<void> {
  await client.query(
    `UPDATE table_sessions
     SET order_id = $1,
         expires_at = NULL,
         updated_at = NOW()
     WHERE table_id = $2`,
    [orderId, tableId]
  );
}

export async function getTableSessionSnapshot(params: {
  tableId: string;
  tableNumber: string;
  sessionToken?: string | null;
}): Promise<{
  hasActiveSession: boolean;
  hasActiveOrder: boolean;
  holderName: string | null;
  isSessionAuthorized: boolean;
  expiresAt: string | null;
  serverNow: string;
  activeOrderId: string | null;
}> {
  await ensureTableSessionsSchema();
  const cleanToken = (params.sessionToken ?? '').trim();

  return withTransaction(async (client) => {
    await clearExpiredUnorderedSessions(client, params.tableId);

    const activeOrderRes = await client.query<{
      id: string;
      session_token: string;
      customer_name: string | null;
    }>(
      `SELECT id, session_token, customer_name
       FROM orders
       WHERE table_id = $1 AND status = 'Diproses'
       ORDER BY created_at ASC
       LIMIT 1`,
      [params.tableId]
    );

    const serverNow = new Date().toISOString();

    if (activeOrderRes.rowCount && activeOrderRes.rowCount > 0) {
      const ord = activeOrderRes.rows[0];
      const holderName =
        (ord.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
      const isAuthorized = Boolean(
        cleanToken && timingSafeEqualString(ord.session_token, cleanToken)
      );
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

    const sessionRes = await client.query<TableSessionRow>(
      `SELECT * FROM table_sessions WHERE table_id = $1 LIMIT 1`,
      [params.tableId]
    );

    if (sessionRes.rowCount && sessionRes.rowCount > 0) {
      const sess = sessionRes.rows[0];
      const holderName =
        (sess.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
      const isAuthorized = Boolean(
        cleanToken && timingSafeEqualString(sess.session_token, cleanToken)
      );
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

export async function claimTableSession(params: {
  tableId: string;
  tableNumber: string;
  customerName?: string;
  customerPhone?: string;
}): Promise<{
  sessionToken: string;
  holderName: string;
  hasActiveOrder: false;
  expiresAt: string | null;
  serverNow: string;
}> {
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
    throw Object.assign(
      new Error('Nomor telepon wajib diisi (format +62, 9–13 digit).'),
      { statusCode: 400 }
    );
  }

  await ensureTableSessionsSchema();

  return withTransaction(async (client) => {
    await client.query(`SELECT id FROM tables WHERE id = $1 FOR UPDATE`, [
      params.tableId,
    ]);
    await clearExpiredUnorderedSessions(client, params.tableId);

    const activeOrderRes = await client.query<{
      customer_name: string | null;
    }>(
      `SELECT customer_name
       FROM orders
       WHERE table_id = $1 AND status = 'Diproses'
       ORDER BY created_at ASC
       LIMIT 1
       FOR UPDATE`,
      [params.tableId]
    );
    if (activeOrderRes.rowCount && activeOrderRes.rowCount > 0) {
      const holderName =
        (activeOrderRes.rows[0].customer_name ?? '').trim() ||
        `Meja ${params.tableNumber}`;
      throw new TableSessionConflictError(
        'SESSION_EXISTS',
        `Meja ${params.tableNumber} sudah memiliki pesanan atas nama ${holderName}.`,
        { holderName, hasActiveOrder: true, expiresAt: null }
      );
    }

    const existingSessionRes = await client.query<TableSessionRow>(
      `SELECT * FROM table_sessions WHERE table_id = $1 FOR UPDATE`,
      [params.tableId]
    );
    if (existingSessionRes.rowCount && existingSessionRes.rowCount > 0) {
      const sess = existingSessionRes.rows[0];
      const holderName =
        (sess.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
      throw new TableSessionConflictError(
        'SESSION_EXISTS',
        `Meja ${params.tableNumber} sudah memiliki sesi aktif atas nama ${holderName}.`,
        {
          holderName,
          hasActiveOrder: false,
          expiresAt: toIsoString(sess.expires_at),
        }
      );
    }

    const sessionToken = generateSecureToken(24);
    const insertedRes = await client.query<TableSessionRow>(
      `INSERT INTO table_sessions
         (table_id, session_token, customer_name, customer_phone, order_id, started_at, expires_at, updated_at)
       VALUES ($1, $2, $3, $4, NULL, NOW(), NOW() + ($5::int * INTERVAL '1 minute'), NOW())
       RETURNING *`,
      [
        params.tableId,
        sessionToken,
        cleanName,
        normalizedPhone,
        TABLE_SESSION_TTL_MINUTES,
      ]
    );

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

export async function joinTableSession(params: {
  tableId: string;
  tableNumber: string;
}): Promise<{
  sessionToken: string;
  holderName: string;
  hasActiveOrder: boolean;
  expiresAt: string | null;
  serverNow: string;
  activeOrderId: string | null;
}> {
  await ensureTableSessionsSchema();

  return withTransaction(async (client) => {
    await client.query(`SELECT id FROM tables WHERE id = $1 FOR UPDATE`, [
      params.tableId,
    ]);
    await clearExpiredUnorderedSessions(client, params.tableId);

    const activeOrderRes = await client.query<{
      id: string;
      session_token: string;
      customer_name: string | null;
    }>(
      `SELECT id, session_token, customer_name
       FROM orders
       WHERE table_id = $1 AND status = 'Diproses'
       ORDER BY created_at ASC
       LIMIT 1
       FOR UPDATE`,
      [params.tableId]
    );

    const serverNow = new Date().toISOString();

    if (activeOrderRes.rowCount && activeOrderRes.rowCount > 0) {
      const ord = activeOrderRes.rows[0];
      const holderName =
        (ord.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
      return {
        sessionToken: ord.session_token,
        holderName,
        hasActiveOrder: true,
        expiresAt: null,
        serverNow,
        activeOrderId: ord.id,
      };
    }

    const sessionRes = await client.query<TableSessionRow>(
      `SELECT * FROM table_sessions WHERE table_id = $1 FOR UPDATE`,
      [params.tableId]
    );

    if (sessionRes.rowCount && sessionRes.rowCount > 0) {
      const sess = sessionRes.rows[0];
      const holderName =
        (sess.customer_name ?? '').trim() || `Meja ${params.tableNumber}`;
      return {
        sessionToken: sess.session_token,
        holderName,
        hasActiveOrder: false,
        expiresAt: toIsoString(sess.expires_at),
        serverNow,
        activeOrderId: null,
      };
    }

    throw new TableSessionConflictError(
      'SESSION_EXPIRED',
      'Sesi meja sebelumnya sudah berakhir. Silakan isi data Anda untuk memulai pesanan.'
    );
  });
}