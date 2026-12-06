import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';

interface Asset {
    id: number;
    asset_code: string;
    name: string;
}
interface Borrowing {
    id: number;
    asset_id: number;
    borrower_name: string;
    department: string | null;
    due_date: string;
    status: string;
    notes: string | null;
}

export default function Borrowings({ borrowings = [], assets = [] }: { borrowings?: Borrowing[]; assets?: Asset[] }) {
    const { auth } = usePage<{ auth: { role: string; permissions?: string[] } | null }>().props;
    const canManageBorrowings = auth?.permissions?.includes('manage_borrowings') ?? false;
    const [filter, setFilter] = useState(() =>
        typeof window === 'undefined' ? 'all' : (new URLSearchParams(window.location.search).get('status') ?? 'all'),
    );
    const rows = borrowings.filter((borrowing) => filter === 'all' || borrowing.status === filter);
    const assetById = new Map(assets.map((asset) => [asset.id, asset]));
    const statusLabel = (status: string) =>
        ({
            pending: 'Menunggu',
            borrowed: 'Dipinjam',
            returned: 'Dikembalikan',
            rejected: 'Ditolak',
            overdue: 'Terlambat',
        })[status] ?? status;
    const statusClass = (status: string) =>
        status === 'borrowed'
            ? 'bg-[#FBF5E6] text-[#7D5610]'
            : status === 'pending'
              ? 'bg-amber-50 text-amber-700'
              : status === 'returned'
                ? 'bg-emerald-50 text-emerald-700'
                : status === 'overdue'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-stone-100 text-stone-600';

    return (
        <PageFrame
            active="borrowings"
            title="Peminjaman"
            description="Pantau transaksi peminjaman aset dan status pengembaliannya."
        >
            <section className="overflow-hidden rounded-2xl border border-stone-200/70 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-100 px-4 py-4 sm:px-5">
                    <div>
                        <h2 className="text-sm font-semibold">Riwayat peminjaman</h2>
                        <p className="mt-1 text-xs text-stone-500">{borrowings.length} transaksi peminjaman</p>
                    </div>
                    <Link
                        href="/?modal=borrowing"
                        className="rounded-xl bg-[#C5922E] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#9E701B]"
                    >
                        + Pinjam Baru
                    </Link>
                </div>
                <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-5">
                    {[
                        ['all', 'Semua'],
                        ['pending', 'Menunggu'],
                        ['borrowed', 'Dipinjam'],
                        ['returned', 'Dikembalikan'],
                        ['rejected', 'Ditolak'],
                    ].map(([value, label]) => (
                        <button
                            key={value}
                            onClick={() => setFilter(value)}
                            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${filter === value ? 'bg-[#FBF5E6] text-[#7D5610] ring-1 ring-[#C5922E]/20' : 'text-stone-500 hover:bg-stone-50 hover:text-stone-800'}`}
                        >
                            {label}
                            <span className={`ml-1.5 ${filter === value ? 'text-[#9E701B]' : 'text-stone-400'}`}>
                                {value === 'all'
                                    ? borrowings.length
                                    : borrowings.filter((item) => item.status === value).length}
                            </span>
                        </button>
                    ))}
                </div>
                <div className="space-y-3 p-4 sm:p-5">
                    {rows.map((borrowing) => {
                        const asset = assetById.get(borrowing.asset_id);
                        return (
                            <article
                                key={borrowing.id}
                                className="flex flex-col gap-4 rounded-xl border border-stone-200/70 p-4 transition hover:border-[#C5922E]/25 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="flex min-w-0 items-start gap-3">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF5E6] text-[#9E701B]">
                                        <svg
                                            className="h-5 w-5"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.7"
                                            viewBox="0 0 24 24"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M8 7h12m0 0-4-4m4 4-4 4M16 17H4m0 0 4 4m-4-4 4-4"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold">
                                            {asset?.name ?? `Aset ${borrowing.asset_id}`}
                                        </p>
                                        <p className="mt-1 text-xs text-stone-500">
                                            {asset?.asset_code ?? 'Kode tidak tersedia'}{' '}
                                            <span className="mx-1 text-stone-300">·</span> {borrowing.borrower_name}{' '}
                                            <span className="mx-1 text-stone-300">·</span>{' '}
                                            {borrowing.department ?? 'Tanpa departemen'}
                                        </p>
                                        <p className="mt-1.5 text-[11px] text-stone-400">
                                            Jatuh tempo {new Date(borrowing.due_date).toLocaleDateString('id-ID')}
                                        </p>
                                        {borrowing.notes && (
                                            <p className="mt-2 text-xs text-stone-600">{borrowing.notes}</p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                                    <span
                                        className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${statusClass(borrowing.status)}`}
                                    >
                                        {statusLabel(borrowing.status)}
                                    </span>
                                    {canManageBorrowings && borrowing.status === 'pending' && (
                                        <>
                                            <button
                                                onClick={() => router.post(`/borrowings/${borrowing.id}/reject`)}
                                                className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-600 transition hover:bg-stone-50"
                                            >
                                                Tolak
                                            </button>
                                            <button
                                                onClick={() => router.post(`/borrowings/${borrowing.id}/approve`)}
                                                className="rounded-lg bg-[#C5922E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#9E701B]"
                                            >
                                                Setujui
                                            </button>
                                        </>
                                    )}
                                    {canManageBorrowings && borrowing.status === 'borrowed' && (
                                        <button
                                            onClick={() => router.post(`/borrowings/${borrowing.id}/return`)}
                                            className="rounded-lg bg-[#C5922E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#9E701B]"
                                        >
                                            Tandai kembali
                                        </button>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                    {rows.length === 0 && (
                        <div className="rounded-xl border border-dashed border-stone-200 py-12 text-center text-sm text-stone-400">
                            Belum ada data untuk status ini.
                        </div>
                    )}
                </div>
            </section>
        </PageFrame>
    );
}
