import React, { useState } from 'react';
import { Clock, Users, X } from 'lucide-react';
import { TableIcon } from './TableBadge';

function normalizeLocalPhoneDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }
  return digits.slice(0, 13);
}

function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface CustomerIdentityModalProps {
  tableNumber: string;
  isSubmitting: boolean;
  errorMsg?: string | null;
  onClose: () => void;
  onSubmit: (data: { customerName: string; customerPhone: string }) => void;
}

export const CustomerIdentityModal: React.FC<CustomerIdentityModalProps> = ({
  tableNumber,
  isSubmitting,
  errorMsg,
  onClose,
  onSubmit,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhoneDigits, setCustomerPhoneDigits] = useState('');

  const trimmedName = customerName.trim();
  const isNameValid = trimmedName.length > 0 && trimmedName.length <= 100;
  const isPhoneValid = /^[1-9]\d{8,12}$/.test(customerPhoneDigits);
  const canSubmit = isNameValid && isPhoneValid && !isSubmitting;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      customerName: trimmedName,
      customerPhone: `+62${customerPhoneDigits}`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="identity-modal-title"
    >
      <div className="bg-[#FAF7F2] rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-[#EBE1D2]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="identity-modal-title"
              className="font-serif-brand font-bold text-lg text-[#3D271D] leading-snug"
            >
              Data Pemesan
            </h2>
            <p className="text-xs text-[#6F5C4F] mt-1">
              Lengkapi nama dan nomor telepon sebelum memilih menu.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-full text-[#7B6A5E] hover:text-[#3D271D] hover:bg-[#EFE8DC] transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 py-2.5 px-3.5 rounded-xl bg-[#F3ECE0] border border-[#E7DDCF] flex items-center justify-center gap-2 text-[#3D271D]">
          <TableIcon className="w-4 h-4 text-[#3D271D]" />
          <span className="font-serif-brand font-bold text-sm">
            Meja {tableNumber}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="qr-init-customer-name"
              className="block text-[11px] font-bold text-[#3D271D] mb-1"
            >
              Nama Pelanggan <span className="text-[#B44C32]">*</span>
            </label>
            <input
              id="qr-init-customer-name"
              type="text"
              maxLength={100}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Masukkan nama Anda"
              autoFocus
              className="w-full rounded-xl border border-[#E0D4C3] bg-white px-3 py-2.5 text-xs text-[#3D271D] placeholder:text-[#9A887A] focus:outline-none focus:border-[#3D271D]"
            />
          </div>

          <div>
            <label
              htmlFor="qr-init-customer-phone"
              className="block text-[11px] font-bold text-[#3D271D] mb-1"
            >
              Nomor Telepon <span className="text-[#B44C32]">*</span>
            </label>
            <div className="flex items-center rounded-xl border border-[#E0D4C3] bg-white overflow-hidden focus-within:border-[#3D271D]">
              <span className="px-3 py-2.5 text-xs font-bold text-[#3D271D] bg-[#F3ECE0] border-r border-[#E0D4C3] select-none shrink-0">
                +62
              </span>
              <input
                id="qr-init-customer-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={customerPhoneDigits}
                onChange={(e) =>
                  setCustomerPhoneDigits(normalizeLocalPhoneDigits(e.target.value))
                }
                placeholder="81234567890"
                className="w-full px-3 py-2.5 text-xs text-[#3D271D] placeholder:text-[#9A887A] bg-transparent focus:outline-none tabular-nums"
              />
            </div>
            {customerPhoneDigits.length > 0 && !isPhoneValid && (
              <p className="mt-1 text-[10px] text-[#B44C32]">
                Masukkan 9–13 digit nomor setelah +62 (contoh: 81234567890).
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-[#E8C5BB] bg-[#FCEEEB] px-3 py-2 text-[11px] text-[#8F2F19]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="mt-2 w-full py-3 px-4 rounded-full text-xs font-semibold text-white bg-[#3D271D] hover:bg-[#2C1911] shadow-md shadow-[#3D271D]/15 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Memproses...' : 'Lanjut Pilih Menu'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface JoinSessionModalProps {
  tableNumber: string;
  holderName: string;
  hasActiveOrder: boolean;
  isJoining: boolean;
  errorMsg?: string | null;
  onJoin: () => void;
}

export const JoinSessionModal: React.FC<JoinSessionModalProps> = ({
  tableNumber,
  holderName,
  hasActiveOrder,
  isJoining,
  errorMsg,
  onJoin,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-session-title"
    >
      <div className="bg-[#FAF7F2] rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-[#EBE1D2] text-center">
        <div className="mx-auto w-11 h-11 rounded-full bg-[#F3ECE0] border border-[#E7DDCF] flex items-center justify-center text-[#3D271D]">
          <Users className="w-5 h-5" />
        </div>

        <h2
          id="join-session-title"
          className="mt-3 font-serif-brand font-bold text-lg text-[#3D271D] leading-snug"
        >
          Konfirmasi Bergabung
        </h2>

        <p className="mt-2 text-xs text-[#6F5C4F] leading-relaxed">
          {hasActiveOrder ? 'Pesanan' : 'Sesi pemesanan'} di{' '}
          <span className="font-bold text-[#3D271D]">Meja {tableNumber}</span>{' '}
          sudah berjalan atas nama{' '}
          <span className="font-bold text-[#3D271D]">{holderName}</span>. Anda
          akan bergabung ke meja ini.
        </p>

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-[#E8C5BB] bg-[#FCEEEB] px-3 py-2 text-[11px] text-[#8F2F19]">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={onJoin}
          disabled={isJoining}
          className="mt-5 w-full py-3.5 px-4 rounded-full text-xs font-semibold text-white bg-[#3D271D] hover:bg-[#2C1911] shadow-md shadow-[#3D271D]/15 transition-colors cursor-pointer disabled:opacity-50"
        >
          {isJoining ? 'Bergabung...' : 'Bergabung'}
        </button>
      </div>
    </div>
  );
};

interface SessionExpiryWarningModalProps {
  remainingMs: number;
  onAcknowledge: () => void;
}

export const SessionExpiryWarningModal: React.FC<
  SessionExpiryWarningModalProps
> = ({ remainingMs, onAcknowledge }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expiry-warning-title"
    >
      <div className="bg-[#FAF7F2] rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-[#EBE1D2] text-center">
        <div className="mx-auto w-11 h-11 rounded-full bg-[#FBEFD8] border border-[#EED9B7] flex items-center justify-center text-[#8C5B1A]">
          <Clock className="w-5 h-5" />
        </div>

        <h2
          id="expiry-warning-title"
          className="mt-3 font-serif-brand font-bold text-lg text-[#3D271D] leading-snug"
        >
          Sesi Hampir Kedaluwarsa
        </h2>

        <p className="mt-2 text-xs text-[#6F5C4F] leading-relaxed">
          Anda belum mengirim pesanan. Jika tidak memesan dalam{' '}
          <span className="font-bold text-[#8C5B1A] tabular-nums">
            {formatCountdown(remainingMs)}
          </span>{' '}
          lagi, sesi meja ini akan kedaluwarsa dan kembali ke halaman awal.
        </p>

        <button
          type="button"
          onClick={onAcknowledge}
          className="mt-5 w-full py-3 px-4 rounded-full text-xs font-semibold text-white bg-[#3D271D] hover:bg-[#2C1911] shadow-md shadow-[#3D271D]/15 transition-colors cursor-pointer"
        >
          Mengerti, Lanjut Pesan
        </button>
      </div>
    </div>
  );
};

interface SessionExpiredNoticeModalProps {
  onClose: () => void;
}

export const SessionExpiredNoticeModal: React.FC<
  SessionExpiredNoticeModalProps
> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expired-notice-title"
    >
      <div className="bg-[#FAF7F2] rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-[#EBE1D2] text-center">
        <div className="mx-auto w-11 h-11 rounded-full bg-[#F3ECE0] border border-[#E7DDCF] flex items-center justify-center text-[#5C381E]">
          <Clock className="w-5 h-5" />
        </div>

        <h2
          id="expired-notice-title"
          className="mt-3 font-serif-brand font-bold text-lg text-[#3D271D] leading-snug"
        >
          Sesi Meja Berakhir
        </h2>

        <p className="mt-2 text-xs text-[#6F5C4F] leading-relaxed">
          Sesi telah direset karena belum ada pesanan yang dikirim selama 30
          menit. Silakan mulai ulang untuk memesan.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-3 px-4 rounded-full text-xs font-semibold text-white bg-[#3D271D] hover:bg-[#2C1911] shadow-md shadow-[#3D271D]/15 transition-colors cursor-pointer"
        >
          Oke
        </button>
      </div>
    </div>
  );
};