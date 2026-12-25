import { pool, withTransaction } from '../db/pool.js';
import type { Order, OrderItem, TableInfo } from '../types/pos.js';
import {
  formatOrderNumber,
  formatWibDateStamp,
  formatWibTime,
  formatWibYear,
  generateSecureToken,
  normalizeTableNumber,
  timingSafeEqualString,
  toTableCode,
} from '../utils/crypto.js';
import { mapTableRowToDto } from './tableService.js';
import {
  clearExpiredUnorderedSessions,
  clearTableSession,
  ensureTableSessionsSchema,
  linkTableSessionToOrder,
  TableSessionConflictError,
  type TableSessionRow,
} from './tableSessionService.js';

interface OrderRow {
  id: string;
  order_seq: string;
  order_year: number | null;
  order_year_seq: number | null;
  order_number: string | null;
  table_id: string;
  table_number: string;
  session_token: string;
  customer_name: string | null;
  customer_phone: string | null;
  status: 'Diproses' | 'Selesai' | 'Dibatalkan';
  note: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  batch_count: number;
  payment_method: Order['paymentMethod'] | null;
  paid_at_label: string | null;
  is_printed: boolean;
  printed_at_label: string | null;
  created_at_label: string;
  created_at: Date;
}

function normalizeCustomerPhone(raw?: string): {
  provided: boolean;
  valid: boolean;
  normalized: string;
} {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { provided: false, valid: false, normalized: '' };

  let digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }

  const valid = /^[1-9]\d{8,12}$/.test(digits);
  return {
    provided: true,
    valid,
    normalized: valid ? `+62${digits}` : '',
  };
}

interface OrderItemRow {
  id: string;
  order_id: string;
  menu_id: string;
  batch_number: number;
  menu_name_snapshot: string;
  unit_price: number;
  quantity: number;
  image_snapshot: string;
  note: string;
  is_printed?: boolean;
}

let columnCheckPromise: Promise<void> | null = null;

function ensureOrderItemsPrintColumn(): Promise<void> {
  if (!columnCheckPromise) {
    columnCheckPromise = pool
      .query(
        `ALTER TABLE order_items
         ADD COLUMN IF NOT EXISTS is_printed BOOLEAN NOT NULL DEFAULT FALSE`
      )
      .then(() => undefined)
      .catch((err) => {
        columnCheckPromise = null;
        throw err;
      });
  }
  return columnCheckPromise;
}

function hydrateOrder(row: OrderRow, itemRows: OrderItemRow[]): Order {
  const items: OrderItem[] = itemRows.map((ir) => ({
    id: String(ir.id),
    menuId: ir.menu_id,
    name: ir.menu_name_snapshot,
    price: Number(ir.unit_price),
    quantity: Number(ir.quantity),
    image: ir.image_snapshot,
    note: ir.note || undefined,
    batchNumber: ir.batch_number,
    isPrinted: Boolean(ir.is_printed),
  }));

  return {
    id: row.id,
    orderYear: row.order_year ?? undefined,
    orderYearSeq: row.order_year_seq ?? undefined,
    orderNumber: row.order_number || row.id,
    tableNumber: row.table_number,
    tableCode: toTableCode(row.table_number),
    customerName: row.customer_name ?? undefined,
    customerPhone: row.customer_phone ?? undefined,
    status: row.status,
    createdAtLabel: row.created_at_label,
    createdAtIso: row.created_at.toISOString(),
    items,
    note: row.note,
    totalAmount: row.total_amount,
    batchCount: row.batch_count,
    paymentMethod: row.payment_method ?? undefined,
    paidAtLabel: row.paid_at_label ?? undefined,
    isPrinted: row.is_printed,
    printedAtLabel: row.printed_at_label ?? undefined,
  };
}

type TxClient = Parameters<Parameters<typeof withTransaction>[0]>[0];

const EMPTY_NOTE_LABEL = 'tanpa catatan';

interface NoteVariant {
  key: string;
  label: string;
  qty: number;
}

function normalizeNoteSegment(raw: string): { key: string; label: string } {
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (!trimmed || trimmed.toLowerCase() === EMPTY_NOTE_LABEL) {
    return { key: '', label: EMPTY_NOTE_LABEL };
  }
  return { key: trimmed.toLowerCase(), label: trimmed };
}

function parseNoteVariants(rawNote: string, totalQty: number): NoteVariant[] {
  const trimmed = rawNote.trim();
  if (!trimmed) {
    return [{ key: '', label: EMPTY_NOTE_LABEL, qty: totalQty }];
  }

  if (trimmed.includes(' | ')) {
    const parts = trimmed.split(' | ');
    const parsed: NoteVariant[] = [];
    let sumQty = 0;
    let allValid = parts.length >= 2;

    for (const part of parts) {
      const match = part.trim().match(/^(\d+)\s*x\s+(.+)$/i);
      if (!match) {
        allValid = false;
        break;
      }
      const partQty = parseInt(match[1], 10);
      if (!Number.isFinite(partQty) || partQty <= 0) {
        allValid = false;
        break;
      }
      const seg = normalizeNoteSegment(match[2]);
      sumQty += partQty;

      const existing = parsed.find((v) => v.key === seg.key);
      if (existing) {
        existing.qty += partQty;
      } else {
        parsed.push({ key: seg.key, label: seg.label, qty: partQty });
      }
    }

    if (allValid && sumQty === totalQty) {
      return parsed;
    }
  }

  const single = normalizeNoteSegment(trimmed);
  return [{ key: single.key, label: single.label, qty: totalQty }];
}

