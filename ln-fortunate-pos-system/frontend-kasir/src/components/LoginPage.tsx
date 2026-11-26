import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { BotanicalCornerAccents, BrandLogoMark } from './BrandMark';

interface LoginPageProps {
  onLoginSuccess: (session: { token: string; username: string }) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/auth/status');
        if (res.ok && active) {
          const data = (await res.json()) as { needsSetup?: boolean };
          setNeedsSetup(Boolean(data.needsSetup));
        }
      } catch {
        // Default to standard login screen if status check fails
      } finally {
        if (active) setCheckingStatus(false);
      }
    };
    checkStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setErrorMessage('Username kasir wajib diisi.');
      return;
    }
    if (!password) {
      setErrorMessage('Password wajib diisi.');
      return;
    }

    if (needsSetup) {
      if (password.length < 6) {
        setErrorMessage('Password minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Konfirmasi password tidak sesuai.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmedUser, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        username?: string;
        error?: string;
        needsSetup?: boolean;
      };

      if (!res.ok || !data.token || !data.username) {
        if (data.needsSetup) {
          setNeedsSetup(true);
        }
        throw new Error(data.error || 'Autentikasi kasir gagal.');
      }

      onLoginSuccess({ token: data.token, username: data.username });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal masuk ke sistem POS.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center loving-nature-canvas px-4 py-8 text-[#2D1B0E] relative">
      <BotanicalCornerAccents />

      <div className="relative z-10 w-full max-w-[440px]">
        <div className="rounded-3xl border border-[#E5D9CA] bg-white/95 backdrop-blur-sm p-7 sm:p-9 shadow-xl">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-7">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#EAE0D2] bg-[#F7EBDD] shadow-xs">
              <BrandLogoMark className="w-11 h-11" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#2D1B0E]">
              LN Fortunate Coffee
            </h1>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-[#7D6652] uppercase mt-1">
              LOVING NATURE • PORTAL KASIR
            </p>
          </div>

          {checkingStatus ? (
            <div className="py-10 text-center space-y-3">
              <div className="mx-auto h-8 w-8 rounded-full border-2 border-[#6B4226] border-t-transparent animate-spin" />
              <p className="text-xs font-medium text-[#7D6652]">Memeriksa akses kasir...</p>
            </div>
          ) : (
            <>
              {needsSetup && (
                <div className="mb-6 rounded-2xl border border-[#EAE0D2] bg-[#FAF5EE] px-4 py-3 text-center">
                  <div className="text-sm font-bold text-[#3E2414]">
                    Aktivasi Akun Kasir
                  </div>
                  <p className="mt-1 text-xs text-[#7D6652] leading-relaxed">
                    Atur username dan password kasir pertama kali untuk mengamankan akses POS.
                  </p>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
                >
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="cashier-username"
                    className="block text-xs font-bold uppercase tracking-wide text-[#5C381E] mb-1.5"
                  >
                    Username Kasir
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8C745F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="cashier-username"
                      type="text"
                      autoComplete="username"
                      autoFocus
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username kasir"
                      className="w-full rounded-xl border border-[#DFD2C3] bg-[#FDFBF8] pl-10 pr-4 py-2.5 text-sm font-medium text-[#2D1B0E] placeholder:text-[#B19F8E] focus:border-[#6B4226] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6B4226]/15 transition"
                      disabled={isSubmitting}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cashier-password"
                    className="block text-xs font-bold uppercase tracking-wide text-[#5C381E] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8C745F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="cashier-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={needsSetup ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full rounded-xl border border-[#DFD2C3] bg-[#FDFBF8] pl-10 pr-11 py-2.5 text-sm font-medium text-[#2D1B0E] placeholder:text-[#B19F8E] focus:border-[#6B4226] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6B4226]/15 transition"
                      disabled={isSubmitting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#7D6652] hover:bg-[#F3E9DC] cursor-pointer"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {needsSetup && (
                  <div>
                    <label
                      htmlFor="cashier-confirm-password"
                      className="block text-xs font-bold uppercase tracking-wide text-[#5C381E] mb-1.5"
                    >
                      Konfirmasi Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#8C745F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="cashier-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password"
                        className="w-full rounded-xl border border-[#DFD2C3] bg-[#FDFBF8] pl-10 pr-4 py-2.5 text-sm font-medium text-[#2D1B0E] placeholder:text-[#B19F8E] focus:border-[#6B4226] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6B4226]/15 transition"
                        disabled={isSubmitting}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-[#6B4226] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#56331B] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {isSubmitting
                      ? 'Memverifikasi...'
                      : needsSetup
                        ? 'Aktifkan & Masuk POS'
                        : 'Masuk ke Sistem POS'}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
