import { useEffect, useMemo, useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import QRCode from 'qrcode';
import PageFrame from '../components/PageFrame';
import { can, type AuthUser } from '../permissions';

interface Asset {
    id: number;
    asset_code: string;
    name: string;
    category: string;
    unit: string;
    serial_number: string | null;
    status: string;
    location: string | null;
}

interface Category {
    id: number;
    name: string;
}

interface Unit {
    id: number;
    name: string;
}

interface AssetBorrowing {
    id: number;
    asset_id: number;
    borrower_name: string;
    department: string | null;
    movement_type: string;
    borrowed_at: string;
    due_date: string;
    returned_at: string | null;
    status: string;
    notes: string | null;
}

function formatDateTime(value: string | null | undefined): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function assetStatusLabel(status: string): string {
    if (status === 'available') return 'Tersedia';
    if (status === 'pending') return 'Menunggu';
    if (status === 'borrowed') return 'Dipinjam';
    if (status === 'maintenance') return 'Maintenance';
    return status;
}

function assetStatusClass(status: string): string {
    if (status === 'available') return 'bg-emerald-50 text-emerald-700';
    if (status === 'borrowed') return 'bg-[#FBF5E6] text-[#7D5610]';
    if (status === 'pending') return 'bg-amber-50 text-amber-700';
    return 'bg-rose-50 text-rose-700';
}

function AssetQr({ value, size = 72 }: { value: string; size?: number }) {
    const [source, setSource] = useState('');

    useEffect(() => {
        let active = true;
        QRCode.toDataURL(value, {
            errorCorrectionLevel: 'M',
            margin: 1,
            width: size * 2,
            color: { dark: '#1C1917', light: '#FFFFFF' },
        })
            .then((dataUrl) => {
                if (active) setSource(dataUrl);
            })
            .catch(() => {
                if (active) setSource('');
            });
        return () => {
            active = false;
        };
    }, [size, value]);

    return source ? <img src={source} alt={`QR code aset ${value}`} width={size} height={size} /> : null;
}

export default function Assets({
    assets = [],
    categories = [],
    units = [],
    borrowings = [],
}: {
    assets?: Asset[];
    categories?: Category[];
    units?: Unit[];
    borrowings?: AssetBorrowing[];
}) {
    const page = usePage<{ auth: AuthUser | null }>();
    const { auth } = page.props;
    const [query, setQuery] = useState(() =>
        typeof window === 'undefined' ? '' : (new URLSearchParams(window.location.search).get('search') ?? ''),
    );
    const [status, setStatus] = useState('all');
    const canManage = can(auth, 'manage_assets');
    const canManageCategories = can(auth, 'manage_categories');
    const [createOpen, setCreateOpen] = useState(false);
    const [editing, setEditing] = useState<Asset | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [qrAsset, setQrAsset] = useState<Asset | null>(null);
    const [detailAsset, setDetailAsset] = useState<Asset | null>(null);
    const createForm = useForm({ asset_code: '', name: '', category: '', unit: '', serial_number: '', location: '' });
    const editForm = useForm({ asset_code: '', name: '', category: '', unit: '', serial_number: '', location: '' });

    useEffect(() => {
        const queryString = page.url.split('?')[1] ?? '';
        const nextSearch = new URLSearchParams(queryString).get('search') ?? '';
        setQuery(nextSearch);
    }, [page.url]);

    const openCreateModal = () => {
        createForm.clearErrors();
        createForm.reset();
        setCreateOpen(true);
    };
    const clearSearch = () => {
        setQuery('');
        if (typeof window !== 'undefined' && window.location.search) {
            window.history.replaceState({}, '', '/assets');
        }
    };
    const startEditing = (asset: Asset) => {
        editForm.clearErrors();
        editForm.setData({
            asset_code: asset.asset_code,
            name: asset.name,
            category: asset.category,
            unit: asset.unit || 'Unit',
            serial_number: asset.serial_number ?? '',
            location: asset.location ?? '',
        });
        setEditing(asset);
    };
    const handleDelete = (asset: Asset) => {
        if (!window.confirm(`Hapus aset “${asset.name}” (${asset.asset_code})?`)) return;
        setDeletingId(asset.id);
        router.delete(`/assets/${asset.id}`, {
            preserveScroll: true,
            onFinish: () => setDeletingId(null),
        });
    };
    const filtered = useMemo(
        () =>
            assets.filter((asset) => {
                const matchesQuery =
                    `${asset.asset_code} ${asset.name} ${asset.category} ${asset.unit ?? ''} ${asset.location ?? ''}`
                        .toLowerCase()
                        .includes(query.toLowerCase());
                return matchesQuery && (status === 'all' || asset.status === status);
            }),
        [assets, query, status],
    );

    const detailBorrowings = useMemo(
        () => (detailAsset ? borrowings.filter((item) => item.asset_id === detailAsset.id) : []),
        [borrowings, detailAsset],
    );
    const activeDetailBorrowing = useMemo(() => {
        if (!detailAsset) return undefined;
        if (detailAsset.status === 'borrowed') {
            return (
                detailBorrowings.find((item) => item.status === 'borrowed' || item.status === 'overdue') ??
                detailBorrowings[0]
            );
        }
        if (detailAsset.status === 'pending') {
            return detailBorrowings.find((item) => item.status === 'pending');
        }
        return undefined;
    }, [detailAsset, detailBorrowings]);
    const latestReturnedBorrowing = useMemo(
        () => detailBorrowings.find((item) => item.status === 'returned'),
        [detailBorrowings],
    );

    return (
        <PageFrame
            active="assets"
            title="Data Aset"
            description="Cari, pantau, dan kelola perangkat inventaris kantor."
        >
            <section className="overflow-hidden rounded-2xl border border-stone-200/70 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-4 py-4 sm:px-5">
                    <div>
                        <h2 className="text-sm font-semibold">Daftar inventaris</h2>
                        <p className="mt-1 text-xs text-stone-500">{assets.length} perangkat tercatat</p>
                    </div>
                    {canManageCategories && (
                        <Link
                            href="/categories"
                            className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                        >
                            Master kategori
                        </Link>
                    )}
                    <span className="rounded-full bg-[#FBF5E6] px-3 py-1.5 text-xs font-semibold text-[#7D5610]">
                        {filtered.length} ditampilkan
                    </span>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-1 flex-col gap-2 px-4 pt-4 sm:flex-row sm:px-5">
                        <div className="relative w-full sm:max-w-sm">
                            <input
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Cari nama, kode, atau kategori..."
                                className="h-10 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] pl-3 pr-9 text-sm outline-none focus:border-[#C5922E]"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={clearSearch}
                                    aria-label="Hapus pencarian"
                                    title="Hapus pencarian"
                                    className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg text-sm font-semibold text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-700"
                                >
                                    ×
                                </button>
                            )}
                        </div>
                        <select
                            value={status}
                            onChange={(event) => setStatus(event.target.value)}
                            className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E]"
                        >
                            <option value="all">Semua status</option>
                            <option value="available">Tersedia</option>
                            <option value="pending">Menunggu persetujuan</option>
                            <option value="borrowed">Dipinjam</option>
                            <option value="maintenance">Maintenance</option>
                        </select>
                    </div>
                    {canManage && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="mx-4 inline-flex h-10 items-center justify-center rounded-xl bg-[#C5922E] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9E701B] sm:mx-5"
                        >
                            + Tambah aset
                        </button>
                    )}
                </div>
                <div className="mt-4 overflow-x-auto px-4 sm:px-5">
                    <table className="w-full min-w-[880px] text-left text-sm">
                        <thead>
                            <tr className="border-y border-stone-100 bg-[#FAF9F6] text-[10px] uppercase tracking-[0.1em] text-stone-500">
                                <th className="px-3 py-3 font-semibold">Kode / Nama</th>
                                <th className="px-3 py-3 font-semibold">Kategori</th>
                                <th className="px-3 py-3 font-semibold">Satuan</th>
                                <th className="px-3 py-3 font-semibold">Lokasi</th>
                                <th className="px-3 py-3 font-semibold">Status</th>
                                <th className="px-3 py-3 text-center font-semibold">QR Code</th>
                                <th className="px-3 py-3 text-right font-semibold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((asset) => (
                                <tr
                                    key={asset.id}
                                    className="border-b border-stone-100 last:border-0 hover:bg-[#FAF9F6]"
                                >
                                    <td className="px-3 py-3">
                                        <button
                                            type="button"
                                            onClick={() => setDetailAsset(asset)}
                                            className="group text-left"
                                            title={`Lihat detail ${asset.name}`}
                                        >
                                            <span className="block font-mono text-[10px] text-[#9E701B]">
                                                {asset.asset_code}
                                            </span>
                                            <span className="mt-0.5 block font-medium text-[#1C1917] transition group-hover:text-[#9E701B]">
                                                {asset.name}
                                            </span>
                                        </button>
                                    </td>
                                    <td className="px-3 py-3 text-stone-600">{asset.category}</td>
                                    <td className="px-3 py-3 text-stone-600">{asset.unit || 'Unit'}</td>
                                    <td className="px-3 py-3 text-stone-600">{asset.location ?? 'Gudang IT'}</td>
                                    <td className="px-3 py-3">
                                        <span
                                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${assetStatusClass(asset.status)}`}
                                        >
                                            {assetStatusLabel(asset.status)}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2 text-center">
                                        <button
                                            type="button"
                                            onClick={() => setQrAsset(asset)}
                                            className="inline-flex rounded-lg border border-stone-200 bg-white p-1 transition hover:border-[#C5922E] hover:bg-[#FBF5E6]"
                                            aria-label={`Lihat QR code aset ${asset.asset_code}`}
                                            title={`Lihat QR code ${asset.asset_code}`}
                                        >
                                            <AssetQr value={asset.asset_code} size={32} />
                                        </button>
                                    </td>
                                    <td className="px-3 py-3 text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button
                                                type="button"
                                                title={`Lihat detail ${asset.name}`}
                                                aria-label={`Lihat detail aset ${asset.name}`}
                                                onClick={() => setDetailAsset(asset)}
                                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-semibold text-stone-700 transition hover:border-[#C5922E] hover:bg-[#FBF5E6] hover:text-[#7D5610]"
                                            >
                                                <svg
                                                    className="h-3.5 w-3.5"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.8"
                                                    aria-hidden="true"
                                                >
                                                    <path
                                                        d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    />
                                                    <circle cx="12" cy="12" r="3" />
                                                </svg>
                                                Detail
                                            </button>
                                            {canManage && (
                                                <>
                                                    {asset.status === 'available' && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                router.post(
                                                                    `/assets/${asset.id}/maintenance`,
                                                                    {},
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                            className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:border-rose-200 hover:text-rose-700"
                                                        >
                                                            Set maintenance
                                                        </button>
                                                    )}
                                                    {asset.status === 'maintenance' && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                router.post(
                                                                    `/assets/${asset.id}/available`,
                                                                    {},
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                            className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:border-emerald-200 hover:text-emerald-700"
                                                        >
                                                            Tandai tersedia
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        title="Edit aset"
                                                        aria-label={`Edit aset ${asset.name}`}
                                                        onClick={() => startEditing(asset)}
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#C5922E]/30 bg-[#FBF5E6] text-[#7D5610] transition hover:border-[#C5922E] hover:bg-[#F5E8C7]"
                                                    >
                                                        <svg
                                                            className="h-4 w-4"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="1.8"
                                                            aria-hidden="true"
                                                        >
                                                            <path
                                                                d="m14 5 5 5M4 20l4.5-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z"
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                            />
                                                        </svg>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={deletingId === asset.id}
                                                        title="Hapus aset"
                                                        aria-label={`Hapus aset ${asset.name}`}
                                                        onClick={() => handleDelete(asset)}
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition hover:border-rose-300 hover:bg-rose-100 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
                                                    >
                                                        <svg
                                                            className="h-4 w-4"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            strokeWidth="1.8"
                                                            aria-hidden="true"
                                                        >
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"
                                                            />
                                                        </svg>
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filtered.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-3 py-12 text-center text-sm text-stone-400">
                                        Tidak ada data aset yang cocok.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <p className="px-5 py-4 text-xs text-stone-400">
                    Menampilkan {filtered.length} dari {assets.length} aset
                </p>
            </section>
            {detailAsset && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/45 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setDetailAsset(null);
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="detail-asset-title"
                        className="w-full max-w-2xl rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
                    >
                        <div className="mb-5 flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#9E701B]">
                                    Detail Aset
                                </p>
                                <h2 id="detail-asset-title" className="mt-1 text-lg font-bold text-[#1C1917]">
                                    {detailAsset.name}
                                </h2>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                    <span className="rounded-md bg-[#F5F5F4] px-2 py-0.5 font-mono text-xs font-semibold text-[#9E701B]">
                                        {detailAsset.asset_code}
                                    </span>
                                    <span
                                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${assetStatusClass(detailAsset.status)}`}
                                    >
                                        {assetStatusLabel(detailAsset.status)}
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailAsset(null)}
                                aria-label="Tutup detail aset"
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-600 bg-rose-600 p-0 text-xl leading-none text-white transition hover:border-rose-700 hover:bg-rose-700"
                            >
                                ×
                            </button>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-[176px_minmax(0,1fr)]">
                            <div className="flex flex-col items-center justify-center rounded-xl border border-stone-200/80 bg-[#FAF9F6] p-4 text-center">
                                <div className="rounded-lg border border-stone-200/70 bg-white p-2">
                                    <AssetQr value={detailAsset.asset_code} size={132} />
                                </div>
                                <p className="mt-2 font-mono text-xs font-semibold text-[#9E701B]">
                                    {detailAsset.asset_code}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const target = detailAsset;
                                        setDetailAsset(null);
                                        setQrAsset(target);
                                    }}
                                    className="mt-2.5 w-full rounded-lg border border-[#C5922E]/30 bg-[#FBF5E6] px-2.5 py-1.5 text-[11px] font-semibold text-[#7D5610] transition hover:bg-[#F5E8C7]"
                                >
                                    Perbesar / Cetak QR
                                </button>
                            </div>

                            <div className="rounded-xl border border-stone-200/80 bg-[#FAF9F6] p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                                    Informasi Perangkat
                                </h3>
                                <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                                    <div>
                                        <dt className="text-[11px] text-stone-400">Nama perangkat</dt>
                                        <dd className="mt-0.5 font-semibold text-[#1C1917]">{detailAsset.name}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-[11px] text-stone-400">Kode aset</dt>
                                        <dd className="mt-0.5 font-mono font-semibold text-[#9E701B]">
                                            {detailAsset.asset_code}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-[11px] text-stone-400">Kategori</dt>
                                        <dd className="mt-0.5 font-medium text-stone-700">{detailAsset.category}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-[11px] text-stone-400">Satuan</dt>
                                        <dd className="mt-0.5 font-medium text-stone-700">
                                            {detailAsset.unit || 'Unit'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-[11px] text-stone-400">Status</dt>
                                        <dd className="mt-0.5 font-semibold text-stone-800">
                                            {assetStatusLabel(detailAsset.status)}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-[11px] text-stone-400">Nomor seri</dt>
                                        <dd className="mt-0.5 font-mono text-stone-700">
                                            {detailAsset.serial_number ?? '—'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-[11px] text-stone-400">Lokasi</dt>
                                        <dd className="mt-0.5 font-medium text-stone-700">
                                            {detailAsset.location ?? 'Gudang IT'}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        </div>

                        <div className="mt-4 space-y-3">
                            {activeDetailBorrowing ? (
                                <div
                                    className={`rounded-xl border p-4 ${detailAsset.status === 'pending' ? 'border-amber-200 bg-amber-50/60' : 'border-[#C5922E]/25 bg-[#FBF5E6]/60'}`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7D5610]">
                                            {detailAsset.status === 'pending'
                                                ? 'Menunggu Persetujuan'
                                                : activeDetailBorrowing.movement_type === 'request'
                                                  ? 'Informasi Permintaan Aktif'
                                                  : 'Informasi Peminjaman Saat Ini'}
                                        </h3>
                                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#7D5610] shadow-xs">
                                            {detailAsset.status === 'pending'
                                                ? 'Menunggu'
                                                : activeDetailBorrowing.movement_type === 'request'
                                                  ? 'Diserahkan'
                                                  : 'Sedang dipinjam'}
                                        </span>
                                    </div>
                                    <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                                        <div>
                                            <dt className="text-[11px] text-stone-500">
                                                {activeDetailBorrowing.movement_type === 'request'
                                                    ? 'Pemohon'
                                                    : 'Dipinjam oleh'}
                                            </dt>
                                            <dd className="mt-0.5 font-semibold text-[#1C1917]">
                                                {activeDetailBorrowing.borrower_name}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-[11px] text-stone-500">Departemen</dt>
                                            <dd className="mt-0.5 font-semibold text-[#1C1917]">
                                                {activeDetailBorrowing.department || 'Tanpa departemen'}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-[11px] text-stone-500">Waktu dipinjam</dt>
                                            <dd className="mt-0.5 font-medium text-stone-800">
                                                {formatDateTime(activeDetailBorrowing.borrowed_at)}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-[11px] text-stone-500">Waktu dikembalikan</dt>
                                            <dd className="mt-0.5 font-medium text-stone-800">
                                                {activeDetailBorrowing.returned_at
                                                    ? formatDateTime(activeDetailBorrowing.returned_at)
                                                    : activeDetailBorrowing.movement_type === 'request'
                                                      ? 'Belum dikembalikan (Permintaan aktif)'
                                                      : `Belum dikembalikan (Jatuh tempo: ${formatDateTime(activeDetailBorrowing.due_date)})`}
                                            </dd>
                                        </div>
                                    </dl>
                                    {activeDetailBorrowing.notes && (
                                        <p className="mt-3 rounded-lg bg-white/80 px-3 py-2 text-xs text-stone-600">
                                            <span className="font-semibold text-stone-700">Catatan:</span>{' '}
                                            {activeDetailBorrowing.notes}
                                        </p>
                                    )}
                                </div>
                            ) : detailAsset.status === 'borrowed' ? (
                                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-800">
                                    Status aset tercatat dipinjam, namun data transaksi peminjaman tidak ditemukan.
                                </div>
                            ) : (
                                <div className="rounded-xl border border-stone-200/80 bg-[#FAF9F6] p-4 text-xs text-stone-500">
                                    Aset saat ini tidak sedang dipinjam.
                                </div>
                            )}

                            {latestReturnedBorrowing && latestReturnedBorrowing.id !== activeDetailBorrowing?.id && (
                                <div className="rounded-xl border border-stone-200/80 bg-white p-4">
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                                        Riwayat Peminjaman Terakhir
                                    </h3>
                                    <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                                        <div>
                                            <dt className="text-[11px] text-stone-400">Dipinjam oleh</dt>
                                            <dd className="mt-0.5 font-semibold text-[#1C1917]">
                                                {latestReturnedBorrowing.borrower_name}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-[11px] text-stone-400">Departemen</dt>
                                            <dd className="mt-0.5 font-medium text-stone-700">
                                                {latestReturnedBorrowing.department || 'Tanpa departemen'}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-[11px] text-stone-400">Waktu dipinjam</dt>
                                            <dd className="mt-0.5 font-medium text-stone-700">
                                                {formatDateTime(latestReturnedBorrowing.borrowed_at)}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-[11px] text-stone-400">Waktu dikembalikan</dt>
                                            <dd className="mt-0.5 font-medium text-emerald-700">
                                                {formatDateTime(latestReturnedBorrowing.returned_at)}
                                            </dd>
                                        </div>
                                    </dl>
                                </div>
                            )}
                        </div>

                        <div className="mt-5 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setDetailAsset(null)}
                                className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-600 transition hover:bg-stone-50"
                            >
                                Tutup
                            </button>
                        </div>
                    </section>
                </div>
            )}
            {qrAsset && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setQrAsset(null);
                    }}
                >
                    <style>{`@media print { body * { visibility: hidden !important; } #asset-qr-print, #asset-qr-print * { visibility: visible !important; } #asset-qr-print { position: fixed !important; inset: 0 !important; display: flex !important; align-items: center !important; justify-content: center !important; background: white !important; } #asset-qr-print button { display: none !important; } }`}</style>
                    <section
                        id="asset-qr-print"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="asset-qr-title"
                        className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"
                    >
                        <div className="mb-5 flex justify-end print:hidden">
                            <button
                                type="button"
                                onClick={() => setQrAsset(null)}
                                aria-label="Tutup QR code"
                                className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-600 bg-rose-600 p-0 text-xl leading-none text-white transition hover:border-rose-700 hover:bg-rose-700"
                            >
                                ×
                            </button>
                        </div>
                        <div className="mx-auto w-fit rounded-xl border border-stone-100 p-3">
                            <AssetQr value={qrAsset.asset_code} size={240} />
                        </div>
                        <h2 id="asset-qr-title" className="mt-4 text-base font-semibold text-stone-900">
                            {qrAsset.name}
                        </h2>
                        <p className="mt-1 font-mono text-sm text-[#9E701B]">{qrAsset.asset_code}</p>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="mt-5 rounded-xl bg-[#C5922E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9E701B] print:hidden"
                        >
                            Cetak QR Code
                        </button>
                    </section>
                </div>
            )}
            {createOpen && canManage && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/45 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setCreateOpen(false);
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="create-asset-title"
                        className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
                    >
                        <div className="mb-5 flex items-start justify-between gap-4">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#9E701B]">
                                    Inventaris
                                </p>
                                <h2 id="create-asset-title" className="mt-1 text-lg font-bold text-[#1C1917]">
                                    Tambah aset baru
                                </h2>
                                <p className="mt-1 text-xs text-stone-500">
                                    Lengkapi detail perangkat yang akan dicatat ke database.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCreateOpen(false)}
                                aria-label="Tutup"
                                className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-600 bg-rose-600 p-0 text-xl leading-none text-white transition hover:border-rose-700 hover:bg-rose-700"
                            >
                                ×
                            </button>
                        </div>
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                createForm.post('/assets', {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setCreateOpen(false);
                                        createForm.reset();
                                    },
                                });
                            }}
                            className="space-y-4"
                        >
                            <label className="block text-xs font-medium text-stone-600">
                                Kode aset
                                <input
                                    required
                                    maxLength={64}
                                    value={createForm.data.asset_code}
                                    onChange={(event) => createForm.setData('asset_code', event.target.value)}
                                    placeholder="Contoh: AST-101"
                                    className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                />
                                {createForm.errors.asset_code && (
                                    <span className="mt-1 block text-xs text-rose-600">
                                        {createForm.errors.asset_code}
                                    </span>
                                )}
                            </label>
                            <label className="block text-xs font-medium text-stone-600">
                                Nama aset
                                <input
                                    required
                                    maxLength={255}
                                    value={createForm.data.name}
                                    onChange={(event) => createForm.setData('name', event.target.value)}
                                    placeholder='Contoh: MacBook Pro 14"'
                                    className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                />
                                {createForm.errors.name && (
                                    <span className="mt-1 block text-xs text-rose-600">{createForm.errors.name}</span>
                                )}
                            </label>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="block text-xs font-medium text-stone-600">
                                    Kategori
                                    <input
                                        required
                                        maxLength={100}
                                        list="create-asset-category-options"
                                        value={createForm.data.category}
                                        onChange={(event) => createForm.setData('category', event.target.value)}
                                        placeholder="Pilih atau ketik kategori"
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    <datalist id="create-asset-category-options">
                                        {categories.map((category) => (
                                            <option key={category.id} value={category.name} />
                                        ))}
                                    </datalist>
                                    {createForm.errors.category && (
                                        <span className="mt-1 block text-xs text-rose-600">
                                            {createForm.errors.category}
                                        </span>
                                    )}
                                </label>
                                <label className="block text-xs font-medium text-stone-600">
                                    Satuan
                                    {units.length > 0 ? (
                                        <select
                                            required
                                            value={createForm.data.unit}
                                            onChange={(event) => createForm.setData('unit', event.target.value)}
                                            className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                        >
                                            <option value="">Pilih satuan</option>
                                            {units.map((unit) => (
                                                <option key={unit.id} value={unit.name}>
                                                    {unit.name}
                                                </option>
                                            ))}
                                        </select>
                                    ) : (
                                        <>
                                            <input
                                                required
                                                maxLength={50}
                                                value={createForm.data.unit}
                                                onChange={(event) => createForm.setData('unit', event.target.value)}
                                                placeholder="Contoh: Unit, Pcs, Set"
                                                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                            />
                                            {canManageCategories && (
                                                <Link
                                                    href="/categories"
                                                    className="mt-1.5 inline-block text-[11px] font-semibold text-[#9E701B]"
                                                >
                                                    Kelola kategori satuan di Master Kategori
                                                </Link>
                                            )}
                                        </>
                                    )}
                                    {createForm.errors.unit && (
                                        <span className="mt-1 block text-xs text-rose-600">
                                            {createForm.errors.unit}
                                        </span>
                                    )}
                                </label>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="block text-xs font-medium text-stone-600">
                                    Nomor seri <span className="font-normal text-stone-400">(opsional)</span>
                                    <input
                                        maxLength={255}
                                        value={createForm.data.serial_number}
                                        onChange={(event) => createForm.setData('serial_number', event.target.value)}
                                        placeholder="Serial perangkat"
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                </label>
                                <label className="block text-xs font-medium text-stone-600">
                                    Lokasi
                                    <input
                                        maxLength={255}
                                        value={createForm.data.location}
                                        onChange={(event) => createForm.setData('location', event.target.value)}
                                        placeholder="Contoh: Gudang IT"
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                </label>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setCreateOpen(false)}
                                    className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
                                >
                                    Batal
                                </button>
                                <button
                                    disabled={createForm.processing}
                                    className="rounded-xl bg-[#C5922E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9E701B] disabled:opacity-60"
                                >
                                    {createForm.processing ? 'Menyimpan…' : 'Simpan aset'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
            {editing && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/45 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setEditing(null);
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="edit-asset-title"
                        className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
                    >
                        <div className="mb-5 flex items-start justify-between gap-4">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#9E701B]">
                                    Inventaris
                                </p>
                                <h2 id="edit-asset-title" className="mt-1 text-lg font-bold text-[#1C1917]">
                                    Edit aset
                                </h2>
                                <p className="mt-1 text-xs text-stone-500">
                                    Perbarui detail perangkat dan sinkronkan ke database.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                aria-label="Tutup"
                                className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-600 bg-rose-600 p-0 text-xl leading-none text-white transition hover:border-rose-700 hover:bg-rose-700"
                            >
                                ×
                            </button>
                        </div>
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                editForm.put(`/assets/${editing.id}`, {
                                    preserveScroll: true,
                                    onSuccess: () => setEditing(null),
                                });
                            }}
                            className="space-y-4"
                        >
                            <label className="block text-xs font-medium text-stone-600">
                                Kode aset
                                <input
                                    required
                                    maxLength={64}
                                    value={editForm.data.asset_code}
                                    onChange={(event) => editForm.setData('asset_code', event.target.value)}
                                    placeholder="Contoh: AST-101"
                                    className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                />
                                {editForm.errors.asset_code && (
                                    <span className="mt-1 block text-xs text-rose-600">
                                        {editForm.errors.asset_code}
                                    </span>
                                )}
                            </label>
                            <label className="block text-xs font-medium text-stone-600">
                                Nama aset
                                <input
                                    required
                                    maxLength={255}
                                    value={editForm.data.name}
                                    onChange={(event) => editForm.setData('name', event.target.value)}
                                    placeholder="Nama aset"
                                    className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                />
                                {editForm.errors.name && (
                                    <span className="mt-1 block text-xs text-rose-600">{editForm.errors.name}</span>
                                )}
                            </label>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="block text-xs font-medium text-stone-600">
                                    Kategori
                                    <input
                                        required
                                        maxLength={100}
                                        list="asset-category-options"
                                        value={editForm.data.category}
                                        onChange={(event) => editForm.setData('category', event.target.value)}
                                        placeholder="Kategori"
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    <datalist id="asset-category-options">
                                        {categories.map((category) => (
                                            <option key={category.id} value={category.name} />
                                        ))}
                                    </datalist>
                                    {editForm.errors.category && (
                                        <span className="mt-1 block text-xs text-rose-600">
                                            {editForm.errors.category}
                                        </span>
                                    )}
                                </label>
                                <label className="block text-xs font-medium text-stone-600">
                                    Satuan
                                    {units.length > 0 ? (
                                        <select
                                            required
                                            value={editForm.data.unit}
                                            onChange={(event) => editForm.setData('unit', event.target.value)}
                                            className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                        >
                                            <option value="">Pilih satuan</option>
                                            {editForm.data.unit &&
                                                !units.some((unit) => unit.name === editForm.data.unit) && (
                                                    <option value={editForm.data.unit}>{editForm.data.unit}</option>
                                                )}
                                            {units.map((unit) => (
                                                <option key={unit.id} value={unit.name}>
                                                    {unit.name}
                                                </option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input
                                            required
                                            maxLength={50}
                                            value={editForm.data.unit}
                                            onChange={(event) => editForm.setData('unit', event.target.value)}
                                            placeholder="Contoh: Unit, Pcs, Set"
                                            className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                        />
                                    )}
                                    {editForm.errors.unit && (
                                        <span className="mt-1 block text-xs text-rose-600">{editForm.errors.unit}</span>
                                    )}
                                </label>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="block text-xs font-medium text-stone-600">
                                    Nomor seri <span className="font-normal text-stone-400">(opsional)</span>
                                    <input
                                        maxLength={255}
                                        value={editForm.data.serial_number}
                                        onChange={(event) => editForm.setData('serial_number', event.target.value)}
                                        placeholder="Nomor seri perangkat"
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    {editForm.errors.serial_number && (
                                        <span className="mt-1 block text-xs text-rose-600">
                                            {editForm.errors.serial_number}
                                        </span>
                                    )}
                                </label>
                                <label className="block text-xs font-medium text-stone-600">
                                    Lokasi
                                    <input
                                        maxLength={255}
                                        value={editForm.data.location}
                                        onChange={(event) => editForm.setData('location', event.target.value)}
                                        placeholder="Contoh: Gudang IT"
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    {editForm.errors.location && (
                                        <span className="mt-1 block text-xs text-rose-600">
                                            {editForm.errors.location}
                                        </span>
                                    )}
                                </label>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditing(null)}
                                    className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
                                >
                                    Batal
                                </button>
                                <button
                                    disabled={editForm.processing}
                                    className="rounded-xl bg-[#C5922E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9E701B] disabled:opacity-60"
                                >
                                    {editForm.processing ? 'Menyimpan…' : 'Simpan perubahan'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </PageFrame>
    );
}
