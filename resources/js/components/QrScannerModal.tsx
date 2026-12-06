import { useEffect, useRef, useState } from 'react';

type DetectedCode = { rawValue: string };
type BarcodeDetectorLike = { detect: (source: HTMLVideoElement) => Promise<DetectedCode[]> };
type BarcodeDetectorWindow = Window & {
    BarcodeDetector?: new (options?: { formats: string[] }) => BarcodeDetectorLike;
};

export default function QrScannerModal({
    stream,
    cameraError,
    onClose,
    onDetected,
}: {
    stream: MediaStream | null;
    cameraError: string;
    onClose: () => void;
    onDetected: (value: string) => void;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [scanError, setScanError] = useState('');

    useEffect(() => {
        const video = videoRef.current;
        if (!stream || !video) return;

        let stopped = false;
        let timer: number | undefined;
        video.srcObject = stream;
        void video.play().catch(() => setScanError('Kamera tidak dapat diputar. Periksa izin kamera browser.'));

        const Detector = (window as BarcodeDetectorWindow).BarcodeDetector;
        if (!Detector) {
            setScanError('Browser ini belum mendukung pemindaian QR. Buka halaman ini dengan Chrome atau Edge.');
            return () => {
                stopped = true;
                stream.getTracks().forEach((track) => track.stop());
                video.srcObject = null;
            };
        }

        const detector = new Detector({ formats: ['qr_code'] });
        const scan = async () => {
            if (stopped) return;
            if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
                try {
                    const codes = await detector.detect(video);
                    const value = codes[0]?.rawValue?.trim();
                    if (value) {
                        stopped = true;
                        onDetected(value);
                        return;
                    }
                } catch {
                    setScanError('QR belum terbaca. Arahkan kamera ke kode dengan pencahayaan yang cukup.');
                }
            }
            if (!stopped) timer = window.setTimeout(() => void scan(), 250);
        };

        void scan();
        return () => {
            stopped = true;
            if (timer) window.clearTimeout(timer);
            stream.getTracks().forEach((track) => track.stop());
            video.srcObject = null;
        };
    }, [stream, onDetected]);

    return (
        <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-stone-950/55 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-title"
        >
            <section className="w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl">
                <header className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
                    <div>
                        <h2 id="qr-title" className="text-base font-semibold">
                            Scan QR Aset
                        </h2>
                        <p className="mt-1 text-xs text-stone-500">Arahkan QR aset ke dalam kotak kamera.</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-600 bg-rose-600 p-0 text-xl leading-none text-white transition hover:border-rose-700 hover:bg-rose-700"
                        aria-label="Tutup pemindai"
                    >
                        ×
                    </button>
                </header>
                <div className="p-5">
                    <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-stone-950">
                        {stream ? (
                            <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
                        ) : (
                            <div className="flex h-full items-center justify-center px-6 text-center text-sm text-white/80">
                                {cameraError || 'Menghubungkan ke kamera…'}
                            </div>
                        )}
                        {stream && (
                            <div className="pointer-events-none absolute inset-[15%] rounded-2xl border-2 border-[#E7BD69] shadow-[0_0_0_999px_rgba(0,0,0,0.18)]" />
                        )}
                    </div>
                    {(cameraError || scanError) && (
                        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">
                            {cameraError || scanError}
                        </p>
                    )}
                    {!cameraError && !scanError && (
                        <p className="mt-3 text-center text-xs text-stone-500">
                            Pastikan izin kamera diberikan untuk mulai memindai.
                        </p>
                    )}
                    <div className="mt-4 flex justify-end">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}
