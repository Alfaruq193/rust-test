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
    borrowed_at: string;
    due_date: string;
    movement_type: string;
    status: string;
}

export default function Schedule({ borrowings = [], assets = [] }: { borrowings?: Borrowing[]; assets?: Asset[] }) {
    const active = borrowings
        .filter((borrowing) => borrowing.status === 'borrowed' || borrowing.status === 'pending')
        .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime());
    const assetById = new Map(assets.map((asset) => [asset.id, asset]));
    const today = new Date();

    return (
        <PageFrame
            active="schedule"
            title="Jadwal Pengembalian"
            description="Pantau tenggat peminjaman dan permintaan aset yang sudah disetujui."
        >
            <section className="grid gap-4 md:grid-cols-[1fr_300px]">
                <div className="rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm">
                    <h2 className="font-semibold">Pengingat aktivitas aset</h2>
                    <p className="mt-1 text-xs text-stone-500">
                        Peminjaman dan permintaan aktif diurutkan berdasarkan tanggal jatuh tempo.
                    </p>
                    <div className="mt-5 space-y-3">
                        {active.map((borrowing) => {
                            const asset = assetById.get(borrowing.asset_id);
                            const isRequest = borrowing.movement_type === 'request';
                            const displayDate = new Date(isRequest ? borrowing.borrowed_at : borrowing.due_date);
                            const isLate =
                                !isRequest &&
                                displayDate < new Date(today.getFullYear(), today.getMonth(), today.getDate()) &&
                                borrowing.status === 'borrowed';
                            return (
                                <article
                                    key={borrowing.id}
                                    className="flex items-center gap-4 rounded-xl border border-stone-200/70 bg-[#FAF9F6] p-4"
                                >
                                    <div
                                        className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl ${isLate ? 'bg-rose-50 text-rose-700' : 'bg-[#FBF5E6] text-[#7D5610]'}`}
                                    >
                                        <span className="text-[10px] uppercase">
                                            {displayDate.toLocaleDateString('id-ID', { month: 'short' })}
                                        </span>
                                        <span className="text-lg font-bold leading-5">{displayDate.getDate()}</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-semibold">
                                            {asset?.name ?? `Aset ${borrowing.asset_id}`}
                                        </p>
                                        <p className="mt-1 text-xs text-stone-500">
                                            {isRequest ? 'Permintaan aset' : 'Peminjaman'} · {borrowing.borrower_name} ·{' '}
                                            {borrowing.department ?? 'Tanpa departemen'}
                                        </p>
                                    </div>
                                    <span
                                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${isLate ? 'bg-rose-50 text-rose-700' : borrowing.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}
                                    >
                                        {isLate
                                            ? 'Terlambat'
                                            : borrowing.status === 'pending'
                                              ? 'Menunggu'
                                              : isRequest
                                                ? 'Diserahkan'
                                                : 'Dipinjam'}
                                    </span>
                                </article>
                            );
                        })}
                        {active.length === 0 && (
                            <div className="rounded-xl border border-dashed border-stone-200 py-12 text-center text-sm text-stone-400">
                                Belum ada jadwal pengembalian.
                            </div>
                        )}
                    </div>
                </div>
                <aside className="rounded-2xl border border-[#C5922E]/20 bg-[#FBF5E6] p-5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#9E701B]">
                        {active.length}
                    </span>
                    <h2 className="mt-4 font-semibold">Agenda aktif</h2>
                    <p className="mt-1 text-sm leading-6 text-stone-600">
                        Jumlah transaksi pinjam atau permintaan yang menunggu persetujuan maupun perlu dikembalikan.
                    </p>
                    <p className="mt-5 text-xs text-stone-500">
                        Hari ini · {today.toLocaleDateString('id-ID', { dateStyle: 'long' })}
                    </p>
                </aside>
            </section>
        </PageFrame>
    );
}
