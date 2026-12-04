import { getPeriodStatus } from "@/lib/election";
import type { ElectionPeriod } from "@/lib/election";

function fmt(d: Date) {
  return d.toLocaleString();
}

export default function PeriodBanner({ period }: { period: ElectionPeriod }) {
  if (!period.is_active) {
    return (
      <div className="mb-8 p-4 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded text-zinc-600 dark:text-zinc-400 text-sm">
        Esta elección está inactiva. No se aceptan votos en ella.
      </div>
    );
  }

  const status = getPeriodStatus(period);

  if (status === "upcoming") {
    return (
      <div className="mb-8 p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded text-blue-700 dark:text-blue-300 text-sm">
        La votación comenzará el {fmt(new Date(period.start_time))}. Estará abierta hasta el{" "}
        {fmt(new Date(period.end_time))}.
      </div>
    );
  }

  if (status === "closed") {
    return (
      <div className="mb-8 p-4 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-300 text-sm">
        La votación finalizó el {fmt(new Date(period.end_time))}. Ya no se aceptan votos.
      </div>
    );
  }

  return (
    <div className="mb-8 p-4 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded text-green-700 dark:text-green-300 text-sm">
      La votación está abierta. Inició el {fmt(new Date(period.start_time))} y terminará el{" "}
      {fmt(new Date(period.end_time))}.
    </div>
  );
}