function mergeOrderItemNotes(
  existingQty: number,
  existingNote: string,
  addedQty: number,
  addedNote: string
): string {
  const variants = parseNoteVariants(existingNote, existingQty);
  const incomingVariants = parseNoteVariants(addedNote, addedQty);

  for (const inc of incomingVariants) {
    const match = variants.find((v) => v.key === inc.key);
    if (match) {
      match.qty += inc.qty;
    } else {
      variants.push({ ...inc });
    }
  }

  if (variants.length === 1) {
    return variants[0].key === '' ? '' : variants[0].label;
  }

  return variants.map((v) => `${v.qty}x ${v.label}`).join(' | ');
}

async function upsertUnprintedOrderItem(
  client: TxClient,
  params: {
    orderId: string;
    menuId: string;
    batchNumber: number;
    name: string;
    price: number;
    quantity: number;
    image: string;
    note?: string;
  }
): Promise<void> {
  const cleanIncomingNote = (params.note ?? '').trim();

  const existingRes = await client.query<{
    id: string;
    quantity: number;
    note: string | null;
  }>(
    `SELECT id, quantity, note
     FROM order_items
     WHERE order_id = $1
       AND menu_id = $2
       AND is_printed = FALSE
       AND unit_price = $3
     ORDER BY created_at ASC, id ASC
     LIMIT 1
     FOR UPDATE`,
    [params.orderId, params.menuId, params.price]
  );

  if (existingRes.rowCount && existingRes.rowCount > 0) {
    const existing = existingRes.rows[0];
    const currentQty = Number(existing.quantity);
    const nextQty = currentQty + params.quantity;
    const mergedNote = mergeOrderItemNotes(
      currentQty,
      existing.note ?? '',
      params.quantity,
      cleanIncomingNote
    );

    await client.query(
      `UPDATE order_items
       SET quantity = $1,
           note = $2
       WHERE id = $3`,
      [nextQty, mergedNote, existing.id]
    );
    return;
  }

  await client.query(
    `INSERT INTO order_items
      (order_id, menu_id, batch_number, menu_name_snapshot, unit_price, quantity, image_snapshot, note, is_printed)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE)`,
    [
      params.orderId,
      params.menuId,
      params.batchNumber,
      params.name,
      params.price,
      params.quantity,
      params.image,
      cleanIncomingNote,
    ]
  );
}

