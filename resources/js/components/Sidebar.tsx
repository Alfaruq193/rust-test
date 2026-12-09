import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import BrandLogo from './BrandLogo';
import { can } from '../permissions';

type SidebarSection =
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

const items = [
    {
        key: 'dashboard',
        label: 'Dashboard',
        href: '/',
        icon: (
            <path d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        ),
    },
    {
        key: 'assets',
        label: 'Data Aset',
        href: '/assets',
        icon: (
            <>
                <path d="M9.75 17 9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2Z" />
            </>
        ),
    },
    {
        key: 'borrowings',
        label: 'Peminjaman',
        href: '/borrowings',
        icon: <path d="M8 7h12m0 0-4-4m4 4-4 4m0 6H4m0 0 4 4m-4-4 4-4" />,
    },
    {
        key: 'requests',
        label: 'Permintaan',
        href: '/requests',
        icon: <path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01" />,
    },
    {
        key: 'categories',
        label: 'Kategori',
        href: '/categories',
        icon: <path d="M20 13 11 22l-9-9V4h9l9 9ZM7.5 7.5h.01" />,
    },
    {
        key: 'users',
        label: 'Pengguna',
        href: '/users',
        icon: (
            <>
                <path d="M16 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                <circle cx="10" cy="7" r="4" />
                <path d="M20 8v6m3-3h-6" />
            </>
        ),
    },
    {
        key: 'schedule',
        label: 'Jadwal',
        href: '/schedule',
        icon: <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2Z" />,
    },
    {
        key: 'reports',
        label: 'Laporan',
        href: '/reports',
        icon: (
            <path d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2Z" />
        ),
    },
    {
        key: 'activity_logs',
        label: 'Log Aktivitas',
        href: '/activity-logs',
        icon: <path d="M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0Z" />,
    },
] as const;

