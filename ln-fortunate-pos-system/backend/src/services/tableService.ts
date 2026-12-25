import QRCode from 'qrcode';
import { pool, withTransaction } from '../db/pool.js';
import type { TableInfo, TableStatus } from '../types/pos.js';
import {
  buildTableQrUrl,
  generateSecureToken,
  normalizeTableNumber,
  timingSafeEqualString,
  toTableCode,
} from '../utils/crypto.js';
import { clearTableSession } from './tableSessionService.js';

function normalizeTableFloor(value: unknown): 1 | 2 {
  return Number(value) === 2 ? 2 : 1;
}

function getDefaultFloorByNumber(tableNumber: string): 1 | 2 {
  const num = parseInt(tableNumber.replace(/\D/g, ''), 10);
  if (num >= 6 && num <= 14) return 2;
  return 1;
}

function parseFloorInput(raw: unknown): 1 | 2 {
  const num = Number(raw);
  if (num !== 1 && num !== 2) {
    throw Object.assign(
      new Error('Lantai meja harus dipilih (Lantai 1 atau Lantai 2).'),
      { statusCode: 400 }
    );
  }
  return num;
}

interface TableRow {
  id: string;
  table_code: string;
  table_number: string;
  floor: number;
  capacity: number;
  qr_token: string;
  status: TableStatus;
  active_order_id: string | null;
  active_order_number?: string | null;
  cleaning_since: string | null;
  is_active: boolean;
}

export function mapTableRowToDto(row: TableRow): TableInfo {
  const normalizedStatus: TableStatus =
    (row.status as string) === 'Menunggu Dibersihkan' ? 'Tersedia' : row.status;

  return {
    id: row.id,
    number: row.table_number,
    code: row.table_code,
    floor: normalizeTableFloor(row.floor),
    capacity: row.capacity,
    status: normalizedStatus,
    activeOrderId: row.active_order_id ?? undefined,
    activeOrderNumber: row.active_order_number ?? undefined,
    cleaningSince: row.cleaning_since ?? undefined,
    isActive: row.is_active,
    qrToken: row.qr_token,
    qrUrl: buildTableQrUrl(row.table_code, row.qr_token),
  };
}

export async function listAllTables(): Promise<TableInfo[]> {
  const { rows } = await pool.query<TableRow>(
    `SELECT t.*, o.order_number AS active_order_number
   FROM tables t
   LEFT JOIN orders o ON o.id = t.active_order_id
   ORDER BY t.table_number ASC`
  );
  return rows.map(mapTableRowToDto);
}

export async function getTableByNumberOrCode(
  rawIdentifier: string
): Promise<TableRow | null> {
  const normalizedNum = normalizeTableNumber(rawIdentifier);
  const code = toTableCode(normalizedNum);
  const { rows } = await pool.query<TableRow>(
    `SELECT t.*, o.order_number AS active_order_number
   FROM tables t
   LEFT JOIN orders o ON o.id = t.active_order_id
   WHERE t.table_number = $1 OR t.table_code = $2
   LIMIT 1`,
    [normalizedNum, code]
  );
  return rows[0] ?? null;
}

export async function validateTableQrAccess(
  rawTableIdentifier: string,
  qrToken: string
): Promise<{ valid: boolean; reason?: string; table?: TableInfo }> {
  if (!rawTableIdentifier || !qrToken) {
    return { valid: false, reason: 'Parameter meja dan token QR wajib disertakan.' };
  }

  const row = await getTableByNumberOrCode(rawTableIdentifier);
  if (!row) {
    return { valid: false, reason: 'Meja tidak ditemukan.' };
  }
  if (!row.is_active) {
    return {
      valid: false,
      reason: 'Meja sedang dinonaktifkan sementara oleh kasir.',
    };
  }
  if (!timingSafeEqualString(row.qr_token, qrToken.trim())) {
    return {
      valid: false,
      reason: 'Token QR Code meja tidak valid atau sudah diperbarui.',
    };
  }

  return { valid: true, table: mapTableRowToDto(row) };
}

export async function generateTableQrPayload(rawIdentifier: string): Promise<{
  tableNumber: string;
  tableCode: string;
  qrToken: string;
  orderUrl: string;
  dataUrl: string;
}> {
  const row = await getTableByNumberOrCode(rawIdentifier);
  if (!row) {
    throw Object.assign(new Error('Meja tidak ditemukan.'), { statusCode: 404 });
  }

  const orderUrl = buildTableQrUrl(row.table_code, row.qr_token);
  const dataUrl = await QRCode.toDataURL(orderUrl, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#2D1B0E',
      light: '#FFFFFF',
    },
  });

  return {
    tableNumber: row.table_number,
    tableCode: row.table_code,
    qrToken: row.qr_token,
    orderUrl,
    dataUrl,
  };
}

