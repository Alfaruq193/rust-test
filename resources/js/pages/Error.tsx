import { Link } from '@inertiajs/react';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

const errorCopy: Record<number, { title: string; description: string }> = {
    403: {
        title: 'Akses ditolak',
        description: 'Akun kamu tidak memiliki izin untuk membuka halaman ini.',
    },
    404: {
        title: 'Halaman tidak ditemukan',
        description: 'Halaman atau data yang kamu cari tidak tersedia.',
    },
    409: {
        title: 'Terjadi konflik data',
        description: 'Data sudah berubah. Muat ulang halaman lalu coba kembali.',
    },
    500: {
        title: 'Terjadi kesalahan server',
        description: 'Sistem sedang mengalami kendala. Silakan coba beberapa saat lagi.',
    },
};

export default function Error({ error }: Props) {
    const info = errorCopy[error.status] ?? {
        title: 'Terjadi kesalahan',
        description: error.message || 'Permintaan tidak dapat diproses saat ini.',
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F5F1] px-6 text-[#1C1917] antialiased">
            <main className="w-full max-w-md rounded-2xl border border-stone-200/80 bg-white p-8 text-center shadow-sm">
                <span className="inline-flex rounded-full bg-[#FBF5E6] px-3.5 py-1 text-xs font-bold tracking-wider text-[#9E701B]">
                    HTTP {error.status}
                </span>
                <h1 className="mt-4 text-xl font-bold text-[#1C1917]">{info.title}</h1>
                <p className="mt-2 text-sm leading-6 text-stone-500">{info.description}</p>
                <div className="mt-6 flex justify-center gap-2">
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="rounded-xl border border-stone-200 px-4 py-2.5 text-xs font-semibold text-stone-600 transition hover:bg-stone-50"
                    >
                        Halaman sebelumnya
                    </button>
                    <Link
                        href="/"
                        className="rounded-xl bg-[#C5922E] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#9E701B]"
                    >
                        Kembali ke Dashboard
                    </Link>
                </div>
            </main>
        </div>
    );
}