export default function Sidebar({ active }: { active: SidebarSection }) {
    const [open, setOpen] = useState(
        () => typeof window !== 'undefined' && window.localStorage.getItem('ruang-aset-sidebar-open') === 'true',
    );
    const { auth } = usePage<{
        auth: { name: string; ite_id?: string; role: string; permissions?: string[] } | null;
    }>().props;
    const canAccess = (permission: string) => can(auth, permission);
    const visibleItems = items.filter((item) => {
        if (!auth) return true;
        switch (item.key) {
            case 'assets':
                return canAccess('view_assets') || canAccess('manage_assets');
            case 'borrowings':
                return canAccess('view_borrowings') || canAccess('create_borrowings') || canAccess('manage_borrowings');
            case 'requests':
                return canAccess('view_borrowings') || canAccess('create_requests') || canAccess('manage_borrowings');
            case 'schedule':
                return canAccess('view_borrowings');
            case 'categories':
                return canAccess('manage_categories');
            case 'users':
                return canAccess('manage_users');
            case 'reports':
                return canAccess('view_reports');
            case 'activity_logs':
                return canAccess('view_activity_logs');
            default:
                return true;
        }
    });
    const buttonClass = (selected: boolean) =>
        `flex h-10 items-center rounded-xl transition-colors duration-200 ${open ? 'w-full justify-start gap-3 px-3' : 'w-10 justify-center'} ${selected ? 'bg-white text-[#9E701B] shadow-sm' : 'text-white/85 hover:bg-white/15 hover:text-white'}`;
    const toggle = () => {
        setOpen((current) => {
            const next = !current;
            window.localStorage.setItem('ruang-aset-sidebar-open', String(next));
            return next;
        });
    };

    return (
        <aside
            className={`relative flex shrink-0 items-center transition-[width] duration-300 ${open ? 'w-56' : 'w-16 lg:w-20'}`}
        >
            <div
                className={`fixed bottom-4 left-0 top-4 z-20 flex flex-col justify-between rounded-r-[28px] border-y border-r border-white/20 bg-gradient-to-b from-[#C5922E] to-[#9E701B] py-6 text-white/80 shadow-lg shadow-[#7D5610]/15 transition-[width] duration-300 ${open ? 'w-56 items-stretch px-4' : 'w-14 items-center lg:w-16'}`}
            >
                <div className={`flex flex-col gap-4 ${open ? 'w-full' : 'items-center'}`}>
                    {open && (
                        <div className="mb-1 border-b border-white/20 px-1 pb-4">
                            <Link href="/" aria-label="CPM ITWarehouse, dashboard" className="block rounded-lg">
                                <BrandLogo inverted />
                            </Link>
                        </div>
                    )}
                    {visibleItems.map((item) => (
                        <Link
                            key={item.key}
                            href={item.href}
                            title={item.label}
                            className={buttonClass(active === item.key)}
                        >
                            <svg
                                className="h-5 w-5 shrink-0"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2}
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                {item.icon}
                            </svg>
                            {open && <span className="text-sm">{item.label}</span>}
                        </Link>
                    ))}
                </div>
                <div className={`flex flex-col gap-2 ${open ? 'w-full' : 'items-center'}`}>
                    {canAccess('manage_settings') && (
                        <Link href="/settings" title="Pengaturan" className={buttonClass(active === 'settings')}>
                            <svg
                                className="h-5 w-5 shrink-0"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2}
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <circle cx="12" cy="12" r="3" />
                                <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
                            </svg>
                            {open && <span className="text-sm">Pengaturan</span>}
                        </Link>
                    )}
                    {open ? (
                        <div className="mt-1 rounded-xl border border-white/25 bg-[#7D5610]/20 p-2">
                            <Link
                                href="/profile"
                                className={`flex min-w-0 items-center gap-2 rounded-lg px-1 py-0.5 transition ${active === 'profile' ? 'bg-white/20 ring-1 ring-white/40' : 'hover:bg-white/10'}`}
                            >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FBF5E6] text-[11px] font-bold uppercase text-[#7D5610] ring-2 ring-white/30">
                                    {auth?.name?.slice(0, 2) ?? 'CP'}
                                </span>
                                <span className="min-w-0">
                                    <span className="block truncate text-[11px] font-semibold text-white">
                                        {auth?.name ?? 'Pengguna'}
                                    </span>
                                    <span className="mt-0.5 block truncate text-[9px] text-white/75">
                                        {auth?.ite_id ??
                                            (auth?.role === 'super_admin'
                                                ? 'SuperAdmin'
                                                : auth?.role === 'admin'
                                                  ? 'Admin'
                                                  : 'User')}
                                    </span>
                                </span>
                            </Link>
                            <button
                                type="button"
                                onClick={() => router.post('/logout')}
                                className="mt-1 flex h-7 w-full items-center justify-center gap-1 rounded-md bg-[#7D5610] text-[10px] font-semibold text-white transition hover:bg-[#68480D] focus:outline-none focus:ring-2 focus:ring-[#E7BD69]"
                            >
                                <svg
                                    className="h-3 w-3"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.8}
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M10 17l5-5-5-5m5 5H3m9-9h6a2 2 0 012 2v14a2 2 0 01-2 2h-6"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                                Sign Out
                            </button>
                        </div>
                    ) : (
                        <>
                            <Link
                                href="/profile"
                                title="Profil"
                                aria-label="Profil"
                                className={buttonClass(active === 'profile')}
                            >
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FBF5E6] text-[10px] font-bold uppercase text-[#7D5610]">
                                    {auth?.name?.slice(0, 2) ?? 'CP'}
                                </span>
                            </Link>
                            <button
                                type="button"
                                title="Sign Out"
                                aria-label="Sign Out"
                                onClick={() => router.post('/logout')}
                                className={`${buttonClass(false)} rounded-xl bg-[#7D5610] text-white hover:bg-[#68480D]`}
                            >
                                <svg
                                    className="h-5 w-5 shrink-0"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={2}
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M10 17l5-5-5-5m5 5H3m9-9h6a2 2 0 012 2v14a2 2 0 01-2 2h-6"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </button>
                        </>
                    )}
                </div>
                <button
                    type="button"
                    title={open ? 'Tutup sidebar' : 'Buka sidebar'}
                    aria-label={open ? 'Tutup sidebar' : 'Buka sidebar'}
                    aria-expanded={open}
                    onClick={toggle}
                    className="absolute -right-3.5 top-1/2 z-30 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#C5922E]/25 bg-white text-[#9E701B] shadow-md transition hover:scale-105 hover:bg-[#FBF5E6] focus:outline-none focus:ring-2 focus:ring-white"
                >
                    <svg
                        className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.2}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                    >
                        <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>
            </div>
        </aside>
    );
}
