import { useEffect, useState, type FormEvent } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import BrandLogo from './BrandLogo';
import { can, type AuthUser } from '../permissions';

export type TopbarSection =
    | 'dashboard'
    | 'assets'
    | 'borrowings'
    | 'requests'
    | 'schedule'
    | 'reports'
    | 'activity_logs'
    | 'settings'
    | 'profile'
    | 'categories'
    | 'users';

interface TopbarProps {
    active: TopbarSection;
    tone?: 'light' | 'gold';
}

interface SharedProps {
    [key: string]: unknown;
    auth: (AuthUser & { id: number; name: string }) | null;
    notifications?: { pending_loans: number; pending_requests: number };
}

export default function Topbar({ tone = 'light' }: TopbarProps) {
    const { auth, notifications = { pending_loans: 0, pending_requests: 0 } } = usePage<SharedProps>().props;
    const { url } = usePage();
    const gold = tone === 'gold';
    const roleLabel = auth?.role === 'super_admin' ? 'SuperAdmin' : auth?.role === 'admin' ? 'Admin' : 'User';
    const canViewAssets = can(auth, 'view_assets') || can(auth, 'manage_assets');
    const canAccessBorrowings =
        can(auth, 'view_borrowings') || can(auth, 'create_borrowings') || can(auth, 'manage_borrowings');
    const canAccessRequests =
        can(auth, 'view_borrowings') || can(auth, 'create_requests') || can(auth, 'manage_borrowings');
    const [search, setSearch] = useState('');
    const [now, setNow] = useState(() => new Date());
    const [notificationOpen, setNotificationOpen] = useState(false);
    const notificationCount = notifications.pending_loans + notifications.pending_requests;

    useEffect(() => {
        const queryString = url.split('?')[1] ?? '';
        setSearch(new URLSearchParams(queryString).get('search') ?? '');
    }, [url]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 30_000);
        return () => window.clearInterval(timer);
    }, []);

    const searchAssets = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const value = search.trim();
        router.get('/assets', value ? { search: value } : {}, { preserveState: false, preserveScroll: true });
    };

    const controlClass = gold
        ? 'text-white hover:bg-white/15 focus:ring-white/40'
        : 'text-stone-600 hover:bg-[#FBF5E6] focus:ring-[#C5922E]/30';

    return (
        <div
            className={`sticky top-0 z-40 rounded-2xl border shadow-sm ${gold ? 'border-[#9E701B] bg-gradient-to-r from-[#C5922E] to-[#9E701B]' : 'border-stone-200/70 bg-white'}`}
        >
            <header className="flex min-h-[66px] flex-wrap items-center gap-3 px-3 py-2.5 sm:px-4">
                <Link
                    href="/"
                    className="flex shrink-0 items-center gap-2.5 rounded-xl px-1.5 py-1"
                    aria-label="CPM ITWarehouse, dashboard"
                >
                    <BrandLogo inverted={gold} compact />
                </Link>

                {canViewAssets && (
                    <form onSubmit={searchAssets} role="search" className="min-w-[150px] flex-1 sm:max-w-md">
                        <label className="relative block">
                            <span className="sr-only">Cari aset</span>
                            <svg
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <circle cx="11" cy="11" r="7" />
                                <path d="m20 20-4-4" strokeLinecap="round" />
                            </svg>
                            <input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Cari aset..."
                                className="h-10 w-full rounded-xl border border-white/60 bg-white/95 pl-9 pr-3 text-xs text-stone-800 outline-none placeholder:text-stone-400 focus:border-white focus:ring-4 focus:ring-white/20"
                            />
                        </label>
                    </form>
                )}

                <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <div
                        className={`hidden items-center gap-2 rounded-xl px-2.5 py-2 sm:flex ${gold ? 'text-white' : 'text-stone-600'}`}
                        aria-label={`Waktu saat ini ${now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`}
                    >
                        <svg
                            className="h-4 w-4 opacity-80"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span className="text-xs font-semibold tabular-nums">
                            {now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className={`hidden text-[10px] lg:inline ${gold ? 'text-white/75' : 'text-stone-400'}`}>
                            {now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}
                        </span>
                    </div>

                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setNotificationOpen((open) => !open)}
                            aria-label={`Notifikasi, ${notificationCount} menunggu`}
                            aria-expanded={notificationOpen}
                            className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition focus:outline-none focus:ring-2 ${controlClass}`}
                        >
                            <svg
                                className="h-[18px] w-[18px]"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <path
                                    d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                            {notificationCount > 0 && (
                                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-[#B98524]">
                                    {notificationCount > 99 ? '99+' : notificationCount}
                                </span>
                            )}
                        </button>
                        {notificationOpen && (
                            <section className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-stone-200 bg-white text-stone-800 shadow-xl">
                                <div className="border-b border-stone-100 px-4 py-3">
                                    <p className="text-sm font-semibold">Notifikasi</p>
                                    <p className="mt-0.5 text-[11px] text-stone-500">
                                        Permintaan yang menunggu persetujuan
                                    </p>
                                </div>
                                <div className="p-2">
                                    {canAccessBorrowings && (
                                        <Link
                                            href="/borrowings?status=pending"
                                            onClick={() => setNotificationOpen(false)}
                                            className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs transition hover:bg-[#FAF9F6]"
                                        >
                                            <span>Peminjaman baru</span>
                                            <span className="rounded-full bg-[#FBF5E6] px-2 py-1 font-semibold text-[#7D5610]">
                                                {notifications.pending_loans}
                                            </span>
                                        </Link>
                                    )}
                                    {canAccessRequests && (
                                        <Link
                                            href="/requests?status=pending"
                                            onClick={() => setNotificationOpen(false)}
                                            className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs transition hover:bg-[#FAF9F6]"
                                        >
                                            <span>Permintaan aset</span>
                                            <span className="rounded-full bg-[#FBF5E6] px-2 py-1 font-semibold text-[#7D5610]">
                                                {notifications.pending_requests}
                                            </span>
                                        </Link>
                                    )}
                                    {notificationCount === 0 && (
                                        <p className="px-3 py-3 text-center text-xs text-stone-400">
                                            Tidak ada aktivitas yang menunggu.
                                        </p>
                                    )}
                                </div>
                            </section>
                        )}
                    </div>

                    <Link
                        href="/profile"
                        aria-label={`Profil ${auth?.name ?? 'Pengguna'}`}
                        className={`flex h-10 items-center gap-2 rounded-xl px-2 transition ${controlClass}`}
                    >
                        <span
                            className={`flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold uppercase ring-2 ${gold ? 'bg-white/20 text-white ring-white/30' : 'bg-[#C5922E] text-white ring-[#FBF5E6]'}`}
                        >
                            {auth?.name?.slice(0, 1) ?? 'U'}
                        </span>
                        <span className="hidden text-left sm:block">
                            <span
                                className={`block max-w-28 truncate text-xs font-semibold leading-none ${gold ? 'text-white' : 'text-[#1C1917]'}`}
                            >
                                {auth?.name ?? 'Pengguna'}
                            </span>
                            <span className={`mt-1 block text-[10px] ${gold ? 'text-white/70' : 'text-stone-400'}`}>
                                {roleLabel}
                            </span>
                        </span>
                    </Link>
                </div>
            </header>
        </div>
    );
}
