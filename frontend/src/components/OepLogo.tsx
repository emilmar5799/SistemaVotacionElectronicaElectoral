export default function OepLogo({
  compact = false,
  lightText = false,
  className = "",
}: {
  compact?: boolean;
  lightText?: boolean;
  className?: string;
}) {
  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* Isotipo propio independiente: Escudo hexagonal blockchain + urna verificada */}
      <svg
        viewBox="0 0 64 64"
        className={compact ? "w-9 h-9 shrink-0" : "w-11 h-11 shrink-0"}
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M32 4L57 17.5V46.5L32 60L7 46.5V17.5L32 4Z"
          className={lightText ? "fill-white/15 stroke-white/30" : "fill-[#163e7a] stroke-[#163e7a]"}
          strokeWidth="1.5"
        />
        <rect x="19" y="20" width="26" height="20" rx="4" fill="#F8FAFC" />
        <path
          d="M25.5 30.5L30 35L39 25.5"
          stroke="#007934"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="17" y="45" width="9" height="3" rx="1.5" fill="#D52B1E" />
        <rect x="27.5" y="45" width="9" height="3" rx="1.5" fill="#FCD116" />
        <rect x="38" y="45" width="9" height="3" rx="1.5" fill="#007934" />
      </svg>

      <div className="leading-none">
        <div className="flex items-center gap-2">
          <span
            className={`font-extrabold tracking-tight ${
              compact ? "text-lg sm:text-xl" : "text-xl sm:text-2xl"
            } ${lightText ? "text-white" : "text-zinc-900 dark:text-white"}`}
          >
            VotoChain
          </span>
          <span
            className={`text-[10px] font-bold uppercase tracking-[0.16em] px-1.5 py-0.5 rounded ${
              lightText
                ? "bg-white/15 text-amber-300"
                : "bg-amber-500/20 text-amber-900 dark:text-amber-300"
            }`}
          >
            Bolivia
          </span>
        </div>
        <p
          className={`mt-1 font-medium tracking-[0.04em] ${
            compact ? "text-[10px]" : "text-[11px]"
          } ${lightText ? "text-slate-300" : "text-zinc-600 dark:text-zinc-300"}`}
        >
          Sufragio Electrónico en Blockchain
        </p>
      </div>
    </div>
  );
}
