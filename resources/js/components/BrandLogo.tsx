export default function BrandLogo({ inverted = false, compact = false }: { inverted?: boolean; compact?: boolean }) {
    return (
        <span className="flex min-w-0 items-center gap-3" aria-label="CPM ITWarehouse">
            <img
                src="/images/cpm-logo-original.png"
                alt=""
                className={`h-9 w-9 shrink-0 rounded-xl border object-contain p-0.5 shadow-sm ${inverted ? 'border-white/35 bg-white' : 'border-[#9E701B]/20 bg-white'}`}
            />
            <span className="min-w-0">
                {!compact && (
                    <span
                        className={`block whitespace-nowrap text-[8px] font-semibold uppercase tracking-[0.1em] ${inverted ? 'text-[#5B3B0D]' : 'text-[#9E701B]'}`}
                    >
                        PT. CITRA PALU MINERALS
                    </span>
                )}
                <span
                    className={`mt-0.5 block whitespace-nowrap text-[13px] font-bold leading-tight tracking-tight ${inverted ? 'text-white' : 'text-[#1C1917]'}`}
                >
                    CPM Net Warehouse
                </span>
            </span>
        </span>
    );
}
