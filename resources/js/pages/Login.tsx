import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import BrandLogo from '../components/BrandLogo';

function AssetIllustration() {
    return (
        <svg viewBox="0 0 360 230" fill="none" className="h-auto w-full" aria-hidden="true">
            <path
                d="M18 172c27-25 47 17 75-4 16-12 22-28 42-22"
                stroke="#B8A98B"
                strokeWidth="1.5"
                strokeLinecap="round"
            />
            <path
                d="M256 42c13 18 25-11 39 5 9 10-1 25 16 30"
                stroke="#B8A98B"
                strokeWidth="1.5"
                strokeLinecap="round"
            />
            <circle cx="64" cy="57" r="4" fill="#C5922E" />
            <circle cx="303" cy="156" r="3" fill="#C5922E" />
            <circle cx="90" cy="202" r="3" fill="#B8A98B" />
            <rect x="25" y="92" width="72" height="54" rx="4" fill="#FBF5E6" stroke="#B8A98B" strokeWidth="1.5" />
            <path d="M40 108h42M40 119h31" stroke="#B8A98B" strokeWidth="1.5" strokeLinecap="round" />
            <path
                d="m97 110 13 10v16l-13-10v-16Z"
                fill="#F4E8CB"
                stroke="#B8A98B"
                strokeWidth="1.3"
                strokeLinejoin="round"
            />
            <rect x="236" y="112" width="91" height="69" rx="9" fill="#FBF5E6" stroke="#B8A98B" strokeWidth="1.5" />
            <rect x="250" y="124" width="63" height="39" rx="4" fill="white" stroke="#D8C9A8" strokeWidth="1.3" />
            <path
                d="M245 169h73l-8 7h-57l-8-7Z"
                fill="#EAD8AF"
                stroke="#B8A98B"
                strokeWidth="1.3"
                strokeLinejoin="round"
            />
            <path
                d="M263 151v-10l9-6 9 5v11m-18-10 9 5 9-5m-9 5v10"
                stroke="#C5922E"
                strokeWidth="1.3"
                strokeLinejoin="round"
            />
            <rect x="124" y="186" width="42" height="28" rx="5" fill="#E7BD69" />
            <circle cx="136" cy="197" r="2" fill="#1C1917" />
            <circle cx="148" cy="197" r="2" fill="#1C1917" />
            <circle cx="160" cy="197" r="2" fill="#1C1917" />
            <circle cx="136" cy="205" r="2" fill="#1C1917" />
            <circle cx="148" cy="205" r="2" fill="#1C1917" />
            <circle cx="160" cy="205" r="2" fill="#1C1917" />
        </svg>
    );
}

