import { getPeriodStatus } from "@/lib/election";
import type { ElectionPeriod } from "@/lib/election";

function fmt(d: Date) {
  return d.toLocaleString();
}

export default function PeriodBanner({ period }: { period: ElectionPeriod }) {
  if (!period.is_active) {
    return (
      <div className="p-4 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-600 dark:text-zinc-400 text-sm font-medium">
        Esta convocatoria se encuentra inactiva. No se admiten votos en este momento.
      </div>
    );
  }

  const status = getPeriodStatus(period);

  if (status === "upcoming") {
    return (
      <div className="p-4 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-200 text-sm">
        <strong className="font-semibold">Mesas próximas a abrir:</strong> La votación iniciará el{" "}
        {fmt(new Date(period.start_time))} y cerrará el {fmt(new Date(period.end_time))}.
      </div>
    );
  }

  if (status === "closed") {
    return (
      <div className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl text-[#D52B1E] dark:text-red-300 text-sm">
        <strong className="font-semibold">Periodo electoral concluido:</strong> El sufragio cerró el{" "}
        {fmt(new Date(period.end_time))}.
      </div>
    );
  }

  return (
    <div className="p-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-[#007934] dark:text-emerald-300 text-sm flex items-center gap-3">
      <span className="w-2.5 h-2.5 rounded-full bg-[#007934] dark:bg-emerald-400 animate-pulse shrink-0" />
      <span>
        <strong className="font-semibold">Recepción de votos habilitada:</strong> Abierta desde el{" "}
        {fmt(new Date(period.start_time))} hasta el {fmt(new Date(period.end_time))}.
      </span>
    </div>
  );
}
