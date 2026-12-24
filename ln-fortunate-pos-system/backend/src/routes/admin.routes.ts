import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';
import {
  hashPassword,
  timingSafeEqualString,
  verifyPassword,
} from '../utils/crypto.js';
import {
  AuthenticatedRequest,
  createCashierSession,
  extractBearerToken,
  requireCashierAuth,
  revokeCashierToken,
} from '../middlewares/auth.js';
import {
  createCategory,
  createMenuItem,
  deleteCategory,
  listAllMenus,
  listCategories,
  softDeleteMenuItem,
  toggleMenuAvailability,
  updateCategory,
  updateMenuItem,
} from '../services/menuService.js';
import {
  confirmTableCleaned,
  createTable,
  deleteOrDeactivateTable,
  generateTableQrPayload,
  listAllTables,
  regenerateTableQrToken,
  updateTable,
  updateTableStatusManual,
} from '../services/tableService.js';
import {
  cancelOrder,
  createCashierOrder,
  listOrders,
  markOrdersPrinted,
  modifyOrderItems,
} from '../services/orderService.js';
import {
  confirmOrderPayment,
  initiateQRISPayment,
} from '../services/paymentService.js';
import { getSalesReport } from '../services/reportService.js';
import { sseHub } from '../realtime/sse.js';
import type { PaymentMethod, POSState, TableStatus } from '../types/pos.js';

export const adminRouter = Router();

