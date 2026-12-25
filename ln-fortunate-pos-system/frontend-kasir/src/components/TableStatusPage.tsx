import React, { useMemo, useState } from 'react';
import {
  Armchair,
  Banknote,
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
  onConfirmClean?: (tableNumber: string) => Promise<void>;
  onOpenAddTable: () => void;
  onOpenEditTable: (table: TableInfo) => void;
  onDeleteTable: (tableNumber: string) => Promise<void>;
  onOpenQrModal: (tableNumber: string) => void;
}

type TableFilter = 'all' | TableStatus;
type FloorFilter = 'all' | 1 | 2;

function getTableFloor(table: TableInfo): 1 | 2 {
  return table.floor === 2 ? 2 : 1;
}

export const TableStatusPage: React.FC<TableStatusPageProps> = ({
  tables,
  onViewOrder,
  onOpenAddTable,
  onOpenEditTable,
  onDeleteTable,
  onOpenQrModal,
}) => {

  const [filter, setFilter] = useState<TableFilter>('all');
  const [floorFilter, setFloorFilter] = useState<FloorFilter>('all');
  const [deletingTable, setDeletingTable] = useState<string | null>(null);

  const floorCounts = useMemo(
    () => ({
      all: tables.length,
      1: tables.filter((t) => getTableFloor(t) === 1).length,
      2: tables.filter((t) => getTableFloor(t) === 2).length,
    }),
    [tables]
  );

  const tablesInFloor = useMemo(() => {
    if (floorFilter === 'all') return tables;
    return tables.filter((t) => getTableFloor(t) === floorFilter);
  }, [tables, floorFilter]);

  const counts = useMemo(() => {
    return {
      all: tablesInFloor.length,
      Tersedia: tablesInFloor.filter((t) => t.status === 'Tersedia').length,
      'Sedang digunakan': tablesInFloor.filter((t) => t.status === 'Sedang digunakan')
        .length,
    };
  }, [tablesInFloor]);

  const filteredTables = useMemo(() => {
    if (filter === 'all') return tablesInFloor;
    return tablesInFloor.filter((t) => t.status === filter);
  }, [tablesInFloor, filter]);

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
            Monitoring ketersediaan meja dan QR Code pemesanan tiap meja secara real-time.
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
        {/* Kelompok Filter Status */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${filter === 'all'
              ? 'bg-[#2D1B0E] text-white shadow-xs'
              : 'border border-[#E5D7C6] bg-white text-[#3D2514] hover:bg-[#F7EBDD]'
              }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${filter === 'all' ? 'bg-white' : 'bg-[#2D1B0E]'
                }`}
            />
            <span>Semua Meja</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] ${filter === 'all' ? 'bg-white/20 text-white' : 'bg-[#F3E9DC] text-[#5C381E]'
                }`}
            >
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('Tersedia')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${filter === 'Tersedia'
              ? 'bg-[#16793E] text-white shadow-xs'
              : 'border border-[#E5D7C6] bg-white text-[#3D2514] hover:bg-[#F7EBDD]'
              }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${filter === 'Tersedia' ? 'bg-white' : 'bg-[#16793E]'
                }`}
            />
            <span>Tersedia</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] ${filter === 'Tersedia' ? 'bg-white/20 text-white' : 'bg-[#E5F6E8] text-[#16793E]'
                }`}
            >
              {counts.Tersedia}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('Sedang digunakan')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${filter === 'Sedang digunakan'
              ? 'bg-[#D99B26] text-[#2D1B0E] shadow-xs'
              : 'border border-[#E5D7C6] bg-white text-[#3D2514] hover:bg-[#F7EBDD]'
              }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${filter === 'Sedang digunakan' ? 'bg-[#2D1B0E]' : 'bg-[#E5A93B]'
                }`}
            />
            <span>Sedang digunakan</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] ${filter === 'Sedang digunakan'
                ? 'bg-black/10 text-[#2D1B0E]'
                : 'bg-[#FBE9C4] text-[#784A0A]'
                }`}
            >
              {counts['Sedang digunakan']}
            </span>
          </button>
        </div>

        {/* Kelompok Filter Lantai (Baris 2 — Segmented Control) */}
        <div className="flex w-full flex-wrap items-center gap-2.5 pt-0.5">
          <span className="text-xs font-bold text-[#7D6652]">Lantai:</span>
          <div
            role="group"
            aria-label="Filter lantai meja"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5D7C6] bg-[#F5EDE2] p-1"
          >
            {([
              { id: 'all', label: 'Semua', count: floorCounts.all },
              { id: 1, label: 'Lantai 1', count: floorCounts[1] },
              { id: 2, label: 'Lantai 2', count: floorCounts[2] },
            ] as const).map((option) => {
              const isActive = floorFilter === option.id;
              return (
                <button
                  key={String(option.id)}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setFloorFilter(option.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${isActive
                      ? 'bg-white text-[#2D1B0E] shadow-xs'
                      : 'text-[#6D5540] hover:bg-white/60 hover:text-[#2D1B0E]'
                    }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${isActive
                        ? 'bg-[#EFE3D3] text-[#5C381E]'
                        : 'bg-[#E9DDCE] text-[#7D6652]'
                      }`}
                  >
                    {option.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5-Column Responsive Table Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {filteredTables.length === 0 && (
          <div className="col-span-full rounded-2xl border border-[#EAE0D3] bg-white py-12 px-6 text-center text-xs font-medium text-[#7D6652]">
            Tidak ada meja yang sesuai dengan kombinasi filter status dan lantai yang dipilih.
          </div>
        )}

        {filteredTables.map((table) => {
          const isOccupied = table.status === 'Sedang digunakan';
          const isAvailable = table.status === 'Tersedia';
          const tableFloor = getTableFloor(table);

          return (
            <article
              key={table.number}
              className={`relative flex flex-col items-center justify-between rounded-2xl bg-white px-4 pt-10 pb-5 text-center transition shadow-[0_3px_12px_rgba(45,27,14,0.04)] ${isOccupied
                ? 'border-2 border-[#E5B869]/70'
                : 'border border-[#EAE0D3]'
                }`}
            >
              {/* Top-left Floor Pill */}
              <span className="absolute top-3 left-3 rounded-full bg-[#F7F1E8] px-2.5 py-0.5 text-[10px] font-bold text-[#6B4226] whitespace-nowrap">
                Lantai {tableFloor}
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
                className={`flex h-14 w-14 items-center justify-center rounded-full ${isOccupied
                  ? 'bg-[#FBF3E2] text-[#5C381E]'
                  : 'bg-[#F7F1E8] text-[#3D2514]'
                  }`}
              >
                {isOccupied ? (
                  <Banknote className="w-6 h-6" />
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
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#7D6652]">
                      <span>No. Pesanan</span>
                      <strong className="font-bold font-code text-[#2D1B0E] tabular-nums">
                        {table.activeOrderNumber || table.activeOrderId || '-'}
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