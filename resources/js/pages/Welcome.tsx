import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';
import QrScannerModal from '../components/QrScannerModal';
import { can } from '../permissions';

interface Asset {
    id: number;
    asset_code: string;
    name: string;
    category: string;
    unit?: string;
    status: string;
    location: string | null;
}

interface Borrowing {
    id: number;
    asset_id: number;
    borrower_name: string;
    department: string | null;
    borrowed_at: string;
    due_date: string;
    movement_type: string;
    returned_at: string | null;
    status: string;
    notes: string | null;
}

interface Category {
    id: number;
    name: string;
}

interface Unit {
    id: number;
    name: string;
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

interface DashboardProps {
    assets?: Asset[];
    borrowings?: Borrowing[];
    categories?: Category[];
    units?: Unit[];
    stats?: {
        total: number;
        available: number;
        borrowed: number;
        maintenance: number;
    };
}

export default function Welcome({ assets = [], borrowings = [], categories = [], units = [], stats }: DashboardProps) {
    const { auth } = usePage<{ auth: { name: string; role: string; permissions?: string[] } | null }>().props;
    const canManageAssets = can(auth, 'manage_assets');
    const canManageCategories = can(auth, 'manage_categories');
    const canManageBorrowings = can(auth, 'manage_borrowings');
    const canCreateBorrowings = can(auth, 'create_borrowings');
    const canCreateRequests = can(auth, 'create_requests');
    const [assetModalOpen, setAssetModalOpen] = useState(false);
    const [borrowingModalOpen, setBorrowingModalOpen] = useState(false);
    const [qrOpen, setQrOpen] = useState(false);
    const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
    const [cameraError, setCameraError] = useState('');
    const qrSessionRef = useRef(0);
    const cameraStreamRef = useRef<MediaStream | null>(null);
    const [assetSearch, setAssetSearch] = useState('');
    const [calendarMonth, setCalendarMonth] = useState(() => {
        const today = new Date();
        return new Date(today.getFullYear(), today.getMonth(), 1);
    });
    const [selectedReminderDate, setSelectedReminderDate] = useState<Date | null>(null);
    const assetForm = useForm({ asset_code: '', name: '', category: '', unit: '', serial_number: '', location: '' });
    const borrowingForm = useForm({
        asset_id: 0,
        borrower_name: auth?.name ?? '',
        department: '',
        movement_type: 'loan',
        borrowed_at: localDateTimeValue(),
        due_date: '',
        notes: '',
    });

    const openBorrowingModal = (movementType: 'loan' | 'request') => {
        if (movementType === 'loan' && !canCreateBorrowings) return;
        if (movementType === 'request' && !canCreateRequests) return;
        borrowingForm.clearErrors();
        borrowingForm.setData({
            asset_id: 0,
            borrower_name: auth?.name ?? '',
            department: '',
            movement_type: movementType,
            borrowed_at: localDateTimeValue(),
            due_date: '',
            notes: '',
        });
        setBorrowingModalOpen(true);
    };

    useEffect(() => {
        const modal = new URLSearchParams(window.location.search).get('modal');
        if (modal === 'asset' && canManageAssets) {
            setAssetModalOpen(true);
            window.history.replaceState({}, '', window.location.pathname);
        }
        if ((modal === 'borrowing' && canCreateBorrowings) || (modal === 'request' && canCreateRequests)) {
            borrowingForm.setData({
                asset_id: 0,
                borrower_name: auth?.name ?? '',
                department: '',
                movement_type: modal === 'request' ? 'request' : 'loan',
                borrowed_at: localDateTimeValue(),
                due_date: '',
                notes: '',
            });
            setBorrowingModalOpen(true);
            window.history.replaceState({}, '', window.location.pathname);
        }
    }, []);
    const total = stats?.total ?? 0;
    const available = stats?.available ?? 0;
    const borrowed = stats?.borrowed ?? 0;
    const maintenance = stats?.maintenance ?? 0;
    const filteredAssets = assets.filter((asset) =>
        `${asset.name} ${asset.asset_code} ${asset.category} ${asset.location ?? ''}`
            .toLowerCase()
            .includes(assetSearch.toLowerCase()),
    );
    const pendingMovements = borrowings.filter((borrowing) => borrowing.status === 'pending');
    const activeMovements = borrowings.filter(
        (borrowing) => borrowing.status === 'borrowed' || borrowing.status === 'overdue',
    );
    const activeBorrowings = activeMovements.filter((borrowing) => borrowing.movement_type === 'loan');
    const activeRequests = activeMovements.filter((borrowing) => borrowing.movement_type === 'request');
    const firstWeekday = calendarMonth.getDay();
    const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    const calendarCells = Array.from({ length: firstWeekday + daysInMonth }, (_, index) =>
        index < firstWeekday ? null : index - firstWeekday + 1,
    );
    const selectedReminders = selectedReminderDate
        ? activeBorrowings.filter((borrowing) => {
              const due = new Date(borrowing.due_date);
              return (
                  due.getFullYear() === selectedReminderDate.getFullYear() &&
                  due.getMonth() === selectedReminderDate.getMonth() &&
                  due.getDate() === selectedReminderDate.getDate()
              );
          })
        : [];
    const categoryUsage = (category: string) => {
        const matching = assets.filter((asset) => asset.category.toLowerCase().includes(category.toLowerCase()));
        return matching.length === 0
            ? 0
            : Math.round((matching.filter((asset) => asset.status === 'borrowed').length / matching.length) * 100);
    };

    useEffect(() => {
        return () => {
            qrSessionRef.current += 1;
            cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
            cameraStreamRef.current = null;
        };
    }, []);

    const startQrScan = async () => {
        const session = ++qrSessionRef.current;
        cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
        cameraStreamRef.current = null;
        setCameraStream(null);
        setCameraError('');
        setQrOpen(true);
        if (!navigator.mediaDevices?.getUserMedia) {
            setCameraError('Akses kamera tidak tersedia. Gunakan localhost atau koneksi HTTPS.');
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' } },
                audio: false,
            });
            if (session !== qrSessionRef.current) {
                stream.getTracks().forEach((track) => track.stop());
                return;
            }
            cameraStreamRef.current = stream;
            setCameraStream(stream);
        } catch (error) {
            if (session !== qrSessionRef.current) return;
            const name = error instanceof DOMException ? error.name : '';
            setCameraError(
                name === 'NotAllowedError'
                    ? 'Izin kamera ditolak. Izinkan akses kamera dari pengaturan situs browser.'
                    : name === 'NotFoundError'
                      ? 'Kamera tidak ditemukan pada perangkat ini.'
                      : 'Kamera gagal dibuka. Pastikan kamera tidak sedang digunakan aplikasi lain.',
            );
        }
    };

    const closeQrScan = () => {
        qrSessionRef.current += 1;
        cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
        cameraStreamRef.current = null;
        setCameraStream(null);
        setQrOpen(false);
    };

    const handleQrDetected = useCallback(
        (value: string) => {
            const code = value.trim();
            const asset = assets.find((item) => code === item.asset_code || code.includes(item.asset_code));
            setAssetSearch(asset?.asset_code ?? code);
            qrSessionRef.current += 1;
            cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
            cameraStreamRef.current = null;
            setCameraStream(null);
            setQrOpen(false);
        },
        [assets],
    );

    const exportAssets = () => {
        const rows = [
            ['Kode Aset', 'Nama', 'Kategori', 'Satuan', 'Status', 'Lokasi'],
            ...assets.map((asset) => [
                asset.asset_code,
                asset.name,
                asset.category,
                asset.unit ?? 'Unit',
                asset.status,
                asset.location ?? '',
            ]),
        ];
        const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n');
        const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'daftar-aset.csv';
        link.click();
        URL.revokeObjectURL(url);
    };

    const submitAsset = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        assetForm.post('/assets', {
            onSuccess: () => {
                setAssetModalOpen(false);
                assetForm.reset();
            },
        });
    };

    const submitBorrowing = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const route = borrowingForm.data.movement_type === 'request' ? '/requests' : '/borrowings';
        borrowingForm.transform((data) => {
            const borrowedAtIso = toIsoOrRaw(data.borrowed_at);
            if (data.movement_type === 'request') {
                const { due_date: _unusedDueDate, ...rest } = data;
                return {
                    ...rest,
                    borrowed_at: borrowedAtIso,
                };
            }
            return {
                ...data,
                borrowed_at: borrowedAtIso,
                due_date: toIsoOrRaw(data.due_date ? `${data.due_date}T23:59:59` : ''),
            };
        });
        borrowingForm.post(route, {
            onSuccess: () => {
                setBorrowingModalOpen(false);
                borrowingForm.reset();
            },
        });
    };

    return (
        <div className="bg-[#F6F5F1] text-[#1C1917] antialiased min-h-screen w-full flex">
            <Sidebar active="dashboard" />

            <main className="mx-auto flex min-h-screen min-w-0 w-full max-w-[1600px] flex-1 flex-col gap-6 px-5 py-6 lg:px-9 lg:py-8">
                <Topbar active="dashboard" tone="gold" />

                <section className="flex flex-wrap items-end justify-between gap-4 px-1">
                    <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#9E701B]">
                            Ringkasan inventaris
                        </p>
                        <h1 className="text-xl font-bold tracking-tight lg:text-2xl">
                            Selamat datang, {auth?.name ?? 'Pengguna'}
                        </h1>
                        <p className="mt-1.5 max-w-xl text-sm text-stone-500">
                            Ringkasan inventaris dan aktivitas peminjaman kantor.
                        </p>
                    </div>
                    {(canCreateBorrowings || canCreateRequests) && (
                        <div
                            className={`grid w-full grid-cols-1 gap-3 sm:w-auto ${canCreateBorrowings && canCreateRequests ? 'sm:grid-cols-2' : 'sm:grid-cols-1'}`}
                        >
                            {canCreateBorrowings && (
                                <button
                                    type="button"
                                    onClick={() => openBorrowingModal('loan')}
                                    className="group flex items-center justify-between gap-3 rounded-2xl border border-stone-200/70 bg-white px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#C5922E]/35 hover:shadow-md"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF5E6] text-[#9E701B] transition group-hover:bg-[#F5E8C7]">
                                            <svg
                                                className="h-5 w-5"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth={1.7}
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
                                            <p className="truncate text-sm font-semibold text-[#1C1917]">Pinjam Baru</p>
                                            <p className="mt-0.5 truncate text-[11px] text-stone-500">
                                                Catat peminjaman aset
                                            </p>
                                        </div>
                                    </div>
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FBF5E6] text-sm font-bold text-[#9E701B] transition group-hover:bg-[#C5922E] group-hover:text-white">
                                        +
                                    </span>
                                </button>
                            )}

                            {canCreateRequests && (
                                <button
                                    type="button"
                                    onClick={() => openBorrowingModal('request')}
                                    className="group flex items-center justify-between gap-3 rounded-2xl border border-stone-200/70 bg-white px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#C5922E]/35 hover:shadow-md"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF5E6] text-[#9E701B] transition group-hover:bg-[#F5E8C7]">
                                            <svg
                                                className="h-5 w-5"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth={1.7}
                                                viewBox="0 0 24 24"
                                                aria-hidden="true"
                                            >
                                                <path
                                                    d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-3 6v6m-3-3h6"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-[#1C1917]">Minta Baru</p>
                                            <p className="mt-0.5 truncate text-[11px] text-stone-500">
                                                Ajukan permintaan aset
                                            </p>
                                        </div>
                                    </div>
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FBF5E6] text-sm font-bold text-[#9E701B] transition group-hover:bg-[#C5922E] group-hover:text-white">
                                        +
                                    </span>
                                </button>
                            )}
                        </div>
                    )}
                </section>

                <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="group rounded-2xl border border-stone-200/70 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-stone-500">Total Aset</span>
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF5E6] text-[#9E701B]">
                                <svg
                                    className="h-[18px] w-[18px]"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.8}
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" strokeLinejoin="round" />
                                    <path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.5V20" strokeLinejoin="round" />
                                </svg>
                            </span>
                        </div>
                        <div className="mt-3 flex items-end justify-between">
                            <p className="text-3xl font-bold tracking-tight">{total}</p>
                            <p className="pb-1 text-[11px] text-stone-400">{available} tersedia</p>
                        </div>
                    </div>

                    <div className="group rounded-2xl border border-stone-200/70 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-stone-500">Tersedia</span>
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                                <svg
                                    className="h-[18px] w-[18px]"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.8}
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
                                    <circle cx="12" cy="12" r="9" />
                                </svg>
                            </span>
                        </div>
                        <div className="mt-3 flex items-end justify-between">
                            <p className="text-3xl font-bold tracking-tight text-emerald-700">{available}</p>
                            <p className="pb-1 text-[11px] text-stone-400">Siap digunakan</p>
                        </div>
                    </div>

                    <div className="group rounded-2xl border border-stone-200/70 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-stone-500">Dipinjam</span>
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                <svg
                                    className="h-[18px] w-[18px]"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.8}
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
                        </div>
                        <div className="mt-3 flex items-end justify-between">
                            <p className="text-3xl font-bold tracking-tight text-amber-700">{borrowed}</p>
                            <p className="pb-1 text-[11px] text-stone-400">Sedang digunakan</p>
                        </div>
                    </div>

                    <div className="group rounded-2xl border border-stone-200/70 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-stone-500">Maintenance</span>
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                                <svg
                                    className="h-[18px] w-[18px]"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.8}
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="m14.7 6.3 3 3M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                    <path d="m13 8 3 3" strokeLinecap="round" />
                                </svg>
                            </span>
                        </div>
                        <div className="mt-3 flex items-end justify-between">
                            <p className="text-3xl font-bold tracking-tight text-rose-700">{maintenance}</p>
                            <p className="pb-1 text-[11px] text-stone-400">Perlu cek teknis</p>
                        </div>
                    </div>
                </section>

                {/* Baris 2: Notifikasi | Peminjaman Aktif | Kalender */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-stone-200/70 shadow-sm flex flex-col justify-between">
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="font-semibold text-sm">Persetujuan Transaksi Keluar</h2>
                            <span className="rounded-full bg-[#FBF5E6] px-2.5 py-1 text-[10px] font-semibold text-[#7D5610]">
                                {pendingMovements.length} menunggu
                            </span>
                        </div>
                        {pendingMovements.length === 0 ? (
                            <div className="flex flex-1 min-h-24 items-center justify-center rounded-xl border border-dashed border-stone-200 bg-[#FAF9F6] p-4 text-center text-xs text-stone-400">
                                Semua permintaan sudah ditinjau.
                            </div>
                        ) : (
                            <div className="space-y-3 flex-1">
                                {pendingMovements.slice(0, 2).map((borrowing) => {
                                    const asset = assets.find((item) => item.id === borrowing.asset_id);
                                    return (
                                        <div
                                            key={borrowing.id}
                                            className="rounded-xl border border-stone-200/70 bg-[#FAF9F6] p-3"
                                        >
                                            <p className="text-xs font-semibold">
                                                {borrowing.movement_type === 'request' ? 'Permintaan' : 'Pinjam'} ·{' '}
                                                {asset?.name ?? 'Aset'} · {borrowing.borrower_name}
                                            </p>
                                            <p className="mt-1 text-[11px] text-stone-500">
                                                {borrowing.department ?? 'Departemen belum diisi'} ·{' '}
                                                {borrowing.movement_type === 'request'
                                                    ? `diminta ${new Date(borrowing.borrowed_at).toLocaleDateString('id-ID')}`
                                                    : `jatuh tempo ${new Date(borrowing.due_date).toLocaleDateString('id-ID')}`}
                                            </p>
                                            {canManageBorrowings && (
                                                <div className="mt-3 flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.post(`/borrowings/${borrowing.id}/reject`)
                                                        }
                                                        className="flex-1 rounded-lg bg-stone-100 py-1.5 text-xs font-medium transition hover:bg-stone-200"
                                                    >
                                                        Tolak
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.post(`/borrowings/${borrowing.id}/approve`)
                                                        }
                                                        className="flex-1 rounded-lg bg-[#C5922E] py-1.5 text-xs font-medium text-white transition hover:bg-[#9E701B]"
                                                    >
                                                        Setujui
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-stone-200/70 shadow-sm flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <h2 className="font-semibold text-sm">Peminjaman Aktif</h2>
                                <Link
                                    href="/borrowings"
                                    className="text-[11px] font-medium text-[#9E701B] transition hover:text-[#7D5610]"
                                >
                                    Lihat semua
                                </Link>
                            </div>
                            <div className="space-y-2">
                                {activeBorrowings.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-stone-200 bg-[#FAF9F6] p-5 text-center text-xs text-stone-400">
                                        Belum ada aset yang sedang dipinjam.
                                    </div>
                                ) : (
                                    activeBorrowings.slice(0, 2).map((borrowing) => {
                                        const asset = assets.find((item) => item.id === borrowing.asset_id);
                                        return (
                                            <div
                                                key={borrowing.id}
                                                className="rounded-xl border border-stone-200/60 bg-[#F6F5F1] p-3.5"
                                            >
                                                <div className="mb-1 flex items-center justify-between text-[11px] text-stone-400">
                                                    <span>
                                                        {asset?.asset_code ?? `AST-${borrowing.asset_id}`} •{' '}
                                                        {asset?.category ?? 'Aset'}
                                                    </span>
                                                    <span className="rounded-full bg-[#F5E8C7] px-2 py-0.5 font-medium text-[#7D5610]">
                                                        Dipinjam
                                                    </span>
                                                </div>
                                                <p className="text-sm font-semibold">{asset?.name ?? 'Aset'}</p>
                                                <div className="mt-2.5 flex items-center justify-between">
                                                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                                        {borrowing.department ?? 'Umum'}
                                                    </span>
                                                    <span className="text-xs text-stone-500">
                                                        {borrowing.borrower_name}
                                                    </span>
                                                </div>
                                                {canManageBorrowings && (
                                                    <button
                                                        onClick={() =>
                                                            router.post(`/borrowings/${borrowing.id}/return`)
                                                        }
                                                        className="mt-3 w-full rounded-lg border border-stone-200 bg-white py-1.5 text-[11px] font-medium text-stone-600 transition hover:border-[#C5922E]/40 hover:text-[#7D5610]"
                                                    >
                                                        Tandai dikembalikan
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                            <div className="mt-3 border-t border-stone-100 pt-3">
                                <div className="mb-2 flex items-center justify-between">
                                    <p className="text-xs font-semibold">Permintaan Disetujui</p>
                                    <Link
                                        href="/requests"
                                        className="text-[10px] font-medium text-[#9E701B] hover:text-[#7D5610]"
                                    >
                                        Lihat semua
                                    </Link>
                                </div>
                                {activeRequests.length === 0 ? (
                                    <p className="text-[11px] text-stone-400">Belum ada permintaan yang diserahkan.</p>
                                ) : (
                                    activeRequests.slice(0, 2).map((request) => {
                                        const asset = assets.find((item) => item.id === request.asset_id);
                                        return (
                                            <p key={request.id} className="truncate py-1 text-[11px] text-stone-600">
                                                {asset?.asset_code ?? `AST-${request.asset_id}`} ·{' '}
                                                {request.borrower_name}
                                            </p>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                        {(canCreateBorrowings || canCreateRequests) && (
                            <div
                                className={`mt-3 grid gap-2 ${canCreateBorrowings && canCreateRequests ? 'grid-cols-2' : 'grid-cols-1'}`}
                            >
                                {canCreateBorrowings && (
                                    <button
                                        type="button"
                                        onClick={() => openBorrowingModal('loan')}
                                        className="rounded-xl bg-[#FBF5E6] py-2 text-[11px] font-semibold text-[#7D5610] transition hover:bg-[#F5E8C7]"
                                    >
                                        + Pinjam Baru
                                    </button>
                                )}
                                {canCreateRequests && (
                                    <button
                                        type="button"
                                        onClick={() => openBorrowingModal('request')}
                                        className="rounded-xl bg-[#FBF5E6] py-2 text-[11px] font-semibold text-[#7D5610] transition hover:bg-[#F5E8C7]"
                                    >
                                        + Permintaan
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-stone-200/70 shadow-sm flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <h2 className="font-semibold text-sm">
                                {calendarMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
                            </h2>
                            <div className="flex gap-1 text-stone-400 text-xs">
                                <button
                                    aria-label="Bulan sebelumnya"
                                    onClick={() => {
                                        setCalendarMonth(
                                            new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1),
                                        );
                                        setSelectedReminderDate(null);
                                    }}
                                    className="w-6 h-6 rounded-lg hover:bg-stone-100"
                                >
                                    ‹
                                </button>
                                <button
                                    aria-label="Bulan berikutnya"
                                    onClick={() => {
                                        setCalendarMonth(
                                            new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1),
                                        );
                                        setSelectedReminderDate(null);
                                    }}
                                    className="w-6 h-6 rounded-lg hover:bg-stone-100"
                                >
                                    ›
                                </button>
                            </div>
                        </div>
                        <div className="grid grid-cols-7 text-center text-[11px] gap-1 mb-3">
                            {['M', 'S', 'S', 'R', 'K', 'J', 'S'].map((d, i) => (
                                <span key={i} className="text-stone-400">
                                    {d}
                                </span>
                            ))}
                            {calendarCells.map((day, index) => {
                                const hasDue =
                                    day !== null &&
                                    activeBorrowings.some((borrowing) => {
                                        const due = new Date(borrowing.due_date);
                                        return (
                                            due.getFullYear() === calendarMonth.getFullYear() &&
                                            due.getMonth() === calendarMonth.getMonth() &&
                                            due.getDate() === day
                                        );
                                    });
                                const today = new Date();
                                const isToday =
                                    day === today.getDate() &&
                                    calendarMonth.getMonth() === today.getMonth() &&
                                    calendarMonth.getFullYear() === today.getFullYear();
                                const isSelected =
                                    day !== null &&
                                    selectedReminderDate?.getDate() === day &&
                                    selectedReminderDate.getMonth() === calendarMonth.getMonth() &&
                                    selectedReminderDate.getFullYear() === calendarMonth.getFullYear();
                                return (
                                    <button
                                        key={index}
                                        type="button"
                                        disabled={day === null}
                                        onClick={() =>
                                            day !== null &&
                                            setSelectedReminderDate(
                                                new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day),
                                            )
                                        }
                                        aria-label={
                                            day === null
                                                ? undefined
                                                : `Pilih ${day} ${calendarMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}${hasDue ? ', ada pengingat' : ''}`
                                        }
                                        aria-pressed={isSelected}
                                        className={`relative rounded-lg py-1 transition hover:bg-[#F5E8C7] disabled:pointer-events-none ${isSelected || isToday ? 'bg-[#C5922E] font-bold text-white' : hasDue ? 'bg-[#FBF5E6] font-semibold text-[#7D5610]' : 'text-stone-700'}`}
                                    >
                                        {day}
                                        {hasDue && !isSelected && !isToday && (
                                            <i className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#C5922E]" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="space-y-2 text-xs">
                            {!selectedReminderDate ? (
                                <p className="rounded-xl bg-[#F6F5F1] p-3 text-[11px] text-stone-400">
                                    Pilih tanggal untuk melihat pengingat pengembalian.
                                </p>
                            ) : selectedReminders.length === 0 ? (
                                <p className="rounded-xl bg-[#F6F5F1] p-3 text-[11px] text-stone-400">
                                    Tidak ada pengingat pengembalian pada tanggal ini.
                                </p>
                            ) : (
                                selectedReminders.map((borrowing) => {
                                    const asset = assets.find((item) => item.id === borrowing.asset_id);
                                    return (
                                        <div
                                            key={borrowing.id}
                                            className="flex items-center gap-2.5 rounded-xl bg-[#F6F5F1] p-2"
                                        >
                                            <span className="w-1 h-7 rounded-full bg-[#C5922E]" />
                                            <div className="min-w-0">
                                                <p className="truncate font-semibold">
                                                    Kembali: {asset?.name ?? 'Aset'}
                                                </p>
                                                <p className="text-[11px] text-stone-400">
                                                    {new Date(borrowing.due_date).toLocaleDateString('id-ID')} ·{' '}
                                                    {borrowing.borrower_name}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </section>

                {/* Baris 3: Daftar Aset (8 kolom) + Panel Aksi Kanan (4 kolom) */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1">
                    {/* Daftar Aset Terbaru */}
                    <div className="lg:col-span-8 min-h-0 bg-white rounded-2xl p-5 border border-stone-200/70 shadow-sm flex flex-col">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-sm font-semibold">Daftar Aset Terbaru</h2>
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <label className="relative w-full sm:w-44">
                                    <svg
                                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth={1.8}
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                    >
                                        <circle cx="10.8" cy="10.8" r="6.8" />
                                        <path d="m16 16 4.5 4.5" strokeLinecap="round" />
                                    </svg>
                                    <input
                                        type="search"
                                        aria-label="Cari aset atau kode"
                                        placeholder="Cari aset..."
                                        value={assetSearch}
                                        onChange={(event) => setAssetSearch(event.target.value)}
                                        className="h-9 w-full rounded-lg border border-stone-200/80 bg-[#FAF9F6] pl-9 pr-3 text-xs outline-none transition placeholder:text-stone-400 focus:border-[#C5922E] focus:bg-white"
                                    />
                                </label>
                                {canManageAssets && (
                                    <button
                                        onClick={exportAssets}
                                        className="hidden h-9 rounded-lg border border-stone-200 px-3 text-[11px] font-medium text-stone-600 transition hover:bg-[#FAF9F6] sm:block"
                                    >
                                        Ekspor
                                    </button>
                                )}
                                {canManageAssets && (
                                    <button
                                        onClick={() => setAssetModalOpen(true)}
                                        className="h-9 rounded-lg bg-[#C5922E] px-3 text-[11px] font-semibold text-white transition hover:bg-[#9E701B]"
                                    >
                                        + Tambah
                                    </button>
                                )}
                                <Link
                                    href="/assets"
                                    className="px-1 text-[11px] font-medium text-[#9E701B] hover:underline"
                                >
                                    Lihat semua
                                </Link>
                            </div>
                        </div>
                        <div className="min-h-0 flex-1">
                            {assets.length === 0 ? (
                                <div className="text-center py-10 border border-dashed border-stone-200 rounded-xl bg-[#FAF9F6]">
                                    <p className="text-xs font-medium text-stone-600">
                                        Belum ada data aset di database.
                                    </p>
                                    {canManageAssets && (
                                        <button
                                            onClick={() => setAssetModalOpen(true)}
                                            className="mt-2 text-[11px] font-semibold text-[#9E701B] hover:underline"
                                        >
                                            Tambah aset pertama
                                        </button>
                                    )}
                                </div>
                            ) : filteredAssets.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-stone-200 bg-[#FAF9F6] py-10 text-center text-xs text-stone-500">
                                    Tidak ada aset yang cocok dengan “{assetSearch}”.
                                </div>
                            ) : (
                                <div className="max-h-[min(55vh,520px)] space-y-2.5 overflow-y-auto pr-1 text-xs">
                                    {filteredAssets.map((asset) => (
                                        <div
                                            key={asset.id}
                                            className="flex items-center justify-between gap-4 rounded-xl border border-stone-200/50 bg-[#F6F5F1] p-3 transition hover:border-[#C5922E]/30 hover:bg-[#FBF5E6]/70"
                                        >
                                            <div>
                                                <p className="font-semibold text-[#1C1917]">{asset.name}</p>
                                                <p className="text-[11px] text-stone-500 mt-0.5">
                                                    <span className="font-mono text-[#7D5610]">{asset.asset_code}</span>{' '}
                                                    • {asset.category} • {asset.location ?? 'Gudang IT'}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-2">
                                                <span
                                                    className={`rounded-md px-2.5 py-1 text-[10px] font-semibold ${asset.status === 'available' ? 'bg-emerald-50 text-emerald-700' : asset.status === 'borrowed' ? 'bg-[#F5E8C7] text-[#7D5610]' : asset.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}
                                                >
                                                    {asset.status === 'available'
                                                        ? 'Tersedia'
                                                        : asset.status === 'borrowed'
                                                          ? 'Dipinjam'
                                                          : asset.status === 'pending'
                                                            ? 'Menunggu persetujuan'
                                                            : asset.status === 'maintenance'
                                                              ? 'Maintenance'
                                                              : asset.status}
                                                </span>
                                                {canManageAssets && asset.status === 'available' && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.post(
                                                                `/assets/${asset.id}/maintenance`,
                                                                {},
                                                                { preserveScroll: true },
                                                            )
                                                        }
                                                        className="hidden rounded-lg border border-stone-200 bg-white px-2 py-1 text-[10px] font-medium text-stone-500 transition hover:border-rose-200 hover:text-rose-700 sm:block"
                                                    >
                                                        Maintenance
                                                    </button>
                                                )}
                                                {canManageAssets && asset.status === 'maintenance' && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.post(
                                                                `/assets/${asset.id}/available`,
                                                                {},
                                                                { preserveScroll: true },
                                                            )
                                                        }
                                                        className="hidden rounded-lg border border-stone-200 bg-white px-2 py-1 text-[10px] font-medium text-stone-500 transition hover:border-emerald-200 hover:text-emerald-700 sm:block"
                                                    >
                                                        Siap pakai
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Panel Kanan: Scan QR Kompak + Utilitas + Persetujuan */}
                    <div className="lg:col-span-4 flex flex-col gap-4">
                        {/* Scan QR Aset (Kompak Horizontal) */}
                        <div className="bg-gradient-to-r from-[#C5922E] to-[#9E701B] text-white rounded-2xl p-4 shadow-sm flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                                    <svg
                                        className="w-5 h-5"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                        viewBox="0 0 24 24"
                                    >
                                        <path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2" />
                                        <rect x="7" y="7" width="4" height="4" />
                                        <rect x="13" y="7" width="4" height="4" />
                                        <rect x="7" y="13" width="4" height="4" />
                                        <path d="M13 13h4v4h-4z" />
                                    </svg>
                                </div>
                                <div>
                                    <h3 className="text-sm font-semibold leading-tight">Scan QR Aset</h3>
                                    <p className="text-[11px] text-amber-100 mt-0.5">Cari aset dari label QR</p>
                                </div>
                            </div>
                            <button
                                onClick={() => void startQrScan()}
                                className="shrink-0 rounded-xl border border-white/70 bg-white px-3.5 py-2 text-xs font-semibold text-[#7D5610] shadow-sm transition hover:bg-[#FBF5E6]"
                            >
                                Scan
                            </button>
                        </div>

                        {/* Utilitas */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-white rounded-2xl p-3.5 border border-stone-200/70 shadow-sm flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full border-[3px] border-[#C5922E] flex items-center justify-center text-[11px] font-mono font-semibold shrink-0">
                                    {categoryUsage('laptop')}%
                                </div>
                                <div>
                                    <p className="text-xs font-semibold">Laptop</p>
                                    <p className="text-[11px] text-stone-400">Terpakai</p>
                                </div>
                            </div>
                            <div className="bg-white rounded-2xl p-3.5 border border-stone-200/70 shadow-sm flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full border-[3px] border-[#1C1917] flex items-center justify-center text-[11px] font-mono font-semibold shrink-0">
                                    {categoryUsage('network')}%
                                </div>
                                <div>
                                    <p className="text-xs font-semibold">Network</p>
                                    <p className="text-[11px] text-stone-400">Terpakai</p>
                                </div>
                            </div>
                        </div>

                        {/* Notifikasi Aset */}
                        <div className="bg-white rounded-2xl p-4 border border-stone-200/70 shadow-sm flex-1 flex flex-col justify-between">
                            <div className="mb-3 flex items-center justify-between">
                                <p className="text-xs font-semibold">Notifikasi Aset</p>
                                <span className="rounded-full bg-[#FBF5E6] px-2.5 py-1 text-[10px] font-semibold text-[#7D5610]">
                                    {pendingMovements.length} baru
                                </span>
                            </div>
                            <div className="space-y-2.5 flex-1">
                                {pendingMovements.length === 0 ? (
                                    <div className="flex h-full min-h-24 items-center justify-center rounded-xl border border-dashed border-stone-200 bg-[#FAF9F6] px-4 text-center text-xs text-stone-400">
                                        Belum ada permintaan peminjaman baru.
                                    </div>
                                ) : (
                                    pendingMovements.slice(0, 2).map((borrowing) => {
                                        const asset = assets.find((item) => item.id === borrowing.asset_id);
                                        return (
                                            <div
                                                key={borrowing.id}
                                                className="rounded-xl border border-[#C5922E]/15 bg-[#FBF5E6] p-3"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-semibold text-[#7D5610]">
                                                        {borrowing.movement_type === 'request'
                                                            ? 'Permintaan Aset'
                                                            : 'Permintaan Pinjam'}
                                                    </span>
                                                    <span className="text-[10px] text-stone-400">Menunggu</span>
                                                </div>
                                                <p className="mt-1 text-xs text-stone-600">
                                                    {borrowing.borrower_name} mengajukan {asset?.name ?? 'aset'} (
                                                    {asset?.asset_code ?? `ID ${borrowing.asset_id}`})
                                                </p>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {(assetModalOpen || borrowingModalOpen) && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1C1917]/45 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setAssetModalOpen(false);
                            setBorrowingModalOpen(false);
                        }
                    }}
                >
                    {assetModalOpen && canManageAssets && (
                        <section
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="asset-modal-title"
                            className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl sm:p-8"
                        >
                            <div className="mb-6 flex items-start justify-between gap-4">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#9E701B]">
                                        Inventaris
                                    </p>
                                    <h2 id="asset-modal-title" className="mt-1 text-xl font-bold">
                                        Tambah aset baru
                                    </h2>
                                    <p className="mt-1 text-sm text-stone-500">
                                        Lengkapi detail perangkat yang akan dicatat.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setAssetModalOpen(false)}
                                    aria-label="Tutup"
                                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-600 bg-rose-600 p-0 text-xl leading-none text-white transition hover:border-rose-700 hover:bg-rose-700"
                                >
                                    ×
                                </button>
                            </div>
                            <form onSubmit={submitAsset} className="space-y-4">
                                <label className="block text-xs font-medium text-stone-600">
                                    Kode aset
                                    <input
                                        required
                                        maxLength={64}
                                        value={assetForm.data.asset_code}
                                        onChange={(event) => assetForm.setData('asset_code', event.target.value)}
                                        placeholder="Contoh: AST-101"
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    {assetForm.errors.asset_code && (
                                        <span className="mt-1 block text-xs text-rose-600">
                                            {assetForm.errors.asset_code}
                                        </span>
                                    )}
                                </label>
                                <label className="block text-xs font-medium text-stone-600">
                                    Nama aset
                                    <input
                                        required
                                        maxLength={255}
                                        value={assetForm.data.name}
                                        onChange={(event) => assetForm.setData('name', event.target.value)}
                                        placeholder='Contoh: MacBook Pro 14"'
                                        className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    {assetForm.errors.name && (
                                        <span className="mt-1 block text-xs text-rose-600">
                                            {assetForm.errors.name}
                                        </span>
                                    )}
                                </label>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className="block text-xs font-medium text-stone-600">
                                        Kategori
                                        <input
                                            required
                                            maxLength={100}
                                            list="dashboard-asset-category-options"
                                            value={assetForm.data.category}
                                            onChange={(event) => assetForm.setData('category', event.target.value)}
                                            placeholder="Pilih atau ketik kategori"
                                            className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                        />
                                        <datalist id="dashboard-asset-category-options">
                                            {categories.map((category) => (
                                                <option key={category.id} value={category.name} />
                                            ))}
                                        </datalist>
                                        {categories.length === 0 && canManageCategories && (
                                            <Link
                                                href="/categories"
                                                className="mt-1.5 inline-block text-[11px] font-semibold text-[#9E701B]"
                                            >
                                                Kelola master kategori
                                            </Link>
                                        )}
                                        {assetForm.errors.category && (
                                            <span className="mt-1 block text-xs text-rose-600">
                                                {assetForm.errors.category}
                                            </span>
                                        )}
                                    </label>
                                    <label className="block text-xs font-medium text-stone-600">
                                        Satuan
                                        {units.length > 0 ? (
                                            <select
                                                required
                                                value={assetForm.data.unit}
                                                onChange={(event) => assetForm.setData('unit', event.target.value)}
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
                                                    value={assetForm.data.unit}
                                                    onChange={(event) => assetForm.setData('unit', event.target.value)}
                                                    placeholder="Contoh: Unit, Pcs, Set"
                                                    className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                                />
                                                {canManageCategories && (
                                                    <Link
                                                        href="/categories"
                                                        className="mt-1.5 inline-block text-[11px] font-semibold text-[#9E701B]"
                                                    >
                                                        Buat master satuan terlebih dahulu
                                                    </Link>
                                                )}
                                            </>
                                        )}
                                        {assetForm.errors.unit && (
                                            <span className="mt-1 block text-xs text-rose-600">
                                                {assetForm.errors.unit}
                                            </span>
                                        )}
                                    </label>
                                </div>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className="block text-xs font-medium text-stone-600">
                                        Nomor seri <span className="font-normal text-stone-400">(opsional)</span>
                                        <input
                                            value={assetForm.data.serial_number}
                                            onChange={(event) => assetForm.setData('serial_number', event.target.value)}
                                            placeholder="Serial perangkat"
                                            className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                        />
                                    </label>
                                    <label className="block text-xs font-medium text-stone-600">
                                        Lokasi
                                        <input
                                            value={assetForm.data.location}
                                            onChange={(event) => assetForm.setData('location', event.target.value)}
                                            placeholder="Contoh: Gudang IT"
                                            className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                        />
                                    </label>
                                </div>
                                <div className="flex justify-end gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setAssetModalOpen(false)}
                                        className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        disabled={assetForm.processing}
                                        className="rounded-xl bg-[#C5922E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9E701B] disabled:opacity-60"
                                    >
                                        {assetForm.processing ? 'Menyimpan…' : 'Simpan aset'}
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}

                    {borrowingModalOpen &&
                        ((borrowingForm.data.movement_type === 'request' && canCreateRequests) ||
                            (borrowingForm.data.movement_type !== 'request' && canCreateBorrowings)) && (
                            <section
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="borrowing-modal-title"
                                className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl sm:p-8"
                            >
                                <div className="mb-6 flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#9E701B]">
                                            {borrowingForm.data.movement_type === 'request'
                                                ? 'Permintaan Aset'
                                                : 'Peminjaman'}
                                        </p>
                                        <h2 id="borrowing-modal-title" className="mt-1 text-xl font-bold">
                                            {borrowingForm.data.movement_type === 'request'
                                                ? 'Ajukan permintaan aset'
                                                : 'Catat peminjaman baru'}
                                        </h2>
                                        <p className="mt-1 text-sm text-stone-500">
                                            Permintaan akan masuk ke antrean persetujuan.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setBorrowingModalOpen(false)}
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
                                            value={borrowingForm.data.asset_id || ''}
                                            onChange={(event) =>
                                                borrowingForm.setData('asset_id', Number(event.target.value))
                                            }
                                            className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                        >
                                            <option value="">Pilih aset tersedia</option>
                                            {assets
                                                .filter((asset) => asset.status === 'available')
                                                .map((asset) => (
                                                    <option key={asset.id} value={asset.id}>
                                                        {asset.asset_code} · {asset.name}
                                                    </option>
                                                ))}
                                        </select>
                                        {borrowingForm.errors.asset_id && (
                                            <span className="mt-1 block text-xs text-rose-600">
                                                {borrowingForm.errors.asset_id}
                                            </span>
                                        )}
                                    </label>
                                    <label className="block text-xs font-medium text-stone-600">
                                        {borrowingForm.data.movement_type === 'request'
                                            ? 'Nama pemohon'
                                            : 'Nama peminjam'}
                                        <input
                                            required
                                            readOnly={auth?.role === 'user'}
                                            value={borrowingForm.data.borrower_name}
                                            onChange={(event) =>
                                                borrowingForm.setData('borrower_name', event.target.value)
                                            }
                                            placeholder="Nama lengkap"
                                            className={`mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10 ${auth?.role === 'user' ? 'bg-stone-50 text-stone-500' : ''}`}
                                        />
                                        {borrowingForm.errors.borrower_name && (
                                            <span className="mt-1 block text-xs text-rose-600">
                                                {borrowingForm.errors.borrower_name}
                                            </span>
                                        )}
                                    </label>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <label className="block text-xs font-medium text-stone-600">
                                            Departemen
                                            <input
                                                value={borrowingForm.data.department}
                                                onChange={(event) =>
                                                    borrowingForm.setData('department', event.target.value)
                                                }
                                                placeholder="Contoh: IT"
                                                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                            />
                                        </label>
                                        <label className="block text-xs font-medium text-stone-600">
                                            Waktu{' '}
                                            {borrowingForm.data.movement_type === 'request'
                                                ? 'permintaan'
                                                : 'peminjaman'}
                                            <input
                                                required
                                                type="datetime-local"
                                                value={borrowingForm.data.borrowed_at}
                                                onChange={(event) =>
                                                    borrowingForm.setData('borrowed_at', event.target.value)
                                                }
                                                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                            />
                                            {borrowingForm.errors.borrowed_at && (
                                                <span className="mt-1 block text-xs text-rose-600">
                                                    {borrowingForm.errors.borrowed_at}
                                                </span>
                                            )}
                                        </label>
                                        {borrowingForm.data.movement_type !== 'request' && (
                                            <label className="block text-xs font-medium text-stone-600 sm:col-span-2">
                                                Tanggal jatuh tempo
                                                <input
                                                    required
                                                    type="date"
                                                    min={borrowingForm.data.borrowed_at.slice(0, 10)}
                                                    value={borrowingForm.data.due_date}
                                                    onChange={(event) =>
                                                        borrowingForm.setData('due_date', event.target.value)
                                                    }
                                                    className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                                />
                                                {borrowingForm.errors.due_date && (
                                                    <span className="mt-1 block text-xs text-rose-600">
                                                        {borrowingForm.errors.due_date}
                                                    </span>
                                                )}
                                            </label>
                                        )}
                                    </div>
                                    <label className="block text-xs font-medium text-stone-600">
                                        Catatan <span className="font-normal text-stone-400">(opsional)</span>
                                        <textarea
                                            rows={2}
                                            value={borrowingForm.data.notes}
                                            onChange={(event) => borrowingForm.setData('notes', event.target.value)}
                                            placeholder={
                                                borrowingForm.data.movement_type === 'request'
                                                    ? 'Keperluan permintaan'
                                                    : 'Keperluan peminjaman'
                                            }
                                            className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                        />
                                    </label>
                                    {assets.every((asset) => asset.status !== 'available') && (
                                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                            {borrowingForm.data.movement_type === 'request'
                                                ? 'Belum ada aset yang tersedia untuk diminta.'
                                                : 'Belum ada aset yang tersedia untuk dipinjam.'}
                                        </p>
                                    )}
                                    <div className="flex justify-end gap-2 pt-2">
                                        <button
                                            type="button"
                                            onClick={() => setBorrowingModalOpen(false)}
                                            className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
                                        >
                                            Batal
                                        </button>
                                        <button
                                            disabled={
                                                borrowingForm.processing ||
                                                assets.every((asset) => asset.status !== 'available')
                                            }
                                            className="rounded-xl bg-[#C5922E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9E701B] disabled:opacity-60"
                                        >
                                            {borrowingForm.processing
                                                ? 'Mengirim…'
                                                : borrowingForm.data.movement_type === 'request'
                                                  ? 'Kirim permintaan'
                                                  : 'Kirim peminjaman'}
                                        </button>
                                    </div>
                                </form>
                            </section>
                        )}
                </div>
            )}
            {qrOpen && (
                <QrScannerModal
                    stream={cameraStream}
                    cameraError={cameraError}
                    onClose={closeQrScan}
                    onDetected={handleQrDetected}
                />
            )}
        </div>
    );
}