// Helper agar req.params.* selalu bertipe string murni (kompatibel dengan @types/express v5)
function getParam(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

async function buildFullPOSState(): Promise<POSState> {
  const [categories, menu, orders, tables, seqRes] = await Promise.all([
    listCategories(),
    listAllMenus(false),
    listOrders(200),
    listAllTables(),
    pool.query<{ last_value: string }>(
      `SELECT COALESCE(last_value, 1)::text AS last_value FROM orders_order_seq_seq`
    ),
  ]);

  return {
    categories,
    menu,
    orders,
    tables,
    orderSequence: Number(seqRes.rows[0]?.last_value || '1'),
  };
}

// ============================================================================
// 1. AUTENTIKASI KASIR (PUBLIC AUTH ROUTES)
// ============================================================================

adminRouter.get('/auth/status', async (_req, res, next) => {
  try {
    const dbUsers = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users WHERE is_active = TRUE`
    );
    const hasDbUser = Number(dbUsers.rows[0]?.count || '0') > 0;
    const hasEnvCreds = Boolean(env.cashierUsername && env.cashierPassword);
    res.json({ needsSetup: !hasDbUser && !hasEnvCreds });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/auth/setup', async (req, res, next) => {
  try {
    const dbUsers = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users WHERE is_active = TRUE`
    );
    const hasDbUser = Number(dbUsers.rows[0]?.count || '0') > 0;
    const hasEnvCreds = Boolean(env.cashierUsername && env.cashierPassword);

    if (hasDbUser || hasEnvCreds) {
      res.status(403).json({ error: 'Akun kasir sudah diaktivasi sebelumnya.' });
      return;
    }

    const { username, password } = req.body as {
      username?: string;
      password?: string;
    };
    const trimmedUser = (username ?? '').trim();
    const rawPass = password ?? '';

    if (!trimmedUser) {
      res.status(400).json({ error: 'Username kasir wajib diisi.' });
      return;
    }
    if (rawPass.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    await pool.query(
      `INSERT INTO users (username, password_hash, full_name, role)
       VALUES ($1, $2, 'Administrator Kasir', 'ADMIN')`,
      [trimmedUser, hashPassword(rawPass)]
    );

    const token = createCashierSession(trimmedUser);
    res.status(201).json({ token, username: trimmedUser });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { username, password } = req.body as {
      username?: string;
      password?: string;
    };
    const inputUser = (username ?? '').trim();
    const inputPass = password ?? '';

    const userRes = await pool.query<{
      username: string;
      password_hash: string;
      is_active: boolean;
    }>(`SELECT username, password_hash, is_active FROM users WHERE username = $1`, [
      inputUser,
    ]);

    let valid = false;
    if (userRes.rowCount && userRes.rows[0].is_active) {
      valid = verifyPassword(inputPass, userRes.rows[0].password_hash);
    } else if (env.cashierUsername && env.cashierPassword) {
      valid =
        timingSafeEqualString(inputUser, env.cashierUsername) &&
        timingSafeEqualString(inputPass, env.cashierPassword);
    }

    if (!valid) {
      res
        .status(401)
        .json({ error: 'Username atau password kasir tidak sesuai.' });
      return;
    }

    const token = createCashierSession(inputUser);
    res.json({ token, username: inputUser });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  revokeCashierToken(token);
  res.json({ ok: true });
});

// ============================================================================
// 2. PROTECTED CASHIER ROUTES (WAJIB TOKEN SESI KASIR)
// ============================================================================
adminRouter.use(requireCashierAuth);

adminRouter.get('/events/stream', async (req, res, next) => {
  try {
    const clientId = `admin-${crypto.randomUUID()}`;
    sseHub.addClient(clientId, res, 'admin');

    const initialState = await buildFullPOSState();
    res.write(`event: state:sync\n`);
    res.write(
      `data: ${JSON.stringify({ type: 'state:sync', payload: initialState })}\n\n`
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/state', async (_req, res, next) => {
  try {
    const state = await buildFullPOSState();
    res.json(state);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/menu/active', async (_req, res, next) => {
  try {
    const menus = await listAllMenus(true);
    res.json(menus);
  } catch (err) {
    next(err);
  }
});

// --- Manajemen Pesanan oleh Kasir (Buat Baru, Ubah Item, Batalkan) ---
adminRouter.post('/orders', async (req, res, next) => {
  try {
    const { tableNumber, customerName, customerPhone, note, items } = req.body as {
      tableNumber?: string;
      customerName?: string;
      customerPhone?: string;
      note?: string;
      items?: Array<{ menuId: string; quantity: number; note?: string }>;
    };

    const result = await createCashierOrder({
      tableIdentifier: tableNumber ?? '',
      customerName,
      customerPhone,
      note,
      items: items ?? [],
    });

    if (result.isNewOrder) {
      sseHub.broadcast({
        type: 'order:created',
        payload: { order: result.order, table: result.table },
      });
    } else {
      sseHub.broadcast({
        type: 'order:updated',
        payload: { order: result.order, table: result.table },
      });
    }

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/orders/:id', async (req, res, next) => {
  try {
    const orderId = decodeURIComponent(getParam(req.params.id));
    const { updateItems, removeItemIds, addItems, note } = req.body as {
      updateItems?: Array<{ itemId: string; quantity: number; note?: string }>;
      removeItemIds?: string[];
      addItems?: Array<{ menuId: string; quantity: number; note?: string }>;
      note?: string;
    };

    const result = await modifyOrderItems({
      orderId,
      updateItems,
      removeItemIds,
      addItems,
      note,
    });

    sseHub.broadcast({
      type: 'order:updated',
      payload: { order: result.order, table: result.table },
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/orders/:id/cancel', async (req, res, next) => {
  try {
    const orderId = decodeURIComponent(getParam(req.params.id));
    const { reason } = req.body as { reason?: string };

    const result = await cancelOrder(orderId, reason);

    sseHub.broadcast({
      type: 'order:cancelled',
      payload: { orderId: result.orderId, table: result.table },
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// --- Pembayaran QRIS & Penyelesaian Nota ---
adminRouter.post('/orders/:id/qris/init', async (req, res, next) => {
  try {
    const orderId = decodeURIComponent(getParam(req.params.id));
    const intent = await initiateQRISPayment(orderId);
    res.json(intent);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/orders/:id/confirm-payment',
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const orderId = decodeURIComponent(getParam(req.params.id));
      const { paymentMethod, referenceCode } = req.body as {
        paymentMethod?: PaymentMethod;
        referenceCode?: string;
      };

      const result = await confirmOrderPayment({
        orderId,
        cashierUsername: req.cashier?.username || 'kasir',
        paymentMethod: paymentMethod || 'QRIS Kasir',
        referenceCode,
      });

      sseHub.broadcast({
        type: 'order:updated',
        payload: { order: result.order, table: result.table },
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post('/orders/mark-printed', async (req, res, next) => {
  try {
    const { orderIds } = req.body as { orderIds?: string[] };
    const updatedOrders = await markOrdersPrinted(orderIds ?? []);
    sseHub.broadcast({ type: 'orders:printed', payload: updatedOrders });
    res.json({ orders: updatedOrders });
  } catch (err) {
    next(err);
  }
});

// --- CRUD Meja & Generator QR Code Otomatis ---
adminRouter.get('/tables', async (_req, res, next) => {
  try {
    const tables = await listAllTables();
    res.json(tables);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/tables', async (req, res, next) => {
  try {
    const { number, capacity, floor } = req.body as {
      number?: string | number;
      capacity?: number;
      floor?: number;
    };
    const created = await createTable({ number, capacity, floor });
    sseHub.broadcast({ type: 'table:created', payload: created });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/tables/:number', async (req, res, next) => {
  try {
    const { number, capacity, floor, isActive } = req.body as {
      number?: string | number;
      capacity?: number;
      floor?: number;
      isActive?: boolean;
    };
    const updated = await updateTable(getParam(req.params.number), {
      number,
      capacity,
      floor,
      isActive,
    });
    sseHub.broadcast({ type: 'table:updated', payload: updated });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/tables/:number', async (req, res, next) => {
  try {
    const result = await deleteOrDeactivateTable(getParam(req.params.number));
    sseHub.broadcast({ type: 'table:deleted', payload: result.deletedNumber });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/qr-code/:tableNumber', async (req, res, next) => {
  try {
    const payload = await generateTableQrPayload(
      getParam(req.params.tableNumber)
    );
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/tables/:number/regenerate-qr', async (req, res, next) => {
  try {
    const updated = await regenerateTableQrToken(getParam(req.params.number));
    sseHub.broadcast({ type: 'table:updated', payload: updated });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/tables/:number/confirm-clean', async (req, res, next) => {
  try {
    const updated = await confirmTableCleaned(getParam(req.params.number));
    sseHub.broadcast({ type: 'table:updated', payload: updated });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/tables/:number/status', async (req, res, next) => {
  try {
    const { status } = req.body as { status?: TableStatus };
    if (!status) {
      res.status(400).json({ error: 'Status meja wajib diisi.' });
      return;
    }
    const updated = await updateTableStatusManual(
      getParam(req.params.number),
      status
    );
    sseHub.broadcast({ type: 'table:updated', payload: updated });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// --- CRUD Menu ---
adminRouter.post('/menu', async (req, res, next) => {
  try {
    const created = await createMenuItem(req.body);
    sseHub.broadcast({ type: 'menu:created', payload: created });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/menu/:id', async (req, res, next) => {
  try {
    const updated = await updateMenuItem(getParam(req.params.id), req.body);
    sseHub.broadcast({ type: 'menu:updated', payload: updated });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/menu/:id/toggle', async (req, res, next) => {
  try {
    const updated = await toggleMenuAvailability(getParam(req.params.id));
    sseHub.broadcast({ type: 'menu:updated', payload: updated });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/menu/:id', async (req, res, next) => {
  try {
    const deletedId = await softDeleteMenuItem(getParam(req.params.id));
    sseHub.broadcast({ type: 'menu:deleted', payload: deletedId });
    res.json({ deletedId });
  } catch (err) {
    next(err);
  }
});

// --- CRUD Kategori ---
adminRouter.get('/categories', async (_req, res, next) => {
  try {
    const categories = await listCategories();
    res.json(categories);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/categories', async (req, res, next) => {
  try {
    const { name } = req.body as { name?: string };
    const created = await createCategory(name ?? '');
    sseHub.broadcast({ type: 'category:created', payload: created });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/categories/:id', async (req, res, next) => {
  try {
    const { name } = req.body as { name?: string };
    const result = await updateCategory(getParam(req.params.id), name ?? '');
    sseHub.broadcast({ type: 'category:updated', payload: result });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/categories/:id', async (req, res, next) => {
  try {
    const deletedId = await deleteCategory(getParam(req.params.id));
    sseHub.broadcast({ type: 'category:deleted', payload: deletedId });
    res.json({ deletedId });
  } catch (err) {
    next(err);
  }
});

// --- Laporan Penjualan ---
adminRouter.get('/reports/sales', async (req, res, next) => {
  try {
    const startDate =
      typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate =
      typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

    const report = await getSalesReport({ startDate, endDate });
    res.json(report);
  } catch (err) {
    next(err);
  }
});