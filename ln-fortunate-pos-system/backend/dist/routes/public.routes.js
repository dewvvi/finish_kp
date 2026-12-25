import { Router } from 'express';
import crypto from 'crypto';
import { listAllTables, validateTableQrAccess, } from '../services/tableService.js';
import { listAllMenus, listCategories } from '../services/menuService.js';
import { getActiveOrderForTable, getOrderById, submitCustomerOrder, } from '../services/orderService.js';
import { sseHub } from '../realtime/sse.js';
import { normalizeTableNumber } from '../utils/crypto.js';
import { claimTableSession, getTableSessionSnapshot, joinTableSession, TableSessionConflictError, } from '../services/tableSessionService.js';
function sanitizePublicOrder(order) {
    const safeOrder = { ...order };
    delete safeOrder.customerPhone;
    return safeOrder;
}
export const publicRouter = Router();
publicRouter.get('/health', (_req, res) => {
    res.json({ ok: true, sseClients: sseHub.getConnectedCount() });
});
/**
 * Validasi QR Code meja saat pelanggan memindai QR, sekaligus memulihkan nota aktif ('Diproses')
 * jika pelanggan menutup browser lalu melakukan scan ulang pada meja yang sama.
 */
publicRouter.get('/public/session', async (req, res, next) => {
    try {
        const tableParam = String(req.query.table || req.query.meja || req.query.t || '').trim();
        const tokenParam = String(req.query.token || '').trim();
        const sessionTokenParam = String(req.query.sessionToken || '').trim();
        const validation = await validateTableQrAccess(tableParam, tokenParam);
        if (!validation.valid || !validation.table) {
            res.status(403).json({
                valid: false,
                error: validation.reason || 'QR Code meja tidak valid.',
            });
            return;
        }
        const snapshot = await getTableSessionSnapshot({
            tableId: validation.table.id,
            tableNumber: validation.table.number,
            sessionToken: sessionTokenParam,
        });
        const active = snapshot.hasActiveOrder && snapshot.isSessionAuthorized
            ? await getActiveOrderForTable(validation.table.id)
            : null;
        res.json({
            valid: true,
            table: {
                number: validation.table.number,
                code: validation.table.code,
                capacity: validation.table.capacity,
                status: validation.table.status,
            },
            hasActiveSession: snapshot.hasActiveSession,
            hasActiveOrder: snapshot.hasActiveOrder,
            holderName: snapshot.holderName,
            isSessionAuthorized: snapshot.isSessionAuthorized,
            expiresAt: snapshot.expiresAt,
            serverNow: snapshot.serverNow,
            activeOrder: active?.order ? sanitizePublicOrder(active.order) : null,
            sessionToken: snapshot.isSessionAuthorized && sessionTokenParam
                ? sessionTokenParam
                : null,
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * Mengklaim sesi meja pertama (atomic lock 30 menit).
 * Jika sudah ada sesi/pesanan lain terlebih dahulu, balas 409 SESSION_EXISTS (tanpa no. telp).
 */
publicRouter.post('/public/session/claim', async (req, res, next) => {
    try {
        const { tableNumber, tableCode, qrToken, customerName, customerPhone } = req.body;
        const identifier = (tableCode || tableNumber || '').trim();
        const token = (qrToken || '').trim();
        const validation = await validateTableQrAccess(identifier, token);
        if (!validation.valid || !validation.table) {
            res.status(403).json({
                error: validation.reason || 'QR Code meja tidak valid.',
            });
            return;
        }
        const claimed = await claimTableSession({
            tableId: validation.table.id,
            tableNumber: validation.table.number,
            customerName,
            customerPhone,
        });
        res.status(201).json(claimed);
    }
    catch (err) {
        if (err instanceof TableSessionConflictError) {
            res.status(err.statusCode).json({
                code: err.code,
                error: err.message,
                holderName: err.holderName,
                hasActiveOrder: err.hasActiveOrder,
                expiresAt: err.expiresAt,
                serverNow: err.serverNow,
            });
            return;
        }
        next(err);
    }
});
/**
 * Bergabung ke sesi meja aktif yang sudah ada (tanpa mengembalikan no. telp pemesan pertama).
 */
publicRouter.post('/public/session/join', async (req, res, next) => {
    try {
        const { tableNumber, tableCode, qrToken } = req.body;
        const identifier = (tableCode || tableNumber || '').trim();
        const token = (qrToken || '').trim();
        const validation = await validateTableQrAccess(identifier, token);
        if (!validation.valid || !validation.table) {
            res.status(403).json({
                error: validation.reason || 'QR Code meja tidak valid.',
            });
            return;
        }
        const joined = await joinTableSession({
            tableId: validation.table.id,
            tableNumber: validation.table.number,
        });
        const active = joined.hasActiveOrder
            ? await getActiveOrderForTable(validation.table.id)
            : null;
        res.json({
            sessionToken: joined.sessionToken,
            holderName: joined.holderName,
            hasActiveOrder: joined.hasActiveOrder,
            expiresAt: joined.expiresAt,
            serverNow: joined.serverNow,
            activeOrder: active?.order ? sanitizePublicOrder(active.order) : null,
        });
    }
    catch (err) {
        if (err instanceof TableSessionConflictError) {
            res.status(err.statusCode).json({
                code: err.code,
                error: err.message,
                holderName: err.holderName,
                hasActiveOrder: err.hasActiveOrder,
                expiresAt: err.expiresAt,
                serverNow: err.serverNow,
            });
            return;
        }
        next(err);
    }
});
/**
 * Mengambil katalog menu & kategori aktif dari PostgreSQL untuk QR Menu pelanggan.
 */
publicRouter.get('/public/menu', async (_req, res, next) => {
    try {
        const [categories, menu] = await Promise.all([
            listCategories(),
            listAllMenus(true),
        ]);
        res.json({ categories, menu });
    }
    catch (err) {
        next(err);
    }
});
/**
 * Mengirim pesanan baru atau menambahkan item ke nota aktif meja.
 * Menggunakan validasi token QR meja & transaksi database atomik.
 */
publicRouter.post('/public/orders', async (req, res, next) => {
    try {
        const { tableNumber, tableCode, qrToken, sessionToken, targetOrderId, customerName, customerPhone, note, items, } = req.body;
        const identifier = (tableCode || tableNumber || '').trim();
        const token = (qrToken || '').trim();
        const result = await submitCustomerOrder({
            tableIdentifier: identifier,
            qrToken: token,
            sessionToken,
            targetOrderId,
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
        }
        else {
            sseHub.broadcast({
                type: 'order:updated',
                payload: { order: result.order, table: result.table },
            });
        }
        res.status(result.isNewOrder ? 201 : 200).json({
            order: sanitizePublicOrder(result.order),
            table: result.table,
            sessionToken: result.sessionToken,
            isNewOrder: result.isNewOrder,
        });
    }
    catch (err) {
        if (err instanceof TableSessionConflictError) {
            res.status(err.statusCode).json({
                code: err.code,
                error: err.message,
                holderName: err.holderName,
                hasActiveOrder: err.hasActiveOrder,
                expiresAt: err.expiresAt,
                serverNow: err.serverNow,
            });
            return;
        }
        next(err);
    }
});
/**
 * Membaca detail nota terbaru (termasuk status lunas setelah kasir memverifikasi QRIS).
 */
publicRouter.get('/public/orders/:orderId', async (req, res, next) => {
    try {
        const orderId = decodeURIComponent(req.params.orderId);
        const qrToken = String(req.query.token || '').trim();
        const order = await getOrderById(orderId);
        if (!order) {
            res.status(404).json({ error: 'Nota tidak ditemukan.' });
            return;
        }
        const validation = await validateTableQrAccess(order.tableNumber, qrToken);
        if (!validation.valid) {
            res.status(403).json({ error: 'Akses nota ditolak.' });
            return;
        }
        res.json({ order: sanitizePublicOrder(order) });
    }
    catch (err) {
        next(err);
    }
});
/**
 * Saluran Server-Sent Events (SSE) khusus pelanggan QR Menu pada meja tertentu
 * agar status nota (mis. saat lunas dibayar di kasir) & ketersediaan menu terbarui otomatis.
 */
publicRouter.get('/public/events/stream', async (req, res, next) => {
    try {
        const tableParam = String(req.query.table || '').trim();
        const tokenParam = String(req.query.token || '').trim();
        const validation = await validateTableQrAccess(tableParam, tokenParam);
        if (!validation.valid || !validation.table) {
            res.status(403).json({ error: 'Token QR meja tidak valid.' });
            return;
        }
        const clientId = `qr-${validation.table.number}-${crypto.randomUUID()}`;
        sseHub.addClient(clientId, res, 'table', normalizeTableNumber(validation.table.number));
    }
    catch (err) {
        next(err);
    }
});
/**
 * Webhook endpoint siap pakai untuk integrasi Payment Gateway QRIS otomatis (Midtrans / Xendit)
 * di tahap pengembangan selanjutnya.
 */
publicRouter.post('/webhooks/qris', async (_req, res) => {
    res.status(501).json({
        ok: false,
        message: 'Webhook QRIS otomatis belum diaktifkan (mode saat ini: MANUAL_QRIS dengan verifikasi kasir).',
    });
});
// Helper debug ringan untuk daftar meja aktif (tanpa mengekspos token rahasia)
publicRouter.get('/public/tables/summary', async (_req, res, next) => {
    try {
        const tables = await listAllTables();
        res.json(tables
            .filter((t) => t.isActive !== false)
            .map((t) => ({ number: t.number, code: t.code, status: t.status })));
    }
    catch (err) {
        next(err);
    }
});
