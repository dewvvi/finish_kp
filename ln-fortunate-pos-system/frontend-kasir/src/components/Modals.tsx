import React, { useEffect, useState } from 'react';
import {
  Check,
  Plus,
  Printer,
  Users,
  X,
} from 'lucide-react';
import type { Order, TableInfo } from '../types/pos';
import { formatRupiah } from '../utils/format';
import { BrandLogoMark } from './BrandMark';

interface AddTableModalProps {
  isOpen: boolean;
  suggestedNumber: string;
  onClose: () => void;
  onAdd: (number: string, capacity: number) => Promise<void>;
}

export const AddTableModal: React.FC<AddTableModalProps> = ({
  isOpen,
  suggestedNumber,
  onClose,
  onAdd,
}) => {
  const [tableNumber, setTableNumber] = useState(suggestedNumber);
  const [capacity, setCapacity] = useState('4');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTableNumber(suggestedNumber);
      setCapacity('4');
      setErrorMsg(null);
    }
  }, [isOpen, suggestedNumber]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim()) {
      setErrorMsg('Nomor meja wajib diisi.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onAdd(tableNumber.trim(), Number(capacity) || 4);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambahkan meja.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#E6DACB] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#2D1B0E]">Tambah Meja Baru</h2>
            <p className="mt-0.5 text-xs text-[#7D6652]">
              Meja baru otomatis mendapatkan QR Code unik untuk pemesanan pelanggan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Nomor Meja
            </label>
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="Contoh: 18"
              className="w-full rounded-xl border border-[#DFD2C3] px-3.5 py-2.5 text-sm font-bold text-[#2D1B0E] tabular-nums focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Kapasitas Kursi (Orang)
            </label>
            <div className="flex items-center rounded-xl border border-[#DFD2C3] px-3.5 py-2.5">
              <Users className="w-4 h-4 text-[#7D6652] mr-2" />
              <input
                type="number"
                min={1}
                max={20}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full text-sm font-bold text-[#2D1B0E] tabular-nums focus:outline-none"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] py-3 text-sm font-bold text-white transition hover:bg-[#56331B] disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan & Buat QR Meja'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

interface EditTableModalProps {
  table: TableInfo | null;
  onClose: () => void;
  onSave: (
    currentNumber: string,
    payload: { number: string; capacity: number }
  ) => Promise<void>;
}

export const EditTableModal: React.FC<EditTableModalProps> = ({
  table,
  onClose,
  onSave,
}) => {
  const [tableNumber, setTableNumber] = useState('');
  const [capacity, setCapacity] = useState('4');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (table) {
      setTableNumber(table.number);
      setCapacity(String(table.capacity || 4));
      setErrorMsg(null);
    }
  }, [table]);

  if (!table) return null;

  const isOccupied = table.status === 'Sedang digunakan';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim()) {
      setErrorMsg('Nomor meja wajib diisi.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave(table.number, {
        number: tableNumber.trim(),
        capacity: Number(capacity) || 4,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui meja.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#E6DACB] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#2D1B0E]">
              Edit Meja {table.number}
            </h2>
            <p className="mt-0.5 text-xs text-[#7D6652]">
              Ubah nomor meja atau kapasitas kursi pelanggan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Nomor Meja
            </label>
            <input
              type="text"
              value={tableNumber}
              disabled={isOccupied}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="Contoh: 18"
              className="w-full rounded-xl border border-[#DFD2C3] px-3.5 py-2.5 text-sm font-bold text-[#2D1B0E] tabular-nums focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20 disabled:bg-[#F5EFE6] disabled:text-[#8C7362]"
            />
            {isOccupied && (
              <p className="mt-1 text-[11px] text-[#9A6B26]">
                Nomor meja tidak dapat diubah saat meja sedang memiliki pesanan aktif.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Kapasitas Kursi (Orang)
            </label>
            <div className="flex items-center rounded-xl border border-[#DFD2C3] px-3.5 py-2.5">
              <Users className="w-4 h-4 text-[#7D6652] mr-2" />
              <input
                type="number"
                min={1}
                max={20}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full text-sm font-bold text-[#2D1B0E] tabular-nums focus:outline-none"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] py-3 text-sm font-bold text-white transition hover:bg-[#56331B] disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

interface ReceiptModalProps {
  order: Order | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ order, onClose }) => {
  if (!order) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-[#E6DACB] bg-white p-6 shadow-2xl print-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4 no-print">
          <span className="text-sm font-extrabold text-[#2D1B0E]">Struk Transaksi Kasir</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] cursor-pointer"
            aria-label="Tutup struk"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Receipt Paper */}
        <div className="rounded-2xl border border-dashed border-[#D6C7B6] bg-[#FFFDF9] p-5 text-[#2D1B0E]">
          <div className="flex flex-col items-center text-center">
            <BrandLogoMark className="w-10 h-10" />
            <div className="mt-1 text-base font-extrabold">Fortunate Coffee</div>
            <div className="text-[10px] tracking-[0.14em] text-[#7D6652] uppercase">
              LOVING NATURE
            </div>
          </div>

          <div className="my-3 border-t border-dashed border-[#D6C7B6]" />

          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#7D6652]">No. Order</span>
              <span className="font-bold font-code">{order.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D6652]">Meja</span>
              <span className="font-bold tabular-nums">Meja {order.tableNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D6652]">Waktu</span>
              <span className="tabular-nums">{order.createdAtLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D6652]">Status</span>
              <span className="font-bold">{order.status}</span>
            </div>
            {order.paymentMethod && (
              <div className="flex justify-between">
                <span className="text-[#7D6652]">Pembayaran</span>
                <span className="font-bold">{order.paymentMethod}</span>
              </div>
            )}
          </div>

          <div className="my-3 border-t border-dashed border-[#D6C7B6]" />

          <div className="space-y-2 text-xs">
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between gap-2">
                <div>
                  <div className="font-semibold">{item.name}</div>
                  <div className="text-[11px] text-[#7D6652] tabular-nums">
                    {item.quantity} x {formatRupiah(item.price)}
                  </div>
                </div>
                <div className="font-bold tabular-nums">
                  {formatRupiah(item.price * item.quantity)}
                </div>
              </div>
            ))}
          </div>

          <div className="my-3 border-t border-dashed border-[#D6C7B6]" />

          <div className="flex justify-between text-sm font-extrabold">
            <span>Total</span>
            <span className="tabular-nums">{formatRupiah(order.totalAmount)}</span>
          </div>

          <div className="mt-4 text-center text-[11px] text-[#7D6652]">
            Terima kasih telah menikmati hidangan Loving Nature.
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] py-3 text-xs font-bold text-white hover:bg-[#56331B] cursor-pointer no-print"
        >
          <Printer className="w-4 h-4" />
          <span>Cetak Sekarang</span>
        </button>
      </div>
    </div>
  );
};

