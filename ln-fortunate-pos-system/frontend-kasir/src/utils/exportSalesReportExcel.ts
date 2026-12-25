import type { Borders, Fill, Worksheet } from 'exceljs';

export interface ExcelTableSalesReportRow {
  tableNumber: string;
  tableCode: string;
  orderCount: number;
  revenue: number;
}

export interface ExcelOrderDetailReportRow {
  orderId: string;
  orderNumber: string;
  orderDate: string; // YYYY-MM-DD
  tableNumber: string;
  customerName: string;
  menuSummary: string;
  totalQty: number;
  totalAmount: number;
}

export interface ExcelTopMenuReportRow {
  rank: number;
  menuId: string;
  name: string;
  category: string;
  totalQty: number;
  totalRevenue: number;
}

export interface ExcelSalesReportData {
  period: {
    startDate: string;
    endDate: string;
  };
  totals: {
    totalOrders: number;
    totalItemsSold: number;
    totalRevenue: number;
  };
  byTable: ExcelTableSalesReportRow[];
  orderDetails: ExcelOrderDetailReportRow[];
  topMenus: ExcelTopMenuReportRow[];
}

export interface ExportSalesReportExcelParams {
  report: ExcelSalesReportData;
  displayedTables: ExcelTableSalesReportRow[];
  soldMenus: ExcelTopMenuReportRow[];
  periodLabel: string;
  downloadedAtLabel: string;
}

type WorkbookConstructor = new () => import('exceljs').Workbook;
function formatDateOnlyId(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate ?? '').trim());
  if (!match) return isoDate || '-';
  return `${match[3]}/${match[2]}/${match[1]}`;
}
const FONT_NAME = 'Calibri';

const TITLE_FILL: Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF3A2212' },
};

const META_LABEL_FILL: Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF5EDE2' },
};

const HEADER_FILL: Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF6B4226' },
};

const ZEBRA_FILL: Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFBF6EF' },
};

const WHITE_FILL: Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFFFFFF' },
};

const TOTAL_FILL: Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFEFE3D3' },
};

const EMPTY_FILL: Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFAF7F2' },
};

const THIN_BORDER: Partial<Borders> = {
  top: { style: 'thin', color: { argb: 'FFDFD2C3' } },
  left: { style: 'thin', color: { argb: 'FFDFD2C3' } },
  bottom: { style: 'thin', color: { argb: 'FFDFD2C3' } },
  right: { style: 'thin', color: { argb: 'FFDFD2C3' } },
};

const HEADER_BORDER: Partial<Borders> = {
  top: { style: 'thin', color: { argb: 'FF3A2212' } },
  left: { style: 'thin', color: { argb: 'FF56331B' } },
  bottom: { style: 'medium', color: { argb: 'FF3A2212' } },
  right: { style: 'thin', color: { argb: 'FF56331B' } },
};

const TOTAL_BORDER: Partial<Borders> = {
  top: { style: 'thin', color: { argb: 'FF6B4226' } },
  left: { style: 'thin', color: { argb: 'FFDFD2C3' } },
  bottom: { style: 'double', color: { argb: 'FF3A2212' } },
  right: { style: 'thin', color: { argb: 'FFDFD2C3' } },
};

interface ColumnSpec {
  header: string;
  align: 'left' | 'center' | 'right';
  numFmt?: string;
  minWidth: number;
  maxWidth?: number;
  wrapText?: boolean;
}

const HEADER_ROW = 7;

function formatDisplayLength(value: string | number, numFmt?: string): number {
  if (typeof value === 'number') {
    const formatted = Math.round(value).toLocaleString('id-ID');
    return numFmt?.includes('Rp') ? formatted.length + 3 : formatted.length + 1;
  }
  return value.length;
}

