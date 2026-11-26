import React, { useState } from 'react';
import { Download, MonitorDown, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD2C3] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C381E] shadow-xs transition hover:bg-[#F7EBDD] cursor-pointer whitespace-nowrap shrink-0"
        title="Install aplikasi ke perangkat kasir (Desktop / Tablet)"
      >
        <Download className="w-3.5 h-3.5 text-[#6B4226]" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E6DACB] bg-[#FFFDF9] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6B4226] text-white">
                  <MonitorDown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#2D1B0E]">Install Aplikasi Kasir</h3>
                  <p className="text-xs text-[#7D6652]">
                    Jalankan sebagai aplikasi desktop/tablet mandiri tanpa bilah browser
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1 text-[#7D6652] hover:bg-[#F3E8DB] cursor-pointer"
                aria-label="Tutup panduan install"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 rounded-xl bg-[#FAF4EC] p-4 text-sm text-[#4A3220]">
                <li>1. Ketuk tombol <strong>Bagikan (Share)</strong> di bilah Safari.</li>
                <li>2. Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                <li>3. Ketuk <strong>Tambah</strong> untuk membuka Fortunate Coffee POS layar penuh.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 rounded-xl bg-[#FAF4EC] p-4 text-sm text-[#4A3220]">
                <li>
                  1. Buka ikon <strong>Install / Aplikasi</strong> di sisi kanan address bar Chrome atau Edge.
                </li>
                <li>
                  2. Atau klik menu browser (<strong>⋮</strong>) → <strong>Simpan dan bagikan</strong> →{' '}
                  <strong>Install Fortunate Coffee POS</strong>.
                </li>
                <li>
                  3. Aplikasi akan terpasang di desktop/taskbar dengan dukungan offline & notifikasi pesanan real-time.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-full bg-[#6B4226] py-2.5 text-sm font-semibold text-white transition hover:bg-[#56331B] cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
