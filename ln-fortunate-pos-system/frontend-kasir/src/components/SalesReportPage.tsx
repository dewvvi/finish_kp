import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  Award,
  Calendar,
  ChevronDown,
  ChevronRight,
  Download,
  Printer,
  ReceiptText,
  UtensilsCrossed,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { formatRupiah } from '../utils/format';

interface TableMenuBreakdownItem {
  menuName: string;
  quantity: number;
  revenue: number;
}

interface TableSalesReportRow {
  tableNumber: string;
  tableCode: string;
  orderCount: number;
  revenue: number;
  menuBreakdown: TableMenuBreakdownItem[];
}

interface TopMenuReportRow {
  rank: number;
  menuId: string;
  name: string;
  category: string;
  totalQty: number;
  totalRevenue: number;
}

interface SalesReportResponse {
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

interface SalesReportPageProps {
  token: string;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function getWibContext(): {
  today: string;
  currentYear: number;
  currentMonth: number;
  yearStart: string;
  yearEnd: string;
} {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const [yearStr, monthStr] = today.split('-');
  const currentYear = Number(yearStr);
  const currentMonth = Number(monthStr);

  return {
    today,
    currentYear,
    currentMonth,
    yearStart: `${yearStr}-01-01`,
    yearEnd: today,
  };
}

function getMonthRangeClampedToToday(
  year: number,
  month: number,
  todayIso: string
): { startDate: string; endDate: string } {
  const paddedMonth = String(month).padStart(2, '0');
  const lastDay = String(new Date(year, month, 0).getDate()).padStart(2, '0');
  const startDate = `${year}-${paddedMonth}-01`;
  const rawEnd = `${year}-${paddedMonth}-${lastDay}`;
  const endDate = rawEnd > todayIso ? todayIso : rawEnd;
  return { startDate, endDate };
}

function formatReadableDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  const monthName = MONTH_NAMES[m - 1] ?? String(m);
  return `${String(d).padStart(2, '0')} ${monthName} ${y}`;
}

function formatCurrentWibTimestamp(): string {
  const now = new Date();
  const datePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return `${datePart}, pukul ${timePart} WIB`;
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsvLine(cells: Array<string | number>): string {
  return cells.map(escapeCsvCell).join(',');
}

export const SalesReportPage: React.FC<SalesReportPageProps> = ({ token }) => {
  const wib = useMemo(() => getWibContext(), []);

  const [startDate, setStartDate] = useState<string>(wib.today);
  const [endDate, setEndDate] = useState<string>(wib.today);

  const [report, setReport] = useState<SalesReportResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});
  const [showEmptyTables, setShowEmptyTables] = useState<boolean>(false);

