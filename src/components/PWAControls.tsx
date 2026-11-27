import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'card' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <button
          onClick={handleInstallClick}
          className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors min-h-[44px]"
        >
          <div className="flex items-center gap-3 text-left">
            <Smartphone className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold leading-tight">Install Aplikasi PWA</p>
              <p className="text-xs text-slate-300 mt-0.5">
                Akses presensi selfie lebih cepat dari layar utama
              </p>
            </div>
          </div>
          <Download className="w-4 h-4 shrink-0 text-emerald-400" />
        </button>
      ) : (
        <button
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          title="Install PWA Yahya Corp"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600" />
          <span>Install PWA</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 font-display">
                {isIOS ? 'Install di iPhone / iPad' : 'Install Yahya Corp PWA'}
              </h3>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Tutup panduan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm text-slate-600 list-decimal list-inside">
                <li>
                  Ketuk tombol <strong>Bagikan (Share)</strong> pada bar Safari di bawah layar.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Ketuk <strong>Tambah</strong> untuk membuka Yahya Corp seperti aplikasi native.
                </li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm text-slate-600 list-decimal list-inside">
                <li>
                  Buka menu browser (ikon titik tiga di pojok kanan atas Chrome/Edge).
                </li>
                <li>
                  Pilih <strong>Install app</strong> atau <strong>Tambahkan ke layar utama</strong>.
                </li>
              </ol>
            )}
            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode Offline — Data tersimpan di cache, sinkron otomatis saat online.</span>
    </div>
  );
};
