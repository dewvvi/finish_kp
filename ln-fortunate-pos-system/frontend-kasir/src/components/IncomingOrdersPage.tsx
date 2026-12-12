import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Minus,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import type { Order } from '../types/pos';
import { formatRupiah } from '../utils/format';

interface IncomingOrdersPageProps {
  orders: Order[];
  onSelectOrder: (orderId: string) => void;
  onPrintSelectedOrders: (orders: Order[]) => void;
  onOpenCreateOrder: () => void;
  onModifyOrder: (
    orderId: string,
    payload: {
      updateItems?: Array<{ itemId: string; quantity: number; note?: string }>;
      removeItemIds?: string[];
    }
  ) => Promise<void>;
}

type OrderFilter = 'Diproses' | 'Selesai';

interface EditableItemDraft {
  itemId: string;
  name: string;
  price: number;
  originalQuantity: number;
  quantity: number;
  originalNote: string;
  note: string;
}

export const IncomingOrdersPage: React.FC<IncomingOrdersPageProps> = ({
  orders,
  onSelectOrder,
  onPrintSelectedOrders,
  onOpenCreateOrder,
  onModifyOrder,
}) => {
  const [filter, setFilter] = useState<OrderFilter>('Diproses');
  const [isPrintMode, setIsPrintMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // State Modal Edit Menu pada Kartu Pesanan Masuk
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<EditableItemDraft[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editErrorMsg, setEditErrorMsg] = useState<string | null>(null);

  // Banner pengingat cetak tiket pengganti setelah edit berhasil
  const [recentlyEditedOrderId, setRecentlyEditedOrderId] = useState<string | null>(
    null
  );

  const editingOrder = useMemo(
    () => orders.find((o) => o.id === editingOrderId) ?? null,
    [orders, editingOrderId]
  );

  const recentlyEditedOrder = useMemo(
    () =>
      orders.find(
        (o) => o.id === recentlyEditedOrderId && o.status === 'Diproses'
      ) ?? null,
    [orders, recentlyEditedOrderId]
  );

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

  // Buka Modal Edit Menu
  const handleOpenEditModal = (order: Order) => {
    if (order.status !== 'Diproses') return;
    setEditingOrderId(order.id);
    setRemovedIds([]);
    setEditErrorMsg(null);
    setDraftItems(
      order.items.map((item, idx) => {
        const cleanNote = (item.note ?? '').trim();
        return {
          itemId: String(item.id ?? `${item.menuId}-${idx}`),
          name: item.name,
          price: item.price,
          originalQuantity: item.quantity,
          quantity: item.quantity,
          originalNote: cleanNote,
          note: cleanNote,
        };
      })
    );
  };

  const handleCloseEditModal = () => {
    if (isSavingEdit) return;
    setEditingOrderId(null);
    setDraftItems([]);
    setRemovedIds([]);
    setEditErrorMsg(null);
  };

  const handleChangeDraftQty = (itemId: string, delta: number) => {
    setDraftItems((prev) =>
      prev.map((item) => {
        if (item.itemId !== itemId) return item;
        const nextQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: nextQty };
      })
    );
  };

  const handleChangeDraftNote = (itemId: string, nextNote: string) => {
    setDraftItems((prev) =>
      prev.map((item) =>
        item.itemId === itemId ? { ...item, note: nextNote } : item
      )
    );
  };

  const handleRemoveDraftItem = (itemId: string) => {
    if (draftItems.length <= 1) {
      setEditErrorMsg(
        'Minimal harus tersisa 1 menu. Gunakan "Batalkan Pesanan" di halaman detail untuk membatalkan seluruh pesanan.'
      );
      return;
    }
    setEditErrorMsg(null);
    setDraftItems((prev) => prev.filter((item) => item.itemId !== itemId));
    setRemovedIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
  };

  const hasDraftChanges = useMemo(() => {
    if (removedIds.length > 0) return true;
    return draftItems.some(
      (item) =>
        item.quantity !== item.originalQuantity ||
        item.note.trim() !== item.originalNote
    );
  }, [draftItems, removedIds]);

  const draftTotalAmount = useMemo(
    () => draftItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [draftItems]
  );

  const handleSaveEdit = async () => {
    if (!editingOrder || isSavingEdit) return;
    if (draftItems.length === 0) {
      setEditErrorMsg('Pesanan tidak boleh kosong.');
      return;
    }
    if (!hasDraftChanges) {
      handleCloseEditModal();
      return;
    }

    setIsSavingEdit(true);
    setEditErrorMsg(null);
    try {
      const updatedItemsPayload = draftItems
        .filter(
          (item) =>
            item.quantity !== item.originalQuantity ||
            item.note.trim() !== item.originalNote
        )
        .map((item) => ({
          itemId: item.itemId,
          quantity: item.quantity,
          note: item.note.trim(),
        }));

      await onModifyOrder(editingOrder.id, {
        removeItemIds: removedIds.length > 0 ? removedIds : undefined,
        updateItems:
          updatedItemsPayload.length > 0 ? updatedItemsPayload : undefined,
      });

      const savedOrderId = editingOrder.id;
      setEditingOrderId(null);
      setDraftItems([]);
      setRemovedIds([]);
      setRecentlyEditedOrderId(savedOrderId);
    } catch (err) {
      setEditErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan pesanan.'
      );
    } finally {
      setIsSavingEdit(false);
    }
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

      {/* Banner Pintasan Cetak Tiket Pengganti Setelah Edit Menu */}
      {recentlyEditedOrder && !recentlyEditedOrder.isPrinted && (
        <div className="rounded-2xl border border-[#E5C17B] bg-[#FDF7EB] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 text-xs text-[#4A3220]">
            <CheckCircle2 className="w-4 h-4 text-[#16793E] shrink-0" />
            <span>
              Perubahan menu <strong>Meja {recentlyEditedOrder.tableNumber}</strong>{' '}
              ({recentlyEditedOrder.id}) berhasil disimpan. Cetak tiket dapur baru untuk ditukar dengan tiket lama.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onPrintSelectedOrders([recentlyEditedOrder]);
                setRecentlyEditedOrderId(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#16793E] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#126232] transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Tiket Pengganti</span>
            </button>
            <button
              type="button"
              onClick={() => setRecentlyEditedOrderId(null)}
              aria-label="Tutup pemberitahuan"
              className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#EFE2CE] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('Diproses')}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${
            filter === 'Diproses'
              ? 'bg-[#3E2414] text-white shadow-xs'
              : 'bg-white text-[#5C381E] border border-[#E6DACB] hover:bg-[#F7EBDD]'
          }`}
        >
          Diproses ({counts.Diproses})
        </button>
        <button
          type="button"
          onClick={() => setFilter('Selesai')}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${
            filter === 'Selesai'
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
                className={`rounded-2xl border bg-white px-6 py-5 shadow-[0_3px_12px_rgba(45,27,14,0.04)] transition hover:shadow-[0_6px_20px_rgba(45,27,14,0.07)] ${
                  showCheckbox ? 'cursor-pointer' : ''
                } ${
                  isSelected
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
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition cursor-pointer ${
                          isSelected
                            ? 'border-[#16793E] bg-[#16793E] text-white'
                            : 'border-[#CBB8A2] bg-white hover:border-[#16793E]'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </button>
                    )}

                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold tabular-nums ${
                        isDone
                          ? 'bg-[#16793E] text-white'
                          : 'bg-[#E5A93B] text-[#2D1B0E]'
                      }`}
                    >
                      {order.tableNumber}
                    </div>

                    <div className="min-w-0">
                      <h2 className="text-[17px] font-extrabold text-[#2D1B0E] leading-tight truncate">
                        Meja {order.tableNumber}
                        {order.customerName ? ` • ${order.customerName}` : ''}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-extrabold text-[#2D1B0E] font-code">
                          {order.id}
                        </span>
                        {hasAdditionalUnprinted && (
                          <span className="rounded-md bg-[#FBE0AD] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#5C3A05]">
                            + Pesanan Tambahan
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#5C4938] tabular-nums whitespace-nowrap pt-0.5">
                      <Clock className="w-3.5 h-3.5 text-[#7D6652]" />
                      <span>{order.createdAtLabel}</span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                        isPrinted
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

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#3D2717] tabular-nums">
                    <Utensils className="w-4 h-4 text-[#2D1B0E]" />
                    <span>
                      {hasAdditionalUnprinted
                        ? `+${unprintedQty} Item Baru (Total ${totalQty} Item)`
                        : `${totalQty} Item`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isDone && !isPrintMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditModal(order);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD2C3] bg-[#FAF4EC] px-4 py-2.5 text-xs font-bold text-[#3D2514] transition hover:bg-[#F0E4D4] cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5 text-[#6B4226]" />
                        <span>Edit Menu</span>
                      </button>
                    )}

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
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* MODAL EDIT MENU PESANAN (JUMLAH, CATATAN MENU, HAPUS MENU) */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          onClick={handleCloseEditModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl border border-[#E6DACB] bg-[#FFFDF9] p-6 shadow-2xl text-[#2D1B0E]"
          >
            {/* Header Modal */}
            <div className="flex items-start justify-between gap-3 border-b border-[#EFE5D7] pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B4226]">
                  Edit Menu Pesanan • {editingOrder.id}
                </div>
                <h2 className="mt-0.5 text-lg font-extrabold text-[#2D1B0E]">
                  Meja {editingOrder.tableNumber}
                  {editingOrder.customerName ? ` (${editingOrder.customerName})` : ''}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseEditModal}
                disabled={isSavingEdit}
                aria-label="Tutup modal edit menu"
                className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F3E9DC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Info SOP Dapur jika tiket sudah dicetak */}
            {editingOrder.isPrinted && (
              <div className="mt-3.5 rounded-xl border border-[#EDD39B] bg-[#FDF6EB] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#6B4610]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B47818]" />
                <span>
                  Pesanan ini berstatus <strong>Sudah Dicetak</strong>. Pastikan dapur belum mulai memasak, lalu cetak tiket baru setelah disimpan untuk ditukar dengan tiket lama.
                </span>
              </div>
            )}

            {editErrorMsg && (
              <div className="mt-3.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {editErrorMsg}
              </div>
            )}

            {/* Daftar Item yang Dapat Diedit */}
            <div className="mt-4 max-h-[52vh] overflow-y-auto space-y-3 pr-1">
              {draftItems.map((item) => {
                const canDelete = draftItems.length > 1;

                return (
                  <div
                    key={item.itemId}
                    className="rounded-2xl border border-[#EAE0D3] bg-white p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#2D1B0E]">
                          {item.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#7D6652] tabular-nums">
                          {formatRupiah(item.price)} / porsi • Subtotal:{' '}
                          <strong className="text-[#2D1B0E]">
                            {formatRupiah(item.price * item.quantity)}
                          </strong>
                        </div>
                      </div>

                      {/* Pengatur Kuantitas & Tombol Hapus */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="inline-flex items-center rounded-full border border-[#DFD2C3] bg-[#FCF8F3] p-0.5">
                          <button
                            type="button"
                            disabled={isSavingEdit || item.quantity <= 1}
                            onClick={() => handleChangeDraftQty(item.itemId, -1)}
                            aria-label={`Kurangi jumlah ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[#3D2514] hover:bg-[#EFE4D5] disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[28px] text-center text-xs font-extrabold text-[#2D1B0E] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={isSavingEdit}
                            onClick={() => handleChangeDraftQty(item.itemId, 1)}
                            aria-label={`Tambah jumlah ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[#3D2514] hover:bg-[#EFE4D5] disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isSavingEdit || !canDelete}
                          onClick={() => handleRemoveDraftItem(item.itemId)}
                          title={
                            canDelete
                              ? `Hapus ${item.name}`
                              : 'Minimal tersisa 1 menu dalam pesanan'
                          }
                          className="rounded-full p-2 text-[#9C5A4C] hover:bg-red-50 hover:text-red-700 disabled:opacity-35 cursor-pointer transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Edit Catatan Menu */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#7D6652] mb-1">
                        Catatan Menu
                      </label>
                      <input
                        type="text"
                        value={item.note}
                        disabled={isSavingEdit}
                        onChange={(e) =>
                          handleChangeDraftNote(item.itemId, e.target.value)
                        }
                        placeholder="Catatan khusus (opsional), misal: less sugar, tanpa es..."
                        className="w-full rounded-xl border border-[#DFD2C3] bg-[#FCF8F3] px-3 py-2 text-xs text-[#2D1B0E] placeholder:text-[#A69686] outline-hidden focus:border-[#6B4226]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Ringkasan Total Pembayaran Baru & Tombol Simpan */}
            <div className="mt-5 border-t border-[#EFE5D7] pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7D6652]">
                  Total Pembayaran Terbaru
                </div>
                <div className="text-lg font-extrabold text-[#16793E] tabular-nums">
                  {formatRupiah(draftTotalAmount)}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={handleCloseEditModal}
                  className="rounded-full border border-[#DFD2C3] bg-white px-5 py-2.5 text-xs font-bold text-[#3D2514] hover:bg-[#F7EBDD] disabled:opacity-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSavingEdit || !hasDraftChanges}
                  onClick={handleSaveEdit}
                  className="inline-flex items-center gap-2 rounded-full bg-[#6B4226] px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#56331B] disabled:opacity-45 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};