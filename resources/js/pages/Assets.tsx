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
    serial_number: string | null;
    status: string;
    location: string | null;
}

interface Category {
    id: number;
    name: string;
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

export default function Assets({ assets = [], categories = [] }: { assets?: Asset[]; categories?: Category[] }) {
    const [query, setQuery] = useState(() =>
        typeof window === 'undefined' ? '' : (new URLSearchParams(window.location.search).get('search') ?? ''),
    );
    const [status, setStatus] = useState('all');
    const { auth } = usePage<{ auth: AuthUser | null }>().props;
    const canManage = can(auth, 'manage_assets');
    const [editing, setEditing] = useState<Asset | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [qrAsset, setQrAsset] = useState<Asset | null>(null);
    const editForm = useForm({ asset_code: '', name: '', category: '', serial_number: '', location: '' });
    const startEditing = (asset: Asset) => {
        editForm.clearErrors();
        editForm.setData({
            asset_code: asset.asset_code,
            name: asset.name,
            category: asset.category,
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
                const matchesQuery = `${asset.asset_code} ${asset.name} ${asset.category} ${asset.location ?? ''}`
                    .toLowerCase()
                    .includes(query.toLowerCase());
                return matchesQuery && (status === 'all' || asset.status === status);
            }),
        [assets, query, status],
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
                    {canManage && (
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
                        <input
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Cari nama, kode, atau kategori..."
                            className="h-10 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 text-sm outline-none focus:border-[#C5922E] sm:max-w-sm"
                        />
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
                        <Link
                            href="/?modal=asset"
                            className="mx-4 inline-flex h-10 items-center justify-center rounded-xl bg-[#C5922E] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9E701B] sm:mx-5"
                        >
                            + Tambah aset
                        </Link>
                    )}
                </div>
                <div className="mt-4 overflow-x-auto px-4 sm:px-5">
                    <table className="w-full min-w-[880px] text-left text-sm">
                        <thead>
                            <tr className="border-y border-stone-100 bg-[#FAF9F6] text-[10px] uppercase tracking-[0.1em] text-stone-500">
                                <th className="px-3 py-3 font-semibold">Kode / Nama</th>
                                <th className="px-3 py-3 font-semibold">Kategori</th>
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
                                        <span className="block font-mono text-[10px] text-[#9E701B]">
                                            {asset.asset_code}
                                        </span>
                                        <span className="mt-0.5 block font-medium text-[#1C1917]">{asset.name}</span>
                                    </td>
                                    <td className="px-3 py-3 text-stone-600">{asset.category}</td>
                                    <td className="px-3 py-3 text-stone-600">{asset.location ?? 'Gudang IT'}</td>
                                    <td className="px-3 py-3">
                                        <span
                                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${asset.status === 'available' ? 'bg-emerald-50 text-emerald-700' : asset.status === 'borrowed' ? 'bg-[#FBF5E6] text-[#7D5610]' : asset.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}
                                        >
                                            {asset.status === 'available'
                                                ? 'Tersedia'
                                                : asset.status === 'pending'
                                                  ? 'Menunggu'
                                                  : asset.status === 'borrowed'
                                                    ? 'Dipinjam'
                                                    : asset.status === 'maintenance'
                                                      ? 'Maintenance'
                                                      : asset.status}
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
                                        {canManage ? (
                                            <div className="flex items-center justify-end gap-1.5">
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
                                            </div>
                                        ) : (
                                            <span className="text-xs text-stone-400">—</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {filtered.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-3 py-12 text-center text-sm text-stone-400">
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
                            </div>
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
                                    <span className="mt-1 block text-xs text-rose-600">{editForm.errors.location}</span>
                                )}
                            </label>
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
