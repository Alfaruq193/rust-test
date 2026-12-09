import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';

type Notice = { type: 'success' | 'error'; message: string };
type Submission = { method: string; path: string; data: Record<string, unknown> };

function dataObject(data: unknown): Record<string, unknown> {
    if (typeof FormData !== 'undefined' && data instanceof FormData) return Object.fromEntries(data.entries());
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
}

function value(data: Record<string, unknown>, key: string): string {
    const item = data[key];
    return typeof item === 'string' || typeof item === 'number' ? String(item) : '';
}

function successMessage(submission: Submission): string {
    const { method, path, data } = submission;
    const name = value(data, 'name');
    const assetName = name || value(data, 'asset_code') || 'Aset';
    if (path === '/assets' && method === 'post') return `Aset “${assetName}” berhasil ditambahkan.`;
    if (/^\/assets\/\d+$/.test(path) && method === 'put') return `Perubahan aset “${assetName}” berhasil disimpan.`;
    if (/^\/assets\/\d+$/.test(path) && method === 'delete')
        return name || value(data, 'asset_code') ? `Aset “${assetName}” berhasil dihapus.` : 'Aset berhasil dihapus.';
    if (path.endsWith('/maintenance')) return 'Status maintenance aset berhasil diperbarui.';
    if (path.endsWith('/available')) return 'Status ketersediaan aset berhasil diperbarui.';
    if (path === '/categories' && method === 'post') return `Kategori “${name}” berhasil ditambahkan.`;
    if (/^\/categories\/\d+$/.test(path) && method === 'put') return `Kategori berhasil diubah menjadi “${name}”.`;
    if (/^\/categories\/\d+$/.test(path) && method === 'delete') return 'Kategori berhasil dihapus.';
    if (path === '/units' && method === 'post') return `Satuan “${name}” berhasil ditambahkan.`;
    if (/^\/units\/\d+$/.test(path) && method === 'put') return `Satuan berhasil diubah menjadi “${name}”.`;
    if (/^\/units\/\d+$/.test(path) && method === 'delete') return 'Satuan berhasil dihapus.';
    if (path === '/users' && method === 'post') return `Akun “${name}” berhasil dibuat.`;
    if (/^\/users\/\d+$/.test(path) && method === 'put') return `Data pengguna “${name}” berhasil diperbarui.`;
    if (/^\/users\/\d+$/.test(path) && method === 'delete') return 'Akun pengguna berhasil dihapus.';
    if (/^\/roles\/[a-z_]+\/permissions$/.test(path) && method === 'put') return 'Hak akses role berhasil diperbarui.';
    if (path === '/profile') return 'Profil akun berhasil diperbarui.';
    if (path === '/borrowings' && method === 'post')
        return `Permintaan peminjaman atas nama “${value(data, 'borrower_name') || 'pengguna'}” berhasil dikirim.`;
    if (path === '/requests' && method === 'post')
        return `Permintaan aset atas nama “${value(data, 'borrower_name') || 'pengguna'}” berhasil dikirim.`;
    if (path.endsWith('/approve')) return `Peminjaman #${path.match(/\/borrowings\/(\d+)/)?.[1]} berhasil disetujui.`;
    if (path.endsWith('/reject')) return `Peminjaman #${path.match(/\/borrowings\/(\d+)/)?.[1]} berhasil ditolak.`;
    if (path.endsWith('/return'))
        return `Pengembalian peminjaman #${path.match(/\/borrowings\/(\d+)/)?.[1]} berhasil dicatat.`;
    if (path === '/logout') return 'Kamu berhasil keluar dari akun.';
    return 'Aksi berhasil diproses.';
}

function actionSubject(submission: Submission | undefined): string {
    if (!submission) return 'data';
    const { path, data } = submission;
    const name = value(data, 'name') || value(data, 'asset_code');
    if (path.startsWith('/assets')) return name ? `aset “${name}”` : 'aset';
    if (path.startsWith('/categories')) return name ? `kategori “${name}”` : 'kategori';
    if (path.startsWith('/units')) return name ? `satuan “${name}”` : 'satuan';
    if (path.startsWith('/users')) return name ? `akun “${name}”` : 'akun pengguna';
    if (path === '/profile') return 'profil';
    if (path.startsWith('/requests')) return 'permintaan aset';
    if (path.startsWith('/borrowings')) return 'peminjaman';
    return 'data';
}

