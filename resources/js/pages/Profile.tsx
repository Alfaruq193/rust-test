import { useForm } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';

type ProfileUser = { id: number; name: string; ite_id: string; email: string; role: string };

export default function Profile({ user }: { user: ProfileUser }) {
    const form = useForm({ name: user.name, ite_id: user.ite_id, email: user.email, password: '' });
    const role = user.role === 'super_admin' ? 'SuperAdmin' : user.role === 'admin' ? 'Admin' : 'User';
    return (
        <PageFrame
            active="settings"
            title="Edit Profil"
            description="Perbarui informasi akun dan kata sandi yang digunakan untuk masuk."
        >
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    form.transform((data) => ({ ...data, password: data.password || undefined }));
                    form.put('/profile', {
                        onSuccess: () => form.setData('password', ''),
                    });
                }}
                className="max-w-2xl rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm sm:p-7"
            >
                <div className="mb-5 flex items-center gap-3 border-b border-stone-100 pb-5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF5E6] font-bold text-[#9E701B]">
                        {user.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                        <p className="font-semibold">{user.name}</p>
                        <p className="mt-1 text-xs text-stone-500">{role}</p>
                    </div>
                </div>
                <div className="space-y-4">
                    <label className="block text-xs font-medium text-stone-600">
                        Nama
                        <input
                            value={form.data.name}
                            onChange={(event) => form.setData('name', event.target.value)}
                            className="mt-2 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm"
                        />
                    </label>
                    {form.errors.name && <p className="text-xs text-rose-600">{form.errors.name}</p>}
                    <label className="block text-xs font-medium text-stone-600">
                        ITE-ID
                        <input
                            value={form.data.ite_id}
                            onChange={(event) => form.setData('ite_id', event.target.value.toUpperCase())}
                            className="mt-2 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm"
                        />
                    </label>
                    {form.errors.ite_id && <p className="text-xs text-rose-600">{form.errors.ite_id}</p>}
                    <label className="block text-xs font-medium text-stone-600">
                        Email
                        <input
                            type="email"
                            value={form.data.email}
                            onChange={(event) => form.setData('email', event.target.value)}
                            className="mt-2 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm"
                        />
                    </label>
                    {form.errors.email && <p className="text-xs text-rose-600">{form.errors.email}</p>}
                    <label className="block text-xs font-medium text-stone-600">
                        Kata sandi baru{' '}
                        <span className="font-normal text-stone-400">(kosongkan jika tidak diubah)</span>
                        <input
                            type="password"
                            minLength={6}
                            autoComplete="new-password"
                            value={form.data.password}
                            onChange={(event) => form.setData('password', event.target.value)}
                            className="mt-2 h-11 w-full rounded-xl border border-stone-200 px-3 text-sm"
                        />
                    </label>
                </div>
                <div className="mt-6 flex justify-end">
                    <button
                        disabled={form.processing}
                        className="rounded-xl bg-[#C5922E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#9E701B]"
                    >
                        Simpan profil
                    </button>
                </div>
            </form>
        </PageFrame>
    );
}
