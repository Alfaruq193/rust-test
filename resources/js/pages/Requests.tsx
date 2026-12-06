import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';

interface Asset {
    id: number;
    asset_code: string;
    name: string;
}

interface AssetRequest {
    id: number;
    asset_id: number;
    borrower_name: string;
    department: string | null;
    borrowed_at: string;
    due_date: string;
    status: string;
    notes: string | null;
}

export default function Requests({ requests = [], assets = [] }: { requests?: AssetRequest[]; assets?: Asset[] }) {
    const { auth } = usePage<{ auth: { role: string; permissions?: string[] } | null }>().props;
    const canManage = auth?.permissions?.includes('manage_borrowings') ?? false;
    const assetById = new Map(assets.map((asset) => [asset.id, asset]));
    const [statusFilter, setStatusFilter] = useState(() =>
        typeof window === 'undefined' ? 'all' : (new URLSearchParams(window.location.search).get('status') ?? 'all'),
    );
    const rows = requests.filter((request) => statusFilter === 'all' || request.status === statusFilter);

    return (
        <PageFrame
            active="requests"
            title="Permintaan Aset"
            description="Kelola permintaan penggunaan aset secara terpisah dari transaksi peminjaman."
        >
            <section className="overflow-hidden rounded-2xl border border-stone-200/70 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-100 px-4 py-4 sm:px-5">
                    <div>
                        <h2 className="text-sm font-semibold">Daftar permintaan</h2>
                        <p className="mt-1 text-xs text-stone-500">{requests.length} permintaan tercatat</p>
                    </div>
                    <Link
                        href="/?modal=request"
                        className="rounded-xl bg-[#C5922E] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#9E701B]"
                    >
                        + Permintaan Baru
                    </Link>
                </div>

                <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-5">
                    {[
                        ['all', 'Semua'],
                        ['pending', 'Menunggu'],
                        ['borrowed', 'Diserahkan'],
                        ['returned', 'Selesai'],
                        ['rejected', 'Ditolak'],
                    ].map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => setStatusFilter(value)}
                            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${statusFilter === value ? 'bg-[#FBF5E6] text-[#7D5610] ring-1 ring-[#C5922E]/20' : 'text-stone-500 hover:bg-stone-50'}`}
                        >
                            {label}
                            <span className="ml-1.5 text-stone-400">
                                {value === 'all'
                                    ? requests.length
                                    : requests.filter((item) => item.status === value).length}
                            </span>
                        </button>
                    ))}
                </div>

                <div className="space-y-3 p-4 sm:p-5">
                    {rows.map((request) => {
                        const asset = assetById.get(request.asset_id);
                        const statusLabel =
                            request.status === 'pending'
                                ? 'Menunggu persetujuan'
                                : request.status === 'borrowed'
                                  ? 'Diserahkan'
                                  : request.status === 'returned'
                                    ? 'Selesai'
                                    : request.status === 'rejected'
                                      ? 'Ditolak'
                                      : request.status;
                        const statusClass =
                            request.status === 'pending'
                                ? 'bg-amber-50 text-amber-700'
                                : request.status === 'borrowed'
                                  ? 'bg-[#FBF5E6] text-[#7D5610]'
                                  : request.status === 'returned'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-stone-100 text-stone-600';

                        return (
                            <article
                                key={request.id}
                                className="flex flex-col gap-4 rounded-xl border border-stone-200/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-sm font-semibold">
                                            {asset?.name ?? `Aset ${request.asset_id}`}
                                        </h3>
                                        <span
                                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusClass}`}
                                        >
                                            {statusLabel}
                                        </span>
                                    </div>
                                    <p className="mt-1 font-mono text-[11px] text-[#9E701B]">
                                        {asset?.asset_code ?? 'Kode aset tidak tersedia'}
                                    </p>
                                    <p className="mt-1 text-xs text-stone-500">
                                        {request.borrower_name} · {request.department ?? 'Tanpa departemen'}
                                    </p>
                                    <p className="mt-1 text-[11px] text-stone-400">
                                        Diminta {new Date(request.borrowed_at).toLocaleString('id-ID')}
                                    </p>
                                    {request.notes && <p className="mt-2 text-xs text-stone-600">{request.notes}</p>}
                                </div>
                                {canManage && (
                                    <div className="flex shrink-0 flex-wrap gap-2">
                                        {request.status === 'pending' && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/borrowings/${request.id}/reject`)}
                                                    className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                                                >
                                                    Tolak
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/borrowings/${request.id}/approve`)}
                                                    className="rounded-lg bg-[#C5922E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#9E701B]"
                                                >
                                                    Setujui
                                                </button>
                                            </>
                                        )}
                                        {request.status === 'borrowed' && (
                                            <button
                                                type="button"
                                                onClick={() => router.post(`/borrowings/${request.id}/return`)}
                                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                            >
                                                Tandai selesai
                                            </button>
                                        )}
                                    </div>
                                )}
                            </article>
                        );
                    })}
                    {rows.length === 0 && (
                        <div className="rounded-xl border border-dashed border-stone-200 py-12 text-center text-sm text-stone-400">
                            Tidak ada permintaan untuk status ini.
                        </div>
                    )}
                </div>
            </section>
        </PageFrame>
    );
}
