import React, { useEffect, useState } from 'react';
import { CartItem, OrderReceipt } from '../types';
import { formatRupiah } from '../data/menuData';
import { TableBadge, TableIcon } from './TableBadge';
import { LeafBranchBottom } from './BotanicalDecorations';
import {
  ArrowLeft,
  Trash2,
  Plus,
  Minus,
  FileText,
  ArrowRight,
  UtensilsCrossed,
  X,
  ReceiptText,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

function normalizeLocalPhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }
  return digits.slice(0, 13);
}

interface CartScreenProps {
  tableNumber: string;
  cart: CartItem[];
  existingReceipt: OrderReceipt | null;
  onBack: () => void;
  onUpdateQuantity: (itemId: string, change: number) => void;
  onRemoveItem: (itemId: string) => void;
  onConfirmOrder: (customerData: {
    customerName: string;
    customerPhone: string;
  }) => void;
  onNavigateToCatalog: () => void;
  onViewReceipt: () => void;
}

export const CartScreen: React.FC<CartScreenProps> = ({
  tableNumber,
  cart,
  existingReceipt,
  onBack,
  onUpdateQuantity,
  onRemoveItem,
  onConfirmOrder,
  onNavigateToCatalog,
  onViewReceipt,
}) => {
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [showPreviousOrder, setShowPreviousOrder] = useState(false);
  const lockedCustomerName = existingReceipt?.customerName?.trim() ?? '';
  const lockedCustomerPhone = existingReceipt?.customerPhone?.trim() ?? '';
  const hasLockedName = lockedCustomerName.length > 0;
  const hasLockedPhone = lockedCustomerPhone.length > 0;

  const [customerName, setCustomerName] = useState(lockedCustomerName);
  const [customerPhoneDigits, setCustomerPhoneDigits] = useState(
    normalizeLocalPhoneDigits(lockedCustomerPhone)
  );

  useEffect(() => {
    if (lockedCustomerName) {
      setCustomerName(lockedCustomerName);
    }
    if (lockedCustomerPhone) {
      setCustomerPhoneDigits(normalizeLocalPhoneDigits(lockedCustomerPhone));
    }
  }, [existingReceipt?.orderNumber, lockedCustomerName, lockedCustomerPhone]);

  const effectiveCustomerName = (hasLockedName ? lockedCustomerName : customerName).trim();
  const isNameValid =
    hasLockedName || (effectiveCustomerName.length > 0 && effectiveCustomerName.length <= 100);
  const isPhoneValid =
    hasLockedPhone || /^[1-9]\d{8,12}$/.test(customerPhoneDigits);
  const canConfirmOrder = isNameValid && isPhoneValid;

  const totalPrice = cart.reduce(
    (sum, item) => sum + item.item.price * item.quantity,
    0
  );

  const previousItemsCount = existingReceipt
    ? existingReceipt.items.reduce((sum, item) => sum + item.quantity, 0)
    : 0;

  const newItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleConfirmYes = () => {
    if (!canConfirmOrder) return;
    setIsConfirmModalOpen(false);
    onConfirmOrder({
      customerName: effectiveCustomerName,
      customerPhone: hasLockedPhone
        ? lockedCustomerPhone
        : `+62${customerPhoneDigits}`,
    });
  };

  return (
    <div className="relative min-h-screen bg-[#FAF7F2] text-[#3D271D] flex flex-col justify-between overflow-x-hidden pt-3">
      {/* Scrollable Container */}
      <div className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col">
        {/* Top App Bar */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-[#EFE5D6]/80">
          <button
            type="button"
            onClick={onBack}
            className="p-1 -ml-1 text-[#3D271D] hover:opacity-75 transition-opacity cursor-pointer"
            aria-label="Kembali"
          >
            <ArrowLeft className="w-6 h-6 stroke-[2.2]" />
          </button>
          <h1 className="font-serif-brand font-bold text-lg text-[#3D271D] flex-1 text-center pr-5">
            Ringkasan Pesanan
          </h1>
        </div>

        {/* Table Number Banner (Static) */}
        <div className="px-5 pt-4 pb-2">
          <TableBadge
            tableNumber={tableNumber}
            size="md"
          />
        </div>

        {/* Previous Confirmed Order Banner (Separated from new additional order) */}
        {existingReceipt && (
          <div className="px-5 pt-2">
            <div className="rounded-2xl bg-[#F3ECE0]/85 border border-[#E5D8C5] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#486B42] shrink-0" />
                    <span className="text-[11px] font-bold text-[#486B42] uppercase tracking-wide">
                      Pesanan Sebelumnya
                    </span>
                  </div>
                  <p className="text-xs text-[#5C4A3E] mt-0.5">
                    {previousItemsCount} Menu •{' '}
                    <span className="font-bold text-[#3D271D]">
                      {formatRupiah(existingReceipt.total)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onViewReceipt}
                    className="px-2.5 py-1.5 rounded-full bg-white border border-[#DFD2C0] text-[11px] font-semibold text-[#3D271D] hover:bg-[#FAF7F2] flex items-center gap-1 shadow-2xs cursor-pointer"
                  >
                    <ReceiptText className="w-3.5 h-3.5 text-[#486B42]" />
                    <span>Lihat Nota</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPreviousOrder((prev) => !prev)}
                    className="p-1.5 rounded-full bg-white/70 border border-[#DFD2C0] text-[#5C4A3E] hover:text-[#3D271D] cursor-pointer"
                    aria-label={
                      showPreviousOrder
                        ? 'Sembunyikan pesanan sebelumnya'
                        : 'Lihat rincian pesanan sebelumnya'
                    }
                  >
                    {showPreviousOrder ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {showPreviousOrder && (
                <div className="mt-2.5 pt-2.5 border-t border-[#E4D7C4] space-y-1.5">
                  {existingReceipt.items.map((prevItem, idx) => (
                    <div
                      key={`${prevItem.item.id}-${idx}`}
                      className="flex items-start justify-between gap-2 text-[11px] text-[#6B5749]"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-[#3D271D]">
                          {prevItem.quantity}x {prevItem.item.name}
                        </span>
                        {prevItem.note && (
                          <p className="text-[10px] italic text-[#867568] truncate">
                            Catatan: {prevItem.note}
                          </p>
                        )}
                      </div>
                      <span className="font-semibold text-[#3D271D] shrink-0 tabular-nums">
                        {formatRupiah(prevItem.item.price * prevItem.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Section Header when ordering additional items */}
        {existingReceipt && cart.length > 0 && (
          <div className="px-5 pt-4 pb-0.5 flex items-center justify-between">
            <h2 className="font-serif-brand font-bold text-sm text-[#3D271D]">
              Pesanan Tambahan (Baru)
            </h2>
            <span className="text-[11px] font-semibold text-[#7A695B]">
              {newItemsCount} Menu
            </span>
          </div>
        )}

        {/* Cart Items List */}
        <div className="flex-1 px-5 py-3 space-y-5">
          {cart.length === 0 ? (
            <div className="text-center py-14 px-4 bg-white/70 rounded-3xl border border-dashed border-[#DFD3C1] my-4">
              <UtensilsCrossed className="w-10 h-10 mx-auto text-[#8B796D] stroke-1" />
              <h3 className="font-serif-brand font-bold text-base text-[#3D271D] mt-3">
                {existingReceipt
                  ? 'Belum ada pesanan tambahan'
                  : 'Keranjang masih kosong'}
              </h3>
              <p className="text-xs text-[#7A695B] mt-1 max-w-xs mx-auto">
                {existingReceipt
                  ? 'Pilih menu lain dari katalog untuk menambahkan pesanan baru ke nota Anda.'
                  : 'Anda belum memilih menu makanan atau minuman lezat dari LN Fortunate Coffee.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onNavigateToCatalog}
                  className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#3D271D] text-white hover:bg-[#2C1911] shadow-xs cursor-pointer"
                >
                  {existingReceipt ? 'Pilih Menu Tambahan' : 'Lihat Katalog Menu'}
                </button>
                {existingReceipt && (
                  <button
                    type="button"
                    onClick={onViewReceipt}
                    className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#F3ECE0] text-[#3D271D] border border-[#E4D7C4] hover:bg-[#EAE0D0] flex items-center gap-1.5 cursor-pointer"
                  >
                    <ReceiptText className="w-3.5 h-3.5" />
                    <span>Lihat Nota Final</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            cart.map((cartItem) => {
              const itemTotal = cartItem.item.price * cartItem.quantity;

              return (
                <div
                  key={cartItem.item.id}
                  className="pb-3 border-b border-[#EFE5D6]/80 last:border-b-0"
                >
                  {/* Top Row: Thumbnail + Info & Subtotal */}
                  <div className="flex items-start gap-3.5">
                    {/* Thumbnail */}
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F2ECE1] shrink-0 border border-[#EBE0D2]">
                      <img
                        src={cartItem.item.image}
                        alt={cartItem.item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Middle Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <h4 className="font-semibold text-sm text-[#3D271D] truncate">
                          {cartItem.item.name}
                        </h4>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(cartItem.item.id)}
                          className="text-[#968476] hover:text-red-700 p-0.5 transition-colors cursor-pointer"
                          title="Hapus menu"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-xs text-[#756457] mt-0.5">
                        {formatRupiah(cartItem.item.price)}
                      </p>

                      {/* Stepper + Row Subtotal */}
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center gap-3 px-2.5 py-1 rounded-full bg-[#F3ECE0] border border-[#E7DDCF] text-xs font-semibold text-[#3D271D]">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(cartItem.item.id, -1)}
                            className="hover:opacity-70 transition-opacity p-0.5 cursor-pointer"
                          >
                            <Minus className="w-3 h-3 stroke-[2.5]" />
                          </button>
                          <span className="w-3 text-center tabular-nums">{cartItem.quantity}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(cartItem.item.id, 1)}
                            className="hover:opacity-70 transition-opacity p-0.5 cursor-pointer"
                          >
                            <Plus className="w-3 h-3 stroke-[2.5]" />
                          </button>
                        </div>

                        <span className="font-bold text-sm text-[#3D271D] tabular-nums">
                          {formatRupiah(itemTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Note pill if provided */}
                  {cartItem.note && (
                    <div className="mt-2.5 py-2 px-3.5 rounded-xl bg-[#F6EFE6] border border-[#ECE0D0] flex items-center gap-2 text-xs text-[#5D4A3D]">
                      <FileText className="w-3.5 h-3.5 text-[#887567] shrink-0" />
                      <span className="truncate">Catatan: {cartItem.note}</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Total Price Row */}
        {cart.length > 0 && (
          <div className="px-6 py-4 border-t border-[#EDE1D1] bg-[#FAF7F2] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-base text-[#3D271D]">
                {existingReceipt ? 'Total Pesanan Baru' : 'Total'}
              </span>
              <span className="font-serif-brand font-bold text-lg text-[#3D271D] tabular-nums">
                {formatRupiah(totalPrice)}
              </span>
            </div>
            {existingReceipt && (
              <div className="flex items-center justify-between text-xs text-[#6F5C4F]">
                <span>Total</span>
                <span className="font-semibold text-[#486B42] tabular-nums">
                  {formatRupiah(existingReceipt.total + totalPrice)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Decorative foliage bottom */}
      <div className="relative w-full max-w-md mx-auto">
        <LeafBranchBottom className="absolute -bottom-6 right-2 pointer-events-none opacity-40 z-0" flip />
      </div>

      {/* Sticky Bottom Action Button */}
      {cart.length > 0 && (
        <div className="relative z-10 w-full max-w-md mx-auto px-6 pb-8 pt-2">
          <button
            type="button"
            onClick={() => setIsConfirmModalOpen(true)}
            className="w-full py-4 px-6 rounded-full bg-[#3D271D] hover:bg-[#2C1911] active:scale-[0.98] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#3D271D]/20 transition-all cursor-pointer"
          >
            <span>{existingReceipt ? 'Buat Pesanan Tambahan' : 'Buat Pesanan'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Confirmation Popup Modal */}
      {isConfirmModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-order-title"
        >
          <div className="bg-[#FAF7F2] rounded-3xl w-full max-w-sm max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-[#EBE1D2] animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="confirm-order-title"
                  className="font-serif-brand font-bold text-lg text-[#3D271D] leading-snug"
                >
                  {existingReceipt ? 'Konfirmasi Pesanan Tambahan' : 'Konfirmasi Pesanan'}
                </h2>
                <p className="text-xs text-[#6F5C4F] mt-1">
                  {existingReceipt
                    ? 'Apakah Anda yakin ingin membuat pesanan tambahan ini?'
                    : 'Apakah Anda yakin ingin membuat pesanan ini?'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="p-1.5 rounded-full text-[#7B6A5E] hover:text-[#3D271D] hover:bg-[#EFE8DC] transition-colors cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Table Info */}
            <div className="mt-4 py-2.5 px-3.5 rounded-xl bg-[#F3ECE0] border border-[#E7DDCF] flex items-center justify-center gap-2 text-[#3D271D]">
              <TableIcon className="w-4 h-4 text-[#3D271D]" />
              <span className="font-serif-brand font-bold text-sm">
                Meja {tableNumber}
              </span>
            </div>

            {/* Customer Identity (Required on first order, locked on additional order) */}
            <div className="mt-3.5 space-y-2.5">
              <div>
                <label
                  htmlFor="qr-customer-name"
                  className="block text-[11px] font-bold text-[#3D271D] mb-1"
                >
                  Nama Pelanggan {!hasLockedName && <span className="text-[#B44C32]">*</span>}
                </label>
                <input
                  id="qr-customer-name"
                  type="text"
                  maxLength={100}
                  value={hasLockedName ? lockedCustomerName : customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  disabled={hasLockedName}
                  placeholder="Masukkan nama Anda"
                  className={`w-full rounded-xl border px-3 py-2 text-xs text-[#3D271D] placeholder:text-[#9A887A] focus:outline-none ${hasLockedName
                    ? 'bg-[#F3ECE0] border-[#E7DDCF] text-[#5C4938] cursor-not-allowed'
                    : 'bg-white border-[#E0D4C3] focus:border-[#3D271D]'
                    }`}
                />
              </div>

              <div>
                <label
                  htmlFor="qr-customer-phone"
                  className="block text-[11px] font-bold text-[#3D271D] mb-1"
                >
                  Nomor Telepon {!hasLockedPhone && <span className="text-[#B44C32]">*</span>}
                </label>
                <div
                  className={`flex items-center rounded-xl border overflow-hidden ${hasLockedPhone
                    ? 'bg-[#F3ECE0] border-[#E7DDCF]'
                    : 'bg-white border-[#E0D4C3] focus-within:border-[#3D271D]'
                    }`}
                >
                  <span className="px-3 py-2 text-xs font-bold text-[#3D271D] bg-[#F3ECE0] border-r border-[#E0D4C3] select-none shrink-0">
                    +62
                  </span>
                  <input
                    id="qr-customer-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    value={
                      hasLockedPhone
                        ? normalizeLocalPhoneDigits(lockedCustomerPhone)
                        : customerPhoneDigits
                    }
                    onChange={(e) =>
                      setCustomerPhoneDigits(normalizeLocalPhoneDigits(e.target.value))
                    }
                    disabled={hasLockedPhone}
                    placeholder="81234567890"
                    className={`w-full px-3 py-2 text-xs text-[#3D271D] placeholder:text-[#9A887A] bg-transparent focus:outline-none tabular-nums ${hasLockedPhone ? 'text-[#5C4938] cursor-not-allowed' : ''
                      }`}
                  />
                </div>
                {!hasLockedPhone && customerPhoneDigits.length > 0 && !isPhoneValid && (
                  <p className="mt-1 text-[10px] text-[#B44C32]">
                    Masukkan 9–13 digit nomor setelah +62 (contoh: 81234567890).
                  </p>
                )}
              </div>

              {(hasLockedName || hasLockedPhone) && (
                <p className="text-[10px] text-[#6F5C4F]">
                  Otomatis menggunakan data dari pesanan pertama pada sesi meja ini.
                </p>
              )}
            </div>

            {/* Section Label when confirming additional order separately */}
            {existingReceipt && (
              <div className="mt-3.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#486B42]">
                <span>Pesanan Baru (Tambahan)</span>
                <span>{newItemsCount} Menu</span>
              </div>
            )}

            {/* Ordered Items Summary (ONLY new cart items, separated from old confirmed items) */}
            <div className="mt-2 max-h-52 overflow-y-auto divide-y divide-[#EFE5D6] pr-1">
              {cart.map((cartItem) => {
                const itemTotal = cartItem.item.price * cartItem.quantity;
                return (
                  <div key={cartItem.item.id} className="py-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[#3D271D] truncate">
                          {cartItem.item.name}{' '}
                          <span className="font-normal text-[#7B695B]">
                            x{cartItem.quantity}
                          </span>
                        </p>
                        {cartItem.note && (
                          <p className="text-[11px] text-[#7B695B] mt-0.5 italic truncate">
                            Catatan: {cartItem.note}
                          </p>
                        )}
                      </div>
                      <span className="font-semibold text-[#3D271D] shrink-0 tabular-nums">
                        {formatRupiah(itemTotal)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Total Row */}
            <div className="mt-3 pt-3 border-t border-[#E6D9C7] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#3D271D]">
                  {existingReceipt ? 'Total Pesanan Baru' : 'Total'}
                </span>
                <span className="font-serif-brand font-bold text-base text-[#3D271D] tabular-nums">
                  {formatRupiah(totalPrice)}
                </span>
              </div>

              {existingReceipt && (
                <div className="pt-2 mt-1 border-t border-dashed border-[#D9CABB] space-y-1 text-xs">
                  <div className="flex items-center justify-between text-[#6F5C4F]">
                    <span>Pesanan Sebelumnya</span>
                    <span className="tabular-nums">
                      {formatRupiah(existingReceipt.total)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-bold text-[#486B42]">
                    <span>Total</span>
                    <span className="tabular-nums">
                      {formatRupiah(existingReceipt.total + totalPrice)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons: Tidak & Ya */}
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="flex-1 py-3 px-4 rounded-full text-xs font-semibold text-[#3D271D] bg-[#EFE6D8] hover:bg-[#E5D9C7] border border-[#E4D7C4] transition-colors cursor-pointer"
              >
                Tidak
              </button>
              <button
                type="button"
                onClick={handleConfirmYes}
                disabled={!canConfirmOrder}
                className="flex-1 py-3 px-4 rounded-full text-xs font-semibold text-white bg-[#3D271D] hover:bg-[#2C1911] shadow-md shadow-[#3D271D]/15 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-[#3D271D]"
              >
                Ya
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
