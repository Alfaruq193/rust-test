import type { ReactNode } from 'react';
import Sidebar from './Sidebar';
import Topbar, { type TopbarSection } from './Topbar';

type Section = Exclude<TopbarSection, 'dashboard'>;

export default function PageFrame({
    active,
    title,
    titleSize = 'compact',
    description,
    children,
}: {
    active: Section;
    title: string;
    titleSize?: 'default' | 'compact';
    description: string;
    children: ReactNode;
}) {
    return (
        <div className="flex min-h-screen w-full bg-[#F6F5F1] text-[#1C1917] antialiased">
            <Sidebar active={active} />
            <main className="mx-auto flex min-w-0 w-full max-w-[1600px] flex-1 flex-col gap-6 px-5 py-6 lg:px-9 lg:py-8">
                <Topbar active={active} tone="gold" />

                <header className="relative overflow-hidden rounded-2xl border border-stone-200/70 bg-white px-5 py-5 shadow-sm sm:px-6 sm:py-6">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full border border-[#C5922E]/10" />
                    <div className="pointer-events-none absolute -right-2 -top-8 h-32 w-32 rounded-full border border-[#C5922E]/10" />
                    <div className="relative">
                        <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.17em] text-[#9E701B]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#C5922E]" /> Ruang Aset
                            <span className="text-stone-300">/</span> {title}
                        </p>
                        <h1
                            className={`mt-2 font-bold tracking-tight text-[#1C1917] ${titleSize === 'compact' ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'}`}
                        >
                            {title}
                        </h1>
                        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-stone-500">{description}</p>
                    </div>
                </header>
                {children}
            </main>
        </div>
    );
}
