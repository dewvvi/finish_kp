import React, { useState, useMemo, useEffect, useRef } from 'react';
import { BrandLogo } from './BrandLogo';
import { TableBadge } from './TableBadge';
import { MenuItem, CartItem, OrderReceipt } from '../types';
import { formatRupiah } from '../data/menuData';
import { DynamicCategoryItem, resolveMenuImageUrl } from '../services/api';
import { Search, Plus, Minus, ShoppingBag, ArrowRight, X, Sparkles, ReceiptText } from 'lucide-react';

interface CatalogScreenProps {
  tableNumber: string;
  customerName?: string | null;
  menuItems: MenuItem[];
  categories: DynamicCategoryItem[];
  cart: CartItem[];
  existingReceipt: OrderReceipt | null;
  onSelectItem: (item: MenuItem) => void;
  onAddToCart: (item: MenuItem, quantity?: number, note?: string) => void;
  onUpdateCartQuantity: (itemId: string, change: number) => void;
  onViewCart: () => void;
  onViewReceipt: () => void;
}

export const CatalogScreen: React.FC<CatalogScreenProps> = ({
  tableNumber,
  customerName,
  menuItems,
  categories,
  cart,
  existingReceipt,
  onSelectItem,
  onAddToCart,
  onUpdateCartQuantity,
  onViewCart,
  onViewReceipt,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>(
    categories[0]?.id || 'Noodles'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');

  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const categoryTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const isClickScrolling = useRef<boolean>(false);

  const totalItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );
  const totalPrice = useMemo(
    () => cart.reduce((sum, item) => sum + item.item.price * item.quantity, 0),
    [cart]
  );

  const existingReceiptItemsCount = useMemo(
    () =>
      existingReceipt
        ? existingReceipt.items.reduce((sum, item) => sum + item.quantity, 0)
        : 0,
    [existingReceipt]
  );

  const isSearching = searchQuery.trim().length > 0;

  // Hasil pencarian langsung membaca menuItems terbaru dari PostgreSQL
  const searchResults = useMemo(() => {
    if (!isSearching) return [];
    const q = searchQuery.toLowerCase().trim();
    return menuItems.filter((item) => {
      const nameMatch =
        item.name.toLowerCase().includes(q) ||
        (item.shortName ? item.shortName.toLowerCase().includes(q) : false);
      const categoryMatch =
        item.category.toLowerCase() === q ||
        (q.length >= 3 && item.category.toLowerCase().startsWith(q));
      return nameMatch || categoryMatch;
    });
  }, [menuItems, searchQuery, isSearching]);

  // Kelompokkan menu secara dinamis mengikuti seluruh kategori dari Kasir
  const itemsByCategory = useMemo(() => {
    const grouped: Record<string, MenuItem[]> = {};
    categories.forEach((cat) => {
      grouped[cat.id] = [];
    });

    menuItems.forEach((item) => {
      const matchedCat = categories.find(
        (c) => c.id.trim().toLowerCase() === item.category.trim().toLowerCase()
      );
      const key = matchedCat ? matchedCat.id : item.category;
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(item);
    });

    return grouped;
  }, [menuItems, categories]);

  // Hanya tampilkan kategori yang memiliki minimal 1 menu aktif
  const visibleCategories = useMemo(
    () => categories.filter((cat) => (itemsByCategory[cat.id]?.length ?? 0) > 0),
    [categories, itemsByCategory]
  );

  useEffect(() => {
    if (
      visibleCategories.length > 0 &&
      !visibleCategories.some((c) => c.id === activeCategory)
    ) {
      setActiveCategory(visibleCategories[0].id);
    }
  }, [visibleCategories, activeCategory]);

  const getItemCartQuantity = (itemId: string) => {
    const found = cart.find((c) => c.item.id === itemId);
    return found ? found.quantity : 0;
  };

  useEffect(() => {
    if (isSearching) return;

    const handleScroll = () => {
      if (isClickScrolling.current) return;

      const scrollPos = window.scrollY + 175;
      for (let i = visibleCategories.length - 1; i >= 0; i--) {
        const cat = visibleCategories[i];
        const sectionId = `section-${cat.id.toLowerCase().replace(/\s+/g, '-')}`;
        const el = document.getElementById(sectionId);
        if (el && el.offsetTop <= scrollPos) {
          setActiveCategory(cat.id);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isSearching, visibleCategories]);

  useEffect(() => {
    if (isSearching) return;
    const btn = categoryTabRefs.current[activeCategory];
    const container = categoryScrollRef.current;
    if (btn && container) {
      const containerRect = container.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const offset =
        btnRect.left -
        containerRect.left -
        container.clientWidth / 2 +
        btn.clientWidth / 2;

      container.scrollTo({
        left: container.scrollLeft + offset,
        behavior: 'smooth',
      });
    }
  }, [activeCategory, isSearching]);

  const handleCategoryClick = (catId: string) => {
    setActiveCategory(catId);
    isClickScrolling.current = true;

    const sectionId = `section-${catId.toLowerCase().replace(/\s+/g, '-')}`;
    const sectionEl = document.getElementById(sectionId);
    if (sectionEl) {
      const topBarOffset = 165;
      const elementPosition = sectionEl.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - topBarOffset;

      window.scrollTo({
        top: Math.max(0, offsetPosition),
        behavior: 'smooth',
      });
    }

    setTimeout(() => {
      isClickScrolling.current = false;
    }, 600);
  };

  const heroImageUrl = resolveMenuImageUrl('/assets/menu/noodles/lucky-noodle.jpg');

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#3D271D] pb-44 flex flex-col">
      <div className="fixed top-0 left-0 right-0 max-w-md mx-auto z-40 bg-[#FAF7F2] border-b border-[#EDE4D6]/90 shadow-xs">
        <div className="w-full">
          <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2">
            <BrandLogo size="sm" layout="horizontal" className="min-w-0" />
            <div className="flex items-center gap-1.5 shrink-0">
              {existingReceipt && (
                <button
                  type="button"
                  onClick={onViewReceipt}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#3D271D] hover:bg-[#2C1911] active:scale-95 text-white text-[11px] font-semibold shadow-2xs transition-all cursor-pointer"
                  title="Lihat Nota Final"
                >
                  <ReceiptText className="w-3.5 h-3.5" />
                  <span>Lihat Nota</span>
                </button>
              )}
              <TableBadge tableNumber={tableNumber} customerName={customerName} />
              
              
            </div>
          </div>

          <div className="px-4 pb-2.5">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#8A796C]">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari menu favorit kamu..."
                className="w-full pl-10 pr-9 py-2.5 rounded-full bg-white border border-[#E8DEC8] text-sm text-[#3D271D] placeholder-[#A09285] shadow-2xs focus:outline-hidden focus:ring-1.5 focus:ring-[#3D271D]/30 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#8A796C] hover:text-[#3D271D]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {!isSearching && (
            <div
              ref={categoryScrollRef}
              className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 pb-3 pt-0.5"
            >
              {visibleCategories.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    ref={(el) => {
                      categoryTabRefs.current[cat.id] = el;
                    }}
                    type="button"
                    onClick={() => handleCategoryClick(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer ${
                      isActive
                        ? 'bg-[#3D271D] text-white shadow-xs scale-[1.02]'
                        : 'bg-white text-[#5C4A3E] border border-[#E9DFCE] hover:bg-[#F5EFE5]'
                    }`}
                  >
                    {cat.emoji && <span className="text-xs">{cat.emoji}</span>}
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className={isSearching ? 'h-[110px]' : 'h-[156px]'} aria-hidden="true" />

      <main className="flex-1 px-4 pt-4 max-w-md mx-auto w-full">
        {isSearching && (
          <div>
            <div className="flex items-center justify-between mb-3.5 px-0.5">
              <div className="flex items-center gap-2">
                <span className="text-base">🔍</span>
                <h2 className="font-serif-brand font-bold text-base text-[#3D271D]">
                  Hasil Pencarian
                </h2>
              </div>
              <span className="text-xs text-[#806E61]">
                {searchResults.length} Menu Ditemukan
              </span>
            </div>

            {searchResults.length > 0 ? (
              <div className="grid grid-cols-2 gap-3.5">
                {searchResults.map((item) => {
                  const qtyInCart = getItemCartQuantity(item.id);

                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl p-2.5 flex flex-col justify-between border border-[#EDE2D2] shadow-2xs hover:shadow-xs transition-shadow"
                    >
                      <div
                        onClick={() => onSelectItem(item)}
                        className="relative cursor-pointer group"
                      >
                        <div className="w-full aspect-square rounded-xl overflow-hidden bg-[#F2ECE1]">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                        </div>
                        {item.tag && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#486B42] text-white text-[10px] font-semibold tracking-wide shadow-xs">
                            {item.tag}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-col flex-1 justify-between">
                        <h4
                          onClick={() => onSelectItem(item)}
                          className="font-medium text-xs text-[#3D271D] line-clamp-1 hover:underline cursor-pointer"
                          title={item.name}
                        >
                          {item.name}
                        </h4>

                        <div className="mt-2 pt-1 flex items-center justify-between">
                          <span className="font-semibold text-xs text-[#3D271D]">
                            {formatRupiah(item.price)}
                          </span>

                          {qtyInCart > 0 ? (
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#F5EFE5] text-[#3D271D] text-xs font-semibold">
                              <button
                                type="button"
                                onClick={() => onUpdateCartQuantity(item.id, -1)}
                                className="w-4 h-4 flex items-center justify-center hover:opacity-70 transition-opacity"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-3 text-center">{qtyInCart}</span>
                              <button
                                type="button"
                                onClick={() => onUpdateCartQuantity(item.id, 1)}
                                className="w-4 h-4 flex items-center justify-center hover:opacity-70 transition-opacity"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onAddToCart(item, 1)}
                              className="w-7 h-7 rounded-full bg-[#3D271D] hover:bg-[#2C1911] active:scale-90 text-white flex items-center justify-center shadow-xs transition-all cursor-pointer"
                              aria-label={`Tambah ${item.name}`}
                            >
                              <Plus className="w-4 h-4 stroke-[2.5]" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 px-4 bg-white/60 rounded-2xl border border-dashed border-[#DFD3C1] my-4">
                <span className="text-3xl">🍲</span>
                <p className="font-serif-brand font-bold text-sm text-[#3D271D] mt-2">
                  Menu tidak ditemukan
                </p>
                <p className="text-xs text-[#7E6C5E] mt-1">
                  Coba cari dengan kata kunci lain seperti "Noodles", "Soup", atau "Coffee".
                </p>
                <button
                  onClick={() => setSearchQuery('')}
                  className="mt-3 px-4 py-1.5 rounded-full text-xs font-semibold bg-[#EFE6D8] text-[#3D271D] hover:bg-[#E5D9C7]"
                >
                  Tampilkan Semua Menu
                </button>
              </div>
            )}
          </div>
        )}

        {!isSearching && (
          <>
            <div className="relative rounded-2xl bg-[#EFE6D8]/85 border border-[#E4D8C5] p-4 mb-6 overflow-hidden flex items-center justify-between shadow-2xs">
              <div className="relative z-10 max-w-[58%]">
                <div className="flex items-center gap-1 text-[#486B42] mb-1">
                  <Sparkles className="w-3 h-3 text-[#B09B7A]" />
                </div>
                <h3 className="font-serif-brand text-lg font-bold text-[#3D271D] leading-snug">
                  Good Food, <br />
                  <span className="italic text-[#486B42] font-semibold">Good Mood</span>
                </h3>
                <p className="text-[11px] text-[#786658] mt-1 font-medium">
                  at Fortunate Coffee
                </p>
              </div>

              <div className="relative z-10 shrink-0">
                <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-white shadow-md">
                  <img
                    src={heroImageUrl}
                    alt="Featured Dish"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <span className="absolute -bottom-1 -left-2 text-sm select-none">🌿</span>
              </div>
            </div>

            <div className="space-y-8">
              {visibleCategories.map((cat) => {
                const sectionItems = itemsByCategory[cat.id] || [];
                const sectionId = `section-${cat.id.toLowerCase().replace(/\s+/g, '-')}`;

                return (
                  <section
                    key={cat.id}
                    id={sectionId}
                    className="scroll-mt-44"
                  >
                    <div className="flex items-center justify-between mb-3 px-0.5 border-b border-[#EFE5D7]/80 pb-2">
                      <div className="flex items-center gap-2">
                        {cat.emoji && <span className="text-base">{cat.emoji}</span>}
                        <h2 className="font-serif-brand font-bold text-base text-[#3D271D]">
                          {cat.label}
                        </h2>
                        <span className="text-[11px] text-[#9A8778] font-normal">
                          ({sectionItems.length})
                        </span>
                      </div>
                      <span className="text-[11px] text-[#867568] font-medium">
                        Loving Nature
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      {sectionItems.map((item) => {
                        const qtyInCart = getItemCartQuantity(item.id);

                        return (
                          <div
                            key={item.id}
                            className="bg-white rounded-2xl p-2.5 flex flex-col justify-between border border-[#EDE2D2] shadow-2xs hover:shadow-xs transition-shadow"
                          >
                            <div
                              onClick={() => onSelectItem(item)}
                              className="relative cursor-pointer group"
                            >
                              <div className="w-full aspect-square rounded-xl overflow-hidden bg-[#F2ECE1]">
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  loading="lazy"
                                />
                              </div>
                              {item.tag && (
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#486B42] text-white text-[10px] font-semibold tracking-wide shadow-xs">
                                  {item.tag}
                                </span>
                              )}
                            </div>

                            <div className="mt-2.5 flex flex-col flex-1 justify-between">
                              <h4
                                onClick={() => onSelectItem(item)}
                                className="font-medium text-xs text-[#3D271D] line-clamp-1 hover:underline cursor-pointer"
                                title={item.name}
                              >
                                {item.name}
                              </h4>

                              <div className="mt-2 pt-1 flex items-center justify-between">
                                <span className="font-semibold text-xs text-[#3D271D]">
                                  {formatRupiah(item.price)}
                                </span>

                                {qtyInCart > 0 ? (
                                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#F5EFE5] text-[#3D271D] text-xs font-semibold">
                                    <button
                                      type="button"
                                      onClick={() => onUpdateCartQuantity(item.id, -1)}
                                      className="w-4 h-4 flex items-center justify-center hover:opacity-70 transition-opacity"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-3 text-center">{qtyInCart}</span>
                                    <button
                                      type="button"
                                      onClick={() => onUpdateCartQuantity(item.id, 1)}
                                      className="w-4 h-4 flex items-center justify-center hover:opacity-70 transition-opacity"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onAddToCart(item, 1)}
                                    className="w-7 h-7 rounded-full bg-[#3D271D] hover:bg-[#2C1911] active:scale-90 text-white flex items-center justify-center shadow-xs transition-all cursor-pointer"
                                    aria-label={`Tambah ${item.name}`}
                                  >
                                    <Plus className="w-4 h-4 stroke-[2.5]" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </>
        )}
      </main>

      {totalItemsCount > 0 ? (
        <div className="fixed bottom-4 left-0 right-0 z-40 px-4 flex justify-center pointer-events-none">
          <div className="w-full max-w-sm pointer-events-auto bg-[#F7EFE4] border border-[#E9DFCE] rounded-full p-2 pl-3 shadow-xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-3 duration-200">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#3D271D] shadow-2xs">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] text-[#7A695B] leading-none">
                  {existingReceipt
                    ? `${totalItemsCount} Menu Tambahan`
                    : `${totalItemsCount} Menu`}
                </span>
                <span className="font-bold text-xs text-[#3D271D] mt-0.5">
                  {formatRupiah(totalPrice)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onViewCart}
              className="py-2.5 px-4 rounded-full bg-[#3D271D] hover:bg-[#2C1911] active:scale-95 text-white text-xs font-medium flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <span>{isSearching ? 'Lihat Keranjang' : 'Ringkasan Pesanan'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : existingReceipt ? (
        <div className="fixed bottom-4 left-0 right-0 z-40 px-4 flex justify-center pointer-events-none">
          <div className="w-full max-w-sm pointer-events-auto bg-[#F7EFE4] border border-[#E9DFCE] rounded-full p-2 pl-3 shadow-xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-3 duration-200">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#486B42] shadow-2xs">
                <ReceiptText className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] text-[#7A695B] leading-none">
                  Nota Aktif ({existingReceiptItemsCount} Menu)
                </span>
                <span className="font-bold text-xs text-[#3D271D] mt-0.5">
                  {formatRupiah(existingReceipt.total)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onViewReceipt}
              className="py-2.5 px-4 rounded-full bg-[#3D271D] hover:bg-[#2C1911] active:scale-95 text-white text-xs font-medium flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <span>Lihat Nota</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};