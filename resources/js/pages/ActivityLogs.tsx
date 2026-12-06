import { useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import PageFrame from '../components/PageFrame';

interface Activity {
    id: number;
    actor_id: number | null;
    actor_name: string;
    actor_role: string;
    action: string;
    entity_type: string;
    entity_id: number | null;
    description: string;
    created_at: string;
}

const roleLabels: Record<string, string> = {
    super_admin: 'SuperAdmin',
    admin: 'Admin',
    user: 'User',
};

export default function ActivityLogs({ activities = [] }: { activities?: Activity[] }) {
    const [query, setQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const { auth } = usePage<{ auth: { role: string } | null }>().props;
    const filtered = useMemo(() => {
        const needle = query.trim().toLowerCase();
        return activities.filter((activity) => {
            const matchesRole = roleFilter === 'all' || activity.actor_role === roleFilter;
            const matchesQuery =
                !needle ||
                `${activity.actor_name} ${activity.actor_role} ${activity.action} ${activity.entity_type} ${activity.description}`
                    .toLowerCase()
                    .includes(needle);
            return matchesRole && matchesQuery;
        });
    }, [activities, query, roleFilter]);
    const visibleRoles =
        auth?.role === 'super_admin' ? ['all', 'super_admin', 'admin', 'user'] : ['all', 'admin', 'user'];

    return (
        <PageFrame
            active="activity_logs"
            title="Log Aktivitas"
            description="Telusuri perubahan dan aktivitas penting yang tercatat di sistem."
        >
            <section className="overflow-hidden rounded-2xl border border-stone-200/70 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-4 py-4 sm:px-5">
                    <div>
                        <h2 className="text-sm font-semibold">Riwayat aktivitas</h2>
                        <p className="mt-1 text-xs text-stone-500">{filtered.length} aktivitas ditampilkan</p>
                    </div>
                    <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Cari nama, aktivitas, atau data..."
                        className="h-10 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 text-sm outline-none focus:border-[#C5922E] sm:max-w-xs"
                    />
                </div>
                <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-5">
                    {visibleRoles.map((role) => (
                        <button
                            key={role}
                            type="button"
                            onClick={() => setRoleFilter(role)}
                            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${roleFilter === role ? 'bg-[#FBF5E6] text-[#7D5610] ring-1 ring-[#C5922E]/20' : 'text-stone-500 hover:bg-stone-50'}`}
                        >
                            {role === 'all' ? 'Semua role' : roleLabels[role]}
                        </button>
                    ))}
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                        <thead>
                            <tr className="border-b border-stone-100 bg-[#FAF9F6] text-[10px] uppercase tracking-[0.1em] text-stone-500">
                                <th className="px-4 py-3 font-semibold">Waktu</th>
                                <th className="px-4 py-3 font-semibold">Pelaku</th>
                                <th className="px-4 py-3 font-semibold">Aktivitas</th>
                                <th className="px-4 py-3 font-semibold">Detail</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((activity) => (
                                <tr
                                    key={activity.id}
                                    className="border-b border-stone-100 last:border-0 hover:bg-[#FAF9F6]"
                                >
                                    <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-500">
                                        {new Date(activity.created_at).toLocaleString('id-ID', {
                                            dateStyle: 'medium',
                                            timeStyle: 'short',
                                        })}
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="text-xs font-semibold text-stone-800">{activity.actor_name}</p>
                                        <span className="mt-1 inline-flex rounded-full bg-[#FBF5E6] px-2 py-0.5 text-[10px] font-semibold text-[#7D5610]">
                                            {roleLabels[activity.actor_role] ?? activity.actor_role}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="text-xs font-semibold text-stone-700">{activity.action}</p>
                                        <p className="mt-1 text-[10px] capitalize text-stone-400">
                                            {activity.entity_type}
                                        </p>
                                    </td>
                                    <td className="max-w-md px-4 py-3 text-xs leading-5 text-stone-600">
                                        {activity.description}
                                    </td>
                                </tr>
                            ))}
                            {filtered.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="px-4 py-12 text-center text-sm text-stone-400">
                                        Belum ada aktivitas yang cocok.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </PageFrame>
    );
}
