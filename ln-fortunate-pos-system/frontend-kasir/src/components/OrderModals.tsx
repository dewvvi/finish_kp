import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { CategoryItem, MenuItem, Order, TableInfo } from '../types/pos';
import { resolveMediaUrl } from '../services/api';
import { formatRupiah } from '../utils/format';

interface DraftOrderItem {
  menu: MenuItem;
  quantity: number;
  note: string;
}

// ============================================================================
// 1. MODAL INPUT PESANAN BARU PER NOMOR MEJA (OLEH KASIR)
// ============================================================================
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

interface CreateCashierOrderModalProps {
  isOpen: boolean;
  tables: TableInfo[];
  orders?: Order[];
  menu: MenuItem[];
  categories: CategoryItem[];
  onClose: () => void;
  onSubmit: (payload: {
    tableNumber: string;
    customerName: string;
    customerPhone: string;
    note?: string;
    items: Array<{ menuId: string; quantity: number; note?: string }>;
  }) => Promise<void>;
}

export const CreateCashierOrderModal: React.FC<CreateCashierOrderModalProps> = ({
  isOpen,
  tables,
  orders = [],
  menu,
  categories,
  onClose,
  onSubmit,
}) => {
  const activeTables = useMemo(
    () => tables.filter((t) => t.isActive !== false),
    [tables]
  );
  const activeMenu = useMemo(
    () => menu.filter((m) => m.isActive),
    [menu]
  );

  const [selectedTable, setSelectedTable] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhoneDigits, setCustomerPhoneDigits] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [draftItems, setDraftItems] = useState<DraftOrderItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen) {
      const firstAvailable =
        activeTables.find((t) => t.status === 'Tersedia')?.number ||
        activeTables[0]?.number ||
        '';
      setSelectedTable(firstAvailable);
      setCustomerName('');
      setCustomerPhoneDigits('');
      setOrderNote('');
      setSearchQuery('');
      setSelectedCategory('all');
      setDraftItems([]);
      setErrorMsg(null);
    }
  }, [isOpen, activeTables]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeMenu.filter((item) => {
      const matchCat =
        selectedCategory === 'all' ||
        item.category.trim().toLowerCase() === selectedCategory.trim().toLowerCase();
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [activeMenu, selectedCategory, searchQuery]);

  const selectedTableObj = useMemo(
    () => activeTables.find((t) => t.number === selectedTable),
    [activeTables, selectedTable]
  );

  const activeOrderForTable = useMemo(
    () =>
      orders.find(
        (o) => o.status === 'Diproses' && o.tableNumber === selectedTable
      ),
    [orders, selectedTable]
  );

  const lockedCustomerName = activeOrderForTable?.customerName?.trim() ?? '';
  const lockedCustomerPhone = activeOrderForTable?.customerPhone?.trim() ?? '';
  const hasLockedName = lockedCustomerName.length > 0;
  const hasLockedPhone = lockedCustomerPhone.length > 0;

  const totalAmount = useMemo(
    () => draftItems.reduce((sum, d) => sum + d.menu.price * d.quantity, 0),
    [draftItems]
  );

  const totalQty = useMemo(
    () => draftItems.reduce((sum, d) => sum + d.quantity, 0),
    [draftItems]
  );

  if (!isOpen) return null;

  const getDraftQty = (menuId: string) =>
    draftItems.find((d) => d.menu.id === menuId)?.quantity || 0;

  const handleAddItem = (item: MenuItem) => {
    setDraftItems((prev) => {
      const idx = prev.findIndex((d) => d.menu.id === item.id);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { menu: item, quantity: 1, note: '' }];
    });
  };

  const handleUpdateQty = (menuId: string, delta: number) => {
    setDraftItems((prev) =>
      prev
        .map((d) =>
          d.menu.id === menuId ? { ...d, quantity: d.quantity + delta } : d
        )
        .filter((d) => d.quantity > 0)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTable) {
      setErrorMsg('Silakan pilih nomor meja terlebih dahulu.');
      return;
    }

    const effectiveCustomerName = (
      hasLockedName ? lockedCustomerName : customerName
    ).trim();
    const effectivePhoneValid =
      hasLockedPhone || /^[1-9]\d{8,12}$/.test(customerPhoneDigits);

    if (!effectiveCustomerName) {
      setErrorMsg('Nama pelanggan wajib diisi.');
      return;
    }
    if (effectiveCustomerName.length > 100) {
      setErrorMsg('Nama pelanggan maksimal 100 karakter.');
      return;
    }
    if (!effectivePhoneValid) {
      setErrorMsg('Nomor telepon wajib diisi (9–13 digit setelah +62).');
      return;
    }
    if (draftItems.length === 0) {
      setErrorMsg('Pilih minimal 1 menu untuk membuat pesanan.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSubmit({
        tableNumber: selectedTable,
        customerName: effectiveCustomerName,
        customerPhone: hasLockedPhone
          ? lockedCustomerPhone
          : `+62${customerPhoneDigits}`,
        note: orderNote.trim() || undefined,
        items: draftItems.map((d) => ({
          menuId: d.menu.id,
          quantity: d.quantity,
          note: d.note.trim() || undefined,
        })),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat pesanan baru.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-3xl border border-[#E6DACB] bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EDE3D6] bg-[#FAF5EE] px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#2D1B0E]">
              Input Pesanan Baru
            </h2>
            <p className="text-xs text-[#7D6652]">
              Pilih nomor meja dan menu pesanan pelanggan secara langsung dari kasir.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#7D6652] hover:bg-[#EFE4D5] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: 2-Column Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          {/* Left Column: Search & Menu Catalog */}
          <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-[#EDE3D6] overflow-hidden">
            <div className="p-4 space-y-3 border-b border-[#F2E9DD] bg-white">
              <div className="relative">
                <Search className="w-4 h-4 text-[#8C7362] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama menu..."
                  className="w-full rounded-full border border-[#DFD2C3] bg-[#FCF9F4] pl-10 pr-4 py-2 text-xs font-medium text-[#2D1B0E] focus:border-[#6B4226] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${selectedCategory === 'all'
                      ? 'bg-[#3E2414] text-white'
                      : 'bg-[#F5EDE2] text-[#5C381E] hover:bg-[#EBDFCE]'
                    }`}
                >
                  Semua ({activeMenu.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${selectedCategory === cat.name
                        ? 'bg-[#3E2414] text-white'
                        : 'bg-[#F5EDE2] text-[#5C381E] hover:bg-[#EBDFCE]'
                      }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FCF9F4]">
              {filteredMenu.length === 0 ? (
                <div className="col-span-full py-12 text-center text-xs text-[#7D6652]">
                  Menu tidak ditemukan untuk pencarian tersebut.
                </div>
              ) : (
                filteredMenu.map((item) => {
                  const qty = getDraftQty(item.id);
                  const imgSrc = resolveMediaUrl(item.image);
                  const isBroken = brokenImages[item.id];

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-3 bg-white transition ${qty > 0
                          ? 'border-[#6B4226] shadow-xs'
                          : 'border-[#EAE0D3] hover:border-[#D4C3AE]'
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-12 w-12 shrink-0 rounded-xl overflow-hidden bg-[#F3EBE0] border border-[#E6DACB] flex items-center justify-center">
                          {isBroken || !imgSrc ? (
                            <UtensilsCrossed className="w-4 h-4 text-[#8C7A68]" />
                          ) : (
                            <img
                              src={imgSrc}
                              alt={item.name}
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                              }
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#2D1B0E] line-clamp-1">
                            {item.name}
                          </div>
                          <div className="text-[11px] font-semibold text-[#6B4226] tabular-nums mt-0.5">
                            {formatRupiah(item.price)}
                          </div>
                        </div>
                      </div>

                      {qty > 0 ? (
                        <div className="flex items-center gap-1.5 rounded-full bg-[#FAF2E6] border border-[#DFD2C3] px-2 py-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(item.id, -1)}
                            className="h-5 w-5 rounded-full bg-white text-[#2D1B0E] flex items-center justify-center hover:bg-[#EFE4D5] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-4 text-center text-xs font-extrabold text-[#2D1B0E] tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(item.id, 1)}
                            className="h-5 w-5 rounded-full bg-[#6B4226] text-white flex items-center justify-center hover:bg-[#56331B] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddItem(item)}
                          className="h-8 w-8 shrink-0 rounded-full bg-[#6B4226] text-white flex items-center justify-center hover:bg-[#56331B] cursor-pointer"
                          title={`Tambah ${item.name}`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Table Selector, Notes, Draft Summary */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 flex flex-col justify-between bg-white overflow-y-auto"
          >
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
                  Pilih Nomor Meja *
                </label>
                <select
                  value={selectedTable}
                  onChange={(e) => setSelectedTable(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2C3] bg-[#FCF9F4] px-3.5 py-2.5 text-xs font-bold text-[#2D1B0E] focus:border-[#6B4226] focus:outline-none"
                >
                  {activeTables.map((t) => (
                    <option key={t.number} value={t.number}>
                      Meja {t.number} ({t.code || `M${t.number}`}) — {t.status} • {t.capacity} Kursi
                    </option>
                  ))}
                </select>
                {selectedTableObj?.status === 'Sedang digunakan' && (
                  <p className="mt-1.5 rounded-lg bg-[#FDF5EA] border border-[#F0DFCA] px-2.5 py-1.5 text-[11px] text-[#784A0A]">
                    Meja {selectedTableObj.number} sedang memiliki nota aktif ({selectedTableObj.activeOrderNumber || selectedTableObj.activeOrderId}). Item baru akan otomatis digabungkan ke nota tersebut.
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
                    Nama Pelanggan {!hasLockedName && '*'}
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={hasLockedName ? lockedCustomerName : customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    disabled={hasLockedName}
                    placeholder="Masukkan nama pelanggan"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-medium text-[#2D1B0E] placeholder:text-[#9A887A] focus:outline-none ${
                      hasLockedName
                        ? 'bg-[#F3ECE0] border-[#E7DDCF] text-[#5C4938] cursor-not-allowed'
                        : 'bg-[#FCF9F4] border-[#DFD2C3] focus:border-[#6B4226]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
                    Nomor Telepon {!hasLockedPhone && '*'}
                  </label>
                  <div
                    className={`flex items-center rounded-xl border overflow-hidden ${
                      hasLockedPhone
                        ? 'bg-[#F3ECE0] border-[#E7DDCF]'
                        : 'bg-[#FCF9F4] border-[#DFD2C3] focus-within:border-[#6B4226]'
                    }`}
                  >
                    <span className="px-3 py-2.5 text-xs font-bold text-[#2D1B0E] bg-[#F3ECE0] border-r border-[#DFD2C3] select-none shrink-0">
                      +62
                    </span>
                    <input
                      type="tel"
                      inputMode="tel"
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
                      className={`w-full px-3.5 py-2.5 text-xs font-medium text-[#2D1B0E] placeholder:text-[#9A887A] bg-transparent focus:outline-none tabular-nums ${
                        hasLockedPhone ? 'text-[#5C4938] cursor-not-allowed' : ''
                      }`}
                    />
                  </div>
                  {!hasLockedPhone &&
                    customerPhoneDigits.length > 0 &&
                    !/^[1-9]\d{8,12}$/.test(customerPhoneDigits) && (
                      <p className="mt-1 text-[11px] text-[#B44C32]">
                        Masukkan 9–13 digit nomor setelah +62 (contoh: 81234567890).
                      </p>
                    )}
                </div>

                {(hasLockedName || hasLockedPhone) && (
                  <p className="text-[11px] text-[#7D6652]">
                    Otomatis menggunakan data pesanan pertama pada meja aktif ini.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#2D1B0E] mb-1">
                    Catatan Pesanan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="Contoh: Tidak pedas"
                    className="w-full rounded-xl border border-[#DFD2C3] px-3 py-2 text-xs text-[#2D1B0E] focus:border-[#6B4226] focus:outline-none"
                  />
                </div>
              </div>

              {/* Selected Items Box */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#2D1B0E]">
                    Item Dipilih ({totalQty})
                  </span>
                  {draftItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDraftItems([])}
                      className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>

                {draftItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#DFD2C3] bg-[#FCF9F4] py-8 px-4 text-center">
                    <ShoppingBag className="w-6 h-6 text-[#9C8470] mx-auto" />
                    <p className="mt-2 text-xs text-[#7D6652]">
                      Klik tombol <strong>+</strong> pada daftar menu di samping untuk menambahkan pesanan.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                    {draftItems.map((d) => (
                      <div
                        key={d.menu.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#EDE3D6] bg-[#FCF8F3] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#2D1B0E] truncate">
                            {d.menu.name}
                          </div>
                          <div className="text-[11px] text-[#7D6652] tabular-nums">
                            {d.quantity} x {formatRupiah(d.menu.price)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-extrabold text-[#2D1B0E] tabular-nums">
                            {formatRupiah(d.menu.price * d.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(d.menu.id, -d.quantity)}
                            className="p-1 text-[#9C5A4C] hover:text-red-700 cursor-pointer"
                            title="Hapus item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Total & Submit */}
            <div className="border-t border-[#EDE3D6] bg-[#FAF5EE] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#7D6652]">Total Tagihan</span>
                <span className="text-lg font-extrabold text-[#2D1B0E] tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSaving || draftItems.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#56331B] disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'Menyimpan Pesanan...'
                    : `Simpan Pesanan Meja ${selectedTable}`}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. MODAL TAMBAH MENU BARU KE PESANAN MASUK YANG SUDAH ADA
// ============================================================================
interface AddOrderItemsModalProps {
  isOpen: boolean;
  order: Order;
  menu: MenuItem[];
  categories: CategoryItem[];
  onClose: () => void;
  onAddItems: (
    items: Array<{ menuId: string; quantity: number; note?: string }>
  ) => Promise<void>;
}

export const AddOrderItemsModal: React.FC<AddOrderItemsModalProps> = ({
  isOpen,
  order,
  menu,
  categories,
  onClose,
  onAddItems,
}) => {
  const activeMenu = useMemo(() => menu.filter((m) => m.isActive), [menu]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedCategory('all');
      setSelectedMap({});
      setErrorMsg(null);
    }
  }, [isOpen]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeMenu.filter((item) => {
      const matchCat =
        selectedCategory === 'all' ||
        item.category.trim().toLowerCase() === selectedCategory.trim().toLowerCase();
      const matchSearch = !q || item.name.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [activeMenu, selectedCategory, searchQuery]);

  const totalSelectedQty = useMemo(
    () => Object.values(selectedMap).reduce((sum, q) => sum + q, 0),
    [selectedMap]
  );

  if (!isOpen) return null;

  const updateCount = (menuId: string, delta: number) => {
    setSelectedMap((prev) => {
      const nextQty = (prev[menuId] || 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[menuId];
        return copy;
      }
      return { ...prev, [menuId]: nextQty };
    });
  };

  const handleSave = async () => {
    const entries = Object.entries(selectedMap).filter(([, qty]) => qty > 0);
    if (entries.length === 0) {
      setErrorMsg('Pilih minimal 1 menu tambahan.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onAddItems(
        entries.map(([menuId, quantity]) => ({ menuId, quantity }))
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambahkan menu.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl border border-[#E6DACB] bg-white shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EDE3D6] bg-[#FAF5EE] px-6 py-4">
          <div>
            <h2 className="text-base font-extrabold text-[#2D1B0E]">
              Tambah Menu ke Meja {order.tableNumber} (No. Pesanan {order.orderNumber || order.id})
            </h2>
            <p className="text-xs text-[#7D6652]">
              Pilih menu tambahan yang dipesan oleh pelanggan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#EFE4D5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-[#F2E9DD] space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8C7362] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari menu tambahan..."
              className="w-full rounded-full border border-[#DFD2C3] bg-[#FCF9F4] pl-10 pr-4 py-2 text-xs text-[#2D1B0E] focus:border-[#6B4226] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${selectedCategory === 'all'
                  ? 'bg-[#3E2414] text-white'
                  : 'bg-[#F5EDE2] text-[#5C381E]'
                }`}
            >
              Semua
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${selectedCategory === cat.name
                    ? 'bg-[#3E2414] text-white'
                    : 'bg-[#F5EDE2] text-[#5C381E]'
                  }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#FCF9F4]">
          {filteredMenu.map((item) => {
            const qty = selectedMap[item.id] || 0;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE0D3] bg-white px-4 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#2D1B0E] truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-[#7D6652] tabular-nums">
                    {item.category} • {formatRupiah(item.price)}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {qty > 0 ? (
                    <div className="flex items-center gap-1.5 rounded-full bg-[#FAF2E6] border border-[#DFD2C3] px-2 py-1">
                      <button
                        type="button"
                        onClick={() => updateCount(item.id, -1)}
                        className="h-5 w-5 rounded-full bg-white text-[#2D1B0E] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-extrabold text-[#2D1B0E] tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCount(item.id, 1)}
                        className="h-5 w-5 rounded-full bg-[#6B4226] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateCount(item.id, 1)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#6B4226] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#56331B] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Tambah</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-[#EDE3D6] bg-white p-4 space-y-2.5">
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#DFD2C3] px-4 py-2.5 text-xs font-bold text-[#5C381E] hover:bg-[#F7EBDD] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isSaving || totalSelectedQty === 0}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#16793E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#126232] disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'Menambahkan...'
                  : `Tambahkan ke Pesanan (${totalSelectedQty} Item)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. MODAL KONFIRMASI PEMBATALAN PESANAN
// ============================================================================
interface CancelOrderModalProps {
  isOpen: boolean;
  order: Order;
  onClose: () => void;
  onConfirmCancel: (reason?: string) => Promise<void>;
}

export const CancelOrderModal: React.FC<CancelOrderModalProps> = ({
  isOpen,
  order,
  onClose,
  onConfirmCancel,
}) => {
  const [reason, setReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setErrorMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCancelling(true);
    setErrorMsg(null);
    try {
      await onConfirmCancel(reason.trim() || undefined);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membatalkan pesanan.');
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#E6DACB] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-extrabold text-[#2D1B0E]">
              Batalkan Pesanan No. {order.orderNumber || order.id}?
            </h2>
            <p className="mt-1 text-xs text-[#7D6652] leading-relaxed">
              Pesanan pada <strong>Meja {order.tableNumber}</strong> senilai{' '}
              <strong>{formatRupiah(order.totalAmount)}</strong> akan dibatalkan dan status meja otomatis kembali menjadi <strong>Tersedia</strong>.
            </p>
          </div>
        </div>

        <form onSubmit={handleConfirm} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Alasan Pembatalan (Opsional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Pelanggan pindah / salah input pesanan"
              className="w-full rounded-xl border border-[#DFD2C3] px-3.5 py-2.5 text-xs text-[#2D1B0E] focus:border-red-600 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#DFD2C3] px-4 py-2.5 text-xs font-bold text-[#5C381E] hover:bg-[#F7EBDD] cursor-pointer"
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={isCancelling}
              className="rounded-full bg-red-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
            >
              {isCancelling ? 'Membatalkan...' : 'Ya, Batalkan Pesanan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};