export async function listOrders(limit = 200): Promise<Order[]> {
  await ensureOrderItemsPrintColumn();

  const { rows: orderRows } = await pool.query<OrderRow>(
    `SELECT * FROM orders
     WHERE status <> 'Dibatalkan'
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  );
  if (orderRows.length === 0) return [];

  const orderIds = orderRows.map((o) => o.id);
  const { rows: itemRows } = await pool.query<OrderItemRow>(
    `SELECT * FROM order_items
     WHERE order_id = ANY($1::varchar[])
     ORDER BY batch_number ASC, created_at ASC, id ASC`,
    [orderIds]
  );

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const ir of itemRows) {
    const arr = itemsByOrder.get(ir.order_id) ?? [];
    arr.push(ir);
    itemsByOrder.set(ir.order_id, arr);
  }

  return orderRows.map((o) => hydrateOrder(o, itemsByOrder.get(o.id) ?? []));
}

export async function getOrderById(orderId: string): Promise<Order | null> {
  await ensureOrderItemsPrintColumn();

  const { rows } = await pool.query<OrderRow>(
    `SELECT * FROM orders WHERE id = $1 LIMIT 1`,
    [orderId]
  );
  if (!rows.length) return null;

  const { rows: itemRows } = await pool.query<OrderItemRow>(
    `SELECT * FROM order_items
     WHERE order_id = $1
     ORDER BY batch_number ASC, created_at ASC, id ASC`,
    [orderId]
  );

  return hydrateOrder(rows[0], itemRows);
}

export async function getActiveOrderForTable(
  tableId: string
): Promise<{ order: Order; sessionToken: string } | null> {
  await ensureOrderItemsPrintColumn();

  const { rows } = await pool.query<OrderRow>(
    `SELECT * FROM orders
     WHERE table_id = $1 AND status = 'Diproses'
     LIMIT 1`,
    [tableId]
  );
  if (!rows.length) return null;

  const { rows: itemRows } = await pool.query<OrderItemRow>(
    `SELECT * FROM order_items
     WHERE order_id = $1
     ORDER BY batch_number ASC, created_at ASC, id ASC`,
    [rows[0].id]
  );

  return {
    order: hydrateOrder(rows[0], itemRows),
    sessionToken: rows[0].session_token,
  };
}

export async function submitCustomerOrder(params: {
  tableIdentifier: string;
  qrToken: string;
  sessionToken?: string;
  targetOrderId?: string;
  customerName?: string;
  customerPhone?: string;
  note?: string;
  items: Array<{ menuId: string; quantity: number; note?: string }>;
}): Promise<{
  order: Order;
  table: TableInfo;
  sessionToken: string;
  isNewOrder: boolean;
}> {
  if (!params.tableIdentifier || !params.qrToken) {
    throw Object.assign(new Error('Identitas meja dan token QR wajib diisi.'), {
      statusCode: 400,
    });
  }
  if (!Array.isArray(params.items) || params.items.length === 0) {
    throw Object.assign(new Error('Minimal 1 item menu wajib dipilih.'), {
      statusCode: 400,
    });
  }

  await ensureOrderItemsPrintColumn();
  await ensureTableSessionsSchema();

  return withTransaction(async (client) => {
    const normalizedNum = normalizeTableNumber(params.tableIdentifier);
    const code = toTableCode(normalizedNum);

    const tableRes = await client.query<{
      id: string;
      table_code: string;
      table_number: string;
      capacity: number;
      qr_token: string;
      status: TableInfo['status'];
      active_order_id: string | null;
      cleaning_since: string | null;
      is_active: boolean;
    }>(
      `SELECT * FROM tables
       WHERE table_number = $1 OR table_code = $2
       FOR UPDATE`,
      [normalizedNum, code]
    );

    const tableRow = tableRes.rows[0];
    if (!tableRow) {
      throw Object.assign(new Error('Meja tidak ditemukan.'), { statusCode: 404 });
    }
    if (!tableRow.is_active) {
      throw Object.assign(
        new Error('Meja sedang dinonaktifkan dan tidak menerima pesanan.'),
        { statusCode: 403 }
      );
    }
    if (!timingSafeEqualString(tableRow.qr_token, params.qrToken.trim())) {
      throw Object.assign(
        new Error('Token QR meja tidak valid. Silakan scan ulang QR pada meja.'),
        { statusCode: 403 }
      );
    }

    if (params.targetOrderId) {
      const targetCheck = await client.query<{ status: string }>(
        `SELECT status FROM orders WHERE id = $1`,
        [params.targetOrderId]
      );
      if (targetCheck.rows[0]?.status === 'Selesai') {
        throw Object.assign(
          new Error(
            'Nota sebelumnya sudah lunas dan ditutup. Silakan muat ulang halaman QR meja untuk sesi baru.'
          ),
          { statusCode: 409 }
        );
      }
    }

    const menuIds = [...new Set(params.items.map((i) => i.menuId))];
    const menuRes = await client.query<{
      id: string;
      name: string;
      price: number;
      image_url: string;
      is_active: boolean;
      is_deleted: boolean;
    }>(
      `SELECT id, name, price, image_url, is_active, is_deleted
       FROM menus
       WHERE id = ANY($1::varchar[])`,
      [menuIds]
    );
    const menuMap = new Map(menuRes.rows.map((m) => [m.id, m]));

    const validatedItems: Array<{
      menuId: string;
      name: string;
      price: number;
      quantity: number;
      image: string;
      note: string;
    }> = [];
    const unavailableNames: string[] = [];

    for (const reqItem of params.items) {
      const m = menuMap.get(reqItem.menuId);
      const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 1));
      if (!m || m.is_deleted) {
        unavailableNames.push(reqItem.menuId);
      } else if (!m.is_active) {
        unavailableNames.push(m.name);
      } else {
        validatedItems.push({
          menuId: m.id,
          name: m.name,
          price: m.price,
          quantity: qty,
          image: m.image_url,
          note: (reqItem.note ?? '').trim(),
        });
      }
    }

    if (unavailableNames.length > 0) {
      throw Object.assign(
        new Error(
          `Menu berikut sedang tidak aktif atau habis: ${unavailableNames.join(', ')}`
        ),
        { statusCode: 400 }
      );
    }

    const activeOrderRes = await client.query<OrderRow>(
      `SELECT * FROM orders
       WHERE table_id = $1 AND status = 'Diproses'
       FOR UPDATE`,
      [tableRow.id]
    );

    const now = new Date();
    const wibTime = formatWibTime(now);
    const cleanCustomerName = (params.customerName ?? '').trim();
    const phoneCheck = normalizeCustomerPhone(params.customerPhone);
    if (cleanCustomerName.length > 100) {
      throw Object.assign(new Error('Nama pelanggan maksimal 100 karakter.'), {
        statusCode: 400,
      });
    }
    if (phoneCheck.provided && !phoneCheck.valid) {
      throw Object.assign(
        new Error('Format nomor telepon harus diawali +62 dengan 9–13 digit.'),
        { statusCode: 400 }
      );
    }
    const cleanOrderNote = (params.note ?? '').trim();

    let orderRow: OrderRow;
    let isNewOrder: boolean;

    await clearExpiredUnorderedSessions(client, tableRow.id);

    if (activeOrderRes.rowCount && activeOrderRes.rowCount > 0) {
      orderRow = activeOrderRes.rows[0];
      isNewOrder = false;

      if (
        !params.sessionToken ||
        !timingSafeEqualString(orderRow.session_token, params.sessionToken.trim())
      ) {
        const holderName =
          (orderRow.customer_name ?? '').trim() || `Meja ${tableRow.table_number}`;
        throw new TableSessionConflictError(
          'JOIN_REQUIRED',
          `Meja ${tableRow.table_number} sudah memiliki pesanan atas nama ${holderName}. Silakan bergabung terlebih dahulu.`,
          { holderName, hasActiveOrder: true, expiresAt: null }
        );
      }

      const nextBatch = orderRow.is_printed
        ? orderRow.batch_count + 1
        : orderRow.batch_count;

      for (const item of validatedItems) {
        await upsertUnprintedOrderItem(client, {
          orderId: orderRow.id,
          menuId: item.menuId,
          batchNumber: nextBatch,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
          note: item.note,
        });
      }

      const sumRes = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(unit_price * quantity), 0)::text AS total
         FROM order_items
         WHERE order_id = $1`,
        [orderRow.id]
      );
      const newTotal = Number(sumRes.rows[0]?.total || '0');
      const combinedNote = cleanOrderNote
        ? orderRow.note
          ? `${orderRow.note} | [Tambahan #${nextBatch}]: ${cleanOrderNote}`
          : cleanOrderNote
        : orderRow.note;

      const updatedOrderRes = await client.query<OrderRow>(
        `UPDATE orders
    SET subtotal = $1,
        total_amount = $1,
        batch_count = $2,
        note = $3,
        customer_name = COALESCE(NULLIF(customer_name, ''), NULLIF($4, '')),
        customer_phone = COALESCE(NULLIF(customer_phone, ''), NULLIF($5, '')),
        is_printed = FALSE,
        updated_at = NOW()
    WHERE id = $6
    RETURNING *`,
        [
          newTotal,
          nextBatch,
          combinedNote,
          cleanCustomerName,
          phoneCheck.normalized,
          orderRow.id,
        ]
      );
      orderRow = updatedOrderRes.rows[0];
    } else {
      isNewOrder = true;
      const tableSessionRes = await client.query<TableSessionRow>(
        `SELECT * FROM table_sessions WHERE table_id = $1 FOR UPDATE`,
        [tableRow.id]
      );
      const tableSessionRow = tableSessionRes.rows[0];

      let effectiveCustomerName = cleanCustomerName;
      let effectiveCustomerPhone = phoneCheck.normalized;
      let effectiveSessionToken = generateSecureToken(24);

      if (tableSessionRow) {
        const sentToken = (params.sessionToken ?? '').trim();
        if (
          !sentToken ||
          !timingSafeEqualString(tableSessionRow.session_token, sentToken)
        ) {
          const holderName =
            (tableSessionRow.customer_name ?? '').trim() ||
            `Meja ${tableRow.table_number}`;
          throw new TableSessionConflictError(
            'JOIN_REQUIRED',
            `Meja ${tableRow.table_number} sudah memiliki sesi aktif atas nama ${holderName}. Silakan bergabung terlebih dahulu.`,
            {
              holderName,
              hasActiveOrder: false,
              expiresAt:
                tableSessionRow.expires_at instanceof Date
                  ? tableSessionRow.expires_at.toISOString()
                  : tableSessionRow.expires_at
                    ? new Date(tableSessionRow.expires_at).toISOString()
                    : null,
            }
          );
        }
        effectiveCustomerName = tableSessionRow.customer_name;
        effectiveCustomerPhone = tableSessionRow.customer_phone;
        effectiveSessionToken = tableSessionRow.session_token;
      } else if (params.sessionToken) {
        throw new TableSessionConflictError(
          'SESSION_EXPIRED',
          'Sesi meja telah kedaluwarsa karena belum memesan selama 30 menit. Silakan mulai ulang.'
        );
      } else {
        if (!effectiveCustomerName) {
          throw Object.assign(new Error('Nama pelanggan wajib diisi.'), {
            statusCode: 400,
          });
        }
        if (!phoneCheck.valid) {
          throw Object.assign(
            new Error('Nomor telepon wajib diisi (format +62, 9–13 digit).'),
            { statusCode: 400 }
          );
        }
      }

      const orderYear = formatWibYear(now);
      const counterRes = await client.query<{ last_seq: number }>(
        `INSERT INTO order_counters (order_year, last_seq, updated_at)
         VALUES ($1, 1, NOW())
         ON CONFLICT (order_year) DO UPDATE
         SET last_seq = order_counters.last_seq + 1,
             updated_at = NOW()
         RETURNING last_seq`,
        [orderYear]
      );
      const orderYearSeq = Number(counterRes.rows[0]?.last_seq || 1);
      const orderNumber = formatOrderNumber(orderYearSeq);

      const dateStamp = formatWibDateStamp(now);
      const seqRes = await client.query<{ nextval: string }>(
        `SELECT nextval(pg_get_serial_sequence('orders', 'order_seq'))::text AS nextval`
      );
      const seqPad = String(Number(seqRes.rows[0]?.nextval || '1')).padStart(3, '0');
      const newOrderId = `#LN-${dateStamp}-${seqPad}`;

      const initialTotal = validatedItems.reduce(
        (sum, i) => sum + i.price * i.quantity,
        0
      );

      const insertedOrderRes = await client.query<OrderRow>(
        `INSERT INTO orders
     (id, order_year, order_year_seq, order_number, table_id, table_number, session_token, customer_name, customer_phone, status, note,
      subtotal, tax_amount, total_amount, batch_count, is_printed, created_at_label)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Diproses', $10, $11, 0, $11, 1, FALSE, $12)
    RETURNING *`,
        [
          newOrderId,
          orderYear,
          orderYearSeq,
          orderNumber,
          tableRow.id,
          tableRow.table_number,
          effectiveSessionToken,
          effectiveCustomerName,
          effectiveCustomerPhone,
          cleanOrderNote,
          initialTotal,
          `${wibTime} WIB`,
        ]
      );
      orderRow = insertedOrderRes.rows[0];

      for (const item of validatedItems) {
        await client.query(
          `INSERT INTO order_items
            (order_id, menu_id, batch_number, menu_name_snapshot, unit_price, quantity, image_snapshot, note, is_printed)
           VALUES ($1, $2, 1, $3, $4, $5, $6, $7, FALSE)`,
          [
            orderRow.id,
            item.menuId,
            item.name,
            item.price,
            item.quantity,
            item.image,
            item.note,
          ]
        );
      }
    }

    const updatedTableRes = await client.query(
      `UPDATE tables
       SET status = 'Sedang digunakan',
           active_order_id = $1,
           cleaning_since = NULL,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [orderRow.id, tableRow.id]
    );
    await linkTableSessionToOrder(client, tableRow.id, orderRow.id);

    const { rows: allItemRows } = await client.query<OrderItemRow>(
      `SELECT * FROM order_items
       WHERE order_id = $1
       ORDER BY batch_number ASC, created_at ASC, id ASC`,
      [orderRow.id]
    );

    return {
      order: hydrateOrder(orderRow, allItemRows),
      table: mapTableRowToDto({
        ...updatedTableRes.rows[0],
        active_order_number:
          updatedTableRes.rows[0].active_order_id === orderRow.id
            ? orderRow.order_number
            : null,
      }),
      sessionToken: orderRow.session_token,
      isNewOrder,
    };
  });
}

// ============================================================================
// FITUR KASIR: INPUT PESANAN BARU PER NOMOR MEJA
// ============================================================================
export async function createCashierOrder(params: {
  tableIdentifier: string;
  customerName?: string;
  customerPhone?: string;
  note?: string;
  items: Array<{ menuId: string; quantity: number; note?: string }>;
}): Promise<{
  order: Order;
  table: TableInfo;
  isNewOrder: boolean;
}> {
  if (!params.tableIdentifier) {
    throw Object.assign(new Error('Nomor meja wajib dipilih.'), { statusCode: 400 });
  }
  if (!Array.isArray(params.items) || params.items.length === 0) {
    throw Object.assign(new Error('Minimal 1 item menu wajib dipilih.'), {
      statusCode: 400,
    });
  }

  await ensureOrderItemsPrintColumn();

  return withTransaction(async (client) => {
    const normalizedNum = normalizeTableNumber(params.tableIdentifier);
    const code = toTableCode(normalizedNum);

    const tableRes = await client.query<{
      id: string;
      table_code: string;
      table_number: string;
      capacity: number;
      qr_token: string;
      status: TableInfo['status'];
      active_order_id: string | null;
      cleaning_since: string | null;
      is_active: boolean;
    }>(
      `SELECT * FROM tables
       WHERE table_number = $1 OR table_code = $2
       FOR UPDATE`,
      [normalizedNum, code]
    );

    const tableRow = tableRes.rows[0];
    if (!tableRow) {
      throw Object.assign(new Error('Meja tidak ditemukan.'), { statusCode: 404 });
    }
    if (!tableRow.is_active) {
      throw Object.assign(
        new Error('Meja sedang dinonaktifkan dan tidak dapat menerima pesanan.'),
        { statusCode: 403 }
      );
    }

    const menuIds = [...new Set(params.items.map((i) => i.menuId))];
    const menuRes = await client.query<{
      id: string;
      name: string;
      price: number;
      image_url: string;
      is_active: boolean;
      is_deleted: boolean;
    }>(
      `SELECT id, name, price, image_url, is_active, is_deleted
       FROM menus
       WHERE id = ANY($1::varchar[])`,
      [menuIds]
    );
    const menuMap = new Map(menuRes.rows.map((m) => [m.id, m]));

    const validatedItems: Array<{
      menuId: string;
      name: string;
      price: number;
      quantity: number;
      image: string;
      note: string;
    }> = [];
    const unavailableNames: string[] = [];

    for (const reqItem of params.items) {
      const m = menuMap.get(reqItem.menuId);
      const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 1));
      if (!m || m.is_deleted) {
        unavailableNames.push(reqItem.menuId);
      } else if (!m.is_active) {
        unavailableNames.push(m.name);
      } else {
        validatedItems.push({
          menuId: m.id,
          name: m.name,
          price: m.price,
          quantity: qty,
          image: m.image_url,
          note: (reqItem.note ?? '').trim(),
        });
      }
    }

    if (unavailableNames.length > 0) {
      throw Object.assign(
        new Error(
          `Menu berikut sedang tidak aktif atau habis: ${unavailableNames.join(', ')}`
        ),
        { statusCode: 400 }
      );
    }

    const activeOrderRes = await client.query<OrderRow>(
      `SELECT * FROM orders
       WHERE table_id = $1 AND status = 'Diproses'
       FOR UPDATE`,
      [tableRow.id]
    );

    const now = new Date();
    const wibTime = formatWibTime(now);
    const cleanCustomerName = (params.customerName ?? '').trim();
    const phoneCheck = normalizeCustomerPhone(params.customerPhone);
    if (cleanCustomerName.length > 100) {
      throw Object.assign(new Error('Nama pelanggan maksimal 100 karakter.'), {
        statusCode: 400,
      });
    }
    if (phoneCheck.provided && !phoneCheck.valid) {
      throw Object.assign(
        new Error('Format nomor telepon harus diawali +62 dengan 9–13 digit.'),
        { statusCode: 400 }
      );
    }
    const cleanOrderNote = (params.note ?? '').trim();

    let orderRow: OrderRow;
    let isNewOrder: boolean;

    if (activeOrderRes.rowCount && activeOrderRes.rowCount > 0) {
      orderRow = activeOrderRes.rows[0];
      isNewOrder = false;
      const nextBatch = orderRow.is_printed
        ? orderRow.batch_count + 1
        : orderRow.batch_count;

      for (const item of validatedItems) {
        await upsertUnprintedOrderItem(client, {
          orderId: orderRow.id,
          menuId: item.menuId,
          batchNumber: nextBatch,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
          note: item.note,
        });
      }

      const sumRes = await client.query<{ total: string }>(
        `SELECT COALESCE(SUM(unit_price * quantity), 0)::text AS total
         FROM order_items
         WHERE order_id = $1`,
        [orderRow.id]
      );
      const newTotal = Number(sumRes.rows[0]?.total || '0');
      const combinedNote = cleanOrderNote
        ? orderRow.note
          ? `${orderRow.note} | [Tambahan Kasir #${nextBatch}]: ${cleanOrderNote}`
          : cleanOrderNote
        : orderRow.note;

      const updatedOrderRes = await client.query<OrderRow>(
        `UPDATE orders
    SET subtotal = $1,
        total_amount = $1,
        batch_count = $2,
        note = $3,
        customer_name = COALESCE(NULLIF(customer_name, ''), NULLIF($4, '')),
        customer_phone = COALESCE(NULLIF(customer_phone, ''), NULLIF($5, '')),
        is_printed = FALSE,
        updated_at = NOW()
    WHERE id = $6
    RETURNING *`,
        [
          newTotal,
          nextBatch,
          combinedNote,
          cleanCustomerName,
          phoneCheck.normalized,
          orderRow.id,
        ]
      );
      orderRow = updatedOrderRes.rows[0];
    } else {
      isNewOrder = true;
      if (!cleanCustomerName) {
        throw Object.assign(new Error('Nama pelanggan wajib diisi.'), {
          statusCode: 400,
        });
      }
      if (!phoneCheck.valid) {
        throw Object.assign(
          new Error('Nomor telepon wajib diisi (format +62, 9–13 digit).'),
          { statusCode: 400 }
        );
      }

      const orderYear = formatWibYear(now);
      const counterRes = await client.query<{ last_seq: number }>(
        `INSERT INTO order_counters (order_year, last_seq, updated_at)
         VALUES ($1, 1, NOW())
         ON CONFLICT (order_year) DO UPDATE
         SET last_seq = order_counters.last_seq + 1,
             updated_at = NOW()
         RETURNING last_seq`,
        [orderYear]
      );
      const orderYearSeq = Number(counterRes.rows[0]?.last_seq || 1);
      const orderNumber = formatOrderNumber(orderYearSeq);

      const dateStamp = formatWibDateStamp(now);
      const seqRes = await client.query<{ nextval: string }>(
        `SELECT nextval(pg_get_serial_sequence('orders', 'order_seq'))::text AS nextval`
      );
      const seqPad = String(Number(seqRes.rows[0]?.nextval || '1')).padStart(3, '0');
      const newOrderId = `#LN-${dateStamp}-${seqPad}`;
      const sessionToken = generateSecureToken(24);
      const initialTotal = validatedItems.reduce(
        (sum, i) => sum + i.price * i.quantity,
        0
      );

      const insertedOrderRes = await client.query<OrderRow>(
        `INSERT INTO orders
     (id, order_year, order_year_seq, order_number, table_id, table_number, session_token, customer_name, customer_phone, status, note,
      subtotal, tax_amount, total_amount, batch_count, is_printed, created_at_label)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Diproses', $10, $11, 0, $11, 1, FALSE, $12)
    RETURNING *`,
        [
          newOrderId,
          orderYear,
          orderYearSeq,
          orderNumber,
          tableRow.id,
          tableRow.table_number,
          sessionToken,
          cleanCustomerName,
          phoneCheck.normalized,
          cleanOrderNote,
          initialTotal,
          `${wibTime} WIB`,
        ]
      );
      orderRow = insertedOrderRes.rows[0];

      for (const item of validatedItems) {
        await client.query(
          `INSERT INTO order_items
            (order_id, menu_id, batch_number, menu_name_snapshot, unit_price, quantity, image_snapshot, note, is_printed)
           VALUES ($1, $2, 1, $3, $4, $5, $6, $7, FALSE)`,
          [
            orderRow.id,
            item.menuId,
            item.name,
            item.price,
            item.quantity,
            item.image,
            item.note,
          ]
        );
      }
    }

    const updatedTableRes = await client.query(
      `UPDATE tables
       SET status = 'Sedang digunakan',
           active_order_id = $1,
           cleaning_since = NULL,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [orderRow.id, tableRow.id]
    );

    const { rows: allItemRows } = await client.query<OrderItemRow>(
      `SELECT * FROM order_items
       WHERE order_id = $1
       ORDER BY batch_number ASC, created_at ASC, id ASC`,
      [orderRow.id]
    );

    return {
      order: hydrateOrder(orderRow, allItemRows),
      table: mapTableRowToDto(updatedTableRes.rows[0]),
      isNewOrder,
    };
  });
}

// ============================================================================
// FITUR KASIR: UBAH ITEM PESANAN MASUK (QTY, HAPUS ITEM, TAMBAH MENU BARU)
// ============================================================================
export async function modifyOrderItems(params: {
  orderId: string;
  updateItems?: Array<{ itemId: string; quantity: number; note?: string }>;
  removeItemIds?: string[];
  addItems?: Array<{ menuId: string; quantity: number; note?: string }>;
  note?: string;
}): Promise<{ order: Order; table?: TableInfo }> {
  await ensureOrderItemsPrintColumn();

  return withTransaction(async (client) => {
    const orderRes = await client.query<OrderRow>(
      `SELECT * FROM orders WHERE id = $1 FOR UPDATE`,
      [params.orderId]
    );
    const orderRow = orderRes.rows[0];
    if (!orderRow) {
      throw Object.assign(new Error('Pesanan tidak ditemukan.'), { statusCode: 404 });
    }
    if (orderRow.status !== 'Diproses') {
      throw Object.assign(
        new Error('Hanya pesanan berstatus Diproses yang dapat diubah.'),
        { statusCode: 409 }
      );
    }

    let hasPrintedItemChanges = false;
    let nextBatchCount = orderRow.batch_count;
    let batchIncremented = false;

    const ensureNextBatchForAddition = () => {
      if (orderRow.is_printed && !batchIncremented && !hasPrintedItemChanges) {
        nextBatchCount = orderRow.batch_count + 1;
        batchIncremented = true;
      }
    };

    // 1. Hapus item yang dipilih kasir
    if (Array.isArray(params.removeItemIds) && params.removeItemIds.length > 0) {
      const delRes = await client.query<{ is_printed: boolean }>(
        `DELETE FROM order_items
         WHERE order_id = $1 AND id::text = ANY($2::text[])
         RETURNING is_printed`,
        [orderRow.id, params.removeItemIds]
      );
      if (delRes.rows.some((r) => Boolean(r.is_printed))) {
        hasPrintedItemChanges = true;
      }
    }

    // 2. Ubah jumlah (quantity) / catatan pada item yang sudah ada
    if (Array.isArray(params.updateItems)) {
      for (const upd of params.updateItems) {
        const rawId = upd.itemId ?? (upd as { id?: string | number }).id;
        const targetItemId =
          rawId !== undefined && rawId !== null ? String(rawId).trim() : '';
        const qty = Math.floor(Number(upd.quantity));
        if (!targetItemId) continue;

        if (qty <= 0) {
          const delRes = await client.query<{ is_printed: boolean }>(
            `DELETE FROM order_items
             WHERE order_id = $1 AND id::text = $2::text
             RETURNING is_printed`,
            [orderRow.id, targetItemId]
          );
          if (delRes.rows.some((r) => Boolean(r.is_printed))) {
            hasPrintedItemChanges = true;
          }
        } else {
          const prevRes = await client.query<{
            menu_id: string;
            menu_name_snapshot: string;
            unit_price: number | string;
            image_snapshot: string | null;
            quantity: number | string;
            note: string | null;
            is_printed: boolean;
          }>(
            `SELECT menu_id, menu_name_snapshot, unit_price, image_snapshot, quantity, note, is_printed
             FROM order_items
             WHERE order_id = $1 AND id::text = $2::text`,
            [orderRow.id, targetItemId]
          );
          if (prevRes.rowCount === 0) {
            throw Object.assign(
              new Error(
                `Item pesanan (ID: ${targetItemId}) tidak ditemukan untuk diubah jumlahnya.`
              ),
              { statusCode: 404 }
            );
          }

          const prev = prevRes.rows[0];
          const prevQty = Number(prev.quantity);
          const prevNote = (prev.note ?? '').trim();
          const prevIsPrinted = Boolean(prev.is_printed);
          const nextItemNote =
            upd.note !== undefined ? upd.note.trim() : prevNote;

          // Penambahan jumlah murni (+) pada item yang sudah tercetak:
          // samakan dengan alur QR pelanggan (baris lama tetap Sudah Dicetak, selisih jadi baris baru)
          if (prevIsPrinted && qty > prevQty && nextItemNote === prevNote) {
            ensureNextBatchForAddition();
            await upsertUnprintedOrderItem(client, {
              orderId: orderRow.id,
              menuId: prev.menu_id,
              batchNumber: nextBatchCount,
              name: prev.menu_name_snapshot,
              price: Number(prev.unit_price),
              quantity: qty - prevQty,
              image: prev.image_snapshot ?? '',
              note: '',
            });
            continue;
          }

          if (prevIsPrinted && (qty !== prevQty || nextItemNote !== prevNote)) {
            hasPrintedItemChanges = true;
          }

          await client.query(
            `UPDATE order_items
             SET quantity = $1::int,
                 note = $2::text,
                 is_printed = CASE WHEN $1::int <> $3::int OR $2::text <> $4::text THEN FALSE ELSE is_printed END
             WHERE order_id = $5 AND id::text = $6::text`,
            [qty, nextItemNote, prevQty, prevNote, orderRow.id, targetItemId]
          );
        }
      }
    }

    // Reset cetak ulang penuh HANYA jika item yang sudah pernah dicetak dikurangi, dihapus, atau diubah catatannya
    if (hasPrintedItemChanges) {
      await client.query(
        `UPDATE order_items
         SET is_printed = FALSE
         WHERE order_id = $1`,
        [orderRow.id]
      );
      nextBatchCount = orderRow.batch_count;
    }

    // 3. Tambah menu baru ke pesanan aktif
    if (Array.isArray(params.addItems) && params.addItems.length > 0) {
      const menuIds = [...new Set(params.addItems.map((i) => i.menuId))];
      const menuRes = await client.query<{
        id: string;
        name: string;
        price: number;
        image_url: string;
        is_active: boolean;
        is_deleted: boolean;
      }>(
        `SELECT id, name, price, image_url, is_active, is_deleted
         FROM menus
         WHERE id = ANY($1::varchar[])`,
        [menuIds]
      );
      const menuMap = new Map(menuRes.rows.map((m) => [m.id, m]));

      ensureNextBatchForAddition();

      for (const addItem of params.addItems) {
        const m = menuMap.get(addItem.menuId);
        if (!m || m.is_deleted || !m.is_active) {
          throw Object.assign(
            new Error(`Menu ${m?.name || addItem.menuId} sedang tidak tersedia.`),
            { statusCode: 400 }
          );
        }
        const qty = Math.max(1, Math.floor(Number(addItem.quantity) || 1));

        await upsertUnprintedOrderItem(client, {
          orderId: orderRow.id,
          menuId: m.id,
          batchNumber: nextBatchCount,
          name: m.name,
          price: m.price,
          quantity: qty,
          image: m.image_url,
          note: addItem.note,
        });
      }
    }

    // 4. Pastikan minimal masih ada 1 item tersisa di dalam pesanan
    const countRes = await client.query<{
      cnt: string;
      unprinted_cnt: string;
      total: string;
    }>(
      `SELECT COUNT(*)::text AS cnt,
              COUNT(*) FILTER (WHERE is_printed = FALSE)::text AS unprinted_cnt,
              COALESCE(SUM(unit_price * quantity), 0)::text AS total
       FROM order_items
       WHERE order_id = $1`,
      [orderRow.id]
    );
    const remainingCount = Number(countRes.rows[0]?.cnt || '0');
    if (remainingCount === 0) {
      throw Object.assign(
        new Error(
          'Pesanan tidak boleh kosong. Gunakan tombol "Batalkan Pesanan" di halaman detail jika ingin membatalkan seluruh pesanan.'
        ),
        { statusCode: 400 }
      );
    }

    const newTotal = Number(countRes.rows[0]?.total || '0');
    const nextNote =
      params.note !== undefined ? params.note.trim() : orderRow.note;
    const nextIsPrinted = Number(countRes.rows[0]?.unprinted_cnt || '0') === 0;

    const updatedOrderRes = await client.query<OrderRow>(
      `UPDATE orders
       SET subtotal = $1,
           total_amount = $1,
           batch_count = $2,
           note = $3,
           is_printed = $4,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [newTotal, nextBatchCount, nextNote, nextIsPrinted, orderRow.id]
    );

    const { rows: allItemRows } = await client.query<OrderItemRow>(
      `SELECT * FROM order_items
       WHERE order_id = $1
       ORDER BY batch_number ASC, created_at ASC, id ASC`,
      [orderRow.id]
    );

    const tableRes = await client.query(
      `SELECT * FROM tables WHERE id = $1 LIMIT 1`,
      [orderRow.table_id]
    );

    return {
      order: hydrateOrder(updatedOrderRes.rows[0], allItemRows),
      table: tableRes.rows[0]
        ? mapTableRowToDto({
          ...tableRes.rows[0],
          active_order_number:
            tableRes.rows[0].active_order_id === updatedOrderRes.rows[0].id
              ? updatedOrderRes.rows[0].order_number
              : undefined,
        })
        : undefined,
    };
  });
}

