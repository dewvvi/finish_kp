import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import type { CategoryItem, MenuItem } from '../types/pos';

interface CategoryManagementPageProps {
  categories: CategoryItem[];
  menu: MenuItem[];
  onCreateCategory: (name: string) => Promise<void>;
  onUpdateCategory: (id: string, name: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onViewCategoryMenu: (categoryName: string) => void;
}

export const CategoryManagementPage: React.FC<CategoryManagementPageProps> = ({
  categories,
  menu,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onViewCategoryMenu,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [categoryNameInput, setCategoryNameInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingCategory, setDeletingCategory] = useState<CategoryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const statsByCategory = useMemo(() => {
    const map = new Map<string, { total: number; active: number; inactive: number }>();
    for (const item of menu) {
      const key = item.category.trim().toLowerCase();
      const entry = map.get(key) || { total: 0, active: 0, inactive: 0 };
      entry.total += 1;
      if (item.isActive) entry.active += 1;
      else entry.inactive += 1;
      map.set(key, entry);
    }
    return map;
  }, [menu]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, searchQuery]);

  const openAddModal = () => {
    setEditingCategory(null);
    setCategoryNameInput('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (cat: CategoryItem) => {
    setEditingCategory(cat);
    setCategoryNameInput(cat.name);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = categoryNameInput.trim();
    if (!trimmed) {
      setFormError('Nama kategori wajib diisi.');
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      if (editingCategory) {
        await onUpdateCategory(editingCategory.id, trimmed);
      } else {
        await onCreateCategory(trimmed);
      }
      setFormOpen(false);
      setEditingCategory(null);
      setCategoryNameInput('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan kategori.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenDelete = (cat: CategoryItem) => {
    setDeletingCategory(cat);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteCategory(deletingCategory.id);
      setDeletingCategory(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    } finally {
      setIsDeleting(false);
    }
  };

  const deletingCategoryStats = deletingCategory
    ? statsByCategory.get(deletingCategory.name.trim().toLowerCase()) || {
        total: 0,
        active: 0,
        inactive: 0,
      }
    : null;

  return (
    <section className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3E2414] text-white shadow-xs">
              <Tags className="w-5 h-5" />
            </div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#2D1B0E]">
              Kelola Kategori
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-[#7D6652]">
            Tambah, ubah nama, atau hapus kategori menu yang tersedia di sistem kasir.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#56331B] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Kategori Baru</span>
        </button>
      </div>

      {/* Search & Count Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#7D6652] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama kategori..."
            aria-label="Cari kategori"
            className="w-full rounded-full border border-[#DFD2C3] bg-white pl-10 pr-4 py-2 text-xs font-medium text-[#2D1B0E] shadow-2xs focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
          />
        </div>

        <div className="text-xs font-semibold text-[#7D6652] tabular-nums">
          Total: <strong className="text-[#2D1B0E]">{categories.length} Kategori</strong> ·{' '}
          <strong className="text-[#2D1B0E]">{menu.length} Menu</strong>
        </div>
      </div>

      {/* Categories Grid */}
      {filteredCategories.length === 0 ? (
        <div className="rounded-2xl border border-[#EAE0D3] bg-white/90 p-10 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F7EBDD] text-[#6B4226]">
            <Tags className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-[#2D1B0E]">
            Kategori tidak ditemukan
          </h3>
          <p className="mt-1 text-sm text-[#7D6652]">
            {searchQuery
              ? 'Tidak ada kategori yang sesuai dengan kata kunci pencarian Anda.'
              : 'Belum ada kategori menu terdaftar. Tambahkan kategori baru untuk memulai.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredCategories.map((cat) => {
            const stats = statsByCategory.get(cat.name.trim().toLowerCase()) || {
              total: 0,
              active: 0,
              inactive: 0,
            };

            return (
              <article
                key={cat.id}
                className="flex flex-col justify-between rounded-2xl border border-[#EAE0D3] bg-white p-5 shadow-[0_3px_12px_rgba(45,27,14,0.04)] transition hover:shadow-[0_6px_18px_rgba(45,27,14,0.07)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF2E6] text-[#5C381E] border border-[#EFE4D6]">
                      <Tags className="w-4 h-4" />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenDelete(cat)}
                      title={`Hapus kategori ${cat.name}`}
                      aria-label={`Hapus kategori ${cat.name}`}
                      className="rounded-lg p-1.5 text-[#8C7A68] hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <h2
                    className="mt-3.5 text-base font-extrabold text-[#2D1B0E] truncate"
                    title={cat.name}
                  >
                    {cat.name}
                  </h2>

                  <div className="mt-1 text-xs text-[#7D6652] tabular-nums">
                    <span>{stats.total} Menu</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-semibold text-[#16793E]">{stats.active} Aktif</span>
                    {stats.inactive > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-[#9A5B0B]">{stats.inactive} Nonaktif</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-[#F0E6D8] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E2D4C3] bg-[#FAF6F0] px-3.5 py-1.5 text-xs font-bold text-[#4A3220] transition hover:bg-[#EFE4D6] cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onViewCategoryMenu(cat.name)}
                    className="inline-flex items-center justify-center gap-1 rounded-full border border-[#DFD2C3] bg-white px-3.5 py-1.5 text-xs font-bold text-[#3D2514] transition hover:bg-[#F7EBDD] cursor-pointer whitespace-nowrap"
                  >
                    <span>Lihat Menu</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Category Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#E6DACB] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#2D1B0E]">
                  {editingCategory ? 'Edit Kategori Menu' : 'Tambah Kategori Baru'}
                </h2>
                <p className="mt-0.5 text-xs text-[#7D6652]">
                  {editingCategory
                    ? 'Perubahan nama kategori akan otomatis diterapkan ke semua menu di dalamnya.'
                    : 'Buat kategori baru untuk mengelompokkan hidangan atau minuman.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] cursor-pointer"
                aria-label="Tutup modal kategori"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
                  Nama Kategori <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  value={categoryNameInput}
                  onChange={(e) => setCategoryNameInput(e.target.value)}
                  placeholder="Contoh: Dessert, Pastry, Paket Hemat"
                  className="w-full rounded-xl border border-[#DFD2C3] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#2D1B0E] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
                />
              </div>

              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-full border border-[#DFD2C3] bg-white px-4 py-2.5 text-xs font-bold text-[#5C381E] hover:bg-[#F7EBDD] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#6B4226] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#56331B] disabled:opacity-60 cursor-pointer"
                >
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan Kategori'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation / Warning Modal */}
      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setDeletingCategory(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#E6DACB] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-extrabold text-[#2D1B0E]">
                Hapus Kategori “{deletingCategory.name}”
              </h2>
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] cursor-pointer"
                aria-label="Tutup konfirmasi hapus"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {deletingCategoryStats && deletingCategoryStats.total > 0 ? (
              <div className="mt-3 space-y-4">
                <p className="text-xs leading-relaxed text-[#5C4938]">
                  Kategori ini masih memiliki{' '}
                  <strong className="text-[#2D1B0E] tabular-nums">
                    {deletingCategoryStats.total} item menu
                  </strong>
                  . Pindahkan atau ubah kategori menu-menu tersebut di halaman{' '}
                  <strong className="text-[#2D1B0E]">Kelola Menu</strong> sebelum menghapus kategori ini.
                </p>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeletingCategory(null)}
                    className="rounded-full border border-[#DFD2C3] bg-white px-4 py-2 text-xs font-bold text-[#5C381E] hover:bg-[#F7EBDD] cursor-pointer"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = deletingCategory.name;
                      setDeletingCategory(null);
                      onViewCategoryMenu(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#6B4226] px-4 py-2 text-xs font-bold text-white hover:bg-[#56331B] cursor-pointer"
                  >
                    <span>Lihat Menu Terkait</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                <p className="text-xs leading-relaxed text-[#5C4938]">
                  Kategori <strong className="text-[#2D1B0E]">{deletingCategory.name}</strong> tidak
                  memiliki item menu dan aman untuk dihapus. Lanjutkan?
                </p>

                {deleteError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                    {deleteError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeletingCategory(null)}
                    className="rounded-full border border-[#DFD2C3] bg-white px-4 py-2 text-xs font-bold text-[#5C381E] hover:bg-[#F7EBDD] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleConfirmDelete}
                    className="rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                  >
                    {isDeleting ? 'Menghapus...' : 'Ya, Hapus Kategori'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