export async function createTable(input: {
  number?: string | number;
  capacity?: number;
  floor?: number;
}): Promise<TableInfo & { qrDataUrl: string }> {
  return withTransaction(async (client) => {
    const existingRes = await client.query<{ table_number: string }>(
      `SELECT table_number FROM tables`
    );
    const existingNumbers = new Set(existingRes.rows.map((r) => r.table_number));

    let nextNum: string;
    if (input.number !== undefined && String(input.number).trim() !== '') {
      nextNum = normalizeTableNumber(input.number);
    } else {
      const maxNum = existingRes.rows.reduce(
        (max, r) => Math.max(max, parseInt(r.table_number, 10) || 0),
        0
      );
      nextNum = normalizeTableNumber(maxNum + 1);
    }

    if (existingNumbers.has(nextNum)) {
      throw Object.assign(new Error(`Meja ${nextNum} sudah terdaftar.`), {
        statusCode: 409,
      });
    }

    const tableCode = toTableCode(nextNum);
    const qrToken = generateSecureToken(24);
    const capacity = Math.max(1, Math.min(50, Number(input.capacity) || 4));
    const floor: 1 | 2 =
      input.floor !== undefined
        ? parseFloorInput(input.floor)
        : getDefaultFloorByNumber(nextNum);

    const { rows } = await client.query<TableRow>(
      `INSERT INTO tables (table_code, table_number, floor, capacity, qr_token, status, is_active)
       VALUES ($1, $2, $3, $4, $5, 'Tersedia', TRUE)
       RETURNING *`,
      [tableCode, nextNum, floor, capacity, qrToken]
    );

    const dto = mapTableRowToDto(rows[0]);
    const qrDataUrl = await QRCode.toDataURL(dto.qrUrl!, {
      width: 320,
      margin: 2,
      color: { dark: '#2D1B0E', light: '#FFFFFF' },
    });

    return { ...dto, qrDataUrl };
  });
}

export async function updateTable(
  currentIdentifier: string,
  updates: {
    number?: string | number;
    capacity?: number;
    floor?: number;
    isActive?: boolean;
  }
): Promise<TableInfo> {
  return withTransaction(async (client) => {
    const current = await getTableByNumberOrCode(currentIdentifier);
    if (!current) {
      throw Object.assign(new Error('Meja tidak ditemukan.'), { statusCode: 404 });
    }

    const lockedRes = await client.query<TableRow>(
      `SELECT * FROM tables WHERE id = $1 FOR UPDATE`,
      [current.id]
    );
    const row = lockedRes.rows[0];

    let nextNumber = row.table_number;
    let nextCode = row.table_code;
    if (updates.number !== undefined && String(updates.number).trim() !== '') {
      nextNumber = normalizeTableNumber(updates.number);
      nextCode = toTableCode(nextNumber);
      if (nextNumber !== row.table_number) {
        const dup = await client.query(
          `SELECT 1 FROM tables WHERE table_number = $1 AND id <> $2`,
          [nextNumber, row.id]
        );
        if (dup.rowCount && dup.rowCount > 0) {
          throw Object.assign(new Error(`Nomor meja ${nextNumber} sudah digunakan.`), {
            statusCode: 409,
          });
        }
      }
    }

    if (updates.isActive === false && row.status !== 'Tersedia') {
      throw Object.assign(
        new Error('Meja yang sedang digunakan tidak dapat dinonaktifkan.'),
        { statusCode: 409 }
      );
    }

    const nextCapacity =
      updates.capacity !== undefined
        ? Math.max(1, Math.min(50, Number(updates.capacity) || row.capacity))
        : row.capacity;
    const nextIsActive =
      updates.isActive !== undefined ? Boolean(updates.isActive) : row.is_active;
    const nextFloor: 1 | 2 =
      updates.floor !== undefined
        ? parseFloorInput(updates.floor)
        : normalizeTableFloor(row.floor);

    const { rows } = await client.query<TableRow>(
      `UPDATE tables
       SET table_number = $1,
           table_code = $2,
           floor = $3,
           capacity = $4,
           is_active = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [nextNumber, nextCode, nextFloor, nextCapacity, nextIsActive, row.id]
    );

    if (nextNumber !== row.table_number) {
      await client.query(
        `UPDATE orders SET table_number = $1 WHERE table_id = $2 AND status = 'Diproses'`,
        [nextNumber, row.id]
      );
    }

    return mapTableRowToDto(rows[0]);
  });
}

export async function regenerateTableQrToken(
  identifier: string
): Promise<TableInfo & { qrDataUrl: string }> {
  return withTransaction(async (client) => {
    const current = await getTableByNumberOrCode(identifier);
    if (!current) {
      throw Object.assign(new Error('Meja tidak ditemukan.'), { statusCode: 404 });
    }

    const newToken = generateSecureToken(24);
    const { rows } = await client.query<TableRow>(
      `UPDATE tables
       SET qr_token = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [newToken, current.id]
    );

    const dto = mapTableRowToDto(rows[0]);
    const qrDataUrl = await QRCode.toDataURL(dto.qrUrl!, {
      width: 320,
      margin: 2,
      color: { dark: '#2D1B0E', light: '#FFFFFF' },
    });

    return { ...dto, qrDataUrl };
  });
}