// ============================================================================
// FITUR KASIR: BATALKAN PESANAN & BEBASKAN MEJA
// ============================================================================
export async function cancelOrder(
  orderId: string,
  reason?: string
): Promise<{ orderId: string; table?: TableInfo }> {
  return withTransaction(async (client) => {
    const orderRes = await client.query<OrderRow>(
      `SELECT * FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId]
    );
    const orderRow = orderRes.rows[0];
    if (!orderRow) {
      throw Object.assign(new Error('Pesanan tidak ditemukan.'), { statusCode: 404 });
    }
    if (orderRow.status === 'Selesai') {
      throw Object.assign(
        new Error('Pesanan yang sudah dibayar tidak dapat dibatalkan.'),
        { statusCode: 409 }
      );
    }
    if (orderRow.status === 'Dibatalkan') {
      throw Object.assign(new Error('Pesanan ini sudah dibatalkan.'), {
        statusCode: 409,
      });
    }

    const cleanReason = (reason ?? '').trim();
    const updatedNote = cleanReason
      ? orderRow.note
        ? `${orderRow.note} | [Dibatalkan Kasir]: ${cleanReason}`
        : `[Dibatalkan Kasir]: ${cleanReason}`
      : orderRow.note;

    await client.query(
      `UPDATE orders
       SET status = 'Dibatalkan',
           note = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [updatedNote, orderRow.id]
    );

    // Cek apakah masih ada pesanan Diproses lain di meja tersebut
    const otherActive = await client.query<{ id: string }>(
      `SELECT id FROM orders
       WHERE table_id = $1 AND status = 'Diproses' AND id <> $2
       LIMIT 1`,
      [orderRow.table_id, orderRow.id]
    );

    let updatedTable: TableInfo | undefined;
    if (otherActive.rowCount && otherActive.rowCount > 0) {
      const nextActiveId = otherActive.rows[0].id;
      const tRes = await client.query(
        `UPDATE tables
         SET active_order_id = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [nextActiveId, orderRow.table_id]
      );
      if (tRes.rows[0]) updatedTable = mapTableRowToDto(tRes.rows[0]);
    } else {
      await clearTableSession(client, orderRow.table_id);
      const tRes = await client.query(
        `UPDATE tables
         SET status = 'Tersedia',
             active_order_id = NULL,
             cleaning_since = NULL,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [orderRow.table_id]
      );
      if (tRes.rows[0]) updatedTable = mapTableRowToDto(tRes.rows[0]);
    }

    return {
      orderId: orderRow.id,
      table: updatedTable,
    };
  });
}