function setupSheetHeader(
  sheet: Worksheet,
  colCount: number,
  sectionTitle: string,
  periodLabel: string,
  downloadedAtLabel: string
): void {
  // Baris 1: Judul Utama
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = 'Laporan Penjualan - Fortunate Coffee (Loving Nature)';
  titleCell.font = { name: FONT_NAME, size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = TITLE_FILL;
  titleCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  sheet.getRow(1).height = 30;

  // Baris 2-4: Metadata Laporan
  const metaRows: Array<[string, string]> = [
    ['Periode', periodLabel],
    ['Diunduh Pada', downloadedAtLabel],
    ['Catatan', 'Hanya menghitung transaksi berstatus Selesai (Lunas)'],
  ];

  metaRows.forEach(([label, value], idx) => {
    const rowNum = 2 + idx;
    const labelCell = sheet.getCell(rowNum, 1);
    labelCell.value = label;
    labelCell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FF5C381E' } };
    labelCell.fill = META_LABEL_FILL;
    labelCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    labelCell.border = THIN_BORDER;

    sheet.mergeCells(rowNum, 2, rowNum, colCount);
    const valCell = sheet.getCell(rowNum, 2);
    valCell.value = value;
    valCell.font = { name: FONT_NAME, size: 10, color: { argb: 'FF2D1B0E' } };
    valCell.fill = WHITE_FILL;
    valCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    for (let c = 2; c <= colCount; c++) {
      sheet.getCell(rowNum, c).border = THIN_BORDER;
    }
    sheet.getRow(rowNum).height = 20;
  });

  // Baris 5: Spacer
  sheet.getRow(5).height = 10;

  // Baris 6: Judul Tabel
  sheet.mergeCells(6, 1, 6, colCount);
  const sectionCell = sheet.getCell(6, 1);
  sectionCell.value = sectionTitle;
  sectionCell.font = { name: FONT_NAME, size: 11, bold: true, color: { argb: 'FF3A2212' } };
  sectionCell.alignment = { horizontal: 'left', vertical: 'middle' };
  sheet.getRow(6).height = 22;

  sheet.pageSetup = {
    paperSize: 9, // A4
    orientation: 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.4,
      right: 0.4,
      top: 0.5,
      bottom: 0.5,
      header: 0.25,
      footer: 0.25,
    },
  };
}

function applyColumnWidths(
  sheet: Worksheet,
  columns: ColumnSpec[],
  rows: Array<Array<string | number>>,
  extraSamples: Array<Array<string | number>> = []
): void {
  columns.forEach((col, colIdx) => {
    let maxLen = col.header.length;
    for (const row of rows) {
      const val = row[colIdx];
      if (val !== undefined && val !== null) {
        maxLen = Math.max(maxLen, formatDisplayLength(val, col.numFmt));
      }
    }
    for (const sample of extraSamples) {
      const val = sample[colIdx];
      if (val !== undefined && val !== null) {
        maxLen = Math.max(maxLen, formatDisplayLength(val, col.numFmt));
      }
    }
    const maxWidth = col.maxWidth ?? 46;
    const computed = Math.min(maxWidth, Math.max(col.minWidth, Math.ceil(maxLen * 1.18 + 4)));
    sheet.getColumn(colIdx + 1).width = computed;
  });
}

function renderEmptyRow(
  sheet: Worksheet,
  colCount: number,
  columns: ColumnSpec[],
  message: string
): void {
  sheet.mergeCells(HEADER_ROW, 1, HEADER_ROW, colCount);
  const cell = sheet.getCell(HEADER_ROW, 1);
  cell.value = message;
  cell.font = { name: FONT_NAME, size: 10, italic: true, color: { argb: 'FF7D6652' } };
  cell.fill = EMPTY_FILL;
  cell.alignment = { horizontal: 'center', vertical: 'middle' };
  for (let c = 1; c <= colCount; c++) {
    sheet.getCell(HEADER_ROW, c).border = THIN_BORDER;
  }
  sheet.getRow(HEADER_ROW).height = 28;
  applyColumnWidths(sheet, columns, []);
}

