import { useEffect, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';

type User = { id: number; name: string; ite_id: string; email: string; role: string };
type Permission = { key: string; label: string; description: string };
type RolePermissions = Record<string, string[]>;
const roleName = (role: string) => (role === 'super_admin' ? 'SuperAdmin' : role === 'admin' ? 'Admin' : 'User');

export default function Users({
    users = [],
    permission_catalog = [],
    role_permissions = {},
    editable_roles = [],
}: {
    users?: User[];
    permission_catalog?: Permission[];
    role_permissions?: RolePermissions;
    editable_roles?: string[];
}) {
    const { auth } = usePage<{ auth: { id: number; role: string } | null }>().props;
    const form = useForm({ name: '', ite_id: '', email: '', password: '', role: 'user' });
    const editForm = useForm({ name: '', ite_id: '', email: '', password: '', role: 'user' });
    const permissionForm = useForm({ permissions: [] as string[] });
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [selectedRole, setSelectedRole] = useState('user');
    const [checkedPermissions, setCheckedPermissions] = useState<string[]>(role_permissions.user ?? []);

    useEffect(() => {
        setCheckedPermissions(role_permissions[selectedRole] ?? []);
    }, [role_permissions, selectedRole]);
    const startEditing = (user: User) => {
        setEditingUser(user);
        editForm.setData({ name: user.name, ite_id: user.ite_id, email: user.email, password: '', role: user.role });
    };
    const roleOptions = [
        { value: 'user', label: 'User' },
        { value: 'admin', label: 'Admin' },
        { value: 'super_admin', label: 'SuperAdmin' },
    ];
    const canEditSelected = editable_roles.includes(selectedRole);
    const selectRole = (role: string) => {
        setSelectedRole(role);
        setCheckedPermissions(role_permissions[role] ?? []);
    };
    const togglePermission = (key: string) => {
        setCheckedPermissions((current) =>
            current.includes(key) ? current.filter((permission) => permission !== key) : [...current, key],
        );
    };
    const savePermissions = () => {
        permissionForm.transform(() => ({ permissions: checkedPermissions }));
        permissionForm.put(`/roles/${selectedRole}/permissions`, { preserveScroll: true });
    };
    return (
        <PageFrame
            active="users"
            title="Manajemen Pengguna"
            titleSize="compact"
            description="Buat akun dan atur hak akses pengguna aplikasi."
        >
            <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
                <div className="min-w-0 rounded-2xl border border-stone-200/70 bg-[#F2F5FA] p-4 shadow-sm sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-4">
                        <div>
                            <h2 className="text-sm font-semibold">Akun terdaftar</h2>
                            <p className="mt-1 text-xs text-stone-500">Kelola akun dan hak akses pengguna.</p>
                        </div>
                        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 shadow-sm">
                            {users.length} akun
                        </span>
                    </div>
                    <div className="overflow-x-auto rounded-xl">
                        <table className="w-full min-w-[640px] border-separate border-spacing-y-2 text-left">
                            <thead>
                                <tr className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7D5610]">
                                    <th className="rounded-l-xl bg-[#FBF5E6] px-4 py-3">Pengguna</th>
                                    <th className="bg-[#FBF5E6] px-4 py-3">ITE-ID</th>
                                    <th className="bg-[#FBF5E6] px-4 py-3">Hak akses</th>
                                    <th className="rounded-r-xl bg-[#FBF5E6] px-4 py-3 text-right">Tindakan</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((user) => (
                                    <tr key={user.id} className="bg-white shadow-sm">
                                        <td className="rounded-l-xl px-4 py-3.5">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FBF5E6] text-sm font-bold uppercase text-[#9E701B]">
                                                    {user.name.slice(0, 1)}
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-semibold text-[#1C1917]">
                                                        {user.name}
                                                    </span>
                                                    <span className="mt-1 block truncate text-xs text-stone-500">
                                                        {user.email}
                                                    </span>
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <span className="rounded-lg bg-[#F5F5F4] px-2.5 py-1.5 font-mono text-xs font-semibold text-stone-700">
                                                {user.ite_id}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <span className="rounded-full bg-[#FBF5E6] px-2.5 py-1 text-[10px] font-semibold text-[#7D5610]">
                                                {roleName(user.role)}
                                            </span>
                                        </td>
                                        <td className="rounded-r-xl px-4 py-3.5 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    type="button"
                                                    disabled={auth?.role !== 'super_admin' && user.role !== 'user'}
                                                    title={
                                                        auth?.role !== 'super_admin' && user.role !== 'user'
                                                            ? 'Hanya SuperAdmin yang dapat mengedit akun ini'
                                                            : 'Edit akun'
                                                    }
                                                    aria-label={`Edit akun ${user.name}`}
                                                    onClick={() => startEditing(user)}
                                                    className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${auth?.role === 'super_admin' || user.role === 'user' ? 'border-[#C5922E]/30 bg-[#FBF5E6] text-[#7D5610] hover:bg-[#F5E8C7]' : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'}`}
                                                >
                                                    <svg
                                                        className="h-4 w-4"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.8"
                                                        aria-hidden="true"
                                                    >
                                                        <path
                                                            d="m14 5 5 5M4 20l4.5-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        />
                                                    </svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={
                                                        user.id === auth?.id ||
                                                        (auth?.role !== 'super_admin' && user.role !== 'user')
                                                    }
                                                    title={
                                                        user.id === auth?.id
                                                            ? 'Akun yang sedang digunakan tidak dapat dihapus'
                                                            : auth?.role !== 'super_admin' && user.role !== 'user'
                                                              ? 'Hanya SuperAdmin yang dapat menghapus akun ini'
                                                              : 'Hapus akun'
                                                    }
                                                    aria-label={`Hapus akun ${user.name}`}
                                                    onClick={() => {
                                                        if (window.confirm(`Hapus akun ${user.name}?`)) {
                                                            router.delete(`/users/${user.id}`);
                                                        }
                                                    }}
                                                    className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${user.id !== auth?.id && (auth?.role === 'super_admin' || user.role === 'user') ? 'border-rose-200 bg-white text-rose-600 hover:bg-rose-50' : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'}`}
                                                >
                                                    <svg
                                                        className="h-4 w-4"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.8"
                                                        aria-hidden="true"
                                                    >
                                                        <path
                                                            d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        />
                                                    </svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {users.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={4}
                                            className="rounded-xl bg-white px-4 py-10 text-center text-sm text-stone-500"
                                        >
                                            Belum ada akun pengguna.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div className="space-y-5">
                    {editingUser ? (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                editForm.transform((data) => ({ ...data, password: data.password || undefined }));
                                editForm.put(`/users/${editingUser.id}`, {
                                    onSuccess: () => {
                                        setEditingUser(null);
                                        editForm.reset();
                                    },
                                });
                            }}
                            className="h-fit rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm"
                        >
                            <div className="mb-4 flex items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-sm font-semibold">Edit akun</h2>
                                    <p className="mt-1 text-xs text-stone-500">Perbarui data {editingUser.name}.</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setEditingUser(null)}
                                    className="text-xs font-medium text-stone-500 hover:text-stone-800"
                                >
                                    Batal
                                </button>
                            </div>
                            <div className="space-y-3">
                                <input
                                    value={editForm.data.ite_id}
                                    onChange={(event) => editForm.setData('ite_id', event.target.value.toUpperCase())}
                                    placeholder="ITE-ID"
                                    className="h-10 w-full rounded-xl border border-stone-200 px-3 text-sm"
                                />
                                {editForm.errors.ite_id && (
                                    <p className="text-xs text-rose-600">{editForm.errors.ite_id}</p>
                                )}
                                <input
                                    value={editForm.data.name}
                                    onChange={(event) => editForm.setData('name', event.target.value)}
                                    placeholder="Nama lengkap"
                                    className="h-10 w-full rounded-xl border border-stone-200 px-3 text-sm"
                                />
                                {editForm.errors.name && (
                                    <p className="text-xs text-rose-600">{editForm.errors.name}</p>
                                )}
                                <input
                                    type="email"
                                    value={editForm.data.email}
                                    onChange={(event) => editForm.setData('email', event.target.value)}
                                    placeholder="Email"
                                    className="h-10 w-full rounded-xl border border-stone-200 px-3 text-sm"
                                />
                                {editForm.errors.email && (
                                    <p className="text-xs text-rose-600">{editForm.errors.email}</p>
                                )}
                                <select
                                    value={editForm.data.role}
                                    onChange={(event) => editForm.setData('role', event.target.value)}
                                    className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm"
                                >
                                    <option value="user">User</option>
                                    {(auth?.role === 'super_admin' || auth?.role === 'admin') && (
                                        <option value="admin">Admin</option>
                                    )}
                                    {auth?.role === 'super_admin' && <option value="super_admin">SuperAdmin</option>}
                                </select>
                                {editForm.errors.role && (
                                    <p className="text-xs text-rose-600">{editForm.errors.role}</p>
                                )}
                                <input
                                    type="password"
                                    autoComplete="new-password"
                                    value={editForm.data.password}
                                    onChange={(event) => editForm.setData('password', event.target.value)}
                                    placeholder="Kata sandi baru (opsional, minimal 6 karakter)"
                                    className="h-10 w-full rounded-xl border border-stone-200 px-3 text-sm"
                                />
                                {editForm.errors.password && (
                                    <p className="text-xs text-rose-600">{editForm.errors.password}</p>
                                )}
                            </div>
                            <button
                                disabled={editForm.processing}
                                className="mt-4 w-full rounded-xl bg-[#C5922E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9E701B]"
                            >
                                Simpan perubahan
                            </button>
                        </form>
                    ) : (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.post('/users', { onSuccess: () => form.reset() });
                            }}
                            className="h-fit rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm"
                        >
                            <h2 className="text-sm font-semibold">Buat akun</h2>
                            <div className="mt-4 space-y-3">
                                <input
                                    value={form.data.ite_id}
                                    onChange={(event) => form.setData('ite_id', event.target.value.toUpperCase())}
                                    placeholder="ITE-ID (contoh: ITE-000001)"
                                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm"
                                />
                                {form.errors.ite_id && <p className="text-xs text-rose-600">{form.errors.ite_id}</p>}
                                <input
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                    placeholder="Nama lengkap"
                                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm"
                                />
                                {form.errors.name && <p className="text-xs text-rose-600">{form.errors.name}</p>}
                                <input
                                    type="email"
                                    value={form.data.email}
                                    onChange={(event) => form.setData('email', event.target.value)}
                                    placeholder="Email"
                                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm"
                                />
                                {form.errors.email && <p className="text-xs text-rose-600">{form.errors.email}</p>}
                                <input
                                    type="password"
                                    value={form.data.password}
                                    onChange={(event) => form.setData('password', event.target.value)}
                                    placeholder="Kata sandi (minimal 6 karakter)"
                                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm"
                                />
                                {form.errors.password && (
                                    <p className="text-xs text-rose-600">{form.errors.password}</p>
                                )}
                                <select
                                    value={form.data.role}
                                    onChange={(event) => form.setData('role', event.target.value)}
                                    className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm"
                                >
                                    <option value="user">User</option>
                                    {(auth?.role === 'super_admin' || auth?.role === 'admin') && (
                                        <option value="admin">Admin</option>
                                    )}
                                    {auth?.role === 'super_admin' && <option value="super_admin">SuperAdmin</option>}
                                </select>
                            </div>
                            <button
                                disabled={form.processing}
                                className="mt-4 w-full rounded-xl bg-[#C5922E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#9E701B]"
                            >
                                Buat pengguna
                            </button>
                        </form>
                    )}
                    <div className="rounded-2xl border border-stone-200/70 bg-white p-5 shadow-sm">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 className="text-sm font-semibold">Hak akses per role</h2>
                                <p className="mt-1 text-xs text-stone-500">
                                    Centang fitur yang dapat diakses setiap role.
                                </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#FBF5E6] px-2.5 py-1 text-[10px] font-semibold text-[#7D5610]">
                                {checkedPermissions.length}/{permission_catalog.length}
                            </span>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-1.5">
                            {roleOptions.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => selectRole(option.value)}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${selectedRole === option.value ? 'bg-[#FBF5E6] text-[#7D5610] ring-1 ring-[#C5922E]/25' : 'text-stone-500 hover:bg-stone-50 hover:text-stone-800'}`}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                        {!canEditSelected && (
                            <p className="mt-3 rounded-lg bg-stone-50 px-3 py-2 text-[11px] leading-5 text-stone-500">
                                {selectedRole === 'super_admin'
                                    ? 'SuperAdmin selalu memiliki semua akses.'
                                    : 'Hanya SuperAdmin yang dapat mengubah akses role ini.'}
                            </p>
                        )}
                        <div className="mt-3 space-y-2">
                            {permission_catalog.map((permission) => {
                                const checked = checkedPermissions.includes(permission.key);
                                return (
                                    <label
                                        key={permission.key}
                                        className={`flex items-start gap-2.5 rounded-xl border p-3 transition ${checked ? 'border-[#C5922E]/30 bg-[#FBF5E6]/50' : 'border-stone-200 bg-white hover:border-stone-300'} ${canEditSelected ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'}`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            disabled={!canEditSelected}
                                            onChange={() => togglePermission(permission.key)}
                                            className="mt-0.5 h-4 w-4 shrink-0 accent-[#C5922E]"
                                        />
                                        <span className="min-w-0">
                                            <span className="block text-xs font-semibold text-stone-800">
                                                {permission.label}
                                            </span>
                                            <span className="mt-0.5 block text-[11px] leading-5 text-stone-500">
                                                {permission.description}
                                            </span>
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                        {permissionForm.errors.permissions && (
                            <p className="mt-2 text-xs text-rose-600">{permissionForm.errors.permissions}</p>
                        )}
                        {canEditSelected && (
                            <button
                                type="button"
                                onClick={savePermissions}
                                disabled={permissionForm.processing}
                                className="mt-4 w-full rounded-xl bg-[#C5922E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9E701B] disabled:opacity-60"
                            >
                                {permissionForm.processing
                                    ? 'Menyimpan…'
                                    : `Simpan akses ${roleOptions.find((option) => option.value === selectedRole)?.label}`}
                            </button>
                        )}
                    </div>
                </div>
            </section>
        </PageFrame>
    );
}
