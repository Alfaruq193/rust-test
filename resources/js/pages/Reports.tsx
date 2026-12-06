import { useMemo } from 'react';
import { Link } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';

interface Asset {
    id: number;
    asset_code: string;
    name: string;
    category: string;
    status: string;
    location: string | null;
}
interface Stats {
    total: number;
    available: number;
    borrowed: number;
    maintenance: number;
    pending: number;
    active_loans: number;
    total_requests: number;
    pending_requests: number;
    active_requests: number;
}

export default function Reports({ assets = [], stats }: { assets?: Asset[]; stats: Stats }) {
    const categories = useMemo(() => {
        const totals = new Map<string, number>();
        assets.forEach((asset) => totals.set(asset.category, (totals.get(asset.category) ?? 0) + 1));
        return [...totals.entries()].sort((a, b) => b[1] - a[1]);
    }, [assets]);
    const exportReport = () => {
        const rows = [
            ['Kode Aset', 'Nama', 'Kategori', 'Status', 'Lokasi'],
            ...assets.map((asset) => [
                asset.asset_code,
                asset.name,
                asset.category,
                asset.status,
                asset.location ?? '',
            ]),
        ];
        const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n');
        const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'laporan-inventaris.csv';
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <PageFrame
            active="reports"
            title="Laporan Inventaris"
            description="Ringkasan kondisi dan komposisi aset kantor."
        >
            <div className="flex justify-end">
                <button
                    onClick={exportReport}
                    className="rounded-xl bg-[#C5922E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#9E701B]"
                >
                    Unduh CSV
                </button>
            </div>
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {[
                    ['Total aset', stats.total, 'text-[#1C1917]'],
                    ['Tersedia', stats.available, 'text-emerald-700'],
                    ['Dipinjam', stats.borrowed, 'text-amber-700'],
                    ['Menunggu', stats.pending, 'text-[#9E701B]'],
                    ['Maintenance', stats.maintenance, 'text-rose-700'],
                ].map(([label, value, color]) => (
                    <article key={label} className="rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm">
                        <p className="text-xs font-medium text-stone-500">{label}</p>
                        <p className={`mt-3 text-3xl font-bold ${color}`}>{value}</p>
                    </article>
                ))}
            </section>
            <section className="rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="font-semibold">Aktivitas aset keluar</h2>
                        <p className="mt-1 text-xs text-stone-500">Ringkasan transaksi pinjam dan permintaan aset.</p>
                    </div>
                    <Link href="/requests" className="text-xs font-semibold text-[#9E701B] hover:text-[#7D5610]">
                        Buka permintaan
                    </Link>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                        ['Peminjaman aktif', stats.active_loans, 'text-[#7D5610]'],
                        ['Total permintaan', stats.total_requests, 'text-[#9E701B]'],
                        ['Menunggu persetujuan', stats.pending_requests, 'text-amber-700'],
                        ['Permintaan diserahkan', stats.active_requests, 'text-emerald-700'],
                    ].map(([label, value, color]) => (
                        <article key={label} className="rounded-xl border border-stone-100 bg-[#FAF9F6] p-4">
                            <p className="text-xs font-medium text-stone-500">{label}</p>
                            <p className={`mt-2 text-2xl font-bold ${color}`}>{value}</p>
                        </article>
                    ))}
                </div>
            </section>
            <section className="rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm">
                <h2 className="font-semibold">Aset berdasarkan kategori</h2>
                <div className="mt-5 space-y-4">
                    {categories.map(([category, count]) => (
                        <div key={category}>
                            <div className="mb-1.5 flex justify-between text-xs">
                                <span className="font-medium">{category}</span>
                                <span className="text-stone-500">{count} aset</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-[#F6F5F1]">
                                <div
                                    className="h-full rounded-full bg-[#C5922E]"
                                    style={{ width: `${stats.total ? (count / stats.total) * 100 : 0}%` }}
                                />
                            </div>
                        </div>
                    ))}
                    {categories.length === 0 && (
                        <p className="py-8 text-center text-sm text-stone-400">Data aset belum tersedia.</p>
                    )}
                </div>
            </section>
        </PageFrame>
    );
}