function writeTableHeader(sheet: Worksheet, columns: ColumnSpec[]): void {
  const row = sheet.getRow(HEADER_ROW);
  row.height = 26;
  columns.forEach((col, idx) => {
    const cell = row.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = HEADER_FILL;
    cell.border = HEADER_BORDER;
    cell.alignment = {
      horizontal: col.align,
      vertical: 'middle',
      wrapText: true,
    };
  });
}

function writeTableDataRows(
  sheet: Worksheet,
  columns: ColumnSpec[],
  rows: Array<Array<string | number>>
): number {
  rows.forEach((data, rIdx) => {
    const rowNum = HEADER_ROW + 1 + rIdx;
    const row = sheet.getRow(rowNum);
    const fill = rIdx % 2 === 1 ? ZEBRA_FILL : WHITE_FILL;
    row.height = 22;

    columns.forEach((col, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = data[cIdx];
      cell.font = { name: FONT_NAME, size: 10, color: { argb: 'FF2D1B0E' } };
      cell.fill = fill;
      cell.border = THIN_BORDER;
      cell.alignment = {
        horizontal: col.align,
        vertical: 'middle',
        wrapText: Boolean(col.wrapText),
      };
      if (col.numFmt) {
        cell.numFmt = col.numFmt;
      }
    });
  });

  return HEADER_ROW + rows.length;
}

function finalizeTableView(
  sheet: Worksheet,
  colCount: number,
  lastDataRow: number
): void {
  sheet.views = [{ state: 'frozen', ySplit: HEADER_ROW, showGridLines: true }];
  // AutoFilter dibatasi sampai lastDataRow agar baris TOTAL tidak ikut tersortir
  sheet.autoFilter = {
    from: { row: HEADER_ROW, column: 1 },
    to: { row: lastDataRow, column: colCount },
  };
}

