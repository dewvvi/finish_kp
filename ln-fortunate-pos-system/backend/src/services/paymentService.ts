import crypto from 'crypto';
import { pool, withTransaction } from '../db/pool.js';
import { env } from '../config/env.js';
import type {
  Order,
  PaymentMethod,
  QRISPaymentIntent,
  TableInfo,
} from '../types/pos.js';
import { formatWibTime } from '../utils/crypto.js';
import { getOrderById } from './orderService.js';
import { mapTableRowToDto } from './tableService.js';
import { clearTableSession } from './tableSessionService.js';

/**
 * Menyiapkan sesi pembayaran QRIS untuk suatu nota aktif.
 * - Pada mode MANUAL_QRIS: membuat / mengambil record PENDING_VERIFICATION
 *   dan mengembalikan informasi QRIS merchant agar ditampilkan kepada customer.
 * - Siap dikembangkan ke GATEWAY_QRIS (Midtrans/Xendit) tanpa mengubah kontrak API.
 */
export async function initiateQRISPayment(
  orderId: string
): Promise<QRISPaymentIntent> {
  const order = await getOrderById(orderId);
  if (!order) {
    throw Object.assign(new Error('Nota pesanan tidak ditemukan.'), {
      statusCode: 404,
    });
  }
  if (order.status === 'Selesai') {
    throw Object.assign(new Error('Nota ini sudah lunas.'), { statusCode: 409 });
  }

  const existing = await pool.query<{
    id: string;
    reference_code: string;
    provider: 'MANUAL_QRIS' | 'GATEWAY_QRIS';
    verification_status: QRISPaymentIntent['verificationStatus'];
    qris_payload: string | null;
    amount_due: number;
  }>(`SELECT * FROM payments WHERE order_id = $1 LIMIT 1`, [orderId]);

  if (existing.rowCount && existing.rowCount > 0) {
    const p = existing.rows[0];
    // Perbarui nominal jika customer sempat menambah item sebelum bayar
    if (p.amount_due !== order.totalAmount && p.verification_status === 'PENDING_VERIFICATION') {
      await pool.query(
        `UPDATE payments SET amount_due = $1, amount_paid = $1 WHERE id = $2`,
        [order.totalAmount, p.id]
      );
    }
    return {
      paymentId: p.id,
      orderId: order.id,
      tableNumber: order.tableNumber,
      referenceCode: p.reference_code,
      amountDue: order.totalAmount,
      provider: p.provider,
      verificationStatus: p.verification_status,
      merchantName: env.qris.merchantName,
      merchantNmid: env.qris.merchantNmid,
      qrisStaticImageUrl: env.qris.staticImageUrl,
      qrisPayload: p.qris_payload ?? env.qris.staticPayload ?? undefined,
    };
  }

  const referenceCode = `QRIS-${Date.now()}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  const inserted = await pool.query<{ id: string }>(
    `INSERT INTO payments
      (order_id, cashier_username, payment_method, provider, verification_status,
       reference_code, qris_payload, amount_due, amount_paid)
     VALUES ($1, 'PENDING', 'QRIS Kasir', $2, 'PENDING_VERIFICATION', $3, $4, $5, $5)
     RETURNING id`,
    [
      order.id,
      env.qris.mode,
      referenceCode,
      env.qris.staticPayload || null,
      order.totalAmount,
    ]
  );

  return {
    paymentId: inserted.rows[0].id,
    orderId: order.id,
    tableNumber: order.tableNumber,
    referenceCode,
    amountDue: order.totalAmount,
    provider: env.qris.mode,
    verificationStatus: 'PENDING_VERIFICATION',
    merchantName: env.qris.merchantName,
    merchantNmid: env.qris.merchantNmid,
    qrisStaticImageUrl: env.qris.staticImageUrl,
    qrisPayload: env.qris.staticPayload || undefined,
  };
}

/**
 * Konfirmasi pelunasan nota oleh Kasir setelah memverifikasi pembayaran QRIS customer.
 * Berjalan secara atomik (ACID Transaction + Row Lock):
 *   1. Mencatat pembayaran terverifikasi ke tabel `payments`
 *   2. Mengubah status nota menjadi 'Selesai' (PAID) sehingga terkunci dari pesanan tambahan
 *   3. Mengubah status meja menjadi 'Menunggu Dibersihkan' sesuai alur operasional kasir
 */
export async function confirmOrderPayment(params: {
  orderId: string;
  cashierUsername: string;
  paymentMethod?: PaymentMethod;
  referenceCode?: string;
}): Promise<{ order: Order; table?: TableInfo }> {
  return withTransaction(async (client) => {
    const orderRes = await client.query<{
      id: string;
      table_id: string;
      table_number: string;
      status: string;
      total_amount: number;
    }>(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [params.orderId]);

    const orderRow = orderRes.rows[0];
    if (!orderRow) {
      throw Object.assign(new Error('Pesanan tidak ditemukan.'), {
        statusCode: 404,
      });
    }
    if (orderRow.status === 'Selesai') {
      throw Object.assign(new Error('Nota ini sudah dibayar dan diselesaikan.'), {
        statusCode: 409,
      });
    }

    const now = new Date();
    const nowTime = formatWibTime(now);
    const paidAtLabel = `${nowTime} WIB`;
    const method: PaymentMethod = params.paymentMethod || 'QRIS Kasir';
    const refCode =
      (params.referenceCode ?? '').trim() ||
      `QRIS-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    await client.query(
      `INSERT INTO payments
        (order_id, cashier_username, payment_method, provider, verification_status,
         reference_code, amount_due, amount_paid, verified_at)
       VALUES ($1, $2, $3, 'MANUAL_QRIS', 'VERIFIED_MANUAL', $4, $5, $5, $6)
       ON CONFLICT (order_id) DO UPDATE
       SET cashier_username = EXCLUDED.cashier_username,
           payment_method = EXCLUDED.payment_method,
           verification_status = 'VERIFIED_MANUAL',
           amount_due = EXCLUDED.amount_due,
           amount_paid = EXCLUDED.amount_paid,
           verified_at = EXCLUDED.verified_at`,
      [
        orderRow.id,
        params.cashierUsername,
        method,
        refCode,
        orderRow.total_amount,
        now,
      ]
    );

    await client.query(
      `UPDATE orders
       SET status = 'Selesai',
           payment_method = $1,
           paid_at = $2,
           paid_at_label = $3,
           updated_at = NOW()
       WHERE id = $4`,
      [method, now, paidAtLabel, orderRow.id]
    );

    const tableRes = await client.query(
      `UPDATE tables
       SET status = 'Tersedia',
           active_order_id = NULL,
           cleaning_since = NULL,
           updated_at = NOW()
       WHERE id = $1
         AND (active_order_id = $2 OR status = 'Sedang digunakan')
       RETURNING *`,
      [orderRow.table_id, orderRow.id]
    );
    await clearTableSession(client, orderRow.table_id);

    const hydratedOrder = await getOrderById(orderRow.id);
    if (!hydratedOrder) {
      throw new Error('Gagal memuat ulang detail nota setelah pelunasan.');
    }

    return {
      order: hydratedOrder,
      table: tableRes.rows[0] ? mapTableRowToDto(tableRes.rows[0]) : undefined,
    };
  });
}
