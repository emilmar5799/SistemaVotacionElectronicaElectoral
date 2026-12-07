import Link from "next/link";
import OepLogo from "./OepLogo";

export default function GovFooter() {
  return (
    <footer className="mt-auto border-t border-slate-800 bg-[#0b1930] dark:bg-zinc-950 text-slate-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div>
            <OepLogo compact lightText />
            <p className="text-xs text-slate-300/90 mt-3 leading-relaxed max-w-sm">
              Sistema independiente de votación electrónica y escrutinio verificable en cadena de
              bloques. Desarrollado con fines académicos y de investigación tecnológica.
            </p>
          </div>

          <div className="text-xs space-y-2">
            <p className="font-semibold uppercase tracking-wider text-white">
              Arquitectura Criptográfica
            </p>
            <p className="text-slate-300">Contrato inteligente auditable en red Polygon Amoy</p>
            <p className="text-slate-300">
              Anonimización de identidad con hash <code className="font-mono">keccak256</code>
            </p>
            <p className="text-slate-400">
              Carga útil del voto protegida mediante <code className="font-mono">AES-256-GCM</code>.
            </p>
          </div>

          <div className="text-xs space-y-2 md:text-right">
            <p className="font-semibold uppercase tracking-wider text-white">
              Navegación Rápida
            </p>
            <div className="flex flex-col md:items-end gap-1.5 text-slate-300">
              <Link href="/" className="hover:text-amber-300 transition-colors">
                Portada Principal
              </Link>
              <Link href="/login" className="hover:text-amber-300 transition-colors">
                Acceso al Padrón de Prueba
              </Link>
              <Link href="/results" className="hover:text-amber-300 transition-colors">
                Resultados en Tiempo Real
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} VotoChain Bolivia · Proyecto independiente no afiliado a
            ninguna institución electoral o gubernamental.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-block w-5 h-1 rounded-full bg-[#D52B1E]" />
            <span className="inline-block w-5 h-1 rounded-full bg-[#FCD116]" />
            <span className="inline-block w-5 h-1 rounded-full bg-[#007934]" />
            <span className="ml-1 font-medium text-slate-300">Transparencia en Blockchain</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
