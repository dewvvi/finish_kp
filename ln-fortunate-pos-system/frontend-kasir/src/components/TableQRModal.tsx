import React, { useEffect, useState } from 'react';
import { QrCode, Download, Printer, X, Copy, Check } from 'lucide-react';
import { apiFetch } from '../services/api';

interface TableQRModalProps {
  tableNumber: string;
  token: string;
  onClose: () => void;
}

interface QRPayload {
  tableNumber: string;
  tableCode: string;
  qrToken: string;
  orderUrl: string;
  dataUrl: string;
}

/**
 * Modal pratinjau, unduh PNG, dan cetak QR Code permanen untuk tiap meja.
 */
export const TableQRModal: React.FC<TableQRModalProps> = ({
  tableNumber,
  token,
  onClose,
}) => {
  const [qrData, setQrData] = useState<QRPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadQr = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<QRPayload>(
          `/api/qr-code/${encodeURIComponent(tableNumber)}`,
          {},
          token
        );
        if (!cancelled) {
          setQrData(res);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat QR Code meja.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadQr();
    return () => {
      cancelled = true;
    };
  }, [tableNumber, token]);

  const handleDownload = () => {
    if (!qrData) return;
    const link = document.createElement('a');
    link.href = qrData.dataUrl;
    link.download = `QR-Meja-${qrData.tableCode}.png`;
    link.click();
  };

  const handlePrint = () => {
    if (!qrData) return;
    const win = window.open('', '_blank', 'width=420,height=560');
    if (!win) return;
    win.document.write(`
      <html>
        <head><title>QR Meja ${qrData.tableNumber}</title></head>
        <body style="font-family: sans-serif; text-align: center; padding: 32px;">
          <h2 style="margin-bottom: 4px; color: #2D1B0E;">LN Fortunate Coffee</h2>
          <p style="margin-top: 0; color: #6B5344;">Scan untuk Memesan</p>
          <img src="${qrData.dataUrl}" style="width: 260px; height: 260px;" />
          <h1 style="margin: 12px 0 4px; color: #2D1B0E;">MEJA ${qrData.tableNumber}</h1>
          <p style="font-size: 11px; color: #8C7362; word-break: break-all;">${qrData.orderUrl}</p>
          <script>window.onload = () => { window.print(); window.close(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleCopyUrl = async () => {
    if (!qrData) return;
    await navigator.clipboard.writeText(qrData.orderUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-stone-900">QR Code Meja {tableNumber}</h3>
              <p className="text-xs text-stone-500">
                Link pemesanan tetap khusus untuk Meja {tableNumber}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-5 flex flex-col items-center">
          {loading ? (
            <div className="h-64 flex items-center justify-center text-sm text-stone-500">
              Menghasilkan QR Code...
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-red-50 text-red-700 text-sm text-center">
              {error}
            </div>
          ) : (
            qrData && (
              <>
                <div className="p-4 bg-[#FAF7F2] rounded-2xl border border-stone-200 shadow-inner">
                  <img
                    src={qrData.dataUrl}
                    alt={`QR Meja ${qrData.tableNumber}`}
                    className="w-56 h-56 object-contain"
                  />
                </div>
                <div className="mt-3 text-center">
                  <span className="inline-block px-3 py-1 rounded-full bg-stone-900 text-white text-xs font-bold tracking-wider">
                    MEJA {qrData.tableNumber} ({qrData.tableCode})
                  </span>
                </div>
                <div className="mt-3 w-full flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
                  <input
                    type="text"
                    readOnly
                    value={qrData.orderUrl}
                    className="bg-transparent text-xs text-stone-600 w-full outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="text-stone-500 hover:text-stone-900 shrink-0 cursor-pointer"
                    title="Salin URL QR"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </>
            )
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-stone-100">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!qrData}
            className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Unduh QR (.png)
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={!qrData}
            className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-amber-800 text-white text-xs font-semibold hover:bg-amber-900 disabled:opacity-50 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak QR
          </button>
        </div>
      </div>
    </div>
  );
};