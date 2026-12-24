import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Filter,
  Pencil,
  Plus,
  Trash2,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import type { CategoryItem, MenuCategory, MenuItem } from '../types/pos';
import { formatRupiah } from '../utils/format';

interface MenuManagementPageProps {
  menu: MenuItem[];
  categories: CategoryItem[];
  selectedCategory: 'all' | MenuCategory;
  onSelectCategory: (category: 'all' | MenuCategory) => void;
  onOpenAddMenu: () => void;
  onOpenEditMenu: (item: MenuItem) => void;
  onToggleAvailability: (id: string) => Promise<void>;
  onDeleteMenu: (id: string) => Promise<void>;
}

export const MenuManagementPage: React.FC<MenuManagementPageProps> = ({
  menu,
  categories,
  selectedCategory,
  onSelectCategory,
  onOpenAddMenu,
  onOpenEditMenu,
  onToggleAvailability,
  onDeleteMenu,
}) => {
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const categoryNames = useMemo(() => {
    const names = categories.map((c) => c.name);
    const seen = new Set(names.map((n) => n.trim().toLowerCase()));
    for (const item of menu) {
      const n = item.category.trim();
      if (n && !seen.has(n.toLowerCase())) {
        seen.add(n.toLowerCase());
        names.push(n);
      }
    }
    return names;
  }, [categories, menu]);

  const safeSelectedCategory = useMemo(() => {
    if (selectedCategory === 'all') return 'all';
    const match = categoryNames.find(
      (cat) => cat.trim().toLowerCase() === selectedCategory.trim().toLowerCase()
    );
    return match ?? 'all';
  }, [selectedCategory, categoryNames]);

  const filteredMenu = useMemo(() => {
    if (safeSelectedCategory === 'all') return menu;
    return menu.filter(
      (item) => item.category.trim().toLowerCase() === safeSelectedCategory.trim().toLowerCase()
    );
  }, [menu, safeSelectedCategory]);

  const handleToggle = async (id: string) => {
    setTogglingId(id);
    try {
      await onToggleAvailability(id);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (item: MenuItem) => {
    if (
      !window.confirm(
        `Hapus menu "${item.name}" dari daftar menu?\n\nRiwayat pesanan dan laporan penjualan lama tetap aman.`
      )
    ) {
      return;
    }
    setDeletingId(item.id);
    try {
      await onDeleteMenu(item.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menghapus menu.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3E2414] text-white shadow-xs">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#2D1B0E]">
              Kelola Menu
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-[#7D6652]">
            Kelola daftar hidangan, harga, ketersediaan, dan kategori menu Loving Nature &amp; Fortunate Coffee.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddMenu}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#56331B] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Menu Baru</span>
        </button>
      </div>

      {/* Category Filter Dropdown */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5C4938]">
          <Filter className="w-3.5 h-3.5 text-[#16793E]" />
          <span>Kategori:</span>
        </div>
        <select
          value={safeSelectedCategory}
          onChange={(e) => onSelectCategory(e.target.value as 'all' | MenuCategory)}
          aria-label="Filter kategori menu"
          className="rounded-full border border-[#DFD2C3] bg-white px-4 py-2 text-xs font-semibold text-[#2D1B0E] shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#6B4226]/30 cursor-pointer"
        >
          <option value="all">Semua Menu ({menu.length})</option>
          {categoryNames.map((cat) => (
            <option key={cat} value={cat}>
              {cat} ({menu.filter((m) => m.category.trim().toLowerCase() === cat.trim().toLowerCase()).length})
            </option>
          ))}
        </select>
      </div>

      {/* 4-Column Responsive Menu Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredMenu.map((item) => {
          const isBroken = failedImages[item.id];
          return (
            <article
              key={item.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-3.5 shadow-[0_3px_12px_rgba(45,27,14,0.04)] transition hover:shadow-[0_6px_18px_rgba(45,27,14,0.07)] ${
                item.isActive ? 'border-[#EAE0D3]' : 'border-[#EAE0D3] opacity-90'
              }`}
            >
              <div>
                {/* Square Food Photo */}
                <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#FAF2E6] border border-[#F0E6D8] flex items-center justify-center">
                  {isBroken ? (
                    <div className="flex flex-col items-center gap-1.5 text-[#8C7A68]">
                      <UtensilsCrossed className="w-8 h-8" />
                      <span className="text-xs font-semibold">{item.name}</span>
                    </div>
                  ) : (
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className={`h-full w-full object-cover transition duration-300 ${
                        item.isActive ? '' : 'grayscale-[45%]'
                      }`}
                    />
                  )}
                </div>

                {/* Category + Name + Description + Price */}
                <div className="mt-3 px-0.5">
                  <div className="text-[10px] font-extrabold tracking-[0.08em] text-[#16793E] uppercase">
                    {item.category}
                  </div>
                  <h2
                    className="mt-0.5 text-[15px] font-extrabold text-[#2D1B0E] truncate"
                    title={item.name}
                  >
                    {item.name}
                  </h2>
                  {item.description && (
                    <p
                      className="mt-1 text-[11px] leading-snug text-[#7D6652] line-clamp-2"
                      title={item.description}
                    >
                      {item.description}
                    </p>
                  )}
                  <div className="mt-1.5 text-sm font-bold text-[#2D1B0E] tabular-nums">
                    {formatRupiah(item.price)}
                  </div>
                </div>
              </div>

              {/* Divider + Action Buttons */}
              <div className="mt-3 pt-3 border-t border-[#F0E6D8] flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => onOpenEditMenu(item)}
                    className="inline-flex items-center justify-center gap-1 rounded-full border border-[#E2D4C3] bg-[#FAF6F0] px-2.5 py-1.5 text-xs font-bold text-[#4A3220] transition hover:bg-[#EFE4D6] cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item)}
                    title={`Hapus menu ${item.name}`}
                    aria-label={`Hapus menu ${item.name}`}
                    className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border border-[#EED2CC] bg-[#FDF5F3] text-[#9C5A4C] transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={togglingId === item.id || deletingId === item.id}
                  onClick={() => handleToggle(item.id)}
                  className={`inline-flex items-center justify-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                    item.isActive
                      ? 'border-[#B6E2C5] bg-[#F0FBF4] text-[#16793E] hover:bg-[#E1F7E9]'
                      : 'border-[#F5C2C2] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2]'
                  }`}
                >
                  {item.isActive ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Aktif</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Tidak Aktif</span>
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
