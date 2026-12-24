import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Clock,
  Menu,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { BotanicalCornerAccents } from './components/BrandMark';
import { CategoryManagementPage } from './components/CategoryManagementPage';
import { IncomingOrdersPage } from './components/IncomingOrdersPage';
import { LoginPage } from './components/LoginPage';
import { MenuFormModal } from './components/MenuFormModal';
import { MenuManagementPage } from './components/MenuManagementPage';
import {
  AddTableModal,
  EditTableModal,
  OrderTicketModal,
  ReceiptModal,
} from './components/Modals';
import { OrderDetailPage } from './components/OrderDetailPage';
import { CreateCashierOrderModal } from './components/OrderModals';
import { Sidebar, type ActiveTab } from './components/Sidebar';
import { TableQRModal } from './components/TableQRModal';
import { TableStatusPage } from './components/TableStatusPage';
import { usePOSRealtime } from './hooks/usePOSRealtime';
import type { MenuCategory, MenuItem, Order, TableInfo } from './types/pos';
import { formatLiveWibDateTime } from './utils/format';
import { playNewOrderChime, unlockAudioContext } from './utils/sound';
import { SalesReportPage } from './components/SalesReportPage';

export function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [cashierUsername, setCashierUsername] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('orders');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<'all' | MenuCategory>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderDetailOrigin, setOrderDetailOrigin] = useState<'orders' | 'tables'>('orders');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newOrderToast, setNewOrderToast] = useState<Order | null>(null);

  // Modals state
  const [createOrderModalOpen, setCreateOrderModalOpen] = useState(false);
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenuItem, setEditingMenuItem] = useState<MenuItem | null>(null);
  const [addTableModalOpen, setAddTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<TableInfo | null>(null);
  const [qrModalTableNumber, setQrModalTableNumber] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [orderTicketOrders, setOrderTicketOrders] = useState<Order[]>([]);

  // Live clock
  const [clockLabel, setClockLabel] = useState(() => formatLiveWibDateTime(new Date()));
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockLabel(formatLiveWibDateTime(new Date()));
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const unlock = () => unlockAudioContext();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const handleUnauthorized = useCallback(() => {
    setAuthToken(null);
    setCashierUsername(null);
    setSelectedOrderId(null);
    setNewOrderToast(null);
    setMobileMenuOpen(false);
    setQrModalTableNumber(null);
    setEditingTable(null);
    setCreateOrderModalOpen(false);
  }, []);

  const handleLogout = useCallback(async () => {
    const token = authToken;
    handleUnauthorized();
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network errors on logout cleanup
      }
    }
  }, [authToken, handleUnauthorized]);

  const handleOrderCreated = useCallback(
    (order: Order) => {
      if (soundEnabled) {
        playNewOrderChime();
      }
      setNewOrderToast(order);
      window.setTimeout(() => {
        setNewOrderToast((curr) => (curr?.id === order.id ? null : curr));
      }, 7000);
    },
    [soundEnabled]
  );

  const {
    categories,
    menu,
    orders,
    tables,
    isLoading,
    isConnected,
    error,
    createCashierOrder,
    modifyOrderItems,
    cancelOrder,
    confirmPayment,
    markOrdersPrinted,
    addTable,
    updateTable,
    deleteTable,
    confirmTableClean,
    createMenu,
    updateMenu,
    toggleMenu,
    deleteMenu,
    createCategory,
    updateCategory,
    deleteCategory,
  } = usePOSRealtime({
    authToken,
    onOrderCreated: handleOrderCreated,
    onUnauthorized: handleUnauthorized,
  });

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Diproses').length,
    [orders]
  );

  const nextSuggestedTableNumber = useMemo(() => {
    const maxNum = tables.reduce((max, t) => Math.max(max, Number(t.number) || 0), 0);
    return String(maxNum + 1).padStart(2, '0');
  }, [tables]);

  const handleSaveMenu = async (payload: {
    id?: string;
    name: string;
    category: MenuCategory;
    price: number;
    description: string;
    image: string;
    isActive: boolean;
  }) => {
    if (payload.id) {
      await updateMenu(payload.id, {
        name: payload.name,
        category: payload.category,
        price: payload.price,
        description: payload.description,
        image: payload.image,
        isActive: payload.isActive,
      });
    } else {
      await createMenu({
        name: payload.name,
        category: payload.category,
        price: payload.price,
        description: payload.description,
        image: payload.image,
        isActive: payload.isActive,
      });
    }
  };

  const handleToggleSound = () => {
    unlockAudioContext();
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      playNewOrderChime();
    }
  };

  if (!authToken) {
    return (
      <LoginPage
        onLoginSuccess={({ token, username }) => {
          setAuthToken(token);
          setCashierUsername(username);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex loving-nature-canvas text-[#2D1B0E]">
      <BotanicalCornerAccents />

      {/* Left Navigation Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setSelectedOrderId(null);
        }}
        pendingOrdersCount={pendingOrdersCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        cashierName={cashierUsername || 'Kasir'}
        onLogout={handleLogout}
      />

      {/* Right Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Top Status & Utility Bar */}
        <header className="sticky top-0 z-20 border-b border-[#EAE0D2]/80 bg-[#FBF6EE]/90 backdrop-blur-md px-4 sm:px-8 py-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-xl border border-[#DFD2C3] bg-white p-2 text-[#3D2514] hover:bg-[#F7EBDD] cursor-pointer"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="inline-flex items-center gap-2 rounded-full border border-[#E6DACB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#3D2514] shadow-2xs">
                <span
                  className={`h-2 w-2 rounded-full ${isConnected ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                    }`}
                />
                <span>
                  {isConnected ? 'Sistem POS & Kasir Aktif' : 'Menyambung Ulang...'}
                </span>
              </div>

              <div className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#7D6652] tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>{clockLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleSound}
                title={
                  soundEnabled
                    ? 'Suara notifikasi order baru aktif (klik untuk tes / nonaktifkan)'
                    : 'Aktifkan suara notifikasi order baru'
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${soundEnabled
                  ? 'border-[#B6E2C5] bg-[#F0FBF4] text-[#16793E] hover:bg-[#E1F7E9]'
                  : 'border-[#DFD2C3] bg-white text-[#7D6652] hover:bg-[#F7EBDD]'
                  }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>
                  {soundEnabled ? 'Suara Order Aktif' : 'Suara Nonaktif'}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1440px] w-full mx-auto">
          {error && (
            <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-36 rounded-2xl border border-[#EAE0D3] bg-white/70 animate-pulse"
                />
              ))}
            </div>
          ) : selectedOrder ? (
            <OrderDetailPage
              order={selectedOrder}
              menu={menu}
              categories={categories}
              origin={orderDetailOrigin}
              onBack={() => {
                setSelectedOrderId(null);
                setActiveTab(orderDetailOrigin === 'tables' ? 'tables' : 'orders');
              }}
              onConfirmPayment={async (orderId, method) => {
                await confirmPayment(orderId, method);
              }}
              onModifyOrder={async (orderId, payload) => {
                await modifyOrderItems(orderId, payload);
              }}
              onCancelOrder={async (orderId, reason) => {
                await cancelOrder(orderId, reason);
              }}
              onOpenOrderTicket={(order) => setOrderTicketOrders([order])}
              onOpenReceipt={(order) => setReceiptOrder(order)}
            />
          ) : activeTab === 'orders' ? (
            <IncomingOrdersPage
              orders={orders}
              onSelectOrder={(id) => {
                setOrderDetailOrigin('orders');
                setSelectedOrderId(id);
              }}
              onPrintSelectedOrders={(selected) => setOrderTicketOrders(selected)}
              onOpenCreateOrder={() => setCreateOrderModalOpen(true)}
            />
          ) : activeTab === 'tables' ? (
            <TableStatusPage
              tables={tables}
              onViewOrder={(orderId) => {
                setOrderDetailOrigin('tables');
                setSelectedOrderId(orderId);
              }}
              onConfirmClean={async (tableNum) => {
                await confirmTableClean(tableNum);
              }}
              onOpenAddTable={() => setAddTableModalOpen(true)}
              onOpenEditTable={(table) => setEditingTable(table)}
              onDeleteTable={async (tableNum) => {
                await deleteTable(tableNum);
              }}
              onOpenQrModal={(tableNum) => setQrModalTableNumber(tableNum)}
            />
          ) : activeTab === 'menu' ? (
            <MenuManagementPage
              menu={menu}
              categories={categories}
              selectedCategory={menuCategoryFilter}
              onSelectCategory={setMenuCategoryFilter}
              onOpenAddMenu={() => {
                setEditingMenuItem(null);
                setMenuModalOpen(true);
              }}
              onOpenEditMenu={(item) => {
                setEditingMenuItem(item);
                setMenuModalOpen(true);
              }}
              onToggleAvailability={async (id) => {
                await toggleMenu(id);
              }}
              onDeleteMenu={async (id) => {
                await deleteMenu(id);
              }}
            />
          ) : activeTab === 'reports' ? (
            <SalesReportPage token={authToken} />
          ) : (
            <CategoryManagementPage
              categories={categories}
              menu={menu}
              onCreateCategory={async (name) => {
                await createCategory(name);
              }}
              onUpdateCategory={async (id, name) => {
                await updateCategory(id, name);
              }}
              onDeleteCategory={async (id) => {
                await deleteCategory(id);
              }}
              onViewCategoryMenu={(categoryName) => {
                setMenuCategoryFilter(categoryName);
                setActiveTab('menu');
              }}
            />
          )}
        </main>
      </div>

      {/* Real-Time New QR Order Notification Toast */}
      {newOrderToast && (
        <div className="fixed bottom-5 right-5 z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E5B869] bg-white p-4 shadow-2xl no-print">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E5A93B] text-[#2D1B0E]">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#2D1B0E]">
                  Pesanan Baru — Meja {newOrderToast.tableNumber}
                </div>
                <div className="mt-0.5 text-xs text-[#7D6652] font-code">
                  {newOrderToast.id} • {newOrderToast.items.reduce((s, i) => s + i.quantity, 0)} Item
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNewOrderToast(null)}
              className="rounded-full p-1 text-[#7D6652] hover:bg-[#F5EDE2] cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setOrderDetailOrigin('orders');
                setSelectedOrderId(newOrderToast.id);
                setActiveTab('orders');
                setNewOrderToast(null);
              }}
              className="rounded-full bg-[#6B4226] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#56331B] cursor-pointer"
            >
              Buka Pesanan
            </button>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-full bg-[#D97706] px-4 py-2 text-xs font-bold text-white shadow-lg no-print">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Mode Offline — Menggunakan cache lokal</span>
        </div>
      )}

      {/* Modals */}
      <CreateCashierOrderModal
        isOpen={createOrderModalOpen}
        orders={orders}
        tables={tables}
        menu={menu}
        categories={categories}
        onClose={() => setCreateOrderModalOpen(false)}
        onSubmit={async (payload) => {
          const created = await createCashierOrder(payload);
          if (created?.order?.id) {
            setOrderDetailOrigin('orders');
            setSelectedOrderId(created.order.id);
          }
        }}
      />

      <MenuFormModal
        isOpen={menuModalOpen}
        editingItem={editingMenuItem}
        categories={categories}
        onClose={() => {
          setMenuModalOpen(false);
          setEditingMenuItem(null);
        }}
        onSave={handleSaveMenu}
      />

      <AddTableModal
        isOpen={addTableModalOpen}
        suggestedNumber={nextSuggestedTableNumber}
        onClose={() => setAddTableModalOpen(false)}
        onAdd={async (num, cap, floor) => {
          const created = await addTable(num, cap, floor);
          if (created?.number) {
            setQrModalTableNumber(created.number);
          }
        }}
      />

      <EditTableModal
        table={editingTable}
        onClose={() => setEditingTable(null)}
        onSave={async (currentNumber, payload) => {
          await updateTable(currentNumber, payload);
        }}
      />

      {qrModalTableNumber && authToken && (
        <TableQRModal
          tableNumber={qrModalTableNumber}
          token={authToken}
          onClose={() => setQrModalTableNumber(null)}
        />
      )}

      <ReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />

      <OrderTicketModal
        orders={orderTicketOrders}
        onClose={() => setOrderTicketOrders([])}
        onMarkPrinted={async (orderIds) => {
          await markOrdersPrinted(orderIds);
        }}
      />
    </div>
  );
}

export default App;