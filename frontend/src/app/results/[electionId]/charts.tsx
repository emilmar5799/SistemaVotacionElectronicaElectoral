export type CandidateVote = {
  candidate_id: string;
  candidate_name: string;
  party: string;
  vote_count: number;
};

export type TimelinePoint = { t: number; cumulative: number };
export type HeatCell = { date: string; hour: number; n: number };

const COLORS = [
  "#163e7a", // Azul institucional
  "#D52B1E", // Rojo patrio
  "#007934", // Verde esmeralda
  "#d97706", // Ámbar dorado
  "#7c3aed", // Violeta
  "#0891b2", // Cian
  "#be185d", // Magenta
];

export function VoteBars({ results, total }: { results: CandidateVote[]; total: number }) {
  const max = Math.max(1, ...results.map((r) => Number(r.vote_count)));

  return (
    <div>
      <div className="flex items-end gap-4 h-60 px-2 pt-4">
        {results.map((r, i) => {
          const h = total === 0 ? 0 : Math.max(4, Math.round((Number(r.vote_count) / max) * 100));
          const color = COLORS[i % COLORS.length];
          return (
            <div
              key={r.candidate_id}
              className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
            >
              <span className="text-xs font-bold font-mono text-zinc-700 dark:text-zinc-200">
                {Number(r.vote_count).toLocaleString()}
              </span>
              <div
                className="w-full max-w-[68px] rounded-t-lg shadow-xs transition-all duration-700"
                style={{ height: `${h}%`, backgroundColor: color }}
              />
              <span className="text-xs font-semibold leading-tight text-center break-words text-zinc-700 dark:text-zinc-300">
                {r.candidate_name}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-zinc-400 mt-4 text-center">
        Total consolidado por candidatura
      </p>
    </div>
  );
}

export function DonutChart({ results, total }: { results: CandidateVote[]; total: number }) {
  const R = 62;
  const CIRC = 2 * Math.PI * R;

  const fractions = results.map((r) => (total === 0 ? 0 : Number(r.vote_count) / total));
  const slices = results.map((r, i) => ({
    id: r.candidate_id,
    name: r.candidate_name,
    party: r.party,
    count: Number(r.vote_count),
    frac: fractions[i],
    offset: fractions.slice(0, i).reduce((a, f) => a + f, 0),
    dash: fractions[i] * CIRC,
    color: COLORS[i % COLORS.length],
  }));

  return (
    <div className="flex flex-col sm:flex-row items-center gap-8">
      <div className="relative shrink-0">
        <svg viewBox="0 0 160 160" className="w-44 h-44 -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={R}
            fill="none"
            stroke="#e2e8f0"
            className="dark:stroke-zinc-800"
            strokeWidth="22"
          />
          {slices.map(
            (s) =>
              s.frac > 0 && (
                <circle
                  key={s.id}
                  cx="80"
                  cy="80"
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="22"
                  strokeDasharray={`${s.dash} ${CIRC - s.dash}`}
                  strokeDashoffset={-s.offset * CIRC}
                />
              )
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold font-mono text-zinc-900 dark:text-white">
            {total.toLocaleString()}
          </span>
          <span className="text-[11px] font-medium text-zinc-500">sufragios</span>
        </div>
      </div>
      <ul className="space-y-2.5 text-sm w-full">
        {slices.map((s) => (
          <li
            key={s.id}
            className="flex items-center gap-3 p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/50"
          >
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: s.color }}
            />
            <div className="min-w-0">
              <span className="font-semibold text-zinc-900 dark:text-white truncate block">
                {s.name}
              </span>
              {s.party && <span className="text-[11px] text-zinc-500 block">{s.party}</span>}
            </div>
            <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300 ml-auto">
              {s.count.toLocaleString()}
            </span>
            <span className="font-mono text-xs font-bold text-zinc-500 w-11 text-right">
              {total === 0 ? "0%" : `${Math.round(s.frac * 100)}%`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ParticipationTimeline({ points }: { points: TimelinePoint[] }) {
  if (points.length < 2) {
    return (
      <p className="text-sm text-zinc-500 py-10 text-center">
        Se requieren al menos dos intervalos horarios con votos para graficar la curva de evolución.
      </p>
    );
  }

  const W = 800;
  const H = 240;
  const padL = 48;
  const padR = 16;
  const padT = 20;
  const padB = 40;

  const tMin = points[0].t;
  const tMax = points[points.length - 1].t;
  const cMax = Math.max(1, ...points.map((p) => p.cumulative));

  const x = (t: number) => padL + ((t - tMin) / (tMax - tMin || 1)) * (W - padL - padR);
  const y = (c: number) => padT + (1 - c / cMax) * (H - padT - padB);

  const line = points
    .map((p) => `${x(p.t).toFixed(1)},${y(p.cumulative).toFixed(1)}`)
    .join(" ");
  const area = `${x(points[0].t)},${H - padB} ${line} ${x(points[points.length - 1].t)},${H - padB}`;

  const ticks =
    cMax <= 5 ? Array.from({ length: cMax + 1 }, (_, i) => i) : [0, Math.round(cMax / 2), cMax];

  const fmtT = (t: number) =>
    new Date(t).toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[480px]">
        <defs>
          <linearGradient id="areaFillVotes" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#007934" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#007934" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={padL}
              x2={W - padR}
              y1={y(t)}
              y2={y(t)}
              stroke="#c2cfe2"
              className="dark:stroke-zinc-800"
            />
            <text
              x={padL - 8}
              y={y(t) + 4}
              textAnchor="end"
              fontSize="11"
              className="fill-zinc-500 font-mono"
            >
              {t}
            </text>
          </g>
        ))}
        <polygon points={area} fill="url(#areaFillVotes)" />
        <polyline
          points={line}
          fill="none"
          stroke="#007934"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x={x(points[0].t)} y={H - 12} fontSize="11" className="fill-zinc-500 font-mono">
          {fmtT(points[0].t)}
        </text>
        <text
          x={x(points[points.length - 1].t)}
          y={H - 12}
          fontSize="11"
          textAnchor="end"
          className="fill-zinc-500 font-mono"
        >
          {fmtT(points[points.length - 1].t)}
        </text>
      </svg>
    </div>
  );
}

export function ParticipationHeatmap({ cells }: { cells: HeatCell[] }) {
  const byDay = new Map<string, Map<number, number>>();
  for (const c of cells) {
    if (!byDay.has(c.date)) byDay.set(c.date, new Map());
    byDay.get(c.date)!.set(c.hour, c.n);
  }
  const days = Array.from(byDay.keys()).sort();
  const max = Math.max(1, ...cells.map((c) => c.n));
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const alpha = (n: number) => 0.2 + 0.8 * (n / max);

  if (days.length === 0) {
    return (
      <p className="text-sm text-zinc-500 py-10 text-center">
        Sin actividad horaria registrada hasta el momento.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex flex-col gap-2">
        <div className="flex gap-1">
          <div className="w-12 shrink-0" />
          {days.map((d) => (
            <div key={d} className="w-6 text-[10px] font-mono text-zinc-500 text-center shrink-0">
              {new Date(d).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" })}
            </div>
          ))}
        </div>
        <div className="flex gap-1">
          <div className="w-12 shrink-0 flex flex-col gap-1 items-end pr-1">
            {hours.map((h) => (
              <div
                key={h}
                className="h-5 text-[10px] font-mono text-zinc-400 leading-none flex items-center"
              >
                {String(h).padStart(2, "0")}h
              </div>
            ))}
          </div>
          {days.map((d) => (
            <div key={d} className="flex flex-col gap-1">
              {hours.map((h) => {
                const n = byDay.get(d)?.get(h) ?? 0;
                const filled = n > 0;
                return (
                  <div
                    key={h}
                    className={`w-6 h-5 rounded ${
                      filled ? "" : "bg-zinc-100 dark:bg-zinc-800/60"
                    }`}
                    style={
                      filled ? { backgroundColor: `rgba(22, 62, 122, ${alpha(n)})` } : undefined
                    }
                    title={`${d} ${String(h).padStart(2, "0")}:00 — ${n} votos`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
