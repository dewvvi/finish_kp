import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  Printer,
  Utensils,
  X,
} from 'lucide-react';
import type { Order } from '../types/pos';
import { formatOrderDateTimeWib } from '../utils/format';

interface IncomingOrdersPageProps {
  orders: Order[];
  onSelectOrder: (orderId: string) => void;
  onPrintSelectedOrders: (orders: Order[]) => void;
  onOpenCreateOrder: () => void;
}

type OrderFilter = 'Diproses' | 'Selesai';

export const IncomingOrdersPage: React.FC<IncomingOrdersPageProps> = ({
  orders,
  onSelectOrder,
  onPrintSelectedOrders,
  onOpenCreateOrder,
}) => {
  const [filter, setFilter] = useState<OrderFilter>('Diproses');
  const [isPrintMode, setIsPrintMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const counts = useMemo(() => {
    const diproses = orders.filter((o) => o.status === 'Diproses').length;
    const selesai = orders.filter((o) => o.status === 'Selesai').length;
    return { Diproses: diproses, Selesai: selesai };
  }, [orders]);

  const filteredOrders = useMemo(
    () => orders.filter((o) => o.status === filter),
    [orders, filter]
  );

  useEffect(() => {
    const validDiprosesIds = new Set(
      orders.filter((o) => o.status === 'Diproses').map((o) => o.id)
    );
    setSelectedIds((prev) => prev.filter((id) => validDiprosesIds.has(id)));
  }, [orders]);

  const toggleSelect = (orderId: string) => {
    setSelectedIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const diprosesOrders = useMemo(
    () => orders.filter((o) => o.status === 'Diproses'),
    [orders]
  );

  const selectedOrders = useMemo(
    () => diprosesOrders.filter((o) => selectedIds.includes(o.id)),
    [diprosesOrders, selectedIds]
  );

  const allDiprosesSelected =
    diprosesOrders.length > 0 && diprosesOrders.every((o) => selectedIds.includes(o.id));

  const handleToggleSelectAll = () => {
    if (allDiprosesSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(diprosesOrders.map((o) => o.id));
    }
  };

  const handleEnterPrintMode = () => {
    if (filter === 'Selesai') {
      setFilter('Diproses');
    }
    setIsPrintMode(true);
  };

  const handleCancelPrintMode = () => {
    setIsPrintMode(false);
    setSelectedIds([]);
  };

  const handleConfirmBulkPrint = () => {
    if (selectedOrders.length === 0) return;
    onPrintSelectedOrders(selectedOrders);
    setIsPrintMode(false);
    setSelectedIds([]);
  };

  return (
    <section className="space-y-5">
      {/* Top Row: Title & Subtitle on Left, Input Pesanan Baru + Cetak Pesanan on Right */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3E2414] text-white shadow-xs">
              <ClipboardList className="w-5 h-5" />
            </div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#2D1B0E]">
              Pesanan Masuk
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-[#7D6652]">
            Pantau pesanan dari QR Meja maupun input langsung pesanan pelanggan per nomor meja.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 sm:pt-1">
          {!isPrintMode ? (
            <>
              <button
                type="button"
                onClick={onOpenCreateOrder}
                className="inline-flex items-center gap-2 rounded-full bg-[#6B4226] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#56331B] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Input Pesanan Baru</span>
              </button>

              <button
                type="button"
                disabled={counts.Diproses === 0}
                onClick={handleEnterPrintMode}
                className="inline-flex items-center gap-2 rounded-full bg-[#16793E] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#126232] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Pesanan</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD2C3] bg-white px-4 py-2.5 text-xs font-bold text-[#3E2414] transition hover:bg-[#F7EBDD] cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5 text-[#16793E]" />
                <span>{allDiprosesSelected ? 'Batal Pilih Semua' : 'Pilih Semua'}</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmBulkPrint}
                disabled={selectedOrders.length === 0}
                className="inline-flex items-center gap-2 rounded-full bg-[#16793E] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#126232] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap tabular-nums"
              >
                <Printer className="w-4 h-4" />
                <span>
                  {selectedOrders.length > 0
                    ? `Cetak (${selectedOrders.length} Meja)`
                    : 'Pilih Meja'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCancelPrintMode}
                className="inline-flex items-center gap-1 rounded-full border border-[#DFD2C3] bg-white px-3.5 py-2.5 text-xs font-bold text-[#5C381E] transition hover:bg-[#F7EBDD] cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('Diproses')}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${filter === 'Diproses'
              ? 'bg-[#3E2414] text-white shadow-xs'
              : 'bg-white text-[#5C381E] border border-[#E6DACB] hover:bg-[#F7EBDD]'
            }`}
        >
          Diproses ({counts.Diproses})
        </button>
        <button
          type="button"
          onClick={() => setFilter('Selesai')}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${filter === 'Selesai'
              ? 'bg-[#3E2414] text-white shadow-xs'
              : 'bg-white text-[#5C381E] border border-[#E6DACB] hover:bg-[#F7EBDD]'
            }`}
        >
          Selesai ({counts.Selesai})
        </button>
      </div>

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-[#E6DACB] bg-white/90 p-10 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F7EBDD] text-[#6B4226]">
            <ClipboardList className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-[#2D1B0E]">
            Belum ada pesanan pada kategori ini
          </h3>
          <p className="mt-1 text-sm text-[#7D6652]">
            Pesanan baru dari QR meja maupun input kasir akan muncul otomatis di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredOrders.map((order) => {
            const isDone = order.status === 'Selesai';
            const isPrinted = Boolean(order.isPrinted);
            const showCheckbox = isPrintMode && !isDone;
            const isSelected = showCheckbox && selectedIds.includes(order.id);
            const totalQty = order.items.reduce((acc, item) => acc + item.quantity, 0);
            const unprintedQty = order.items
              .filter((item) => !item.isPrinted)
              .reduce((acc, item) => acc + item.quantity, 0);
            const hasAdditionalUnprinted =
              !isDone && !isPrinted && (order.batchCount ?? 1) > 1 && unprintedQty > 0;

            return (
              <article
                key={order.id}
                onClick={showCheckbox ? () => toggleSelect(order.id) : undefined}
                className={`rounded-2xl border bg-white px-6 py-5 shadow-[0_3px_12px_rgba(45,27,14,0.04)] transition hover:shadow-[0_6px_20px_rgba(45,27,14,0.07)] ${showCheckbox ? 'cursor-pointer' : ''
                  } ${isSelected
                    ? 'border-2 border-[#16793E] bg-[#F8FDF9]'
                    : 'border-[#EAE0D3] hover:border-[#D4C3AE]'
                  }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {showCheckbox && (
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={`Pilih Meja ${order.tableNumber} (${order.id})`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelect(order.id);
                        }}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition cursor-pointer ${isSelected
                            ? 'border-[#16793E] bg-[#16793E] text-white'
                            : 'border-[#CBB8A2] bg-white hover:border-[#16793E]'
                          }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </button>
                    )}

                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold tabular-nums ${isDone
                          ? 'bg-[#16793E] text-white'
                          : 'bg-[#E5A93B] text-[#2D1B0E]'
                        }`}
                    >
                      {order.tableNumber}
                    </div>

                    <div className="min-w-0">
                      <h2 className="text-[17px] font-extrabold text-[#2D1B0E] leading-tight truncate">
                        Meja {order.tableNumber}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#7D6652]">
                        No. Pesanan
                      </span>
                      <span className="text-[13px] font-extrabold text-[#2D1B0E] font-code tabular-nums">
                        {order.orderNumber || order.id}
                      </span>
                      {hasAdditionalUnprinted && (
                        <span className="rounded-md bg-[#FBE0AD] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#5C3A05]">
                          + Pesanan Tambahan
                        </span>
                      )}
                    </div>
                      {(order.customerName || order.customerPhone) && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C4938]">
                          {order.customerName && (
                            <span className="font-semibold text-[#3D2717] truncate max-w-[180px]">
                              {order.customerName}
                            </span>
                          )}
                          {order.customerName && order.customerPhone && (
                            <span className="text-[#B8A490]">•</span>
                          )}
                          {order.customerPhone && (
                            <span className="tabular-nums whitespace-nowrap">
                              {order.customerPhone}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#5C4938] tabular-nums whitespace-nowrap pt-0.5">
                      <Clock className="w-3.5 h-3.5 text-[#7D6652]" />
                      <span>{formatOrderDateTimeWib(order.createdAtIso, order.createdAtLabel)}</span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${isPrinted
                          ? 'border-[#B6E2C5] bg-[#F0FBF4] text-[#16793E]'
                          : 'border-[#EDD39B] bg-[#FDF6EB] text-[#784A0A]'
                        }`}
                    >
                      {isPrinted ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Printer className="w-3 h-3" />
                      )}
                      <span>{isPrinted ? 'Sudah Dicetak' : 'Belum Dicetak'}</span>
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#3D2717] tabular-nums">
                    <Utensils className="w-4 h-4 text-[#2D1B0E]" />
                    <span>
                      {hasAdditionalUnprinted
                        ? `+${unprintedQty} Item Baru (Total ${totalQty} Item)`
                        : `${totalQty} Item`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectOrder(order.id);
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#6B4226] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#56331B] cursor-pointer whitespace-nowrap"
                  >
                    <span>Lihat Detail</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};