export async function exportSalesReportToExcel({
  report,
  displayedTables,
  soldMenus,
  periodLabel,
  downloadedAtLabel,
}: ExportSalesReportExcelParams): Promise<void> {
  const excelModule = await import('exceljs');
  const moduleLike = excelModule as unknown as {
    Workbook?: WorkbookConstructor;
    default?: { Workbook?: WorkbookConstructor };
  };
  const WorkbookCtor = moduleLike.Workbook ?? moduleLike.default?.Workbook;
  if (!WorkbookCtor) {
    throw new Error('Modul ExcelJS gagal dimuat.');
  }

  const workbook = new WorkbookCtor();
  workbook.creator = 'LN Fortunate Coffee POS';
  workbook.created = new Date();

  const firstDataRow = HEADER_ROW + 1;

  // =========================================================================
  // SHEET 1: Rekap per Meja
  // =========================================================================
  const tableSheet = workbook.addWorksheet('Rekap per Meja', {
    properties: { tabColor: { argb: 'FF6B4226' } },
  });
  const tableCols: ColumnSpec[] = [
    { header: 'Kode Meja', align: 'center', numFmt: '@', minWidth: 15 },
    { header: 'Meja', align: 'left', numFmt: '@', minWidth: 20 },
    { header: 'Jumlah Pesanan', align: 'right', numFmt: '#,##0', minWidth: 18 },
    { header: 'Total Pendapatan (Rp)', align: 'right', numFmt: '"Rp"#,##0', minWidth: 24 },
  ];

  setupSheetHeader(
    tableSheet,
    tableCols.length,
    '1. Rekap Pesanan & Pendapatan Per Meja',
    periodLabel,
    downloadedAtLabel
  );

  if (report.totals.totalOrders === 0 || displayedTables.length === 0) {
    renderEmptyRow(
      tableSheet,
      tableCols.length,
      tableCols,
      'Belum ada transaksi selesai/lunas pada periode ini.'
    );
  } else {
    const tableRows: Array<Array<string | number>> = displayedTables.map((row) => [
      String(row.tableCode),
      `Meja ${row.tableNumber}`,
      row.orderCount,
      row.revenue,
    ]);

    writeTableHeader(tableSheet, tableCols);
    const lastDataRow = writeTableDataRows(tableSheet, tableCols, tableRows);

    const sumOrders = displayedTables.reduce((acc, r) => acc + r.orderCount, 0);
    const sumRevenue = displayedTables.reduce((acc, r) => acc + r.revenue, 0);

    const totalRow = tableSheet.getRow(lastDataRow + 1);
    totalRow.height = 25;
    totalRow.getCell(1).value = 'TOTAL';
    totalRow.getCell(2).value = 'Total Keseluruhan';
    totalRow.getCell(3).value = {
      formula: `SUM(C${firstDataRow}:C${lastDataRow})`,
      result: sumOrders,
    };
    totalRow.getCell(4).value = {
      formula: `SUM(D${firstDataRow}:D${lastDataRow})`,
      result: sumRevenue,
    };

    tableCols.forEach((col, idx) => {
      const cell = totalRow.getCell(idx + 1);
      cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FF2D1B0E' } };
      cell.fill = TOTAL_FILL;
      cell.border = TOTAL_BORDER;
      cell.alignment = { horizontal: col.align, vertical: 'middle' };
      if (col.numFmt) {
        cell.numFmt = col.numFmt;
      }
    });

    applyColumnWidths(tableSheet, tableCols, tableRows, [
      ['TOTAL', 'Total Keseluruhan', sumOrders, sumRevenue],
    ]);
    finalizeTableView(tableSheet, tableCols.length, lastDataRow);
  }

  // =========================================================================
  // SHEET 2: Detail Pesanan
  // =========================================================================
  const detailSheet = workbook.addWorksheet('Detail Pesanan', {
    properties: { tabColor: { argb: 'FF8B5E3C' } },
  });
  const detailCols: ColumnSpec[] = [
    { header: 'No. Pesanan', align: 'center', numFmt: '@', minWidth: 16 },
    { header: 'Tanggal', align: 'center', numFmt: '@', minWidth: 14 },
    { header: 'Meja', align: 'center', numFmt: '@', minWidth: 12 },
    { header: 'Nama Pemesan', align: 'left', minWidth: 20, maxWidth: 32, wrapText: true },
    { header: 'Menu Dipesan', align: 'left', minWidth: 34, maxWidth: 60, wrapText: true },
    { header: 'Total (Rp)', align: 'right', numFmt: '"Rp"#,##0', minWidth: 20 },
  ];

  setupSheetHeader(
    detailSheet,
    detailCols.length,
    '2. Detail Pesanan',
    periodLabel,
    downloadedAtLabel
  );

  const orderDetails = report.orderDetails ?? [];
  const detailRows: Array<Array<string | number>> = orderDetails.map((ord) => [
    ord.orderNumber,
    formatDateOnlyId(ord.orderDate),
    `Meja ${ord.tableNumber}`,
    ord.customerName || '-',
    ord.menuSummary || '-',
    ord.totalAmount,
  ]);
  const detailTotalAmount = orderDetails.reduce(
    (sum, ord) => sum + ord.totalAmount,
    0
  );

  if (detailRows.length === 0) {
    renderEmptyRow(
      detailSheet,
      detailCols.length,
      detailCols,
      'Belum ada pesanan selesai pada periode ini.'
    );
  } else {
    writeTableHeader(detailSheet, detailCols);
    const lastDataRow = writeTableDataRows(detailSheet, detailCols, detailRows);

    const totalRowNum = lastDataRow + 1;
    const totalRow = detailSheet.getRow(totalRowNum);
    totalRow.height = 25;
    totalRow.getCell(1).value = 'TOTAL';
    detailSheet.mergeCells(totalRowNum, 2, totalRowNum, 5);
    totalRow.getCell(2).value = `Total Keseluruhan (${orderDetails.length} Pesanan)`;
    totalRow.getCell(6).value = {
      formula: `SUM(F${firstDataRow}:F${lastDataRow})`,
      result: detailTotalAmount,
    };

    detailCols.forEach((col, idx) => {
      const cell = totalRow.getCell(idx + 1);
      cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FF2D1B0E' } };
      cell.fill = TOTAL_FILL;
      cell.border = TOTAL_BORDER;
      cell.alignment = {
        horizontal: idx === 1 ? 'left' : col.align,
        vertical: 'middle',
      };
      if (col.numFmt && idx === 5) {
        cell.numFmt = col.numFmt;
      }
    });

    applyColumnWidths(detailSheet, detailCols, detailRows, [
      ['TOTAL', '', '', '', '', detailTotalAmount],
    ]);
    finalizeTableView(detailSheet, detailCols.length, lastDataRow);
  }

  // =========================================================================
  // SHEET 3: Menu Terlaris
  // =========================================================================
  const topSheet = workbook.addWorksheet('Menu Terlaris', {
    properties: { tabColor: { argb: 'FFA6754A' } },
  });
  const topCols: ColumnSpec[] = [
    { header: 'Peringkat', align: 'center', numFmt: '#,##0', minWidth: 15 },
    { header: 'Nama Menu', align: 'left', minWidth: 30, maxWidth: 46, wrapText: true },
    { header: 'Kategori', align: 'left', minWidth: 20 },
    { header: 'Jumlah Dipesan (Porsi)', align: 'right', numFmt: '#,##0', minWidth: 22 },
    { header: 'Total Pendapatan (Rp)', align: 'right', numFmt: '"Rp"#,##0', minWidth: 24 },
  ];

  setupSheetHeader(
    topSheet,
    topCols.length,
    '3. Menu Terlaris',
    periodLabel,
    downloadedAtLabel
  );

  if (soldMenus.length === 0) {
    renderEmptyRow(
      topSheet,
      topCols.length,
      topCols,
      'Belum ada menu terjual pada periode ini.'
    );
  } else {
    const topRows: Array<Array<string | number>> = soldMenus.map((menu) => [
      menu.rank,
      menu.name,
      menu.category,
      menu.totalQty,
      menu.totalRevenue,
    ]);

    writeTableHeader(topSheet, topCols);
    const lastDataRow = writeTableDataRows(topSheet, topCols, topRows);

    const topTotalQty = soldMenus.reduce((acc, m) => acc + m.totalQty, 0);
    const topTotalRevenue = soldMenus.reduce((acc, m) => acc + m.totalRevenue, 0);

    const totalRowNum = lastDataRow + 1;
    const totalRow = topSheet.getRow(totalRowNum);
    totalRow.height = 25;
    totalRow.getCell(1).value = 'TOTAL';
    topSheet.mergeCells(totalRowNum, 2, totalRowNum, 3);
    totalRow.getCell(2).value = 'Total Keseluruhan';
    totalRow.getCell(4).value = {
      formula: `SUM(D${firstDataRow}:D${lastDataRow})`,
      result: topTotalQty,
    };
    totalRow.getCell(5).value = {
      formula: `SUM(E${firstDataRow}:E${lastDataRow})`,
      result: topTotalRevenue,
    };

    topCols.forEach((col, idx) => {
      const cell = totalRow.getCell(idx + 1);
      cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FF2D1B0E' } };
      cell.fill = TOTAL_FILL;
      cell.border = TOTAL_BORDER;
      cell.alignment = { horizontal: idx === 1 ? 'left' : col.align, vertical: 'middle' };
      if (col.numFmt && idx >= 3) {
        cell.numFmt = col.numFmt;
      }
    });

    applyColumnWidths(topSheet, topCols, topRows, [
      ['TOTAL', '', '', topTotalQty, topTotalRevenue],
    ]);
    finalizeTableView(topSheet, topCols.length, lastDataRow);
  }

  // Generate file & trigger download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer as unknown as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const periodStart = report.period.startDate;
  const periodEnd = report.period.endDate;
  const filename =
    periodStart === periodEnd
      ? `laporan-penjualan-${periodStart}.xlsx`
      : `laporan-penjualan-${periodStart}_sd_${periodEnd}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}