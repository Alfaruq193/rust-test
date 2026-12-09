import { useState, type FormEvent } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';
import { can, type AuthUser } from '../permissions';

interface Asset {
    id: number;
    asset_code: string;
    name: string;
    status: string;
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

function localDateTimeValue() {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
}

function toIsoOrRaw(value: string) {
    if (!value) return '';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export default function Borrowings({ borrowings = [], assets = [] }: { borrowings?: Borrowing[]; assets?: Asset[] }) {
    const { auth } = usePage<{ auth: (AuthUser & { name?: string }) | null }>().props;
    const canManageBorrowings = can(auth, 'manage_borrowings');
    const canCreateBorrowings = can(auth, 'create_borrowings');
    const [modalOpen, setModalOpen] = useState(false);
    const form = useForm({
        asset_id: 0,
        borrower_name: auth?.name ?? '',
        department: '',
        borrowed_at: localDateTimeValue(),
        due_date: '',
        notes: '',
    });
    const availableAssets = assets.filter((asset) => asset.status === 'available');
    const [filter, setFilter] = useState(() =>
        typeof window === 'undefined' ? 'all' : (new URLSearchParams(window.location.search).get('status') ?? 'all'),
    );
    const rows = borrowings.filter((borrowing) => filter === 'all' || borrowing.status === filter);
    const assetById = new Map(assets.map((asset) => [asset.id, asset]));
    const openModal = () => {
        form.clearErrors();
        form.setData({
            asset_id: 0,
            borrower_name: auth?.name ?? '',
            department: '',
            borrowed_at: localDateTimeValue(),
            due_date: '',
            notes: '',
        });
        setModalOpen(true);
    };
    const submitBorrowing = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            borrowed_at: toIsoOrRaw(data.borrowed_at),
            due_date: toIsoOrRaw(data.due_date ? `${data.due_date}T23:59:59` : ''),
        }));
        form.post('/borrowings', {
            preserveScroll: true,
            onSuccess: () => {
                setModalOpen(false);
                form.reset();
            },
        });
    };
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
                    {canCreateBorrowings && (
                        <button
                            type="button"
                            onClick={openModal}
                            className="rounded-xl bg-[#C5922E] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#9E701B]"
                        >
                            + Pinjam Baru
                        </button>
                    )}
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
                                                type="button"
                                                onClick={() =>
                                                    router.post(
                                                        `/borrowings/${borrowing.id}/reject`,
                                                        {},
                                                        { preserveScroll: true },
                                                    )
                                                }
                                                className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-600 transition hover:bg-stone-50"
                                            >
                                                Tolak
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.post(
                                                        `/borrowings/${borrowing.id}/approve`,
                                                        {},
                                                        { preserveScroll: true },
                                                    )
                                                }
                                                className="rounded-lg bg-[#C5922E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#9E701B]"
                                            >
                                                Setujui
                                            </button>
                                        </>
                                    )}
                                    {canManageBorrowings && borrowing.status === 'borrowed' && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.post(
                                                    `/borrowings/${borrowing.id}/return`,
                                                    {},
                                                    { preserveScroll: true },
                                                )
                                            }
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
            {modalOpen && canCreateBorrowings && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1C1917]/45 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setModalOpen(false);
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="borrowings-create-title"
                        className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl sm:p-8"
                    >
                        <div className="mb-6 flex items-start justify-between gap-4">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#9E701B]">
                                    Peminjaman
                                </p>
                                <h2 id="borrowings-create-title" className="mt-1 text-xl font-bold">
                                    Catat peminjaman baru
                                </h2>
                                <p className="mt-1 text-sm text-stone-500">
                                    Permintaan akan masuk ke antrean persetujuan.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                aria-label="Tutup"
                                className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-600 bg-rose-600 p-0 text-xl leading-none text-white transition hover:border-rose-700 hover:bg-rose-700"
                            >
                                ×
                            </button>
                        </div>
                        <form onSubmit={submitBorrowing} className="space-y-4">
                            <label className="block text-xs font-medium text-stone-600">
                                Pilih aset
                                <select
                                    required
                                    value={form.data.asset_id || ''}
                                    onChange={(event) => form.setData('asset_id', Number(event.target.value))}
                                    className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                >
                                    <option value="">Pilih aset tersedia</option>
                                    {availableAssets.map((asset) => (
                                        <option key={asset.id} value={asset.id}>
                                            {asset.asset_code} · {asset.name}
                                        </option>
                                    ))}
                                </select>
                                {form.errors.asset_id && (
                                    <span className="mt-1 block text-xs text-rose-600">{form.errors.asset_id}</span>
                                )}
                            </label>
                            <label className="block text-xs font-medium text-stone-600">
                                Nama peminjam
                                <input
                                    required
                                    readOnly={auth?.role === 'user'}
                                    value={form.data.borrower_name}
                                    onChange={(event) => form.setData('borrower_name', event.target.value)}
                                    placeholder="Nama lengkap"
                                    className={`mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10 ${auth?.role === 'user' ? 'bg-stone-50 text-stone-500' : ''}`}
                                />
                                {form.errors.borrower_name && (
                                    <span className="mt-1 block text-xs text-rose-600">
                                        {form.errors.borrower_name}
                                    </span>
                                )}
                            </label>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="block text-xs font-medium text-stone-600">
                                    Departemen
                                    <input
                                        value={form.data.department}
                                        onChange={(event) => form.setData('department', event.target.value)}
                                        placeholder="Contoh: IT"
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                </label>
                                <label className="block text-xs font-medium text-stone-600">
                                    Waktu peminjaman
                                    <input
                                        required
                                        type="datetime-local"
                                        value={form.data.borrowed_at}
                                        onChange={(event) => form.setData('borrowed_at', event.target.value)}
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    {form.errors.borrowed_at && (
                                        <span className="mt-1 block text-xs text-rose-600">
                                            {form.errors.borrowed_at}
                                        </span>
                                    )}
                                </label>
                                <label className="block text-xs font-medium text-stone-600 sm:col-span-2">
                                    Tanggal jatuh tempo
                                    <input
                                        required
                                        type="date"
                                        min={form.data.borrowed_at.slice(0, 10)}
                                        value={form.data.due_date}
                                        onChange={(event) => form.setData('due_date', event.target.value)}
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    {form.errors.due_date && (
                                        <span className="mt-1 block text-xs text-rose-600">{form.errors.due_date}</span>
                                    )}
                                </label>
                            </div>
                            <label className="block text-xs font-medium text-stone-600">
                                Catatan <span className="font-normal text-stone-400">(opsional)</span>
                                <textarea
                                    rows={2}
                                    value={form.data.notes}
                                    onChange={(event) => form.setData('notes', event.target.value)}
                                    placeholder="Keperluan peminjaman"
                                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                />
                            </label>
                            {availableAssets.length === 0 && (
                                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                    Belum ada aset yang tersedia untuk dipinjam.
                                </p>
                            )}
                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
                                >
                                    Batal
                                </button>
                                <button
                                    disabled={form.processing || availableAssets.length === 0}
                                    className="rounded-xl bg-[#C5922E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9E701B] disabled:opacity-60"
                                >
                                    {form.processing ? 'Mengirim…' : 'Kirim peminjaman'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </PageFrame>
    );
}
