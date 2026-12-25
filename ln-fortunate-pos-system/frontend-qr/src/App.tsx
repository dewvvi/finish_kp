import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { MenuItem, CartItem, OrderReceipt } from './types';
import { MENU_ITEMS as FALLBACK_MENU, CATEGORIES as FALLBACK_CATEGORIES } from './data/menuData';
import { WelcomeScreen } from './components/WelcomeScreen';
import { CatalogScreen } from './components/CatalogScreen';
import { MenuDetailScreen } from './components/MenuDetailScreen';
import { CartScreen } from './components/CartScreen';
import { ReceiptScreen } from './components/ReceiptScreen';
import {
  CustomerIdentityModal,
  JoinSessionModal,
  SessionExpiredNoticeModal,
  SessionExpiryWarningModal,
} from './components/TableSessionModals';
import {
  BackendOrderDTO,
  DynamicCategoryItem,
  QrApiError,
  claimTableSession,
  fetchPublicCatalog,
  getApiBaseUrl,
  joinTableSession,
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

interface StoredTableSession {
  sessionToken: string;
  holderName: string;
  hasSubmittedOrder: boolean;
  expiresAt: string | null;
}

function getSessionStorageKey(table: string, token: string): string | null {
  if (!table || !token) return null;
  return `ln_qr_table_session_v1:${table}:${token}`;
}

function loadStoredSession(key: string | null): StoredTableSession | null {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTableSession>;
    if (!parsed.sessionToken) return null;
    return {
      sessionToken: parsed.sessionToken,
      holderName: parsed.holderName ?? '',
      hasSubmittedOrder: Boolean(parsed.hasSubmittedOrder),
      expiresAt: parsed.expiresAt ?? null,
    };
  } catch {
    return null;
  }
}

function saveStoredSession(key: string | null, data: StoredTableSession): void {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Abaikan jika penyimpanan penuh
  }
}