function failureMessage(submission: Submission | undefined, status: number): string {
    if (status === 403) return 'Kamu tidak memiliki izin untuk melakukan aksi ini.';
    if (status === 409 && submission?.path.startsWith('/categories/'))
        return 'Kategori masih digunakan oleh aset sehingga tidak dapat dihapus.';
    if (status === 409 && submission?.path.startsWith('/units/'))
        return 'Satuan masih digunakan oleh aset sehingga tidak dapat dihapus.';
    if (status === 409 && submission?.path.startsWith('/assets/') && submission.method === 'delete')
        return 'Aset sedang dipinjam atau menunggu persetujuan sehingga tidak dapat dihapus.';
    if (status === 409 && (submission?.path.endsWith('/maintenance') || submission?.path.endsWith('/available')))
        return 'Status aset sudah berubah. Muat ulang halaman lalu coba lagi.';
    if (status === 409) return 'Data berubah atau bertentangan dengan kondisi saat ini. Muat ulang lalu coba lagi.';
    if (status === 404) return 'Data yang diminta tidak ditemukan.';
    return `Gagal memproses ${actionSubject(submission)} (HTTP ${status}). Coba lagi.`;
}

export default function SubmitAlert() {
    const [notice, setNotice] = useState<Notice | null>(null);

    useEffect(() => {
        const submissions = new Map<string, Submission>();
        let activeSubmission = false;
        let dismissTimer: number | undefined;

        const show = (next: Notice) => {
            setNotice(next);
            if (dismissTimer) window.clearTimeout(dismissTimer);
            dismissTimer = window.setTimeout(() => setNotice(null), 4500);
        };

        const removeStart = router.on('start', (event) => {
            const { visit } = event.detail;
            if (visit.method === 'get') return;
            submissions.set(visit.id, { method: visit.method, path: visit.url.pathname, data: dataObject(visit.data) });
            activeSubmission = true;
        });
        const removeSuccess = router.on('success', (event) => {
            const id = event.detail.visitId;
            if (!id || !submissions.has(id)) return;
            const submission = submissions.get(id)!;
            submissions.delete(id);
            activeSubmission = submissions.size > 0;
            show({ type: 'success', message: successMessage(submission) });
        });
        const removeError = router.on('error', (event) => {
            const id = event.detail.visitId;
            if (!id || !submissions.has(id)) return;
            const submission = submissions.get(id);
            submissions.delete(id);
            activeSubmission = submissions.size > 0;
            const firstError = Object.values(event.detail.errors).flat()[0];
            show({
                type: 'error',
                message:
                    typeof firstError === 'string'
                        ? `Gagal memproses ${actionSubject(submission)}: ${firstError}`
                        : `Gagal memproses ${actionSubject(submission)}. Periksa kembali data yang kamu masukkan.`,
            });
        });
        const popLatestSubmission = (): Submission | undefined => {
            const keys = [...submissions.keys()];
            const latestKey = keys[keys.length - 1];
            if (!latestKey) return undefined;
            const latest = submissions.get(latestKey);
            submissions.delete(latestKey);
            activeSubmission = submissions.size > 0;
            return latest;
        };

        const removeHttpError = router.on('httpException', (event) => {
            if (!activeSubmission) return;
            const submission = popLatestSubmission();
            show({ type: 'error', message: failureMessage(submission, event.detail.response.status) });
        });
        const removeNetworkError = router.on('networkError', () => {
            if (!activeSubmission) return;
            const submission = popLatestSubmission();
            show({
                type: 'error',
                message: `Tidak dapat menyimpan ${actionSubject(submission)}. Periksa koneksi lalu coba lagi.`,
            });
        });

        return () => {
            removeStart();
            removeSuccess();
            removeError();
            removeHttpError();
            removeNetworkError();
            if (dismissTimer) window.clearTimeout(dismissTimer);
        };
    }, []);

    if (!notice) return null;

    const success = notice.type === 'success';
    return (
        <div
            className="pointer-events-none fixed right-4 top-4 z-[100] w-[min(24rem,calc(100vw-2rem))]"
            aria-live="assertive"
            aria-atomic="true"
        >
            <div
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white p-4 shadow-xl shadow-stone-900/10 ${success ? 'border-emerald-200' : 'border-rose-200'}`}
            >
                <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${success ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
                    aria-hidden="true"
                >
                    {success ? '✓' : '!'}
                </span>
                <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold ${success ? 'text-emerald-800' : 'text-rose-800'}`}>
                        {success ? 'Berhasil' : 'Gagal'}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-stone-600">{notice.message}</p>
                </div>
                <button
                    type="button"
                    onClick={() => setNotice(null)}
                    className="rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                    aria-label="Tutup notifikasi"
                >
                    ×
                </button>
            </div>
        </div>
    );
}
