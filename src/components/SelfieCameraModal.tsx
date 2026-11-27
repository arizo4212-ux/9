import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, Upload, X } from 'lucide-react';
import { compressFileToDataUrl, compressVideoFrameToDataUrl } from '../lib/formatters';

interface SelfieCameraModalProps {
  isOpen: boolean;
  mode: 'clock-in' | 'clock-out';
  employeeName: string;
  onClose: () => void;
  onConfirm: (selfieDataUrl: string, notes: string) => Promise<void>;
}

export const SelfieCameraModal: React.FC<SelfieCameraModalProps> = ({
  isOpen,
  mode,
  employeeName,
  onClose,
  onConfirm,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string>('');
  const [cameraError, setCameraError] = useState<string>('');
  const [cameraReady, setCameraReady] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const startCamera = async () => {
    setCameraError('');
    setCameraReady(false);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Kamera browser tidak tersedia. Gunakan unggah foto selfie di bawah.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch {
      setCameraError(
        'Izin kamera belum aktif atau kamera tidak terdeteksi. Anda dapat mengunggah foto selfie sebagai alternatif.'
      );
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCapturedImage('');
      setNotes('');
      setSubmitError('');
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCapture = () => {
    if (!videoRef.current) return;
    const dataUrl = compressVideoFrameToDataUrl(videoRef.current, 360, 0.68);
    if (dataUrl) {
      setCapturedImage(dataUrl);
      stopCamera();
    }
  };

  const handleRetake = () => {
    setCapturedImage('');
    void startCamera();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressFileToDataUrl(file, 360, 0.68);
      setCapturedImage(compressed);
      stopCamera();
      setCameraError('');
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    }
  };

  const handleSubmit = async () => {
    if (!capturedImage) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await onConfirm(capturedImage, notes);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan presensi.');
    } finally {
      setSubmitting(false);
    }
  };

  const isClockIn = mode === 'clock-in';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 font-display">
              {isClockIn ? 'Selfie Clock-In Masuk' : 'Selfie Clock-Out Pulang'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{employeeName}</p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Tutup kamera"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 flex items-center justify-center">
            {capturedImage ? (
              <img
                src={capturedImage}
                alt="Pratinjau foto selfie presensi"
                className="w-full h-full object-cover"
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
                {!cameraReady && !cameraError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs gap-2 bg-slate-900/90">
                    <Camera className="w-7 h-7 opacity-70" />
                    <span>Menyiapkan kamera depan...</span>
                  </div>
                )}
              </>
            )}
          </div>

          {cameraError && !capturedImage && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
              {cameraError}
            </div>
          )}

          {!capturedImage ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleCapture}
                disabled={!cameraReady}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Camera className="w-4 h-4" />
                Ambil Foto Selfie
              </button>
              <label className="min-h-[48px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-sm font-medium hover:bg-slate-100 cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                <span>Unggah Foto</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Catatan Kehadiran (Opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={250}
                  placeholder={
                    isClockIn
                      ? 'Contoh: Shift pagi di kantor pusat'
                      : 'Contoh: Pekerjaan hari ini selesai'
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              {submitError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                  {submitError}
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={handleRetake}
                  disabled={submitting}
                  className="min-h-[48px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  Ulangi
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting}
                  className={`flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl text-white text-sm font-semibold transition-colors ${
                    isClockIn
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-slate-900 hover:bg-slate-800'
                  } disabled:opacity-50`}
                >
                  <Check className="w-4 h-4" />
                  {submitting
                    ? 'Menyimpan...'
                    : isClockIn
                      ? 'Konfirmasi Clock-In'
                      : 'Konfirmasi Clock-Out'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