function clearStoredSession(key: string | null): void {
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Abaikan
  }
}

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
  const storageKey = useMemo(
    () => getSessionStorageKey(qrParams.table, qrParams.token),
    [qrParams.table, qrParams.token]
  );

  const [sessionHolderName, setSessionHolderName] = useState<string | null>(null);
  const [isSessionAuthorized, setIsSessionAuthorized] = useState<boolean>(false);
  const [hasSubmittedThisDevice, setHasSubmittedThisDevice] =
    useState<boolean>(false);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [showExpiryWarning, setShowExpiryWarning] = useState<boolean>(false);
  const [expiryWarningDismissed, setExpiryWarningDismissed] =
    useState<boolean>(false);
  const [showExpiredNotice, setShowExpiredNotice] = useState<boolean>(false);

  const [showIdentityModal, setShowIdentityModal] = useState<boolean>(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [isClaimingSession, setIsClaimingSession] = useState<boolean>(false);

  const [joinModalState, setJoinModalState] = useState<{
    holderName: string;
    hasActiveOrder: boolean;
    returnTo: 'catalog' | 'stay';
  } | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isJoiningSession, setIsJoiningSession] = useState<boolean>(false);

  const storedSessionRef = useRef<StoredTableSession | null>(null);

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
      if (!qrParams.table || !qrParams.token) {
        setQrValidationError(
          'Token QR meja tidak ditemukan. Silakan scan ulang QR Code pada meja.'
        );
        setIsInitializing(false);
        return;
      }

      setIsInitializing(true);
      try {
        const saved = loadStoredSession(storageKey);
        storedSessionRef.current = saved;

        const [catalog, sessionRes] = await Promise.all([
          fetchPublicCatalog(),
          validateQrTableSession(
            qrParams.table,
            qrParams.token,
            saved?.sessionToken
          ),
        ]);
        if (cancelled) return;

        if (!sessionRes.valid || !sessionRes.table) {
          setQrValidationError(
            sessionRes.error || 'Meja tidak ditemukan atau sedang nonaktif.'
          );
          return;
        }

        applyCatalogSnapshot(catalog.menu, catalog.categories);
        setQrValidationError(null);
        setTableNumber(sessionRes.table.number);

        if (sessionRes.serverNow) {
          setClockOffsetMs(Date.parse(sessionRes.serverNow) - Date.now());
        }

        setSessionHolderName(sessionRes.holderName ?? null);

        if (sessionRes.isSessionAuthorized && saved?.sessionToken) {
          setSessionToken(saved.sessionToken);
          setIsSessionAuthorized(true);
          setSessionExpiresAt(
            sessionRes.hasActiveOrder ? null : (sessionRes.expiresAt ?? null)
          );
          const submittedFlag = Boolean(
            sessionRes.hasActiveOrder && saved.hasSubmittedOrder
          );
          setHasSubmittedThisDevice(submittedFlag);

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

          saveStoredSession(storageKey, {
            sessionToken: saved.sessionToken,
            holderName: sessionRes.holderName ?? saved.holderName,
            hasSubmittedOrder: submittedFlag,
            expiresAt: sessionRes.hasActiveOrder
              ? null
              : (sessionRes.expiresAt ?? null),
          });
        } else {
          clearStoredSession(storageKey);
          storedSessionRef.current = null;
          setSessionToken(null);
          setIsSessionAuthorized(false);
          setHasSubmittedThisDevice(false);
          setSessionExpiresAt(null);
          setReceipt(null);
          setLatestBatchReceipt(null);
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Error initializing QR session/menu:', err);
        setQrValidationError(
          'Tidak dapat terhubung ke server restoran. Pastikan backend aktif lalu muat ulang halaman.'
        );
      } finally {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }
    }

    void initSessionAndMenu();
    return () => {
      cancelled = true;
    };
  }, [qrParams.table, qrParams.token, storageKey, applyCatalogSnapshot]);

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

    const handleOrderEvent = (rawEvt: Event) => {
      try {
        const parsed = JSON.parse((rawEvt as MessageEvent).data) as {
          payload: { order: BackendOrderDTO };
        };
        const backendOrder = parsed.payload.order;
        if (backendOrder.status === 'Diproses') {
          setSessionExpiresAt(null);
          setShowExpiryWarning(false);
          setReceipt(mapBackendOrderToReceipt(backendOrder, menuMap));
          setReceiptViewMode('final');
          setLatestBatchReceipt(null);
          if (storedSessionRef.current) {
            const nextStored: StoredTableSession = {
              ...storedSessionRef.current,
              expiresAt: null,
            };
            storedSessionRef.current = nextStored;
            saveStoredSession(storageKey, nextStored);
          }
        } else if (backendOrder.status === 'Selesai') {
          setSessionExpiresAt(null);
          setShowExpiryWarning(false);
          setReceipt(mapBackendOrderToReceipt(backendOrder, menuMap));
          setReceiptViewMode('final');
          setLatestBatchReceipt(null);
          clearStoredSession(storageKey);
          storedSessionRef.current = null;
        } else if (backendOrder.status === 'Dibatalkan') {
          setSessionExpiresAt(null);
          setShowExpiryWarning(false);
          clearStoredSession(storageKey);
          storedSessionRef.current = null;
          setSessionToken(null);
          setIsSessionAuthorized(false);
          setHasSubmittedThisDevice(false);
          setReceipt(null);
          setLatestBatchReceipt(null);
        }
      } catch (err) {
        console.error('Error handling order SSE:', err);
      }
    };

    es.addEventListener('order:created', handleOrderEvent);
    es.addEventListener('order:updated', handleOrderEvent);

    es.addEventListener('menu:created', reloadCatalog);
    es.addEventListener('menu:updated', reloadCatalog);
    es.addEventListener('menu:deleted', reloadCatalog);
    es.addEventListener('category:created', reloadCatalog);
    es.addEventListener('category:updated', reloadCatalog);
    es.addEventListener('category:deleted', reloadCatalog);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        reloadCatalog();
        if (storedSessionRef.current?.sessionToken) {
          void validateQrTableSession(
            qrParams.table,
            qrParams.token,
            storedSessionRef.current.sessionToken
          ).then((fresh) => {
            if (fresh.serverNow) {
              setClockOffsetMs(Date.parse(fresh.serverNow) - Date.now());
            }
            if (fresh.valid && fresh.hasActiveOrder) {
              setSessionExpiresAt(null);
              setShowExpiryWarning(false);
            } else if (
              fresh.valid &&
              !fresh.hasActiveSession &&
              !fresh.isSessionAuthorized
            ) {
              setSessionExpiresAt(null);
            }
          });
        }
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
    storageKey,
    qrValidationError,
    menuMap,
    applyCatalogSnapshot,
  ]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [currentScreen]);

  const resetToExpiredWelcome = useCallback(() => {
    clearStoredSession(storageKey);
    storedSessionRef.current = null;
    setSessionToken(null);
    setSessionHolderName(null);
    setIsSessionAuthorized(false);
    setHasSubmittedThisDevice(false);
    setSessionExpiresAt(null);
    setShowExpiryWarning(false);
    setExpiryWarningDismissed(false);
    setShowIdentityModal(false);
    setJoinModalState(null);
    setCart([]);
    setReceipt(null);
    setLatestBatchReceipt(null);
    setCurrentScreen('welcome');
    setShowExpiredNotice(true);
  }, [storageKey]);

  // Countdown 30 menit (hanya saat sesi aktif tapi belum ada pesanan di meja)
  useEffect(() => {
    if (!isSessionAuthorized || !sessionExpiresAt || receipt) {
      setShowExpiryWarning(false);
      return;
    }

    const expiryMs = Date.parse(sessionExpiresAt);
    if (!Number.isFinite(expiryMs)) return;

    const tick = () => {
      const left = expiryMs - (Date.now() + clockOffsetMs);
      setRemainingMs(left);
      if (left <= 0) {
        resetToExpiredWelcome();
        return;
      }
      if (left <= 10 * 60 * 1000 && !expiryWarningDismissed) {
        setShowExpiryWarning(true);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [
    isSessionAuthorized,
    sessionExpiresAt,
    receipt,
    clockOffsetMs,
    expiryWarningDismissed,
    resetToExpiredWelcome,
  ]);

  const handleStartOrder = useCallback(async () => {
    setShowExpiredNotice(false);
    setIdentityError(null);
    setJoinError(null);

    try {
      const fresh = await validateQrTableSession(
        qrParams.table,
        qrParams.token,
        storedSessionRef.current?.sessionToken
      );

      if (!fresh.valid) {
        setQrValidationError(fresh.error || 'QR Code meja tidak valid.');
        return;
      }
      if (fresh.serverNow) {
        setClockOffsetMs(Date.parse(fresh.serverNow) - Date.now());
      }

      if (fresh.isSessionAuthorized && storedSessionRef.current?.sessionToken) {
        setSessionExpiresAt(fresh.hasActiveOrder ? null : (fresh.expiresAt ?? null));
        setCurrentScreen('catalog');
        return;
      }

      if (fresh.hasActiveSession) {
        setSessionHolderName(fresh.holderName ?? `Meja ${tableNumber}`);
        setJoinModalState({
          holderName: fresh.holderName ?? `Meja ${tableNumber}`,
          hasActiveOrder: Boolean(fresh.hasActiveOrder),
          returnTo: 'catalog',
        });
        return;
      }

      setShowIdentityModal(true);
    } catch {
      setShowIdentityModal(true);
    }
  }, [qrParams.table, qrParams.token, tableNumber]);

  const handleClaimSession = useCallback(
    async (customerData: { customerName: string; customerPhone: string }) => {
      if (isClaimingSession) return;
      setIsClaimingSession(true);
      setIdentityError(null);
      try {
        const claimed = await claimTableSession({
          tableNumber,
          qrToken: qrParams.token,
          customerName: customerData.customerName,
          customerPhone: customerData.customerPhone,
        });

        const nextStored: StoredTableSession = {
          sessionToken: claimed.sessionToken,
          holderName: claimed.holderName,
          hasSubmittedOrder: false,
          expiresAt: claimed.expiresAt,
        };
        storedSessionRef.current = nextStored;
        saveStoredSession(storageKey, nextStored);

        setClockOffsetMs(Date.parse(claimed.serverNow) - Date.now());
        setSessionToken(claimed.sessionToken);
        setSessionHolderName(claimed.holderName);
        setIsSessionAuthorized(true);
        setHasSubmittedThisDevice(false);
        setSessionExpiresAt(claimed.expiresAt);
        setExpiryWarningDismissed(false);
        setShowExpiryWarning(false);
        setShowIdentityModal(false);
        setCurrentScreen('catalog');
      } catch (err) {
        if (err instanceof QrApiError && err.code === 'SESSION_EXISTS') {
          if (err.serverNow) {
            setClockOffsetMs(Date.parse(err.serverNow) - Date.now());
          }
          setShowIdentityModal(false);
          setJoinError(null);
          setJoinModalState({
            holderName: err.holderName || `Meja ${tableNumber}`,
            hasActiveOrder: Boolean(err.hasActiveOrder),
            returnTo: 'catalog',
          });
          return;
        }
        setIdentityError(
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan data pemesan. Silakan coba lagi.'
        );
      } finally {
        setIsClaimingSession(false);
      }
    },
    [isClaimingSession, tableNumber, qrParams.token, storageKey]
  );

  const handleJoinSession = useCallback(async () => {
    if (isJoiningSession || !joinModalState) return;
    setIsJoiningSession(true);
    setJoinError(null);
    try {
      const joined = await joinTableSession({
        tableNumber,
        qrToken: qrParams.token,
      });

      const nextStored: StoredTableSession = {
        sessionToken: joined.sessionToken,
        holderName: joined.holderName,
        hasSubmittedOrder: false,
        expiresAt: joined.hasActiveOrder ? null : joined.expiresAt,
      };
      storedSessionRef.current = nextStored;
      saveStoredSession(storageKey, nextStored);

      setClockOffsetMs(Date.parse(joined.serverNow) - Date.now());
      setSessionToken(joined.sessionToken);
      setSessionHolderName(joined.holderName);
      setIsSessionAuthorized(true);
      setHasSubmittedThisDevice(false);
      setSessionExpiresAt(joined.hasActiveOrder ? null : joined.expiresAt);
      setExpiryWarningDismissed(false);
      setShowExpiryWarning(false);

      if (joined.activeOrder) {
        setReceipt(mapBackendOrderToReceipt(joined.activeOrder, menuMap));
        setReceiptViewMode('final');
        setLatestBatchReceipt(null);
      } else {
        setReceipt(null);
        setLatestBatchReceipt(null);
      }

      const target = joinModalState.returnTo;
      setJoinModalState(null);
      if (target === 'catalog') {
        setCurrentScreen('catalog');
      }
    } catch (err) {
      if (err instanceof QrApiError && err.code === 'SESSION_EXPIRED') {
        setJoinModalState(null);
        setIdentityError(
          'Sesi sebelumnya telah berakhir. Silakan isi data Anda.'
        );
        setShowIdentityModal(true);
        return;
      }
      setJoinError(
        err instanceof Error
          ? err.message
          : 'Gagal bergabung ke sesi meja. Silakan coba lagi.'
      );
    } finally {
      setIsJoiningSession(false);
    }
  }, [isJoiningSession, joinModalState, tableNumber, qrParams.token, storageKey, menuMap]);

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

  const handleConfirmOrder = useCallback(async () => {
    if (isSubmitting) return;
    if (cart.length === 0) {
      if (receipt && hasSubmittedThisDevice) {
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

      const response = await submitQrOrder({
        tableNumber,
        qrToken: qrParams.token,
        sessionToken,
        items: batchItems,
      });

      const combinedReceipt = mapBackendOrderToReceipt(response.order, menuMap);
      const nextStored: StoredTableSession = {
        sessionToken: response.sessionToken,
        holderName:
          combinedReceipt.customerName || sessionHolderName || `Meja ${tableNumber}`,
        hasSubmittedOrder: true,
        expiresAt: null,
      };
      storedSessionRef.current = nextStored;
      saveStoredSession(storageKey, nextStored);

      setSessionToken(response.sessionToken);
      setSessionHolderName(nextStored.holderName);
      setSessionExpiresAt(null);
      setShowExpiryWarning(false);
      setHasSubmittedThisDevice(true);
      setLatestBatchReceipt(null);
      setReceipt(combinedReceipt);
      setReceiptViewMode('final');
      setCart([]);
      setCurrentScreen('receipt');
    } catch (err) {
      if (err instanceof QrApiError) {
        if (err.code === 'JOIN_REQUIRED') {
          if (err.serverNow) {
            setClockOffsetMs(Date.parse(err.serverNow) - Date.now());
          }
          setJoinError(null);
          setJoinModalState({
            holderName: err.holderName || `Meja ${tableNumber}`,
            hasActiveOrder: Boolean(err.hasActiveOrder),
            returnTo: 'stay',
          });
          return;
        }
        if (err.code === 'SESSION_EXPIRED') {
          resetToExpiredWelcome();
          return;
        }
      }
      alert(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim pesanan. Silakan coba lagi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [
    isSubmitting,
    cart,
    receipt,
    hasSubmittedThisDevice,
    tableNumber,
    qrParams.token,
    sessionToken,
    sessionHolderName,
    storageKey,
    menuMap,
    resetToExpiredWelcome,
  ]);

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
            onStartOrder={handleStartOrder}
          />
        )}

        {currentScreen === 'catalog' && (
          <CatalogScreen
            tableNumber={tableNumber}
            customerName={sessionHolderName}
            menuItems={menuItems}
            categories={categories}
            cart={cart}
            existingReceipt={hasSubmittedThisDevice ? receipt : null}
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
            existingReceipt={hasSubmittedThisDevice ? receipt : null}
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

        {showIdentityModal && (
          <CustomerIdentityModal
            tableNumber={tableNumber}
            isSubmitting={isClaimingSession}
            errorMsg={identityError}
            onClose={() => {
              setShowIdentityModal(false);
              setIdentityError(null);
            }}
            onSubmit={handleClaimSession}
          />
        )}

        {joinModalState && (
          <JoinSessionModal
            tableNumber={tableNumber}
            holderName={joinModalState.holderName}
            hasActiveOrder={joinModalState.hasActiveOrder}
            isJoining={isJoiningSession}
            errorMsg={joinError}
            onJoin={handleJoinSession}
          />
        )}

        {showExpiryWarning && !receipt && (
          <SessionExpiryWarningModal
            remainingMs={remainingMs}
            onAcknowledge={() => {
              setExpiryWarningDismissed(true);
              setShowExpiryWarning(false);
            }}
          />
        )}

        {showExpiredNotice && (
          <SessionExpiredNoticeModal
            onClose={() => setShowExpiredNotice(false)}
          />
        )}
      </div>
    </div>
  );
}