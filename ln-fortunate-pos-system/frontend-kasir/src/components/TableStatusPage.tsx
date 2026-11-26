import React, { useMemo, useState } from 'react';
import {
  Armchair,
  Banknote,
  Brush,
  Check,
  Pencil,
  Plus,
  QrCode,
  Receipt,
  Trash2,
  Users,
} from 'lucide-react';
import type { TableInfo, TableStatus } from '../types/pos';

interface TableStatusPageProps {
  tables: TableInfo[];
  onViewOrder: (orderId: string) => void;
  onConfirmClean: (tableNumber: string) => Promise<void>;
  onOpenAddTable: () => void;
  onOpenEditTable: (table: TableInfo) => void;
  onDeleteTable: (tableNumber: string) => Promise<void>;
  onOpenQrModal: (tableNumber: string) => void;
}

type TableFilter = 'all' | TableStatus;

export const TableStatusPage: React.FC<TableStatusPageProps> = ({
  tables,
  onViewOrder,
  onConfirmClean,
  onOpenAddTable,
  onOpenEditTable,
  onDeleteTable,
  onOpenQrModal,
}) => {
  const [filter, setFilter] = useState<TableFilter>('all');
  const [loadingTable, setLoadingTable] = useState<string | null>(null);
  const [deletingTable, setDeletingTable] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      all: tables.length,
      Tersedia: tables.filter((t) => t.status === 'Tersedia').length,
      'Sedang digunakan': tables.filter((t) => t.status === 'Sedang digunakan').length,
      'Menunggu Dibersihkan': tables.filter((t) => t.status === 'Menunggu Dibersihkan').length,
    };
  }, [tables]);

  const filteredTables = useMemo(() => {
    if (filter === 'all') return tables;
    return tables.filter((t) => t.status === filter);
  }, [tables, filter]);

  const handleConfirmClean = async (tableNumber: string) => {
    setLoadingTable(tableNumber);
    try {
      await onConfirmClean(tableNumber);
    } finally {
      setLoadingTable(null);
    }
  };

  const handleDelete = async (table: TableInfo) => {
    if (table.status === 'Sedang digunakan') {
      alert(`Meja ${table.number} sedang digunakan dan tidak dapat dihapus.`);
      return;
    }
    if (
      !window.confirm(
        `Hapus Meja ${table.number} (${table.code || `M${table.number}`}) dari daftar meja?`
      )
    ) {
      return;
    }
    setDeletingTable(table.number);
    try {
      await onDeleteTable(table.number);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menghapus meja.');
    } finally {
      setDeletingTable(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#2D1B0E]">
            Status Meja
          </h1>
          <p className="mt-1 text-sm text-[#7D6652]">
            Monitoring ketersediaan meja, QR Code pemesanan tiap meja, dan status pembersihan secara real-time.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddTable}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#56331B] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Meja Baru</span>
        </button>
      </div>

      {/* Filter Tabs Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${
            filter === 'all'
              ? 'bg-[#2D1B0E] text-white shadow-xs'
              : 'border border-[#E5D7C6] bg-white text-[#3D2514] hover:bg-[#F7EBDD]'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              filter === 'all' ? 'bg-white' : 'bg-[#2D1B0E]'
            }`}
          />
          <span>Semua Meja</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] ${
              filter === 'all' ? 'bg-white/20 text-white' : 'bg-[#F3E9DC] text-[#5C381E]'
            }`}
          >
            {counts.all}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('Tersedia')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${
            filter === 'Tersedia'
              ? 'bg-[#16793E] text-white shadow-xs'
              : 'border border-[#E5D7C6] bg-white text-[#3D2514] hover:bg-[#F7EBDD]'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              filter === 'Tersedia' ? 'bg-white' : 'bg-[#16793E]'
            }`}
          />
          <span>Tersedia</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] ${
              filter === 'Tersedia' ? 'bg-white/20 text-white' : 'bg-[#E5F6E8] text-[#16793E]'
            }`}
          >
            {counts.Tersedia}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('Sedang digunakan')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${
            filter === 'Sedang digunakan'
              ? 'bg-[#D99B26] text-[#2D1B0E] shadow-xs'
              : 'border border-[#E5D7C6] bg-white text-[#3D2514] hover:bg-[#F7EBDD]'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              filter === 'Sedang digunakan' ? 'bg-[#2D1B0E]' : 'bg-[#E5A93B]'
            }`}
          />
          <span>Sedang digunakan</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] ${
              filter === 'Sedang digunakan'
                ? 'bg-black/10 text-[#2D1B0E]'
                : 'bg-[#FBE9C4] text-[#784A0A]'
            }`}
          >
            {counts['Sedang digunakan']}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('Menunggu Dibersihkan')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${
            filter === 'Menunggu Dibersihkan'
              ? 'bg-[#6B4226] text-white shadow-xs'
              : 'border border-[#E5D7C6] bg-white text-[#3D2514] hover:bg-[#F7EBDD]'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              filter === 'Menunggu Dibersihkan' ? 'bg-white' : 'bg-[#A18E7A]'
            }`}
          />
          <span>Menunggu Dibersihkan</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] ${
              filter === 'Menunggu Dibersihkan'
                ? 'bg-white/20 text-white'
                : 'bg-[#EDE6DC] text-[#5C4938]'
            }`}
          >
            {counts['Menunggu Dibersihkan']}
          </span>
        </button>
      </div>

      {/* 5-Column Responsive Table Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {filteredTables.map((table) => {
          const isOccupied = table.status === 'Sedang digunakan';
          const isCleaning = table.status === 'Menunggu Dibersihkan';
          const isAvailable = table.status === 'Tersedia';
          const tableCode = table.code || `M${table.number}`;

          return (
            <article
              key={table.number}
              className={`relative flex flex-col items-center justify-between rounded-2xl bg-white px-4 pt-10 pb-5 text-center transition shadow-[0_3px_12px_rgba(45,27,14,0.04)] ${
                isOccupied || isCleaning
                  ? 'border-2 border-[#E5B869]/70'
                  : 'border border-[#EAE0D3]'
              }`}
            >
              {/* Top-left Code Pill */}
              <span className="absolute top-3 left-3 rounded-full bg-[#F7F1E8] px-2.5 py-0.5 text-[10px] font-bold font-code text-[#6B4226]">
                {tableCode}
              </span>

              {/* Top-right Edit & Delete Actions */}
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenEditTable(table)}
                  title={`Edit Meja ${table.number}`}
                  className="rounded-lg p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] hover:text-[#2D1B0E] transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isOccupied || deletingTable === table.number}
                  onClick={() => handleDelete(table)}
                  title={
                    isOccupied
                      ? 'Meja sedang digunakan tidak dapat dihapus'
                      : `Hapus Meja ${table.number}`
                  }
                  className="rounded-lg p-1.5 text-[#9C5A4C] hover:bg-red-50 hover:text-red-700 disabled:opacity-35 disabled:hover:bg-transparent transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Center Status Icon */}
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-full ${
                  isOccupied
                    ? 'bg-[#FBF3E2] text-[#5C381E]'
                    : isCleaning
                    ? 'bg-[#EFEBE4] text-[#7D7265]'
                    : 'bg-[#F7F1E8] text-[#3D2514]'
                }`}
              >
                {isOccupied ? (
                  <Banknote className="w-6 h-6" />
                ) : isCleaning ? (
                  <Brush className="w-6 h-6" />
                ) : (
                  <Armchair className="w-6 h-6" />
                )}
              </div>

              {/* Table Name */}
              <h2 className="mt-3 text-lg font-extrabold text-[#2D1B0E] tabular-nums">
                Meja {table.number}
              </h2>

              {/* Status Badge */}
              <div className="mt-2">
                {isAvailable && (
                  <span className="inline-block rounded-full bg-[#8CE288] px-3.5 py-1 text-[11px] font-bold text-[#14532D]">
                    Tersedia
                  </span>
                )}
                {isOccupied && (
                  <span className="inline-block rounded-full bg-[#FBE0AD] px-3.5 py-1 text-[11px] font-bold text-[#5C3A05] leading-tight">
                    Sedang digunakan
                  </span>
                )}
                {isCleaning && (
                  <span className="inline-block rounded-full bg-[#DFDDD8] px-3.5 py-1 text-[11px] font-bold text-[#3F3A34] leading-tight">
                    Menunggu Dibersihkan
                  </span>
                )}
              </div>

              {/* Footer Info / Primary Action + QR Code Button */}
              <div className="mt-4 w-full space-y-2.5">
                {isAvailable && (
                  <div className="flex items-center justify-center gap-1.5 text-xs text-[#7D6652] tabular-nums">
                    <span>Kapasitas:</span>
                    <Users className="w-3.5 h-3.5 text-[#2D1B0E]" />
                    <strong className="font-bold text-[#2D1B0E]">{table.capacity} Orang</strong>
                  </div>
                )}

                {isOccupied && (
                  <div className="space-y-2">
                    <div className="text-[11px] text-[#7D6652] font-code truncate">
                      Order{' '}
                      <strong className="text-[#2D1B0E]">
                        {table.activeOrderId || '-'}
                      </strong>
                    </div>
                    {table.activeOrderId && (
                      <button
                        type="button"
                        onClick={() => onViewOrder(table.activeOrderId!)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#3A2212] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#251409] cursor-pointer whitespace-nowrap"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Lihat Pesanan</span>
                      </button>
                    )}
                  </div>
                )}

                {isCleaning && (
                  <div className="space-y-2">
                    <div className="text-[11px] text-[#7D6652] tabular-nums">
                      Sejak {table.cleaningSince || 'Baru saja'}
                    </div>
                    <button
                      type="button"
                      disabled={loadingTable === table.number}
                      onClick={() => handleConfirmClean(table.number)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#16793E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#126232] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {loadingTable === table.number ? 'Memproses...' : 'Konfirmasi Bersih'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Dedicated QR Code Button for Every Table */}
                <button
                  type="button"
                  onClick={() => onOpenQrModal(table.number)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DFD2C3] bg-[#FAF5EE] px-3.5 py-2 text-xs font-bold text-[#5C381E] transition hover:bg-[#F0E5D6] cursor-pointer whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR Code Meja</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};