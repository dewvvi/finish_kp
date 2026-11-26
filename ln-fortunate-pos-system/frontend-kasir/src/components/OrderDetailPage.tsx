import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Leaf,
  Printer,
  QrCode,
  Receipt,
  UtensilsCrossed,
} from 'lucide-react';
import type { Order, PaymentMethod } from '../types/pos';
import { formatRupiah } from '../utils/format';

interface OrderDetailPageProps {
  order: Order;
  origin?: 'orders' | 'tables';
  onBack: () => void;
  onConfirmPayment: (orderId: string, paymentMethod: PaymentMethod) => Promise<void>;
  onOpenOrderTicket: (order: Order) => void;
  onOpenReceipt: (order: Order) => void;
}

export const OrderDetailPage: React.FC<OrderDetailPageProps> = ({
  order,
  origin = 'orders',
  onBack,
  onConfirmPayment,
  onOpenOrderTicket,
  onOpenReceipt,
}) => {
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethod>(
    order.paymentMethod || 'Tunai / Cash'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const totalItemsQty = order.items.reduce((acc, item) => acc + item.quantity, 0);
  const isDone = order.status === 'Selesai';

  const paymentOptions: Array<{
    id: PaymentMethod;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'Tunai / Cash', label: 'Tunai / Cash', icon: <Banknote className="w-5 h-5" /> },
    { id: 'QRIS Kasir', label: 'QRIS Kasir', icon: <QrCode className="w-5 h-5" /> },
    { id: 'EDC Debit', label: 'EDC Debit', icon: <CreditCard className="w-5 h-5" /> },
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
        <span className="text-xs font-semibold text-[#7D6652] font-code">{order.id}</span>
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
              <p className="mt-1 text-xs text-[#7D6652]">
                Kode Pemesanan:{' '}
                <strong className="font-bold text-[#2D1B0E] font-code">{order.id}</strong>
                {order.customerName && (
                  <>
                    {' '}
                    · Pemesan:{' '}
                    <strong className="font-bold text-[#2D1B0E]">{order.customerName}</strong>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                  order.isPrinted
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
                  <span>Selesai • {order.paidAtLabel || order.createdAtLabel}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EDD39B] bg-[#FDF1D6] px-3.5 py-1.5 text-xs font-bold text-[#784A0A] tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{order.createdAtLabel}</span>
                </span>
              )}
            </div>
          </div>

          {/* Daftar Menu Dipesan Card */}
          <div className="rounded-2xl border border-[#EAE0D3] bg-white px-6 py-5 shadow-[0_3px_12px_rgba(45,27,14,0.04)]">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <UtensilsCrossed className="w-4 h-4 text-[#5C381E]" />
                <h2 className="text-base font-extrabold text-[#2D1B0E]">
                  Daftar Menu Dipesan
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D7C6] bg-[#FAF4EC] px-3 py-1 text-xs font-bold text-[#5C381E] tabular-nums">
                <Leaf className="w-3.5 h-3.5 text-[#16793E]" />
                <span>{totalItemsQty} Hidangan</span>
              </span>
            </div>

            {/* Ordered Items List */}
            <div className="space-y-3">
              {order.items.map((item, idx) => {
                const lineTotal = item.price * item.quantity;
                const imgBroken = failedImages[`${item.menuId}-${idx}`];
                return (
                  <div
                    key={`${item.menuId}-${idx}`}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 rounded-xl border border-[#EDE3D6] bg-[#FCF8F3] px-4 py-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E5D9CA] bg-[#F4ECE1] flex items-center justify-center">
                        {imgBroken ? (
                          <UtensilsCrossed className="w-5 h-5 text-[#8C7A68]" />
                        ) : (
                          <img
                            src={item.image}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({
                                ...prev,
                                [`${item.menuId}-${idx}`]: true,
                              }))
                            }
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#2D1B0E] truncate">
                          {item.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#7D6652] tabular-nums">
                          {formatRupiah(item.price)} / porsi
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 ml-auto shrink-0">
                      <span className="rounded-full border border-[#E2D4C3] bg-white px-3 py-1 text-xs font-semibold text-[#5C4938] tabular-nums">
                        Qty: {item.quantity}
                      </span>
                      <div className="min-w-[86px] text-right text-sm font-extrabold text-[#2D1B0E] tabular-nums">
                        {formatRupiah(lineTotal)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Catatan Khusus Pelanggan */}
            <div className="mt-6">
              <div className="flex items-center gap-2 text-xs font-bold text-[#2D1B0E] mb-2.5">
                <BookOpen className="w-3.5 h-3.5 text-[#5C381E]" />
                <span>Catatan Khusus Pelanggan</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-[#F0DFCA] bg-[#FDF5EA] px-4 py-3.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#784A0A] border border-[#EADACA]">
                  <BookOpen className="w-3.5 h-3.5" />
                </div>
                <p className="text-xs sm:text-sm italic text-[#5C4328]">
                  {order.note
                    ? `“${order.note}”`
                    : 'Tidak ada catatan khusus dari pelanggan.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Payment Card */}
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
              <div className="flex items-center justify-between text-[#7D6652]">
                <span>Pajak Resto (PB1 10%)</span>
                <span className="font-medium text-[#5C4938] tabular-nums">
                  Termasuk (Rp0)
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
              <div className="grid grid-cols-3 gap-2.5">
                {paymentOptions.map((option) => {
                  const active = selectedPayment === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isDone}
                      onClick={() => setSelectedPayment(option.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-[11px] font-bold transition cursor-pointer disabled:cursor-default ${
                        active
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

              <button
                type="button"
                onClick={() => onOpenOrderTicket(order)}
                className="w-full flex items-center justify-center gap-2 rounded-full border border-[#DFD2C3] bg-white py-3 text-xs font-bold text-[#3D2514] transition hover:bg-[#F7EBDD] cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#6B4226]" />
                <span>Cetak Pesanan</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenReceipt(order)}
                className="w-full flex items-center justify-center gap-2 rounded-full border border-[#DFD2C3] bg-[#FBF6F0] py-3 text-xs font-bold text-[#3D2514] transition hover:bg-[#F2E7DA] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Struk Transaksi Kasir</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