  const fetchReport = useCallback(
    async (from: string, to: string) => {
      if (!from || !to) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({
          startDate: from,
          endDate: to,
        });
        const data = await apiFetch<SalesReportResponse>(
          `/api/reports/sales?${params.toString()}`,
          {},
          token
        );
        setReport(data);
        setExpandedTables({});
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Gagal memuat laporan penjualan.'
        );
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    void fetchReport(startDate, endDate);
  }, [startDate, endDate, fetchReport]);

  const handleStartDateChange = (newStart: string) => {
    if (!newStart) {
      setStartDate(wib.today);
      setEndDate(wib.today);
      return;
    }
    const clampedStart = newStart > wib.today ? wib.today : newStart;
    setStartDate(clampedStart);
    if (endDate && clampedStart > endDate) {
      setEndDate(clampedStart);
    }
  };

  const handleEndDateChange = (newEnd: string) => {
    if (!newEnd) {
      setStartDate(wib.today);
      setEndDate(wib.today);
      return;
    }
    const clampedEnd = newEnd > wib.today ? wib.today : newEnd;
    if (startDate && clampedEnd < startDate) {
      setEndDate(startDate);
      return;
    }
    setEndDate(clampedEnd);
  };

  const handleQuickMonthChange = (monthValue: string) => {
    if (!monthValue) {
      setStartDate(wib.today);
      setEndDate(wib.today);
      return;
    }
    const monthNum = Number(monthValue);
    if (monthNum < 1 || monthNum > 12) return;
    const range = getMonthRangeClampedToToday(
      wib.currentYear,
      monthNum,
      wib.today
    );
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  };

  const selectedQuickMonth = useMemo(() => {
    for (let m = 1; m <= wib.currentMonth; m++) {
      const range = getMonthRangeClampedToToday(wib.currentYear, m, wib.today);
      if (startDate === range.startDate && endDate === range.endDate) {
        return String(m);
      }
    }
    return '';
  }, [startDate, endDate, wib]);

  const isYearSelected =
    startDate === wib.yearStart && endDate === wib.yearEnd;

  const handleQuickYearToggle = () => {
    if (isYearSelected) {
      setStartDate(wib.today);
      setEndDate(wib.today);
      return;
    }
    setStartDate(wib.yearStart);
    setEndDate(wib.yearEnd);
  };

  const toggleExpandTable = (tableNumber: string) => {
    setExpandedTables((prev) => ({
      ...prev,
      [tableNumber]: !prev[tableNumber],
    }));
  };

  const emptyTablesCount = useMemo(() => {
    if (!report) return 0;
    return report.byTable.filter((row) => row.orderCount === 0).length;
  }, [report]);

  const displayedTables = useMemo(() => {
    if (!report) return [];
    if (showEmptyTables) return report.byTable;
    return report.byTable.filter((row) => row.orderCount > 0);
  }, [report, showEmptyTables]);

  const soldMenus = useMemo(() => {
    if (!report) return [];
    return report.topMenus.filter((menu) => menu.totalQty > 0);
  }, [report]);

  const activePeriodLabel =
    startDate === endDate
      ? formatReadableDate(startDate)
      : `${formatReadableDate(startDate)} – ${formatReadableDate(endDate)}`;

  const handleDownloadCsv = () => {
    if (!report) return;

    const periodStart = report.period.startDate;
    const periodEnd = report.period.endDate;
    const exportPeriodLabel =
      periodStart === periodEnd
        ? formatReadableDate(periodStart)
        : `${formatReadableDate(periodStart)} - ${formatReadableDate(periodEnd)}`;

    const lines: string[] = [
      toCsvLine(['Laporan Penjualan - Fortunate Coffee (Loving Nature)']),
      toCsvLine(['Periode', exportPeriodLabel]),
      toCsvLine(['Tanggal Awal', periodStart]),
      toCsvLine(['Tanggal Akhir', periodEnd]),
      toCsvLine(['Diunduh Pada', formatCurrentWibTimestamp()]),
      toCsvLine(['Catatan', 'Hanya menghitung transaksi berstatus Selesai (Lunas)']),
      '',
      toCsvLine(['1. Rekap Pesanan & Pendapatan Per Meja']),
    ];

    if (report.totals.totalOrders === 0) {
      lines.push(toCsvLine(['Belum ada transaksi selesai/lunas pada periode ini.']));
    } else {
      lines.push(
        toCsvLine(['Kode Meja', 'Meja', 'Jumlah Pesanan', 'Total Pendapatan (Rp)'])
      );
      for (const row of displayedTables) {
        lines.push(
          toCsvLine([
            row.tableCode,
            `Meja ${row.tableNumber}`,
            row.orderCount,
            row.revenue,
          ])
        );
      }
      lines.push(
        toCsvLine([
          'TOTAL',
          'Total Keseluruhan',
          report.totals.totalOrders,
          report.totals.totalRevenue,
        ])
      );
    }

    lines.push('');
    lines.push(toCsvLine(['2. Rincian Menu Terjual Per Meja']));
    const tablesWithOrders = report.byTable.filter(
      (row) => row.orderCount > 0 && row.menuBreakdown.length > 0
    );
    if (tablesWithOrders.length === 0) {
      lines.push(toCsvLine(['Belum ada rincian menu terjual pada periode ini.']));
    } else {
      lines.push(
        toCsvLine(['Kode Meja', 'Meja', 'Nama Menu', 'Jumlah (Porsi)', 'Pendapatan (Rp)'])
      );
      for (const row of tablesWithOrders) {
        for (const item of row.menuBreakdown) {
          lines.push(
            toCsvLine([
              row.tableCode,
              `Meja ${row.tableNumber}`,
              item.menuName,
              item.quantity,
              item.revenue,
            ])
          );
        }
      }
    }

    lines.push('');
    lines.push(toCsvLine(['3. Ringkasan Menu Terjual (Urut Terbanyak Dipesan)']));
    if (soldMenus.length === 0) {
      lines.push(toCsvLine(['Belum ada menu terjual pada periode ini.']));
    } else {
      lines.push(
        toCsvLine([
          'Peringkat',
          'Nama Menu',
          'Kategori',
          'Jumlah Dipesan (Porsi)',
          'Total Pendapatan (Rp)',
        ])
      );
      for (const menu of soldMenus) {
        lines.push(
          toCsvLine([
            menu.rank,
            menu.name,
            menu.category,
            menu.totalQty,
            menu.totalRevenue,
          ])
        );
      }
      lines.push(
        toCsvLine([
          'TOTAL',
          'Total Keseluruhan',
          '',
          report.totals.totalItemsSold,
          report.totals.totalRevenue,
        ])
      );
    }

    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const filename =
      periodStart === periodEnd
        ? `laporan-penjualan-${periodStart}.csv`
        : `laporan-penjualan-${periodStart}_sd_${periodEnd}.csv`;

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="space-y-6">
      {/* Header Row (Layar Aplikasi) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between no-print">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#2D1B0E]">
            Laporan Penjualan
          </h1>
          <p className="mt-1 text-sm text-[#7D6652]">
            Rekap pesanan lunas dan pendapatan per meja serta ringkasan menu terjual (WIB).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={loading || !report}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] px-5 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#56331B] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Unduh CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={loading || !report}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#DFD2C3] bg-white px-5 py-2.5 text-xs font-bold text-[#3D2514] shadow-2xs transition hover:bg-[#F7EBDD] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 text-[#6B4226]" />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      {/* Period Filter Card */}
      <div className="rounded-2xl border border-[#EAE0D3] bg-white p-4 sm:p-5 shadow-[0_3px_12px_rgba(45,27,14,0.04)] no-print">
        <div className="flex flex-wrap items-end justify-between gap-4">
          {/* Date Range Inputs */}
          <div className="flex flex-wrap items-end gap-3.5">
            <div className="min-w-[165px]">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#7D6652] mb-1.5">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={startDate}
                max={wib.today}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full rounded-xl border border-[#DFD2C3] bg-[#FCF8F3] px-3.5 py-2 text-xs font-bold text-[#2D1B0E] outline-hidden focus:border-[#6B4226] tabular-nums cursor-pointer"
              />
            </div>

            <div className="min-w-[165px]">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#7D6652] mb-1.5">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                max={wib.today}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="w-full rounded-xl border border-[#DFD2C3] bg-[#FCF8F3] px-3.5 py-2 text-xs font-bold text-[#2D1B0E] outline-hidden focus:border-[#6B4226] tabular-nums cursor-pointer"
              />
            </div>
          </div>

          {/* Quick Period Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#8C7A68] mr-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Periode Cepat:</span>
            </span>

            <div className="relative inline-flex items-center">
              <select
                aria-label="Pilih Bulan"
                value={selectedQuickMonth}
                onChange={(e) => handleQuickMonthChange(e.target.value)}
                className={`appearance-none rounded-full pl-4 pr-9 py-2 text-xs font-bold transition cursor-pointer outline-hidden ${selectedQuickMonth !== ''
                    ? 'bg-[#6B4226] text-white shadow-xs'
                    : 'border border-[#DFD2C3] bg-[#FAF4EC] text-[#3D2514] hover:bg-[#F0E4D4]'
                  }`}
              >
                <option value="" className="bg-white text-[#3D2514]">
                  {selectedQuickMonth !== ''
                    ? 'Batal Pilih (Hari Ini)'
                    : `Pilih Bulan (${wib.currentYear})`}
                </option>
                {MONTH_NAMES.map((name, idx) => {
                  const monthNumber = idx + 1;
                  const isFutureMonth = monthNumber > wib.currentMonth;
                  return (
                    <option
                      key={name}
                      value={String(monthNumber)}
                      disabled={isFutureMonth}
                      className="bg-white text-[#2D1B0E]"
                    >
                      {name} {wib.currentYear}
                    </option>
                  );
                })}
              </select>
              <ChevronDown
                className={`pointer-events-none absolute right-3.5 w-3.5 h-3.5 ${selectedQuickMonth !== '' ? 'text-white' : 'text-[#5C381E]'
                  }`}
              />
            </div>

            <button
              type="button"
              onClick={handleQuickYearToggle}
              title={
                isYearSelected
                  ? 'Klik lagi untuk kembali ke hari ini'
                  : `Tampilkan laporan tahun ${wib.currentYear}`
              }
              className={`rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap ${isYearSelected
                  ? 'bg-[#6B4226] text-white shadow-xs'
                  : 'border border-[#DFD2C3] bg-[#FAF4EC] text-[#3D2514] hover:bg-[#F0E4D4]'
                }`}
            >
              Tahun Ini
            </button>
          </div>
        </div>

        {/* Active Period Caption */}
        <div className="mt-3.5 pt-3 border-t border-[#F0E6D8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#7D6652]">
          <span>
            Periode Aktif:{' '}
            <strong className="font-bold text-[#2D1B0E]">{activePeriodLabel}</strong>
          </span>
          <span className="text-[11px]">
            *Hanya menghitung transaksi berstatus <strong>Selesai (Lunas)</strong>
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 no-print">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="space-y-4 no-print">
          <div className="h-56 rounded-2xl border border-[#EAE0D3] bg-white/70 animate-pulse" />
          <div className="h-56 rounded-2xl border border-[#EAE0D3] bg-white/70 animate-pulse" />
        </div>
      ) : (
        report && (
          <div className="print-report space-y-6">
            {/* KOP LAPORAN KHUSUS SAAT DICETAK (A4 / PDF) */}
            <div className="hidden print:block border-b-2 border-[#2D1B0E] pb-4 mb-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold tracking-[0.16em] text-[#7D6652] uppercase">
                    Fortunate Coffee • Loving Nature
                  </div>
                  <h1 className="text-xl font-extrabold text-[#2D1B0E] mt-0.5">
                    LAPORAN PENJUALAN
                  </h1>
                </div>
                <div className="text-right text-xs text-[#4A3220]">
                  <div>
                    <span className="text-[#7D6652]">Periode: </span>
                    <strong className="font-bold text-[#2D1B0E]">
                      {activePeriodLabel}
                    </strong>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7D6652]">
                    Dicetak: {formatCurrentWibTimestamp()}
                  </div>
                </div>
              </div>
            </div>

            {/* TABEL 1: REKAP PESANAN & PENDAPATAN PER MEJA */}
            <div className="rounded-2xl border border-[#EAE0D3] bg-white shadow-[0_3px_12px_rgba(45,27,14,0.04)] overflow-hidden print:rounded-lg print:border-[#D6C7B6] print:shadow-none">
              <div className="px-6 py-4 border-b border-[#EFE5D7] flex flex-wrap items-center justify-between gap-3 bg-[#FCF8F3] print:px-4 print:py-2.5 print:border-[#D6C7B6]">
                <div className="flex items-center gap-2.5">
                  <Armchair className="w-4 h-4 text-[#6B4226] no-print" />
                  <h2 className="text-base font-extrabold text-[#2D1B0E] print:text-sm">
                    1. Rekap Pesanan & Pendapatan Per Meja
                  </h2>
                </div>

                {report.totals.totalOrders > 0 && (
                  <div className="flex flex-wrap items-center gap-4 no-print">
                    {emptyTablesCount > 0 && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={showEmptyTables}
                        onClick={() => setShowEmptyTables((prev) => !prev)}
                        className="inline-flex items-center gap-2 text-xs font-semibold text-[#4A3220] hover:text-[#2D1B0E] cursor-pointer select-none"
                      >
                        <span
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${showEmptyTables ? 'bg-[#6B4226]' : 'bg-[#DFD2C3]'
                            }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-2xs transition-transform ${showEmptyTables ? 'translate-x-4.5' : 'translate-x-1'
                              }`}
                          />
                        </span>
                        <span>Tampilkan meja tanpa transaksi</span>
                      </button>
                    )}

                    <span className="text-[11px] text-[#7D6652] hidden sm:inline">
                      Klik baris meja untuk rincian menu
                    </span>
                  </div>
                )}
              </div>

              {report.totals.totalOrders === 0 ? (
                <div className="py-14 px-6 flex flex-col items-center justify-center text-center print:py-8">
                  <div className="w-12 h-12 rounded-full bg-[#F7EFE4] border border-[#E9DEC9] flex items-center justify-center text-[#8C7A68] mb-3 no-print">
                    <ReceiptText className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-extrabold text-[#2D1B0E]">
                    Belum Ada Transaksi
                  </h3>
                  <p className="mt-1 text-xs text-[#7D6652] max-w-sm">
                    Tidak terdapat transaksi selesai atau lunas pada periode tanggal yang dipilih.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto print:overflow-visible">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EDE3D6] bg-[#FAF5EE] text-[11px] font-bold uppercase tracking-wider text-[#7D6652] print:border-[#D6C7B6]">
                        <th className="py-3 px-6 w-28 print:px-4 print:py-2">Kode</th>
                        <th className="py-3 px-4 print:py-2">Meja</th>
                        <th className="py-3 px-4 text-right print:py-2">
                          Jumlah Pesanan
                        </th>
                        <th className="py-3 px-6 text-right print:px-4 print:py-2">
                          Total Pendapatan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2E9DD] text-sm print:text-xs print:divide-[#E5D9CA]">
                      {displayedTables.map((row) => {
                        const hasOrders = row.orderCount > 0;
                        const isExpanded = Boolean(expandedTables[row.tableNumber]);

                        return (
                          <React.Fragment key={row.tableNumber}>
                            <tr
                              onClick={() =>
                                hasOrders && toggleExpandTable(row.tableNumber)
                              }
                              className={`transition break-inside-avoid ${hasOrders
                                  ? 'hover:bg-[#FAF4EC] cursor-pointer'
                                  : 'bg-[#FCF9F5]/60 text-[#9C8B7A]'
                                }`}
                            >
                              <td
                                className={`py-3.5 px-6 font-code text-xs font-bold print:px-4 print:py-2 ${hasOrders ? 'text-[#6B4226]' : 'text-[#A69686]'
                                  }`}
                              >
                                {row.tableCode}
                              </td>
                              <td
                                className={`py-3.5 px-4 font-bold print:py-2 ${hasOrders ? 'text-[#2D1B0E]' : 'text-[#8C7A68]'
                                  }`}
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  {hasOrders ? (
                                    isExpanded ? (
                                      <ChevronDown className="w-4 h-4 text-[#6B4226] no-print" />
                                    ) : (
                                      <ChevronRight className="w-4 h-4 text-[#8C7A68] no-print" />
                                    )
                                  ) : (
                                    <span className="w-4 inline-block no-print" />
                                  )}
                                  <span>Meja {row.tableNumber}</span>
                                </div>
                              </td>
                              <td
                                className={`py-3.5 px-4 text-right tabular-nums font-semibold print:py-2 ${hasOrders ? 'text-[#2D1B0E]' : 'text-[#9C8B7A]'
                                  }`}
                              >
                                {row.orderCount} pesanan
                              </td>
                              <td
                                className={`py-3.5 px-6 text-right tabular-nums font-extrabold print:px-4 print:py-2 ${hasOrders ? 'text-[#2D1B0E]' : 'text-[#9C8B7A]'
                                  }`}
                              >
                                {formatRupiah(row.revenue)}
                              </td>
                            </tr>

                            {/* Expandable Breakdown Menu per Meja */}
                            {hasOrders && isExpanded && (
                              <tr className="bg-[#FBF7F1] break-inside-avoid">
                                <td colSpan={4} className="px-6 py-3.5 print:px-4 print:py-2">
                                  <div className="rounded-xl border border-[#E7DAC8] bg-white p-3.5 print:rounded-md print:p-2.5">
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B4226] mb-2">
                                      Rincian Menu Dipesan di Meja {row.tableNumber}
                                    </div>
                                    <div className="divide-y divide-[#F3ECE1] text-xs">
                                      {row.menuBreakdown.map((item, idx) => (
                                        <div
                                          key={`${row.tableNumber}-${idx}`}
                                          className="py-1.5 flex items-center justify-between gap-4"
                                        >
                                          <span className="font-semibold text-[#2D1B0E]">
                                            {item.menuName}
                                          </span>
                                          <div className="flex items-center gap-6 shrink-0 tabular-nums">
                                            <span className="text-[#7D6652] font-medium">
                                              {item.quantity} porsi
                                            </span>
                                            <span className="font-bold text-[#2D1B0E] min-w-[90px] text-right">
                                              {formatRupiah(item.revenue)}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-[#DFD0BC] bg-[#F6EDE0] text-sm font-extrabold text-[#2D1B0E] print:text-xs print:border-[#2D1B0E]">
                        <td
                          colSpan={2}
                          className="py-4 px-6 uppercase tracking-wide text-xs print:px-4 print:py-2.5"
                        >
                          Total Keseluruhan
                        </td>
                        <td className="py-4 px-4 text-right tabular-nums print:py-2.5">
                          {report.totals.totalOrders} pesanan
                        </td>
                        <td className="py-4 px-6 text-right tabular-nums text-base text-[#16793E] print:px-4 print:py-2.5 print:text-sm print:text-[#2D1B0E]">
                          {formatRupiah(report.totals.totalRevenue)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* TABEL 2: RINGKASAN MENU TERJUAL */}
            <div className="rounded-2xl border border-[#EAE0D3] bg-white shadow-[0_3px_12px_rgba(45,27,14,0.04)] overflow-hidden print:rounded-lg print:border-[#D6C7B6] print:shadow-none">
              <div className="px-6 py-4 border-b border-[#EFE5D7] flex flex-wrap items-center justify-between gap-2 bg-[#FCF8F3] print:px-4 print:py-2.5 print:border-[#D6C7B6]">
                <div className="flex items-center gap-2.5">
                  <UtensilsCrossed className="w-4 h-4 text-[#6B4226] no-print" />
                  <h2 className="text-base font-extrabold text-[#2D1B0E] print:text-sm">
                    2. Ringkasan Menu Terjual (Urut Terbanyak Dipesan)
                  </h2>
                </div>
                {soldMenus.length > 0 && (
                  <span className="text-xs font-semibold text-[#7D6652] tabular-nums">
                    {soldMenus.length} Jenis Menu Terjual
                  </span>
                )}
              </div>

              {soldMenus.length === 0 ? (
                <div className="py-14 px-6 flex flex-col items-center justify-center text-center print:py-8">
                  <div className="w-12 h-12 rounded-full bg-[#F7EFE4] border border-[#E9DEC9] flex items-center justify-center text-[#8C7A68] mb-3 no-print">
                    <UtensilsCrossed className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-extrabold text-[#2D1B0E]">
                    Belum Ada Menu Terjual
                  </h3>
                  <p className="mt-1 text-xs text-[#7D6652] max-w-sm">
                    Belum ada penjualan menu yang tercatat pada periode tanggal yang dipilih.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto print:overflow-visible">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EDE3D6] bg-[#FAF5EE] text-[11px] font-bold uppercase tracking-wider text-[#7D6652] print:border-[#D6C7B6]">
                        <th className="py-3 px-6 w-28 print:px-4 print:py-2">
                          Peringkat
                        </th>
                        <th className="py-3 px-4 print:py-2">Nama Menu</th>
                        <th className="py-3 px-4 print:py-2">Kategori</th>
                        <th className="py-3 px-4 text-right print:py-2">
                          Jumlah Dipesan
                        </th>
                        <th className="py-3 px-6 text-right print:px-4 print:py-2">
                          Total Pendapatan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2E9DD] text-sm print:text-xs print:divide-[#E5D9CA]">
                      {soldMenus.map((menu) => {
                        const isTop3 = menu.rank <= 3;

                        return (
                          <tr
                            key={menu.menuId}
                            className="hover:bg-[#FAF4EC] transition break-inside-avoid"
                          >
                            <td className="py-3.5 px-6 tabular-nums print:px-4 print:py-2">
                              {isTop3 ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FBE9C4] border border-[#E5C17B] px-2.5 py-0.5 text-xs font-extrabold text-[#6B4226] print:border-none print:bg-transparent print:p-0">
                                  <Award className="w-3.5 h-3.5 text-[#B47818] no-print" />
                                  <span>#{menu.rank}</span>
                                </span>
                              ) : (
                                <span className="font-code text-xs font-bold text-[#7D6652] pl-2 print:pl-0">
                                  #{menu.rank}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#2D1B0E] print:py-2">
                              {menu.name}
                            </td>
                            <td className="py-3.5 px-4 print:py-2">
                              <span className="inline-block rounded-full bg-[#F5EDE2] px-3 py-0.5 text-xs font-semibold text-[#5C381E] print:bg-transparent print:p-0 print:font-normal">
                                {menu.category}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums font-bold text-[#2D1B0E] print:py-2">
                              {menu.totalQty} porsi
                            </td>
                            <td className="py-3.5 px-6 text-right tabular-nums font-extrabold text-[#2D1B0E] print:px-4 print:py-2">
                              {formatRupiah(menu.totalRevenue)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-[#DFD0BC] bg-[#F6EDE0] text-sm font-extrabold text-[#2D1B0E] print:text-xs print:border-[#2D1B0E]">
                        <td
                          colSpan={3}
                          className="py-4 px-6 uppercase tracking-wide text-xs print:px-4 print:py-2.5"
                        >
                          Total Keseluruhan
                        </td>
                        <td className="py-4 px-4 text-right tabular-nums print:py-2.5">
                          {report.totals.totalItemsSold} porsi
                        </td>
                        <td className="py-4 px-6 text-right tabular-nums text-base text-[#16793E] print:px-4 print:py-2.5 print:text-sm print:text-[#2D1B0E]">
                          {formatRupiah(report.totals.totalRevenue)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* FOOTER RINGKAS KHUSUS SAAT DICETAK */}
            <div className="hidden print:block pt-3 border-t border-[#E5D9CA] text-[11px] text-[#7D6652] break-inside-avoid">
              *Dokumen ini dihasilkan otomatis oleh sistem POS Fortunate Coffee.
            </div>
          </div>
        )
      )}
    </section>
  );
};