import { useState, useEffect, useCallback, useMemo } from 'react';
import { MenuItem, CartItem, OrderReceipt } from './types';
import { MENU_ITEMS as FALLBACK_MENU, CATEGORIES as FALLBACK_CATEGORIES } from './data/menuData';
import { WelcomeScreen } from './components/WelcomeScreen';
import { CatalogScreen } from './components/CatalogScreen';
import { MenuDetailScreen } from './components/MenuDetailScreen';
import { CartScreen } from './components/CartScreen';
import { ReceiptScreen } from './components/ReceiptScreen';
import {
  BackendOrderDTO,
  DynamicCategoryItem,
  fetchPublicCatalog,
  getApiBaseUrl,
  mapBackendOrderToReceipt,
  submitQrOrder,
  validateQrTableSession,
} from './services/api';

type ScreenType = 'welcome' | 'catalog' | 'detail' | 'cart' | 'receipt';

interface QrUrlParams {
  table: string;
  token: string;
}

const extractQrParamsFromUrl = (): QrUrlParams => {
  try {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const rawTable =
        searchParams.get('table') ||
        searchParams.get('meja') ||
        searchParams.get('t') ||
        '';
      const token = (searchParams.get('token') || '').trim();
      const cleaned = rawTable.trim().toUpperCase().replace(/^M/, '');
      const padded = cleaned.length === 1 ? `0${cleaned}` : cleaned || '';
      return { table: padded, token };
    }
  } catch (err) {
    console.error('Error parsing QR URL parameters:', err);
  }
  return { table: '', token: '' };
};

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('welcome');
  const [qrParams, setQrParams] = useState<QrUrlParams>(() =>
    extractQrParamsFromUrl()
  );
  const [tableNumber, setTableNumber] = useState<string>(qrParams.table || '05');
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [qrValidationError, setQrValidationError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Katalog menu & kategori dinamis dari PostgreSQL (tersinkronisasi otomatis dengan dashboard Kasir)
  const [menuItems, setMenuItems] = useState<MenuItem[]>(FALLBACK_MENU);
  const [categories, setCategories] = useState<DynamicCategoryItem[]>(
    FALLBACK_CATEGORIES
  );

  const menuMap = useMemo(
    () => new Map(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );

  const [selectedMenuItem, setSelectedMenuItem] = useState<MenuItem | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [latestBatchReceipt, setLatestBatchReceipt] =
    useState<OrderReceipt | null>(null);
  const [receiptViewMode, setReceiptViewMode] = useState<'final' | 'latest'>(
    'final'
  );

  const applyCatalogSnapshot = useCallback(
    (freshMenu: MenuItem[], freshCategories: DynamicCategoryItem[]) => {
      setMenuItems(freshMenu);
      setCategories(freshCategories);
      FALLBACK_MENU.splice(0, FALLBACK_MENU.length, ...freshMenu);

      // Sinkronkan item di keranjang jika kasir mengubah harga atau menonaktifkan/menghapus menu
      const freshMap = new Map(freshMenu.map((m) => [m.id, m]));
      setCart((prev) =>
        prev
          .filter((ci) => freshMap.has(ci.item.id))
          .map((ci) => ({
            ...ci,
            item: freshMap.get(ci.item.id)!,
          }))
      );

      // Jika sedang membuka halaman detail menu yang baru dihapus/dinonaktifkan kasir, kembali ke katalog
      setSelectedMenuItem((prev) => {
        if (!prev) return null;
        const updated = freshMap.get(prev.id);
        if (!updated) {
          setCurrentScreen('catalog');
          return null;
        }
        return updated;
      });
    },
    []
  );

  useEffect(() => {
    const handleUrlChange = () => {
      const detected = extractQrParamsFromUrl();
      setQrParams(detected);
      if (detected.table) setTableNumber(detected.table);
    };
    window.addEventListener('popstate', handleUrlChange);
    return () => window.removeEventListener('popstate', handleUrlChange);
  }, []);

  // 1. Validasi token QR meja & muat seluruh 12 kategori + 147 menu dari PostgreSQL
  useEffect(() => {
    let cancelled = false;

    async function initSessionAndMenu() {
      setIsInitializing(true);
      try {
        const catalog = await fetchPublicCatalog();
        if (!cancelled) {
          applyCatalogSnapshot(catalog.menu, catalog.categories);
        }

        if (!qrParams.table || !qrParams.token) {
          if (!cancelled) {
            setQrValidationError(
              'QR Code meja tidak valid atau parameter token tidak ditemukan. Silakan scan ulang QR Code pada meja Anda.'
            );
          }
          return;
        }

        const sessionRes = await validateQrTableSession(
          qrParams.table,
          qrParams.token
        );
        if (cancelled) return;

        if (!sessionRes.valid || !sessionRes.table) {
          setQrValidationError(
            sessionRes.error || 'Meja tidak ditemukan atau sedang nonaktif.'
          );
          return;
        }

        setQrValidationError(null);
        setTableNumber(sessionRes.table.number);
        setSessionToken(sessionRes.sessionToken ?? null);

        if (sessionRes.activeOrder) {
          const liveMap = new Map(catalog.menu.map((m) => [m.id, m]));
          const restoredReceipt = mapBackendOrderToReceipt(
            sessionRes.activeOrder,
            liveMap
          );
          setReceipt(restoredReceipt);
          setReceiptViewMode('final');
        } else {
          setReceipt(null);
          setLatestBatchReceipt(null);
        }
      } catch (err) {
        if (!cancelled) {
          setQrValidationError(
            err instanceof Error
              ? err.message
              : 'Gagal terhubung ke server cafe.'
          );
        }
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    }

    void initSessionAndMenu();
    return () => {
      cancelled = true;
    };
  }, [qrParams.table, qrParams.token, applyCatalogSnapshot]);

  // 2. Live sync real-time SSE + auto-sync saat tab aktif kembali
  useEffect(() => {
    if (!qrParams.table || !qrParams.token || qrValidationError) return;

    const reloadCatalog = () => {
      void fetchPublicCatalog()
        .then((fresh) => {
          applyCatalogSnapshot(fresh.menu, fresh.categories);
        })
        .catch((err) => console.error('Gagal menyegarkan katalog menu:', err));
    };

    const streamUrl = `${getApiBaseUrl()}/api/public/events/stream?table=${encodeURIComponent(
      qrParams.table
    )}&token=${encodeURIComponent(qrParams.token)}`;
    const es = new EventSource(streamUrl);

    es.addEventListener('order:updated', (rawEvt) => {
      try {
        const parsed = JSON.parse((rawEvt as MessageEvent).data) as {
          payload: { order: BackendOrderDTO };
        };
        const updated = mapBackendOrderToReceipt(parsed.payload.order, menuMap);
        setReceipt(updated);
      } catch (err) {
        console.error('Error handling order:updated SSE:', err);
      }
    });

    es.addEventListener('menu:created', reloadCatalog);
    es.addEventListener('menu:updated', reloadCatalog);
    es.addEventListener('menu:deleted', reloadCatalog);
    es.addEventListener('category:created', reloadCatalog);
    es.addEventListener('category:updated', reloadCatalog);
    es.addEventListener('category:deleted', reloadCatalog);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        reloadCatalog();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      es.close();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    qrParams.table,
    qrParams.token,
    qrValidationError,
    menuMap,
    applyCatalogSnapshot,
  ]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [currentScreen]);

  const handleAddToCart = (item: MenuItem, quantity = 1, note?: string) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex((c) => c.item.id === item.id);
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
          note: note !== undefined ? note : updated[existingIndex].note,
        };
        return updated;
      }
      return [...prev, { item, quantity, note: note || '' }];
    });
  };

  const handleUpdateCartQuantity = (itemId: string, change: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.item.id === itemId) {
            const newQty = c.quantity + change;
            return newQty > 0 ? { ...c, quantity: newQty } : null;
          }
          return c;
        })
        .filter((c): c is CartItem => c !== null)
    );
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((c) => c.item.id !== itemId));
  };

  const handleSelectItem = (item: MenuItem) => {
    setSelectedMenuItem(item);
    setCurrentScreen('detail');
  };

  const handleConfirmOrder = useCallback(
    async (customerData: { customerName: string; customerPhone: string }) => {
      if (isSubmitting) return;
      if (cart.length === 0) {
        if (receipt) {
          setReceiptViewMode('final');
          setCurrentScreen('receipt');
        }
        return;
      }

      if (receipt?.status === 'Selesai') {
        alert('Nota ini sudah lunas dan tidak dapat menerima tambahan pesanan.');
        return;
      }

      setIsSubmitting(true);
      try {
        const batchItems = cart.map((ci) => ({ ...ci }));
        const batchSubtotal = batchItems.reduce(
          (sum, item) => sum + item.item.price * item.quantity,
          0
        );
        const previousTotal = receipt?.total ?? 0;

        const response = await submitQrOrder({
          tableNumber,
          qrToken: qrParams.token,
          sessionToken,
          targetOrderId: receipt?.orderNumber,
          customerName: customerData.customerName,
          customerPhone: customerData.customerPhone,
          items: batchItems,
        });

        setSessionToken(response.sessionToken);
        const combinedReceipt = mapBackendOrderToReceipt(
          response.order,
          menuMap
        );

        if (!response.isNewOrder) {
          setLatestBatchReceipt({
            orderNumber: combinedReceipt.orderNumber,
            tableNumber: combinedReceipt.tableNumber,
            customerName: combinedReceipt.customerName,
            customerPhone: combinedReceipt.customerPhone,
            createdAt: combinedReceipt.createdAt,
            items: batchItems,
            subtotal: batchSubtotal,
            previousTotal,
            total: combinedReceipt.total,
            status: 'Menunggu Pembayaran',
            isAdditionalOrder: true,
          });
          setReceipt(combinedReceipt);
          setReceiptViewMode('latest');
        } else {
          setLatestBatchReceipt(null);
          setReceipt(combinedReceipt);
          setReceiptViewMode('final');
        }

        setCart([]);
        setCurrentScreen('receipt');
      } catch (err) {
        alert(
          err instanceof Error
            ? err.message
            : 'Gagal mengirim pesanan. Silakan coba lagi.'
        );
      } finally {
        setIsSubmitting(false);
      }
    }, [isSubmitting, cart, receipt, tableNumber, qrParams.token, sessionToken, menuMap]);

  const handleViewFinalReceipt = () => {
    setReceiptViewMode('final');
    setCurrentScreen('receipt');
  };

  const handleNewOrder = () => {
    if (receipt?.status === 'Selesai') {
      alert(
        'Nota sebelumnya sudah lunas. Silakan scan ulang QR Code meja untuk sesi pemesanan baru.'
      );
      return;
    }
    setCurrentScreen('catalog');
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#251811] flex items-center justify-center p-4">
        <div className="w-full max-w-md min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-6 text-center">
          <p className="text-sm font-medium text-[#5C4332]">
            Memvalidasi QR Code Meja...
          </p>
        </div>
      </div>
    );
  }

  if (qrValidationError) {
    return (
      <div className="min-h-screen bg-[#251811] flex items-center justify-center p-4">
        <div className="w-full max-w-md min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-6 text-center">
          <div className="bg-white border border-[#E5DDD3] rounded-2xl p-6 shadow-sm max-w-sm">
            <h2 className="text-lg font-bold text-[#2D1B0E] mb-2">
              Akses Meja Tidak Valid
            </h2>
            <p className="text-sm text-[#6B5344] leading-relaxed">
              {qrValidationError}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#251811] flex flex-col items-center justify-start antialiased font-sans">
      <div className="w-full max-w-md min-h-screen bg-[#FAF7F2] shadow-2xl relative flex flex-col overflow-x-clip">
        {currentScreen === 'welcome' && (
          <WelcomeScreen
            tableNumber={tableNumber}
            onStartOrder={() => setCurrentScreen('catalog')}
          />
        )}

        {currentScreen === 'catalog' && (
          <CatalogScreen
            tableNumber={tableNumber}
            menuItems={menuItems}
            categories={categories}
            cart={cart}
            existingReceipt={receipt}
            onSelectItem={handleSelectItem}
            onAddToCart={handleAddToCart}
            onUpdateCartQuantity={handleUpdateCartQuantity}
            onViewCart={() => setCurrentScreen('cart')}
            onViewReceipt={handleViewFinalReceipt}
          />
        )}

        {currentScreen === 'detail' && selectedMenuItem && (
          <MenuDetailScreen
            item={selectedMenuItem}
            initialQuantity={
              cart.find((c) => c.item.id === selectedMenuItem.id)?.quantity || 1
            }
            initialNote={
              cart.find((c) => c.item.id === selectedMenuItem.id)?.note || ''
            }
            onBack={() => setCurrentScreen('catalog')}
            onAddToCart={handleAddToCart}
          />
        )}

        {currentScreen === 'cart' && (
          <CartScreen
            tableNumber={tableNumber}
            cart={cart}
            existingReceipt={receipt}
            onBack={() => setCurrentScreen('catalog')}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveCartItem}
            onConfirmOrder={handleConfirmOrder}
            onNavigateToCatalog={() => setCurrentScreen('catalog')}
            onViewReceipt={handleViewFinalReceipt}
          />
        )}

        {currentScreen === 'receipt' &&
          (receiptViewMode === 'latest' && latestBatchReceipt
            ? latestBatchReceipt
            : receipt) && (
            <ReceiptScreen
              receipt={
                (receiptViewMode === 'latest' && latestBatchReceipt
                  ? latestBatchReceipt
                  : receipt)!
              }
              onBackToHome={() => setCurrentScreen('catalog')}
              onNewOrder={handleNewOrder}
            />
          )}
      </div>
    </div>
  );
}