export async function markOrdersPrinted(orderIds: string[]): Promise<Order[]> {
  if (!Array.isArray(orderIds) || orderIds.length === 0) {
    throw Object.assign(new Error('Daftar ID pesanan wajib diisi.'), {
      statusCode: 400,
    });
  }

  await ensureOrderItemsPrintColumn();

  const nowLabel = `${formatWibTime(new Date())} WIB`;
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE orders
       SET is_printed = TRUE, printed_at_label = $1, updated_at = NOW()
       WHERE id = ANY($2::varchar[])`,
      [nowLabel, orderIds]
    );

    await client.query(
      `UPDATE order_items
       SET is_printed = TRUE
       WHERE order_id = ANY($1::varchar[]) AND is_printed = FALSE`,
      [orderIds]
    );

    // Gabungkan item Sudah Dicetak yang sama (menu_id & unit_price sama) pada nota yang sama
    const printedRes = await client.query<{
      id: string;
      order_id: string;
      menu_id: string;
      unit_price: number | string;
      quantity: number | string;
      note: string | null;
    }>(
      `SELECT oi.id::text AS id, oi.order_id, oi.menu_id, oi.unit_price, oi.quantity, oi.note
       FROM order_items oi
       WHERE oi.order_id = ANY($1::varchar[])
         AND oi.is_printed = TRUE
       ORDER BY oi.order_id ASC, oi.batch_number ASC, oi.created_at ASC, oi.id ASC
       FOR UPDATE`,
      [orderIds]
    );

    const grouped = new Map<string, typeof printedRes.rows>();
    for (const row of printedRes.rows) {
      const key = JSON.stringify([row.order_id, row.menu_id, Number(row.unit_price)]);
      const bucket = grouped.get(key);
      if (bucket) {
        bucket.push(row);
      } else {
        grouped.set(key, [row]);
      }
    }

    const idsToDelete: string[] = [];
    for (const group of grouped.values()) {
      if (group.length <= 1) continue;

      const survivor = group[0];
      let totalQty = Number(survivor.quantity);
      let mergedNote = (survivor.note ?? '').trim();

      for (const dup of group.slice(1)) {
        const dupQty = Number(dup.quantity);
        mergedNote = mergeOrderItemNotes(
          totalQty,
          mergedNote,
          dupQty,
          (dup.note ?? '').trim()
        );
        totalQty += dupQty;
        idsToDelete.push(dup.id);
      }

      await client.query(
        `UPDATE order_items
         SET quantity = $1::int,
             note = $2::text
         WHERE id::text = $3::text`,
        [totalQty, mergedNote, survivor.id]
      );
    }

    if (idsToDelete.length > 0) {
      await client.query(
        `DELETE FROM order_items
         WHERE id::text = ANY($1::text[])`,
        [idsToDelete]
      );
    }
  });

  const updated: Order[] = [];
  for (const id of orderIds) {
    const o = await getOrderById(id);
    if (o) updated.push(o);
  }
  return updated;
}