export async function deleteOrDeactivateTable(
  identifier: string
): Promise<{ deletedNumber: string; mode: 'deleted' | 'deactivated' }> {
  return withTransaction(async (client) => {
    const current = await getTableByNumberOrCode(identifier);
    if (!current) {
      throw Object.assign(new Error('Meja tidak ditemukan.'), { statusCode: 404 });
    }

    const lockedRes = await client.query<TableRow>(
      `SELECT * FROM tables WHERE id = $1 FOR UPDATE`,
      [current.id]
    );
    const row = lockedRes.rows[0];

    if (row.status !== 'Tersedia' || row.active_order_id) {
      throw Object.assign(
        new Error('Meja tidak dapat dihapus karena masih memiliki nota aktif.'),
        { statusCode: 409 }
      );
    }

    const historyRes = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM orders WHERE table_id = $1`,
      [row.id]
    );
    const hasHistory = Number(historyRes.rows[0]?.count || '0') > 0;

    if (hasHistory) {
      await client.query(
        `UPDATE tables SET is_active = FALSE, updated_at = NOW() WHERE id = $1`,
        [row.id]
      );
      return { deletedNumber: row.table_number, mode: 'deactivated' };
    }

    await client.query(`DELETE FROM tables WHERE id = $1`, [row.id]);
    return { deletedNumber: row.table_number, mode: 'deleted' };
  });
}

export async function confirmTableCleaned(identifier: string): Promise<TableInfo> {
  return withTransaction(async (client) => {
    const current = await getTableByNumberOrCode(identifier);
    if (!current) {
      throw Object.assign(new Error('Meja tidak ditemukan.'), { statusCode: 404 });
    }

    const activeOrderCheck = await client.query(
      `SELECT id FROM orders WHERE table_id = $1 AND status = 'Diproses' LIMIT 1`,
      [current.id]
    );
    if (activeOrderCheck.rowCount && activeOrderCheck.rowCount > 0) {
      throw Object.assign(
        new Error('Meja masih memiliki nota aktif yang belum dibayar.'),
        { statusCode: 409 }
      );
    }

    await clearTableSession(client, current.id);
    const { rows } = await client.query<TableRow>(
      `UPDATE tables
       SET status = 'Tersedia',
           active_order_id = NULL,
           cleaning_since = NULL,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [current.id]
    );

    return mapTableRowToDto(rows[0]);
  });
}

export async function updateTableStatusManual(
  identifier: string,
  status: TableStatus
): Promise<TableInfo> {
  return withTransaction(async (client) => {
    const current = await getTableByNumberOrCode(identifier);
    if (!current) {
      throw Object.assign(new Error('Meja tidak ditemukan.'), { statusCode: 404 });
    }

    if (status === 'Tersedia') {
      const activeOrderCheck = await client.query(
        `SELECT id FROM orders WHERE table_id = $1 AND status = 'Diproses' LIMIT 1`,
        [current.id]
      );
      if (activeOrderCheck.rowCount && activeOrderCheck.rowCount > 0) {
        throw Object.assign(
          new Error(
            'Tidak dapat mengubah meja menjadi Tersedia karena masih terdapat nota aktif yang belum dibayar.'
          ),
          { statusCode: 409 }
        );
      }
    }

    const { rows } = await client.query<TableRow>(
      `UPDATE tables
       SET status = $1,
           active_order_id = CASE WHEN $1 = 'Sedang digunakan' THEN active_order_id ELSE NULL END,
           cleaning_since = NULL,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, current.id]
    );

    return mapTableRowToDto(rows[0]);
  });
}
