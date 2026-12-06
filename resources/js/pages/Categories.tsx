import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';

type Category = { id: number; name: string };

export default function Categories({ categories = [] }: { categories?: Category[] }) {
    const form = useForm({ name: '' });
    const [editing, setEditing] = useState<number | null>(null);
    const [editName, setEditName] = useState('');

    return (
        <PageFrame
            active="categories"
            title="Master Kategori"
            description="Kelola kategori yang digunakan untuk mengelompokkan aset."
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
                                                onClick={() =>
                                                    router.put(
                                                        `/categories/${category.id}`,
                                                        { name: editName },
                                                        { onSuccess: () => setEditing(null) },
                                                    )
                                                }
                                                className="rounded-lg bg-[#C5922E] px-3 py-2 text-xs font-semibold text-white"
                                            >
                                                Simpan
                                            </button>
                                            <button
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
                                                onClick={() => {
                                                    setEditing(category.id);
                                                    setEditName(category.name);
                                                }}
                                                className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                                            >
                                                Ubah
                                            </button>
                                            <button
                                                onClick={() => router.delete(`/categories/${category.id}`)}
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
                        form.post('/categories', { onSuccess: () => form.reset() });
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
        </PageFrame>
    );
}