interface OrderTicketModalProps {
  orders: Order[];
  onClose: () => void;
  onMarkPrinted: (orderIds: string[]) => Promise<void>;
}

export const OrderTicketModal: React.FC<OrderTicketModalProps> = ({
  orders,
  onClose,
  onMarkPrinted,
}) => {
  const [isMarking, setIsMarking] = useState(false);

  if (orders.length === 0) return null;

  const handlePrint = async () => {
    setIsMarking(true);
    try {
      await onMarkPrinted(orders.map((o) => o.id));
    } finally {
      setIsMarking(false);
    }
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#E6DACB] bg-white p-6 shadow-2xl my-auto print-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4 no-print">
          <div>
            <h2 className="text-sm font-extrabold text-[#2D1B0E]">
              {orders.length > 1
                ? `Cetak Pesanan (${orders.length} Meja)`
                : `Cetak Pesanan — Meja ${orders[0].tableNumber}`}
            </h2>
            <p className="text-[11px] text-[#7D6652]">
              Slip pesanan dapur / barista (tanpa nominal harga)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] cursor-pointer"
            aria-label="Tutup cetak pesanan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Kitchen Order Tickets (No Prices) */}
        <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-1 print:max-h-none print:overflow-visible">
          {orders.map((order) => {
            const totalQty = order.items.reduce((sum, i) => sum + i.quantity, 0);
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-dashed border-[#D6C7B6] bg-[#FFFDF9] p-5 text-[#2D1B0E] break-inside-avoid"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold tracking-[0.12em] text-[#7D6652] uppercase">
                      Fortunate Coffee • Dapur
                    </div>
                    <div className="text-lg font-extrabold text-[#2D1B0E]">
                      Meja {order.tableNumber}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold font-code text-[#2D1B0E]">{order.id}</div>
                    <div className="text-[11px] text-[#7D6652] tabular-nums">
                      {order.createdAtLabel}
                    </div>
                  </div>
                </div>

                <div className="my-3 border-t border-dashed border-[#D6C7B6]" />

                <div className="space-y-2">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.menuId}-${idx}`}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="font-bold text-[#2D1B0E]">{item.name}</span>
                      <span className="rounded-full bg-[#FAF2E6] border border-[#E6DACB] px-2.5 py-0.5 font-extrabold text-[#5C381E] tabular-nums shrink-0">
                        x{item.quantity}
                      </span>
                    </div>
                  ))}
                </div>

                {order.note && (
                  <div className="mt-3 rounded-xl border border-[#F0DFCA] bg-[#FDF5EA] px-3 py-2 text-[11px] italic text-[#5C4328]">
                    Catatan: “{order.note}”
                  </div>
                )}

                <div className="mt-3 pt-2.5 border-t border-dashed border-[#D6C7B6] flex items-center justify-between text-[11px] text-[#7D6652]">
                  <span>Total Item</span>
                  <strong className="font-bold text-[#2D1B0E] tabular-nums">
                    {totalQty} Hidangan
                  </strong>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={isMarking}
          onClick={handlePrint}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] py-3 text-xs font-bold text-white hover:bg-[#56331B] disabled:opacity-60 cursor-pointer no-print"
        >
          <Printer className="w-4 h-4" />
          <span>{isMarking ? 'Menyiapkan Cetak...' : 'Cetak Sekarang'}</span>
        </button>
      </div>
    </div>
  );
};