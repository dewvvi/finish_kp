import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, CloudUpload, PlusCircle, X, XCircle } from 'lucide-react';
import type { CategoryItem, MenuCategory, MenuItem } from '../types/pos';

interface MenuFormModalProps {
  isOpen: boolean;
  editingItem: MenuItem | null;
  categories: CategoryItem[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    name: string;
    category: MenuCategory;
    price: number;
    description: string;
    image: string;
    isActive: boolean;
  }) => Promise<void>;
}

export const MenuFormModal: React.FC<MenuFormModalProps> = ({
  isOpen,
  editingItem,
  categories,
  onClose,
  onSave,
}) => {
  const categoryOptions = React.useMemo(() => {
    const list = categories.map((c) => c.name);
    if (
      editingItem?.category &&
      !list.some((name) => name.trim().toLowerCase() === editingItem.category.trim().toLowerCase())
    ) {
      list.push(editingItem.category);
    }
    return list.length > 0 ? list : ['Rice'];
  }, [categories, editingItem]);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>(categoryOptions[0]);
  const [priceInput, setPriceInput] = useState('25000');
  const [isActive, setIsActive] = useState(true);
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (editingItem) {
        setName(editingItem.name);
        setCategory(editingItem.category);
        setPriceInput(String(editingItem.price));
        setIsActive(editingItem.isActive);
        setDescription(editingItem.description);
        setImage(editingItem.image);
      } else {
        setName('');
        setCategory(categoryOptions[0] || 'Rice');
        setPriceInput('25000');
        setIsActive(true);
        setDescription('');
        setImage('');
      }
      setErrorMsg(null);
    }
  }, [isOpen, editingItem, categoryOptions]);

  if (!isOpen) return null;

  const formatPriceDisplay = (digits: string) => {
    const clean = digits.replace(/\D/g, '');
    if (!clean) return '';
    return new Intl.NumberFormat('id-ID').format(Number(clean));
  };

  const handleFile = (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Ukuran foto maksimal 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(priceInput.replace(/\D/g, ''));
    if (!name.trim()) {
      setErrorMsg('Nama menu wajib diisi.');
      return;
    }
    if (!numericPrice || numericPrice <= 0) {
      setErrorMsg('Harga menu harus lebih dari Rp0.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        id: editingItem?.id,
        name: name.trim(),
        category,
        price: numericPrice,
        description: description.trim(),
        image,
        isActive,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan menu.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] rounded-3xl border border-[#E6DACB] bg-white p-6 sm:p-7 shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3E2414] text-white">
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#2D1B0E]">
                {editingItem ? 'Edit Menu' : 'Tambah Menu Baru'}
              </h2>
              <p className="mt-0.5 text-xs text-[#7D6652]">
                Masukkan detail menu hidangan atau minuman baru untuk sistem Loving Nature &amp; Fortunate Coffee.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#7D6652] hover:bg-[#F5EDE2] hover:text-[#2D1B0E] cursor-pointer"
            aria-label="Tutup modal menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Nama Menu */}
          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Nama Menu <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Nasi Goreng Spesial"
              className="w-full rounded-xl border border-[#DFD2C3] bg-white px-3.5 py-2.5 text-sm text-[#2D1B0E] placeholder:text-[#B0A191] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
            />
          </div>

          {/* Kategori Menu */}
          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Kategori Menu <span className="text-red-500">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MenuCategory)}
              className="w-full rounded-xl border border-[#DFD2C3] bg-white px-3.5 py-2.5 text-sm text-[#2D1B0E] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20 cursor-pointer"
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Harga & Status Ketersediaan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
                Harga (Rp) <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center rounded-xl border border-[#DFD2C3] bg-white px-3.5 py-2.5 focus-within:border-[#6B4226] focus-within:ring-2 focus-within:ring-[#6B4226]/20">
                <span className="text-sm font-semibold text-[#7D6652] mr-2">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatPriceDisplay(priceInput)}
                  onChange={(e) => setPriceInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="25.000"
                  className="w-full text-sm font-semibold text-[#2D1B0E] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
                Status Ketersediaan
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsActive(true)}
                  className={`inline-flex items-center justify-center gap-1 rounded-full border py-2.5 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'border-[#16A34A] bg-[#F0FBF4] text-[#16793E]'
                      : 'border-[#E5D7C6] bg-white text-[#7D6652]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Aktif</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsActive(false)}
                  className={`inline-flex items-center justify-center gap-1 rounded-full border py-2.5 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    !isActive
                      ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                      : 'border-[#E5D7C6] bg-white text-[#7D6652]'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Tidak Aktif</span>
                </button>
              </div>
            </div>
          </div>

          {/* Deskripsi Menu */}
          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Deskripsi Menu
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tuliskan deskripsi bahan, rasa, atau catatan hidangan..."
              className="w-full rounded-xl border border-[#DFD2C3] bg-white px-3.5 py-2.5 text-sm text-[#2D1B0E] placeholder:text-[#B0A191] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20 resize-none"
            />
          </div>

          {/* Unggah Foto Menu */}
          <div>
            <label className="block text-xs font-bold text-[#2D1B0E] mb-1.5">
              Unggah Foto Menu
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFile(e.dataTransfer.files?.[0]);
              }}
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D8C5B0] bg-[#FAF4EC] px-4 py-5 text-center transition hover:border-[#6B4226] cursor-pointer"
            >
              {image ? (
                <div className="flex items-center gap-4">
                  <img
                    src={image}
                    alt="Preview menu"
                    className="h-16 w-16 rounded-xl object-cover border border-[#DFD2C3]"
                  />
                  <div className="text-left">
                    <div className="text-xs font-bold text-[#2D1B0E]">Foto menu terpilih</div>
                    <div className="text-[11px] text-[#7D6652] mt-0.5">
                      Klik atau seret foto lain untuk mengganti
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#5C381E] shadow-2xs">
                    <CloudUpload className="w-5 h-5" />
                  </div>
                  <div className="mt-2 text-xs font-bold text-[#2D1B0E]">
                    Klik atau seret foto hidangan ke sini
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8C7A68]">
                    Mendukung format PNG, JPG, JPEG (Maks. 5MB)
                  </div>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Save Button */}
          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-full bg-[#3E2414] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#2B170B] disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan Menu'}
          </button>
        </form>
      </div>
    </div>
  );
};
