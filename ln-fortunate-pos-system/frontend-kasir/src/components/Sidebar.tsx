import React from 'react';
import { BarChart3, BookOpen, ClipboardList, Armchair, LogOut, Tags, User, X } from 'lucide-react';
import { BrandLogoMark } from './BrandMark';

export type ActiveTab = 'orders' | 'tables' | 'menu' | 'categories' | 'reports';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  pendingOrdersCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  cashierName: string;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  pendingOrdersCount,
  mobileOpen,
  onCloseMobile,
  cashierName,
  onLogout,
}) => {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
      {
        id: 'orders',
        label: 'Pesanan Masuk',
        icon: <ClipboardList className="w-[18px] h-[18px]" />,
        badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
      },
      {
        id: 'tables',
        label: 'Status Meja',
        icon: <Armchair className="w-[18px] h-[18px]" />,
      },
      {
        id: 'menu',
        label: 'Kelola Menu',
        icon: <BookOpen className="w-[18px] h-[18px]" />,
      },
      {
        id: 'categories',
        label: 'Kelola Kategori',
        icon: <Tags className="w-[18px] h-[18px]" />,
      },
      {
        id: 'reports',
        label: 'Laporan',
        icon: <BarChart3 className="w-[18px] h-[18px]" />,
      },
    ];

  const handleSelect = (id: ActiveTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#F7EBDD] border-r border-[#EAE0D2] select-none">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 pt-6 pb-5">
          <div className="flex items-center gap-3">
            <BrandLogoMark className="w-11 h-11 shrink-0" />
            <div className="min-w-0">
              <div className="text-[17px] font-bold tracking-tight text-[#2D1B0E] leading-tight">
                Fortunate Coffee
              </div>
              <div className="text-[10px] font-semibold tracking-[0.14em] text-[#7D6652] uppercase mt-0.5">
                LOVING NATURE
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-[#5C381E] hover:bg-[#EADACA] cursor-pointer"
            aria-label="Tutup menu navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mx-5 border-b border-[#E5D7C6] mb-4" />

        {/* Navigation Links */}
        <nav className="px-3 space-y-1.5" aria-label="Navigasi Utama">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-full text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${isActive
                    ? 'bg-[#6B4226] text-white shadow-sm'
                    : 'text-[#4A3220] hover:bg-[#EFE1D0]'
                  }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`tabular-nums text-[11px] font-bold px-2 py-0.5 rounded-full ${isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#E5A93B]/25 text-[#784A0A]'
                      }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Cashier Card */}
      <div className="p-3">
        <div className="w-full flex items-center justify-between gap-2.5 rounded-2xl border border-[#E5D9CA] bg-[#FBF7F2] px-3.5 py-3 shadow-xs text-left">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3A2212] text-white">
              <User className="w-4 h-4" />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#FBF7F2] bg-[#16A34A]" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#2D1B0E] truncate" title={cashierName}>
                {cashierName}
              </div>
              <div className="flex items-center gap-1 text-[11px] font-semibold text-[#16793E]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                <span>Online</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Keluar dari sesi kasir"
            aria-label="Keluar dari sesi kasir"
            className="inline-flex items-center gap-1 rounded-full border border-[#DFD2C3] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#5C381E] hover:bg-[#F5E9DA] hover:text-[#2D1B0E] transition cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Permanent Sidebar */}
      <aside className="hidden lg:block w-[250px] shrink-0 h-screen sticky top-0 z-20 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[264px] max-w-[82vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