export default function Login() {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors } = useForm({ ite_id: '', password: '', remember: false });

    return (
        <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#F6F5F1] px-5 text-[#1C1917] sm:px-8">
            <div
                className="pointer-events-none absolute inset-0 opacity-80"
                aria-hidden="true"
                style={{
                    backgroundImage:
                        'linear-gradient(to right, rgba(158, 112, 27, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(158, 112, 27, 0.16) 1px, transparent 1px)',
                    backgroundSize: '32px 32px',
                    maskImage: 'radial-gradient(ellipse at center, black 24%, transparent 88%)',
                }}
            />
            <div className="pointer-events-none absolute -left-36 top-36 h-96 w-96 rounded-full border border-[#C5922E]/10" />
            <div className="pointer-events-none absolute -left-24 top-48 h-72 w-72 rounded-full border border-[#C5922E]/10" />
            <div className="pointer-events-none absolute -right-44 bottom-[-8rem] h-[34rem] w-[34rem] rounded-full border border-[#C5922E]/10" />

            <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between py-5 sm:py-7">
                <a href="/" className="flex items-center gap-3" aria-label="CPM ITWarehouse, beranda">
                    <BrandLogo />
                </a>
                <div className="flex items-center gap-4 text-sm">
                    <span className="hidden items-center gap-2 text-stone-500 sm:flex">
                        <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
                            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
                            <path
                                d="M3.5 12h17M12 3c2.2 2.4 3.2 5.4 3.2 9s-1 6.6-3.2 9c-2.2-2.4-3.2-5.4-3.2-9S9.8 5.4 12 3Z"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                        </svg>
                        Indonesia
                    </span>
                    <span className="hidden h-5 w-px bg-stone-300 sm:block" />
                    <a
                        href="mailto:admin@ruang-aset.local"
                        className="font-medium text-stone-600 transition hover:text-[#9E701B]"
                    >
                        Bantuan
                    </a>
                </div>
            </header>

            <section className="relative z-10 flex flex-1 flex-col items-center justify-center py-8 sm:py-10">
                <div className="relative w-full max-w-[440px]">
                    <div className="absolute -left-28 top-16 hidden w-24 -rotate-6 rounded-2xl border border-stone-200/80 bg-white/80 p-3 shadow-sm xl:block">
                        <div className="flex items-center justify-between">
                            <span className="h-2 w-2 rounded-full bg-[#C5922E]" />
                            <span className="h-1 w-8 rounded-full bg-stone-200" />
                        </div>
                        <div className="mt-4 text-[10px] text-stone-500">Total aset</div>
                        <div className="mt-1 text-xl font-semibold">128</div>
                        <div className="mt-3 h-1.5 rounded-full bg-[#F5E8C7]">
                            <div className="h-1.5 w-2/3 rounded-full bg-[#C5922E]" />
                        </div>
                    </div>
                    <div className="absolute -right-28 bottom-20 hidden w-24 rotate-6 rounded-2xl border border-stone-200/80 bg-white/80 p-3 shadow-sm xl:block">
                        <div className="flex h-12 items-end gap-1.5">
                            <span className="h-5 flex-1 rounded-t bg-[#EAD8AF]" />
                            <span className="h-8 flex-1 rounded-t bg-[#C5922E]" />
                            <span className="h-6 flex-1 rounded-t bg-[#EAD8AF]" />
                            <span className="h-10 flex-1 rounded-t bg-[#9E701B]" />
                        </div>
                        <div className="mt-3 h-1.5 w-14 rounded-full bg-stone-200" />
                    </div>

                    <div className="rounded-[26px] border border-stone-200/80 bg-white px-6 py-8 shadow-[0_24px_70px_-35px_rgba(28,25,23,0.28)] sm:px-10 sm:py-10">
                        <div className="text-center">
                            <span className="mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FBF5E6] text-[#9E701B]">
                                <svg viewBox="0 0 24 24" fill="none" className="h-[22px] w-[22px]" aria-hidden="true">
                                    <path
                                        d="M5 19V9l7-5 7 5v10h-5v-6h-4v6H5Z"
                                        stroke="currentColor"
                                        strokeWidth="1.7"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </span>
                            <h1 className="text-[26px] font-semibold tracking-tight">Masuk ke Ruang Aset</h1>
                            <p className="mx-auto mt-2 max-w-[290px] text-sm leading-6 text-stone-500">
                                Masukkan detail akunmu untuk mengelola inventaris kantor.
                            </p>
                        </div>

                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                post('/login');
                            }}
                            className="mt-8 space-y-4"
                        >
                            <label className="block">
                                <span className="mb-2 block text-xs font-medium text-stone-600">ITE-ID</span>
                                <span className="relative block">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-stone-400"
                                        aria-hidden="true"
                                    >
                                        <rect
                                            x="3"
                                            y="4.5"
                                            width="18"
                                            height="15"
                                            rx="2.5"
                                            stroke="currentColor"
                                            strokeWidth="1.6"
                                        />
                                        <circle cx="8.5" cy="10" r="2" stroke="currentColor" strokeWidth="1.5" />
                                        <path
                                            d="M5.5 16c.6-1.5 1.6-2.2 3-2.2s2.4.7 3 2.2m2-5h4m-4 3h4"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                        />
                                    </svg>
                                    <input
                                        type="text"
                                        name="ite_id"
                                        value={data.ite_id}
                                        onChange={(event) => setData('ite_id', event.target.value.toUpperCase())}
                                        autoComplete="username"
                                        placeholder="ITE-000001"
                                        className="h-[50px] w-full rounded-xl border border-stone-200 bg-white pl-10 pr-4 text-sm outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                </span>
                            </label>
                            {errors.ite_id && <p className="text-xs text-red-600">{errors.ite_id}</p>}

                            <label className="block">
                                <span className="mb-2 block text-xs font-medium text-stone-600">Kata sandi</span>
                                <span className="relative block">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-stone-400"
                                        aria-hidden="true"
                                    >
                                        <rect
                                            x="4"
                                            y="10"
                                            width="16"
                                            height="11"
                                            rx="2.5"
                                            stroke="currentColor"
                                            strokeWidth="1.6"
                                        />
                                        <path
                                            d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"
                                            stroke="currentColor"
                                            strokeWidth="1.6"
                                            strokeLinecap="round"
                                        />
                                    </svg>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        value={data.password}
                                        onChange={(event) => setData('password', event.target.value)}
                                        autoComplete="current-password"
                                        placeholder="Masukkan kata sandi"
                                        className="h-[50px] w-full rounded-xl border border-stone-200 bg-white pl-10 pr-12 text-sm outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-[#C5922E] focus:ring-4 focus:ring-[#C5922E]/10"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-xs font-medium text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                    >
                                        {showPassword ? 'Hide' : 'Lihat'}
                                    </button>
                                </span>
                            </label>
                            {errors.password && <p className="text-xs text-red-600">{errors.password}</p>}

                            <label className="flex items-center gap-2 text-xs text-stone-600">
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(event) => setData('remember', event.target.checked)}
                                    className="rounded border-stone-300 accent-[#C5922E]"
                                />
                                Ingat saya
                            </label>

                            <a
                                href="mailto:admin@ruang-aset.local?subject=Bantuan%20akses%20akun"
                                className="inline-block text-xs font-medium text-stone-600 transition hover:text-[#9E701B]"
                            >
                                Kesulitan masuk?
                            </a>

                            <button
                                type="submit"
                                disabled={processing}
                                className="flex h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#C5922E] text-sm font-semibold text-white shadow-sm shadow-[#9E701B]/15 transition hover:bg-[#AD7C22] focus:outline-none focus:ring-4 focus:ring-[#C5922E]/20"
                            >
                                {processing ? 'Memeriksa…' : 'Masuk'}
                                <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
                                    <path
                                        d="M5 12h14m-6-6 6 6-6 6"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </button>
                        </form>

                        <div className="my-6 flex items-center gap-3 text-[10px] font-medium tracking-[0.12em] text-stone-400">
                            <span className="h-px flex-1 bg-stone-200" />
                            AKSES KHUSUS TIM
                            <span className="h-px flex-1 bg-stone-200" />
                        </div>
                        <p className="text-center text-xs text-stone-500">
                            Belum punya akses?{' '}
                            <a
                                href="mailto:admin@ruang-aset.local"
                                className="font-semibold text-[#9E701B] hover:text-[#765213]"
                            >
                                Hubungi admin
                            </a>
                        </p>
                    </div>
                </div>

                <div className="pointer-events-none absolute bottom-[-1.5rem] left-1/2 hidden w-[390px] -translate-x-1/2 opacity-80 lg:block xl:bottom-[-2.5rem]">
                    <AssetIllustration />
                </div>
            </section>

            <footer className="relative z-10 mx-auto w-full max-w-7xl py-5 text-center text-[11px] text-stone-400 sm:py-6">
                © 2026 Ruang Aset <span className="mx-1.5">·</span> Sistem Inventaris
            </footer>
        </main>
    );
}
