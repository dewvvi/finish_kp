import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Banknote,
  BookOpen,
  CheckCircle2,
  Clock,
  Leaf,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  CategoryItem,
  MenuItem,
  Order,
  OrderItem,
  PaymentMethod,
} from '../types/pos';
import { resolveMediaUrl } from '../services/api';
import { formatOrderDateTimeWib, formatRupiah } from '../utils/format';
import { AddOrderItemsModal, CancelOrderModal } from './OrderModals';

interface OrderDetailPageProps {
  order: Order;
  menu: MenuItem[];
  categories: CategoryItem[];
  origin?: 'orders' | 'tables';
  onBack: () => void;
  onConfirmPayment: (orderId: string, paymentMethod: PaymentMethod) => Promise<void>;
  onModifyOrder: (
    orderId: string,
    payload: {
      updateItems?: Array<{ itemId: string; quantity: number; note?: string }>;
      removeItemIds?: string[];
      addItems?: Array<{ menuId: string; quantity: number; note?: string }>;
      note?: string;
    }
  ) => Promise<void>;
  onCancelOrder: (orderId: string, reason?: string) => Promise<void>;
  onOpenOrderTicket: (order: Order) => void;
  onOpenReceipt: (order: Order) => void;
}

export const OrderDetailPage: React.FC<OrderDetailPageProps> = ({
  order,
  menu,
  categories,
  origin = 'orders',
  onBack,
  onConfirmPayment,
  onModifyOrder,
  onCancelOrder,
  onOpenOrderTicket,
  onOpenReceipt,
}) => {
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethod>(
    order.paymentMethod || 'Tunai / Cash'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [addItemsModalOpen, setAddItemsModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const totalItemsQty = order.items.reduce((acc, item) => acc + item.quantity, 0);
  const isDone = order.status === 'Selesai';
  const hasAlreadyPrintedItems = order.items.some((i) =>
    typeof i.isPrinted === 'boolean' ? i.isPrinted : false
  );
  const hasUnprintedItems = order.items.some((i) =>
    typeof i.isPrinted === 'boolean' ? !i.isPrinted : false
  );
  const hasMixedPrintStatus = hasAlreadyPrintedItems && hasUnprintedItems;

  const paymentOptions: Array<{
    id: PaymentMethod;
    label: string;
    icon: React.ReactNode;
  }> = [
      { id: 'Tunai / Cash', label: 'Tunai / Cash', icon: <Banknote className="w-5 h-5" /> },
      { id: 'QRIS Kasir', label: 'QRIS Kasir', icon: <QrCode className="w-5 h-5" /> },
    ];

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onConfirmPayment(order.id, selectedPayment);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengkonfirmasi pembayaran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeItemQty = async (item: OrderItem, delta: number) => {
    const itemId = item.id !== undefined && item.id !== null ? String(item.id) : '';
    if (!itemId || isDone) return;

    const currentQty = Number(item.quantity) || 1;
    const nextQty = currentQty + delta;

    if (nextQty <= 0) {
      await handleRemoveItem(item);
      return;
    }

    setUpdatingItemId(itemId);
    setErrorMsg(null);
    try {
      await onModifyOrder(order.id, {
        updateItems: [{ itemId, quantity: nextQty }],
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui jumlah item.');
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleRemoveItem = async (item: OrderItem) => {
    if (!item.id || isDone) return;

    if (order.items.length <= 1) {
      setErrorMsg(
        'Item terakhir tidak dapat dihapus. Gunakan tombol "Batalkan Pesanan" di bagian bawah kanan jika ingin membatalkan seluruh pesanan.'
      );
      return;
    }

    if (
      !window.confirm(
        `Hapus "${item.name}" (${item.quantity}x) dari pesanan Meja ${order.tableNumber}?`
      )
    ) {
      return;
    }

    setUpdatingItemId(item.id);
    setErrorMsg(null);
    try {
      await onModifyOrder(order.id, {
        removeItemIds: [item.id],
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus menu dari pesanan.');
    } finally {
      setUpdatingItemId(null);
    }
  };

  return (
    <section className="space-y-5">
      {/* Back Breadcrumb Button */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-[#E5D7C6] bg-white px-4 py-2 text-xs font-bold text-[#3D2514] shadow-2xs transition hover:bg-[#F7EBDD] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>
            {origin === 'tables' ? 'Kembali ke Status Meja' : 'Kembali ke Pesanan Masuk'}
          </span>
        </button>
        <span className="text-[#B8A592] text-sm">/</span>
        <span className="text-xs font-semibold text-[#7D6652] font-code tabular-nums">
          No. Pesanan {order.orderNumber || order.id}
        </span>
      </div>

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Table Info + Ordered Items + Special Note */}
        <div className="xl:col-span-7 space-y-5">
          {/* Table Header Card */}
          <div className="rounded-2xl border border-[#EAE0D3] bg-white px-6 py-5 shadow-[0_3px_12px_rgba(45,27,14,0.04)] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[#2D1B0E]">
                Meja {order.tableNumber}
              </h1>
              <p className="mt-1 flex items-center gap-2 text-xs text-[#7D6652]">
              <span>No. Pesanan</span>
              <strong className="font-bold text-[#2D1B0E] font-code tabular-nums">
                {order.orderNumber || order.id}
              </strong>
            </p>
            {isDone && (
              <p className="mt-0.5 text-xs text-[#7D6652] tabular-nums">
                Waktu Pesan: {formatOrderDateTimeWib(order.createdAtIso, order.createdAtLabel)}
              </p>
            )}
              {(order.customerName || order.customerPhone) && (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#7D6652]">
                  {order.customerName && (
                    <span>
                      Nama:{' '}
                      <strong className="font-bold text-[#2D1B0E]">
                        {order.customerName}
                      </strong>
                    </span>
                  )}
                  {order.customerName && order.customerPhone && (
                    <span className="text-[#C4B2A0]">|</span>
                  )}
                  {order.customerPhone && (
                    <span>
                      No. Telp:{' '}
                      <strong className="font-bold text-[#2D1B0E] tabular-nums">
                        {order.customerPhone}
                      </strong>
                    </span>
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap ${order.isPrinted
                  ? 'border-[#B6E2C5] bg-[#F0FBF4] text-[#16793E]'
                  : 'border-[#EDD39B] bg-[#FDF6EB] text-[#784A0A]'
                  }`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{order.isPrinted ? 'Sudah Dicetak' : 'Belum Dicetak'}</span>
              </span>

              {isDone ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16793E] px-3.5 py-1.5 text-xs font-bold text-white tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Selesai • {order.paidAtLabel || formatOrderDateTimeWib(order.createdAtIso, order.createdAtLabel)}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EDD39B] bg-[#FDF1D6] px-3.5 py-1.5 text-xs font-bold text-[#784A0A] tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                 <span>{formatOrderDateTimeWib(order.createdAtIso, order.createdAtLabel)}</span>
                </span>
              )}
            </div>
          </div>

          {/* Daftar Menu Dipesan Card */}
          <div className="rounded-2xl border border-[#EAE0D3] bg-white px-6 py-5 shadow-[0_3px_12px_rgba(45,27,14,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <UtensilsCrossed className="w-4 h-4 text-[#5C381E]" />
                <h2 className="text-base font-extrabold text-[#2D1B0E]">
                  Daftar Menu Dipesan
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D7C6] bg-[#FAF4EC] px-3 py-1.5 text-xs font-bold text-[#5C381E] tabular-nums">
                  <Leaf className="w-3.5 h-3.5 text-[#16793E]" />
                  <span>{totalItemsQty} Hidangan</span>
                </span>

                {!isDone && (
                  <button
                    type="button"
                    onClick={() => setAddItemsModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#16793E] px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#126232] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Menu</span>
                  </button>
                )}
              </div>
            </div>

            {/* Ordered Items List with Editable Qty & Delete Controls */}
            <div className="space-y-3">
              {order.items.map((item, idx) => {
                const lineTotal = item.price * item.quantity;
                const itemKey = item.id || `${item.menuId}-${idx}`;
                const imgBroken = failedImages[itemKey];
                const itemIdStr = item.id !== undefined && item.id !== null ? String(item.id) : '';
                const isBusy = Boolean(itemIdStr && updatingItemId === itemIdStr);
                const isItemPrinted =
                  typeof item.isPrinted === 'boolean'
                    ? item.isPrinted
                    : Boolean(order.isPrinted);
                const cleanItemNote = (item.note ?? '').trim();

                return (
                  <div
                    key={itemKey}
                    className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 rounded-xl border px-4 py-3 ${!isDone && hasMixedPrintStatus && !isItemPrinted
                      ? 'border-[#EDD39B] bg-[#FFFBF2]'
                      : 'border-[#EDE3D6] bg-[#FCF8F3]'
                      }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E5D9CA] bg-[#F4ECE1] flex items-center justify-center">
                        {imgBroken ? (
                          <UtensilsCrossed className="w-5 h-5 text-[#8C7A68]" />
                        ) : (
                          <img
                            src={resolveMediaUrl(item.image)}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({
                                ...prev,
                                [itemKey]: true,
                              }))
                            }
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-[#2D1B0E] break-words">
                            {item.name}
                          </span>
                          {!isDone && hasMixedPrintStatus && (
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${isItemPrinted
                                ? 'border-[#B6E2C5] bg-[#F0FBF4] text-[#16793E]'
                                : 'border-[#EDD39B] bg-[#FDF1D6] text-[#784A0A]'
                                }`}
                            >
                              {isItemPrinted ? 'Sudah Dicetak' : 'Baru • Belum Dicetak'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-[#7D6652] tabular-nums">
                          {formatRupiah(item.price)} / porsi
                        </div>
                        {cleanItemNote.length > 0 && (() => {
                          const noteLines = cleanItemNote
                            .split(' | ')
                            .map((part) => part.trim())
                            .filter(Boolean);
                          if (noteLines.length === 0) return null;

                          return (
                            <div className="mt-1.5 inline-block max-w-full rounded-lg border border-[#EED9B7] bg-[#FDF3E3] px-2.5 py-1.5 text-[11px] font-semibold text-[#5C381E]">
                              {noteLines.length > 1 ? (
                                <>
                                  <div className="text-[10px] font-bold text-[#8C5B1A]">
                                    Catatan:
                                  </div>
                                  <div className="mt-0.5 space-y-0.5">
                                    {noteLines.map((line, noteIdx) => (
                                      <div
                                        key={noteIdx}
                                        className="flex items-start gap-1.5 whitespace-normal break-words"
                                      >
                                        <span aria-hidden="true" className="text-[#8C5B1A]">
                                          •
                                        </span>
                                        <span>{line}</span>
                                      </div>
                                    ))}
                                  </div>
                                </>
                              ) : (
                                <div className="whitespace-normal break-words">
                                  <span className="text-[#8C5B1A]">Catatan:</span>{' '}
                                  {noteLines[0]}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 ml-auto shrink-0">
                      {!isDone && item.id ? (
                        <div className="flex items-center gap-1.5 rounded-full border border-[#E2D4C3] bg-white px-2 py-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChangeItemQty(item, -1)}
                            title="Kurangi jumlah"
                            className="flex h-6 w-6 items-center justify-center rounded-full text-[#3D2514] hover:bg-[#F5EDE2] disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5 pointer-events-none" />
                          </button>
                          <span className="min-w-[22px] text-center text-xs font-extrabold text-[#2D1B0E] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChangeItemQty(item, 1)}
                            title="Tambah jumlah"
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6B4226] text-white hover:bg-[#56331B] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 pointer-events-none" />
                          </button>
                        </div>
                      ) : (
                        <span className="rounded-full border border-[#E2D4C3] bg-white px-3 py-1 text-xs font-semibold text-[#5C4938] tabular-nums">
                          Qty: {item.quantity}
                        </span>
                      )}

                      <div className="min-w-[82px] text-right text-sm font-extrabold text-[#2D1B0E] tabular-nums">
                        {formatRupiah(lineTotal)}
                      </div>

                      {!isDone && item.id && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRemoveItem(item)}
                          title={`Hapus ${item.name} dari pesanan`}
                          className="rounded-lg p-1.5 text-[#9C5A4C] hover:bg-red-50 hover:text-red-700 disabled:opacity-40 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Payment & Cancellation Card */}
        <div className="xl:col-span-5">
          <div className="rounded-2xl border border-[#EAE0D3] bg-white p-6 shadow-[0_3px_14px_rgba(45,27,14,0.05)]">
            <div className="text-[11px] font-bold tracking-[0.08em] text-[#7D6652] uppercase mb-3">
              METODE PEMBAYARAN
            </div>

            {/* Total Bill Highlight Box */}
            <div className="rounded-xl border border-[#EDE3D6] bg-[#FAF5EE] px-5 py-6 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#EADBCB] text-[#5C381E]">
                <Receipt className="w-5 h-5" />
              </div>
              <div className="mt-2.5 text-xs font-medium text-[#7D6652]">
                Total Tagihan Meja {order.tableNumber}
              </div>
              <div className="mt-1 text-3xl sm:text-[34px] font-extrabold tracking-tight text-[#2D1B0E] tabular-nums">
                {formatRupiah(order.totalAmount)}
              </div>
            </div>

            {/* Price Breakdown */}
            <div className="mt-5 space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-[#7D6652]">
                <span>Subtotal ({totalItemsQty} item)</span>
                <span className="font-semibold text-[#2D1B0E] tabular-nums">
                  {formatRupiah(order.totalAmount)}
                </span>
              </div>
              <div className="border-t border-[#EDE3D6] pt-3 flex items-center justify-between">
                <span className="text-base font-extrabold text-[#2D1B0E]">Total</span>
                <span className="text-base font-extrabold text-[#2D1B0E] tabular-nums">
                  {formatRupiah(order.totalAmount)}
                </span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="mt-6">
              <div className="text-xs font-bold text-[#2D1B0E] mb-2.5">
                Pilih Metode Pembayaran di Kasir:
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {paymentOptions.map((option) => {
                  const active = selectedPayment === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isDone}
                      onClick={() => setSelectedPayment(option.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-bold transition cursor-pointer disabled:cursor-default ${active
                        ? 'border-[#6B4226] bg-[#6B4226] text-white shadow-xs'
                        : 'border-[#E5D7C6] bg-[#FCF8F3] text-[#4A3220] hover:bg-[#F4EAE0]'
                        }`}
                    >
                      {option.icon}
                      <span className="whitespace-nowrap">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Primary & Secondary Actions */}
            <div className="mt-6 space-y-2.5">
              {isDone ? (
                <div className="w-full flex items-center justify-center gap-2 rounded-full bg-[#EAF6EE] border border-[#B7DFC2] py-3.5 text-sm font-bold text-[#16793E]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Pembayaran Lunas ({order.paymentMethod || selectedPayment})</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirm}
                  className="w-full flex items-center justify-center gap-2 rounded-full bg-[#6B4226] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#56331B] disabled:opacity-60 cursor-pointer"
                >
                  <span>{isSubmitting ? 'Memproses...' : 'Konfirmasi Pembayaran'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              {!isDone && (
                <button
                  // biarkan baris pembuka <button ...> (type, onClick, dll.) asli tetap sama
                  type="button"
                  onClick={() => onOpenOrderTicket(order)}
                  className="w-full flex items-center justify-center gap-2 rounded-full border border-[#DFD2C3] bg-white py-3 text-xs font-bold text-[#3D2514] transition hover:bg-[#F7EBDD] cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#6B4226]" />
                  <span>Cetak Pesanan</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenReceipt(order)}
                className="w-full flex items-center justify-center gap-2 rounded-full border border-[#DFD2C3] bg-[#FBF6F0] py-3 text-xs font-bold text-[#3D2514] transition hover:bg-[#F2E7DA] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Struk Transaksi Kasir</span>
              </button>

              {!isDone && (
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(true)}
                  className="w-full flex items-center justify-center gap-2 rounded-full border border-red-200 bg-red-50/70 py-3 text-xs font-bold text-red-700 transition hover:bg-red-100 cursor-pointer"
                >
                  <Ban className="w-4 h-4" />
                  <span>Batalkan Pesanan</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Menu Items Modal */}
      <AddOrderItemsModal
        isOpen={addItemsModalOpen}
        order={order}
        menu={menu}
        categories={categories}
        onClose={() => setAddItemsModalOpen(false)}
        onAddItems={async (items) => {
          await onModifyOrder(order.id, { addItems: items });
        }}
      />

      {/* Cancel Order Confirmation Modal */}
      <CancelOrderModal
        isOpen={cancelModalOpen}
        order={order}
        onClose={() => setCancelModalOpen(false)}
        onConfirmCancel={async (reason) => {
          await onCancelOrder(order.id, reason);
          onBack();
        }}
      />
    </section>
  );
};