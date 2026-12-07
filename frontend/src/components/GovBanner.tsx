import Link from "next/link";

export default function GovBanner() {
  return (
    <div className="w-full z-40 relative">
      {/* Acento Tricolor */}
      <div className="h-1 w-full grid grid-cols-3">
        <div className="bg-[#D52B1E]" />
        <div className="bg-[#FCD116]" />
        <div className="bg-[#007934]" />
      </div>

      {/* Barra informativa superior (transparente sobre carácter académico/independiente) */}
      <div className="bg-[#091529] text-slate-200 border-b border-slate-800/90 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 font-semibold text-white">
              <span className="inline-block w-2 h-2 rounded-full bg-[#D52B1E]" />
              <span className="inline-block w-2 h-2 rounded-full bg-[#FCD116]" />
              <span className="inline-block w-2 h-2 rounded-full bg-[#007934]" />
              <span className="ml-1 tracking-wide">PROYECTO ACADÉMICO</span>
            </span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="text-slate-300 hidden sm:inline">
              Plataforma independiente de demostración tecnológica · Sin afiliación gubernamental
            </span>
          </div>

          <div className="hidden md:flex items-center gap-4 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Red Polygon Amoy · Cifrado AES-256-GCM
            </span>
            <Link
              href="/results"
              className="text-slate-300 hover:text-white transition-colors font-medium"
            >
              Resultados en Vivo ↗
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
