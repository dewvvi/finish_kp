import React, { useEffect, useState } from 'react';
import {
  Check,
  Plus,
  Printer,
  Users,
  X,
} from 'lucide-react';
import type { Order, TableInfo } from '../types/pos';
import { formatOrderDateTimeWib, formatRupiah } from '../utils/format';
import { BrandLogoMark } from './BrandMark';

interface AddTableModalProps {
  isOpen: boolean;
  suggestedNumber: string;
  onClose: () => void;
  onAdd: (number: string, capacity: number, floor: 1 | 2) => Promise<void>;
}

export const AddTableModal: React.FC<AddTableModalProps> = ({
  isOpen,
  suggestedNumber,
  onClose,
  onAdd,
}) => {
  const [tableNumber, setTableNumber] = useState(suggestedNumber);
  const [capacity, setCapacity] = useState('4');
  const [floor, setFloor] = useState<1 | 2>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTableNumber(suggestedNumber);
      setFloor(1);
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
      await onAdd(tableNumber.trim(), Number(capacity) || 4, floor);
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
              Lokasi Lantai
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {([1, 2] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFloor(option)}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${floor === option
                    ? 'border-[#6B4226] bg-[#6B4226] text-white shadow-xs'
                    : 'border-[#DFD2C3] bg-[#FCF9F4] text-[#3D2514] hover:bg-[#F5EDE2]'
                    }`}
                >
                  Lantai {option}
                </button>
              ))}
            </div>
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
    payload: { number: string; capacity: number; floor: 1 | 2 }
  ) => Promise<void>;
}

export const EditTableModal: React.FC<EditTableModalProps> = ({
  table,
  onClose,
  onSave,
}) => {
  const [tableNumber, setTableNumber] = useState('');
  const [capacity, setCapacity] = useState('4');
  const [floor, setFloor] = useState<1 | 2>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (table) {
      setTableNumber(table.number);
      setCapacity(String(table.capacity || 4));
      setFloor(table.floor === 2 ? 2 : 1);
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
        floor,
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
              Lokasi Lantai
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {([1, 2] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFloor(option)}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${floor === option
                    ? 'border-[#6B4226] bg-[#6B4226] text-white shadow-xs'
                    : 'border-[#DFD2C3] bg-[#FCF9F4] text-[#3D2514] hover:bg-[#F5EDE2]'
                    }`}
                >
                  Lantai {option}
                </button>
              ))}
            </div>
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

interface ReceiptLineItem {
  key: string;
  name: string;
  price: number;
  quantity: number;
}

