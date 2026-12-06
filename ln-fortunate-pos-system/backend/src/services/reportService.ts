import { pool } from '../db/pool.js';
import { toTableCode } from '../utils/crypto.js';

export interface TableMenuBreakdownItem {
  menuName: string;
  quantity: number;
  revenue: number;
}

export interface TableSalesReportRow {
  tableNumber: string;
  tableCode: string;
  orderCount: number;
  revenue: number;
  menuBreakdown: TableMenuBreakdownItem[];
}

export interface TopMenuReportRow {
  rank: number;
  menuId: string;
  name: string;
  category: string;
  totalQty: number;
  totalRevenue: number;
}

export interface SalesReportResult {
  period: {
    startDate: string;
    endDate: string;
  };
  totals: {
    totalOrders: number;
    totalItemsSold: number;
    totalRevenue: number;
  };
  byTable: TableSalesReportRow[];
  topMenus: TopMenuReportRow[];
}

function getTodayWibDateString(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()); // YYYY-MM-DD
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export async function getSalesReport(params: {
  startDate?: string;
  endDate?: string;
}): Promise<SalesReportResult> {
  const todayWib = getTodayWibDateString();
  const startDate = (params.startDate ?? '').trim() || todayWib;
  const endDate = (params.endDate ?? '').trim() || startDate;

  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
    throw Object.assign(
      new Error('Format tanggal tidak valid. Gunakan format YYYY-MM-DD.'),
      { statusCode: 400 }
    );
  }

  if (startDate > endDate) {
    throw Object.assign(
      new Error('Tanggal awal tidak boleh lebih besar dari tanggal akhir.'),
      { statusCode: 400 }
    );
  }

  // 1. Ambil daftar seluruh meja aktif agar meja dengan 0 pesanan tetap terlihat
  const tablesRes = await pool.query<{
    table_number: string;
    table_code: string;
  }>(
    `SELECT table_number, table_code
     FROM tables
     WHERE is_active = TRUE
     ORDER BY table_number ASC`
  );

  // 2. Agregasi jumlah pesanan & pendapatan per meja (hanya status 'Selesai' / lunas)
  const tableSalesRes = await pool.query<{
    table_number: string;
    order_count: number;
    revenue: string;
  }>(
    `SELECT
       o.table_number,
       COUNT(DISTINCT o.id)::int AS order_count,
       COALESCE(SUM(oi.unit_price * oi.quantity), 0)::bigint::text AS revenue
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     WHERE o.status = 'Selesai'
       AND DATE(COALESCE(o.paid_at, o.created_at) AT TIME ZONE 'Asia/Jakarta') BETWEEN $1::date AND $2::date
     GROUP BY o.table_number`,
    [startDate, endDate]
  );

  // 3. Rincian menu per meja untuk fitur baris lipat (expandable row) pada Tabel 1
  const tableItemsRes = await pool.query<{
    table_number: string;
    menu_name: string;
    quantity: number;
    revenue: string;
  }>(
    `SELECT
       o.table_number,
       MAX(oi.menu_name_snapshot) AS menu_name,
       COALESCE(SUM(oi.quantity), 0)::int AS quantity,
       COALESCE(SUM(oi.unit_price * oi.quantity), 0)::bigint::text AS revenue
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     WHERE o.status = 'Selesai'
       AND DATE(COALESCE(o.paid_at, o.created_at) AT TIME ZONE 'Asia/Jakarta') BETWEEN $1::date AND $2::date
     GROUP BY o.table_number, oi.menu_id
     ORDER BY o.table_number ASC, quantity DESC, menu_name ASC`,
    [startDate, endDate]
  );

  // 4. Ringkasan seluruh menu terjual diurutkan dari jumlah dipesan terbanyak
  const topMenusRes = await pool.query<{
    menu_id: string;
    menu_name: string;
    category_name: string;
    total_qty: number;
    total_revenue: string;
  }>(
    `SELECT
       oi.menu_id,
       MAX(oi.menu_name_snapshot) AS menu_name,
       COALESCE(MAX(c.name), 'Lainnya') AS category_name,
       COALESCE(SUM(oi.quantity), 0)::int AS total_qty,
       COALESCE(SUM(oi.unit_price * oi.quantity), 0)::bigint::text AS total_revenue
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN menus m ON m.id = oi.menu_id
     LEFT JOIN categories c ON c.id = m.category_id
     WHERE o.status = 'Selesai'
       AND DATE(COALESCE(o.paid_at, o.created_at) AT TIME ZONE 'Asia/Jakarta') BETWEEN $1::date AND $2::date
     GROUP BY oi.menu_id
     ORDER BY total_qty DESC, total_revenue DESC, menu_name ASC`,
    [startDate, endDate]
  );

  const salesByTableNum = new Map(
    tableSalesRes.rows.map((r) => [
      r.table_number,
      {
        orderCount: Number(r.order_count || 0),
        revenue: Number(r.revenue || '0'),
      },
    ])
  );

  const breakdownByTableNum = new Map<string, TableMenuBreakdownItem[]>();
  for (const row of tableItemsRes.rows) {
    const list = breakdownByTableNum.get(row.table_number) ?? [];
    list.push({
      menuName: row.menu_name,
      quantity: Number(row.quantity || 0),
      revenue: Number(row.revenue || '0'),
    });
    breakdownByTableNum.set(row.table_number, list);
  }

  // Gabungkan daftar meja aktif + meja historis (jika ada meja yang sempat dihapus/dinonaktifkan)
  const allTableNumbers = new Set<string>();
  const codeMap = new Map<string, string>();
  for (const t of tablesRes.rows) {
    allTableNumbers.add(t.table_number);
    codeMap.set(t.table_number, t.table_code);
  }
  for (const s of tableSalesRes.rows) {
    allTableNumbers.add(s.table_number);
    if (!codeMap.has(s.table_number)) {
      codeMap.set(s.table_number, toTableCode(s.table_number));
    }
  }

  const sortedTableNumbers = Array.from(allTableNumbers).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  const byTable: TableSalesReportRow[] = sortedTableNumbers.map((tableNum) => {
    const stats = salesByTableNum.get(tableNum);
    return {
      tableNumber: tableNum,
      tableCode: codeMap.get(tableNum) || toTableCode(tableNum),
      orderCount: stats?.orderCount ?? 0,
      revenue: stats?.revenue ?? 0,
      menuBreakdown: breakdownByTableNum.get(tableNum) ?? [],
    };
  });

  const topMenus: TopMenuReportRow[] = topMenusRes.rows.map((r, idx) => ({
    rank: idx + 1,
    menuId: r.menu_id,
    name: r.menu_name,
    category: r.category_name,
    totalQty: Number(r.total_qty || 0),
    totalRevenue: Number(r.total_revenue || '0'),
  }));

  const totalOrders = byTable.reduce((sum, t) => sum + t.orderCount, 0);
  const totalRevenue = byTable.reduce((sum, t) => sum + t.revenue, 0);
  const totalItemsSold = topMenus.reduce((sum, m) => sum + m.totalQty, 0);

  return {
    period: { startDate, endDate },
    totals: {
      totalOrders,
      totalItemsSold,
      totalRevenue,
    },
    byTable,
    topMenus,
  };
}