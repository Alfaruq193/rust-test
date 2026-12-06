import { useEffect, useState } from 'react';
import PageFrame from '../components/PageFrame';

export default function Settings() {
    const [compact, setCompact] = useState(false);
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        const savedCompact = window.localStorage.getItem('ruang-aset-compact') === 'true';
        setCompact(savedCompact);
        document.documentElement.classList.toggle('compact-ui', savedCompact);
    }, []);

    const save = () => {
        window.localStorage.setItem('ruang-aset-compact', String(compact));
        document.documentElement.classList.toggle('compact-ui', compact);
        setSaved(true);
        window.setTimeout(() => setSaved(false), 2200);
    };

    return (
        <PageFrame
            active="settings"
            title="Pengaturan"
            description="Atur preferensi tampilan Ruang Aset di perangkat ini."
        >
            <section className="max-w-2xl rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm sm:p-7">
                <div className="border-b border-stone-100 pb-5">
                    <h2 className="font-semibold">Tampilan</h2>
                    <p className="mt-1 text-sm text-stone-500">Sesuaikan kepadatan informasi di halaman inventaris.</p>
                </div>
                <label className="mt-5 flex cursor-pointer items-start justify-between gap-4 rounded-xl bg-[#FAF9F6] p-4">
                    <span>
                        <span className="block text-sm font-medium">Mode ringkas</span>
                        <span className="mt-1 block text-xs text-stone-500">
                            Simpan preferensi ini hanya di browser yang sedang digunakan.
                        </span>
                    </span>
                    <input
                        type="checkbox"
                        checked={compact}
                        onChange={(event) => setCompact(event.target.checked)}
                        className="mt-1 h-4 w-4 accent-[#C5922E]"
                    />
                </label>
                <div className="mt-5 flex items-center justify-end gap-3">
                    {saved && <span className="text-xs font-medium text-emerald-700">Preferensi tersimpan</span>}
                    <button
                        onClick={save}
                        className="rounded-xl bg-[#C5922E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9E701B]"
                    >
                        Simpan pengaturan
                    </button>
                </div>
            </section>
        </PageFrame>
    );
}