function aggregateReceiptItems(items: Order['items']): ReceiptLineItem[] {
  const map = new Map<string, ReceiptLineItem>();
  for (const item of items) {
    const baseKey = item.menuId || item.name.trim().toLowerCase();
    const key = `${baseKey}::${item.price}`;
    const existing = map.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      map.set(key, {
        key,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
      });
    }
  }
  return Array.from(map.values());
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ order, onClose }) => {
  if (!order) return null;
  const receiptItems = aggregateReceiptItems(order.items);
  const customerName = order.customerName?.trim();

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
            <div className="flex justify-between gap-3">
              <span className="text-[#7D6652]">No. Pesanan</span>
              <span className="font-bold font-code tabular-nums">
                {order.orderNumber || order.id}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D6652]">Meja</span>
              <span className="font-bold tabular-nums">Meja {order.tableNumber}</span>
            </div>
            {customerName && (
              <div className="flex justify-between gap-3">
                <span className="text-[#7D6652] shrink-0">Pemesan</span>
                <span className="font-bold text-right break-words">{customerName}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#7D6652]">Waktu</span>
              <span className="tabular-nums text-right">
                {formatOrderDateTimeWib(order.createdAtIso, order.createdAtLabel)}
              </span>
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
            {receiptItems.map((item) => (
              <div key={item.key} className="flex justify-between gap-2">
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

const PRINTED_ITEMS_STORAGE_KEY = 'ln_fortunate_printed_items_v2';

type PrintedSnapshotMap = Record<string, Record<string, number>>;

function getPrintedSnapshotMap(): PrintedSnapshotMap {
  try {
    const raw = localStorage.getItem(PRINTED_ITEMS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PrintedSnapshotMap) : {};
  } catch {
    return {};
  }
}

function buildItemPrintKey(menuId: string, name: string, note?: string): string {
  const normalizedNote = (note ?? '').trim().toLowerCase();
  return `${menuId || name}::${normalizedNote}`;
}

function aggregateOrderItems(order: Order) {
  const map = new Map<
    string,
    {
      key: string;
      menuId: string;
      name: string;
      quantity: number;
      note: string;
      batchNumber?: number;
    }
  >();

  for (const item of order.items) {
    const trimmedNote = (item.note ?? '').trim();
    const key = buildItemPrintKey(item.menuId, item.name, trimmedNote);
    const existing = map.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      map.set(key, {
        key,
        menuId: item.menuId,
        name: item.name,
        quantity: item.quantity,
        note: trimmedNote,
        batchNumber: item.batchNumber,
      });
    }
  }

  return Array.from(map.values());
}

function savePrintedItemsSnapshot(order: Order): void {
  try {
    const allSnapshots = getPrintedSnapshotMap();
    const aggregated = aggregateOrderItems(order);
    const orderSnapshot: Record<string, number> = {};
    for (const entry of aggregated) {
      orderSnapshot[entry.key] = entry.quantity;
    }
    allSnapshots[order.id] = orderSnapshot;
    localStorage.setItem(PRINTED_ITEMS_STORAGE_KEY, JSON.stringify(allSnapshots));
  } catch {
    // Abaikan jika localStorage penuh
  }
}

interface OrderTicketModalProps {
  orders: Order[];
  onClose: () => void;
  onMarkPrinted: (orderIds: string[]) => Promise<void>;
}

function splitItemNoteLines(rawNote: string): string[] {
  const trimmed = rawNote.trim();
  if (!trimmed) return [];
  if (trimmed.includes(' | ')) {
    return trimmed
      .split(' | ')
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [trimmed];
}

export const OrderTicketModal: React.FC<OrderTicketModalProps> = ({
  orders,
  onClose,
  onMarkPrinted,
}) => {
  const [isMarking, setIsMarking] = useState(false);
  const [printAllItems, setPrintAllItems] = useState(false);

  if (orders.length === 0) return null;

  const snapshotMap = getPrintedSnapshotMap();

  const ticketEntries = orders.map((order) => {
    const maxBatch = Math.max(
      1,
      order.batchCount ?? 1,
      ...order.items.map((i) => i.batchNumber ?? 1)
    );

    const hasBackendItemPrintFlags = order.items.some(
      (item) => typeof item.isPrinted === 'boolean'
    );

    if (hasBackendItemPrintFlags) {
      const unprintedItems = order.items
        .filter((item) => !item.isPrinted)
        .map((item, idx) => ({
          key: `${item.id || item.menuId}-${item.batchNumber ?? 1}-${idx}`,
          name: item.name,
          quantity: item.quantity,
          note: (item.note ?? '').trim(),
          batchNumber: item.batchNumber,
        }));

      const allItems = order.items.map((item, idx) => ({
        key: `${item.id || item.menuId}-${item.batchNumber ?? 1}-${idx}`,
        name: item.name,
        quantity: item.quantity,
        note: (item.note ?? '').trim(),
        batchNumber: item.batchNumber,
      }));

      const hasAlreadyPrintedItems = order.items.some((item) => Boolean(item.isPrinted));
      const hasUnprintedItems = unprintedItems.length > 0;

      // Jika ada item baru yang belum dicetak, ikuti mode printAllItems (bawaan: hanya item baru).
      // Jika semua item memang sudah pernah dicetak (cetak ulang), otomatis tampilkan seluruh item agar tidak kosong.
      const itemsToPrint =
        printAllItems || !hasUnprintedItems ? allItems : unprintedItems;
      const isAdditionalBatch =
        !printAllItems && hasAlreadyPrintedItems && hasUnprintedItems;

      return {
        order,
        maxBatch,
        itemsToPrint,
        hasAlreadyPrintedItems,
        hasUnprintedItems,
        isAdditionalBatch,
      };
    }

    // Fallback jika backend belum menyediakan flag isPrinted per item
    const aggregatedItems = aggregateOrderItems(order);
    const printedForOrder = snapshotMap[order.id] ?? {};
    const hasAlreadyPrintedItems = Object.keys(printedForOrder).length > 0;

    const deltaItems = aggregatedItems
      .map((entry) => {
        const alreadyPrintedQty = printedForOrder[entry.key] ?? 0;
        const remainingQty = entry.quantity - alreadyPrintedQty;
        return remainingQty > 0 ? { ...entry, quantity: remainingQty } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const hasUnprintedItems = deltaItems.length > 0;
    const itemsToPrint =
      printAllItems || !hasUnprintedItems ? aggregatedItems : deltaItems;
    const isAdditionalBatch =
      !printAllItems && hasAlreadyPrintedItems && hasUnprintedItems;

    return {
      order,
      maxBatch,
      itemsToPrint,
      hasAlreadyPrintedItems,
      hasUnprintedItems,
      isAdditionalBatch,
    };
  });

  // Tampilkan bar toggle jika ada pesanan yang memiliki gabungan item lama & item tambahan baru
  const anyCanToggleNewVsAll = ticketEntries.some(
    (t) => t.hasAlreadyPrintedItems && t.hasUnprintedItems
  );

  const totalPrintableDishes = ticketEntries.reduce(
    (sum, t) => sum + t.itemsToPrint.reduce((s, i) => s + i.quantity, 0),
    0
  );

  const handlePrint = async () => {
    if (totalPrintableDishes === 0) return;
    setIsMarking(true);
    try {
      ticketEntries.forEach(({ order }) => {
        savePrintedItemsSnapshot(order);
      });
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
        <div className="flex items-center justify-between mb-3 no-print">
          <h2 className="text-sm font-extrabold text-[#2D1B0E]">
            {orders.length > 1
              ? `Pratinjau Slip Dapur (${orders.length} Meja)`
              : 'Pratinjau Slip Dapur'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] cursor-pointer"
            aria-label="Tutup cetak pesanan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toggle cetak ulang seluruh item atau hanya item tambahan baru */}
        {anyCanToggleNewVsAll && (
          <div className="mb-3 flex items-center justify-between rounded-xl border border-[#E8DAC8] bg-[#FAF5EE] px-3 py-2 text-[11px] no-print">
            <span className="font-semibold text-[#5C381E]">
              {printAllItems
                ? 'Menampilkan seluruh pesanan (termasuk yang sudah dicetak)'
                : 'Item yang sudah dicetak ke dapur tidak dicetak ulang'}
            </span>
            <button
              type="button"
              onClick={() => setPrintAllItems((prev) => !prev)}
              className="font-bold text-[#6B4226] underline hover:text-[#2D1B0E] cursor-pointer ml-2 shrink-0"
            >
              {printAllItems ? 'Hanya Item Baru' : 'Cetak Semua'}
            </button>
          </div>
        )}

        {/* Printable Kitchen Order Tickets */}
        <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-1 print:max-h-none print:overflow-visible">
          {ticketEntries.map(({ order, maxBatch, itemsToPrint, isAdditionalBatch }) => {
            const totalQty = itemsToPrint.reduce((sum, i) => sum + i.quantity, 0);
            const customerName = order.customerName?.trim();

            return (
              <div
                key={order.id}
                className="rounded-2xl border border-dashed border-[#D6C7B6] bg-[#FFFDF9] p-5 text-[#2D1B0E] break-inside-avoid"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold tracking-[0.12em] text-[#7D6652] uppercase">
                      Fortunate Coffee • Dapur
                    </div>
                    <div className="text-lg font-extrabold text-[#2D1B0E]">
                      Meja {order.tableNumber}
                    </div>
                    {customerName && (
                      <div className="mt-0.5 text-xs font-bold text-[#5C381E] break-words">
                        Pemesan: {customerName}
                      </div>
                    )}
                    {isAdditionalBatch && (
                      <span className="mt-1 inline-block rounded-md bg-[#FBE0AD] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#5C3A05]">
                        + Pesanan Tambahan (Batch #{maxBatch})
                      </span>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-bold tracking-[0.12em] text-[#7D6652] uppercase">
                      No. Pesanan
                    </div>
                    <div className="text-lg font-extrabold font-code text-[#2D1B0E] tabular-nums">
                      {order.orderNumber || order.id}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7D6652] tabular-nums whitespace-nowrap">
                      {formatOrderDateTimeWib(order.createdAtIso, order.createdAtLabel)}
                    </div>
                  </div>
                </div>

                <div className="my-3 border-t border-dashed border-[#D6C7B6]" />

                <div className="space-y-2.5">
                  {itemsToPrint.map((item) => (
                    <div
                      key={item.key}
                      className="border-b border-dashed border-[#EFE5D8] pb-2 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-start justify-between gap-2.5 text-xs">
                        {/* Kotak Checklist Manual untuk Bagian Dapur */}
                        <span
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 rounded-[3px] border-2 border-[#2D1B0E] bg-white print:border-black"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-[#2D1B0E]">
                            {item.name}
                            {(item.batchNumber ?? 1) > 1 && (
                              <span className="ml-1.5 text-[10px] font-semibold text-[#8C6239]">
                                [Batch #{item.batchNumber}]
                              </span>
                            )}
                          </div>
                          {item.note.length > 0 && (() => {
                            const noteLines = splitItemNoteLines(item.note);
                            if (noteLines.length === 0) return null;

                            return (
                              <div className="mt-1 rounded-lg bg-[#FDF3E3] border border-[#EED9B7] px-2.5 py-1.5 text-[11px] font-semibold text-[#5C381E]">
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
                        <span className="shrink-0 rounded-full bg-[#F5EDE2] px-2 py-0.5 font-extrabold text-[#2D1B0E] tabular-nums">
                          x{item.quantity}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 pt-2.5 border-t border-dashed border-[#D6C7B6] flex items-center justify-between text-[11px] text-[#7D6652]">
                  <span>Total Item Dicetak</span>
                  <span className="font-extrabold text-[#2D1B0E] tabular-nums">
                    {totalQty} Hidangan
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={isMarking || totalPrintableDishes === 0}
          onClick={handlePrint}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] py-3 text-xs font-bold text-white hover:bg-[#56331B] disabled:opacity-50 cursor-pointer no-print"
        >
          <Printer className="w-4 h-4" />
          <span>{isMarking ? 'Menyiapkan Cetak...' : 'Cetak Sekarang'}</span>
        </button>
      </div>
    </div>
  );
};