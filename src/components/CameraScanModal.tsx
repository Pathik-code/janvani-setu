import { useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, Upload, X, AlertCircle, Image as ImageIcon } from 'lucide-react';

interface Props {
  open: boolean;
  title: string;
  subtitle?: string;
  sampleUrl?: string;
  sampleLabel?: string;
  onCapture: (imageDataUrl: string) => void;
  onClose: () => void;
}

/**
 * Real Camera Scanner Modal:
 * - Opens live device camera via navigator.mediaDevices.getUserMedia
 * - Offers Upload Photo / Gallery picker
 * - Offers optional bundled high-res Sample PNG (sent as real base64 PNG to live AI Vision)
 * - Stops all camera tracks cleanly on close/unmount
 */
export function CameraScanModal({
  open,
  title,
  subtitle,
  sampleUrl,
  sampleLabel,
  onCapture,
  onClose,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setCapturedUrl(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera API is not available in this browser. Use Upload or Sample Photo below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Camera permission denied or no camera found.';
      setCameraError(`Could not open camera (${msg}). Use Upload or Sample Photo below.`);
    }
  };

  useEffect(() => {
    if (open) {
      void startCamera();
    } else {
      stopCamera();
      setCapturedUrl(null);
    }
    return () => stopCamera();
  }, [open]);

  if (!open) return null;

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    const maxW = 1280;
    const scale = Math.min(1, maxW / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCamera();
    setCapturedUrl(dataUrl);
  };

  const handleFilePick = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCamera();
        setCapturedUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = async () => {
    if (!sampleUrl) return;
    setLoadingSample(true);
    try {
      const res = await fetch(sampleUrl);
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Read error'));
        reader.onerror = () => reject(new Error('Failed to load sample image'));
        reader.readAsDataURL(blob);
      });
      stopCamera();
      setCapturedUrl(dataUrl);
    } catch {
      setCameraError('Could not load sample image.');
    } finally {
      setLoadingSample(false);
    }
  };

  const handleConfirm = () => {
    if (!capturedUrl) return;
    const url = capturedUrl;
    setCapturedUrl(null);
    onCapture(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <div>
            <h3 className="text-base font-extrabold text-stone-900">{title}</h3>
            {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="rounded-full p-2 hover:bg-stone-100"
            aria-label="Close camera"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Camera / Preview Area */}
        <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-stone-950">
          {capturedUrl ? (
            <img src={capturedUrl} alt="Captured document" className="h-full w-full object-contain bg-stone-900" />
          ) : cameraError ? (
            <div className="flex flex-col items-center gap-2 p-6 text-center text-white">
              <AlertCircle className="h-10 w-10 text-amber-400" />
              <p className="text-sm font-semibold">{cameraError}</p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-4 rounded-2xl border-2 border-dashed border-white/70" />
              {!cameraReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm font-bold text-white">
                  Opening camera...
                </div>
              )}
            </>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 p-4">
          {capturedUrl ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirm}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-trust-600 py-3.5 text-base font-extrabold text-white shadow hover:bg-trust-700"
              >
                <Check className="h-5 w-5" />
                Scan with AI Vision
              </button>
              <button
                type="button"
                onClick={() => void startCamera()}
                className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-stone-300 bg-white px-4 py-3.5 text-sm font-bold text-stone-800"
              >
                <RefreshCw className="h-4 w-4" />
                Retake
              </button>
            </div>
          ) : (
            <>
              {!cameraError && (
                <button
                  type="button"
                  disabled={!cameraReady}
                  onClick={handleSnap}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 py-3.5 text-base font-extrabold text-white shadow hover:bg-brand-600 disabled:opacity-40"
                >
                  <Camera className="h-5 w-5" />
                  Take Photo / फोटो लें
                </button>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-stone-300 bg-stone-50 py-2.5 px-3 text-xs font-bold text-stone-800 hover:bg-stone-100">
                  <Upload className="h-4 w-4 text-brand-600" />
                  Upload Photo
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFilePick(f);
                    }}
                  />
                </label>

                {sampleUrl && (
                  <button
                    type="button"
                    disabled={loadingSample}
                    onClick={() => void handleLoadSample()}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-brand-300 bg-brand-50 py-2.5 px-3 text-xs font-extrabold text-brand-700 hover:bg-brand-100 disabled:opacity-50"
                  >
                    <ImageIcon className="h-4 w-4" />
                    {loadingSample ? 'Loading...' : sampleLabel || 'Sample Photo'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
