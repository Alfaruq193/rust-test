import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';

type Category = { id: number; name: string };
type Unit = { id: number; name: string };

export default function Categories({ categories = [], units = [] }: { categories?: Category[]; units?: Unit[] }) {
    const form = useForm({ name: '' });
    const unitForm = useForm({ name: '' });
    const [editing, setEditing] = useState<number | null>(null);
    const [editName, setEditName] = useState('');
    const [editingUnit, setEditingUnit] = useState<number | null>(null);
    const [editUnitName, setEditUnitName] = useState('');

    return (
        <PageFrame
            active="categories"
            title="Master Kategori"
            description="Kelola kategori aset dan kategori satuan yang digunakan pada inventaris."
        >
            <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
                <div className="rounded-2xl border border-stone-200/70 bg-white shadow-sm">
                    <div className="border-b border-stone-100 px-5 py-4">
                        <h2 className="text-sm font-semibold">Kategori aset</h2>
                        <p className="mt-1 text-xs text-stone-500">
                            Mengubah nama kategori juga memperbarui aset yang menggunakannya.
                        </p>
                    </div>
                    <div className="space-y-3 p-4 sm:p-5">
                        {categories.map((category) => (
                            <div
                                key={category.id}
                                className="flex flex-col gap-3 rounded-xl border border-stone-200/70 p-4 transition hover:border-[#C5922E]/25 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
                            >
                                {editing === category.id ? (
                                    <>
                                        <input
                                            value={editName}
                                            onChange={(event) => setEditName(event.target.value)}
                                            className="h-10 min-w-0 flex-1 rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E]"
                                        />
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                disabled={!editName.trim()}
                                                onClick={() =>
                                                    router.put(
                                                        `/categories/${category.id}`,
                                                        { name: editName.trim() },
                                                        { preserveScroll: true, onSuccess: () => setEditing(null) },
                                                    )
                                                }
                                                className="rounded-lg bg-[#C5922E] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                            >
                                                Simpan
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditing(null)}
                                                className="rounded-lg px-2 py-2 text-xs text-stone-500"
                                            >
                                                Batal
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <span className="min-w-0 flex-1 text-sm font-medium">{category.name}</span>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditing(category.id);
                                                    setEditName(category.name);
                                                }}
                                                className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                                            >
                                                Ubah
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (window.confirm(`Hapus kategori “${category.name}”?`)) {
                                                        router.delete(`/categories/${category.id}`, {
                                                            preserveScroll: true,
                                                        });
                                                    }
                                                }}
                                                className="rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        ))}
                        {categories.length === 0 && (
                            <div className="rounded-xl border border-dashed border-stone-200 py-12 text-center text-sm text-stone-400">
                                Belum ada kategori. Tambahkan kategori pertama.
                            </div>
                        )}
                    </div>
                </div>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post('/categories', { preserveScroll: true, onSuccess: () => form.reset() });
                    }}
                    className="h-fit rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm"
                >
                    <h2 className="text-sm font-semibold">Tambah kategori</h2>
                    <label className="mt-4 block text-xs font-medium text-stone-600">
                        Nama kategori
                        <input
                            value={form.data.name}
                            onChange={(event) => form.setData('name', event.target.value)}
                            placeholder="Contoh: Laptop"
                            className="mt-2 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E]"
                        />
                    </label>
                    {form.errors.name && <p className="mt-2 text-xs text-rose-600">{form.errors.name}</p>}
                    <button
                        disabled={form.processing}
                        className="mt-4 w-full rounded-xl bg-[#C5922E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#9E701B]"
                    >
                        Simpan kategori
                    </button>
                </form>
            </section>

            <section className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
                <div className="rounded-2xl border border-stone-200/70 bg-white shadow-sm">
                    <div className="border-b border-stone-100 px-5 py-4">
                        <h2 className="text-sm font-semibold">Kategori satuan</h2>
                        <p className="mt-1 text-xs text-stone-500">
                            Kelola satuan perangkat (Unit, Pcs, Set, Box). Mengubah nama satuan juga memperbarui aset
                            yang menggunakannya.
                        </p>
                    </div>
                    <div className="space-y-3 p-4 sm:p-5">
                        {units.map((unit) => (
                            <div
                                key={unit.id}
                                className="flex flex-col gap-3 rounded-xl border border-stone-200/70 p-4 transition hover:border-[#C5922E]/25 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
                            >
                                {editingUnit === unit.id ? (
                                    <>
                                        <input
                                            value={editUnitName}
                                            onChange={(event) => setEditUnitName(event.target.value)}
                                            className="h-10 min-w-0 flex-1 rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E]"
                                        />
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                disabled={!editUnitName.trim()}
                                                onClick={() =>
                                                    router.put(
                                                        `/units/${unit.id}`,
                                                        { name: editUnitName.trim() },
                                                        { preserveScroll: true, onSuccess: () => setEditingUnit(null) },
                                                    )
                                                }
                                                className="rounded-lg bg-[#C5922E] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                            >
                                                Simpan
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditingUnit(null)}
                                                className="rounded-lg px-2 py-2 text-xs text-stone-500"
                                            >
                                                Batal
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <span className="min-w-0 flex-1 text-sm font-medium">{unit.name}</span>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingUnit(unit.id);
                                                    setEditUnitName(unit.name);
                                                }}
                                                className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                                            >
                                                Ubah
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (window.confirm(`Hapus satuan “${unit.name}”?`)) {
                                                        router.delete(`/units/${unit.id}`, {
                                                            preserveScroll: true,
                                                        });
                                                    }
                                                }}
                                                className="rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        ))}
                        {units.length === 0 && (
                            <div className="rounded-xl border border-dashed border-stone-200 py-12 text-center text-sm text-stone-400">
                                Belum ada kategori satuan. Tambahkan satuan pertama (contoh: Unit, Pcs, Set).
                            </div>
                        )}
                    </div>
                </div>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        unitForm.post('/units', { preserveScroll: true, onSuccess: () => unitForm.reset() });
                    }}
                    className="h-fit rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm"
                >
                    <h2 className="text-sm font-semibold">Tambah kategori satuan</h2>
                    <label className="mt-4 block text-xs font-medium text-stone-600">
                        Nama satuan
                        <input
                            required
                            maxLength={50}
                            value={unitForm.data.name}
                            onChange={(event) => unitForm.setData('name', event.target.value)}
                            placeholder="Contoh: Unit, Pcs, Set"
                            className="mt-2 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#C5922E]"
                        />
                    </label>
                    {unitForm.errors.name && <p className="mt-2 text-xs text-rose-600">{unitForm.errors.name}</p>}
                    <button
                        disabled={unitForm.processing}
                        className="mt-4 w-full rounded-xl bg-[#C5922E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#9E701B]"
                    >
                        Simpan satuan
                    </button>
                </form>
            </section>
        </PageFrame>
    );
}
