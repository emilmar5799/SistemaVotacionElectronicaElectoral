export type CandidateVote = {
  candidate_id: string;
  candidate_name: string;
  party: string;
  vote_count: number;
};

export type TimelinePoint = { t: number; cumulative: number };
export type HeatCell = { date: string; hour: number; n: number };

const COLORS = ["#18181b", "#52525b", "#71717a", "#27272a", "#a1a1aa", "#3f3f46", "#d4d4d8"];

export function VoteBars({ results, total }: { results: CandidateVote[]; total: number }) {
  const max = Math.max(1, ...results.map((r) => Number(r.vote_count)));

  return (
    <div>
      <div className="flex items-end gap-3 h-56">
        {results.map((r) => {
          const h = total === 0 ? 0 : Math.max(2, Math.round((Number(r.vote_count) / max) * 100));
          return (
            <div
              key={r.candidate_id}
              className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
            >
              <span className="text-xs font-mono text-zinc-500">
                {Number(r.vote_count).toLocaleString()}
              </span>
              <div
                className="w-full max-w-[64px] rounded-t bg-brand dark:bg-zinc-100 transition-all duration-700"
                style={{ height: `${h}%` }}
              />
              <span className="text-[11px] leading-tight text-center break-words">
                {r.candidate_name}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-zinc-400 mt-4 text-center">Votos por candidato</p>
    </div>
  );
}

export function DonutChart({ results, total }: { results: CandidateVote[]; total: number }) {
  const R = 62;
  const CIRC = 2 * Math.PI * R;

  const fractions = results.map((r) => (total === 0 ? 0 : Number(r.vote_count) / total));
  const slices = results.map((r, i) => ({
    name: r.candidate_name,
    count: Number(r.vote_count),
    frac: fractions[i],
    offset: fractions.slice(0, i).reduce((a, f) => a + f, 0),
    dash: fractions[i] * CIRC,
    color: COLORS[i % COLORS.length],
  }));

  return (
    <div className="flex flex-col sm:flex-row items-center gap-8">
      <div className="relative shrink-0">
        <svg viewBox="0 0 160 160" className="w-40 h-40 -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={R}
            fill="none"
            stroke="#e4e4e7"
            className="dark:stroke-zinc-800"
            strokeWidth="22"
          />
          {slices.map(
            (s) =>
              s.frac > 0 && (
                <circle
                  key={s.name}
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
          <span className="text-2xl font-semibold">{total.toLocaleString()}</span>
          <span className="text-[11px] text-zinc-400">votos totales</span>
        </div>
      </div>
      <ul className="space-y-2 text-sm w-full">
        {slices.map((s) => (
          <li key={s.name} className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
            <span className="font-medium">{s.name}</span>
            <span className="text-zinc-500 ml-auto">{s.count.toLocaleString()}</span>
            <span className="text-zinc-400 text-xs w-10 text-right">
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
        Aún no hay suficientes datos para mostrar la evolución de participación.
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

  const ticks = cMax <= 5 ? Array.from({ length: cMax + 1 }, (_, i) => i) : [0, Math.round(cMax / 2), cMax];

  const fmtT = (t: number) =>
    new Date(t).toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[560px]">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#18181b" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#18181b" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={padL}
              x2={W - padR}
              y1={y(t)}
              y2={y(t)}
              stroke="#e4e4e7"
              className="dark:stroke-zinc-800"
            />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="10" className="fill-zinc-400">
              {t}
            </text>
          </g>
        ))}
        <polygon points={area} fill="url(#areaFill)" />
        <polyline points={line} fill="none" stroke="#18181b" strokeWidth="2" className="dark:stroke-zinc-100" />
        <text x={x(points[0].t)} y={H - 12} fontSize="10" className="fill-zinc-400">
          {fmtT(points[0].t)}
        </text>
        <text x={x(points[points.length - 1].t)} y={H - 12} fontSize="10" textAnchor="end" className="fill-zinc-400">
          {fmtT(points[points.length - 1].t)}
        </text>
      </svg>
      <p className="text-xs text-zinc-400 mt-2">Votos acumulados en el tiempo</p>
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
  const alpha = (n: number) => 0.12 + 0.88 * (n / max);

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex flex-col gap-2">
        <div className="flex gap-1">
          <div className="w-14 shrink-0" />
          {days.map((d) => (
            <div key={d} className="w-5 text-[9px] text-zinc-400 text-center shrink-0">
              {new Date(d).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" })}
            </div>
          ))}
        </div>
        <div className="flex gap-1">
          <div className="w-14 shrink-0 flex flex-col gap-1 items-end">
            {hours.map((h) => (
              <div key={h} className="h-5 text-[9px] text-zinc-400 leading-none flex items-center">
                {h}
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
                    className="w-5 h-5 rounded-sm"
                    style={
                      filled ? { backgroundColor: `rgba(113,113,122,${alpha(n)})` } : undefined
                    }
                    title={`${d} ${String(h).padStart(2, "0")}:00 — ${n} votos`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-zinc-400 mt-3">
        Votos por hora y día · participación
      </p>
    </div>
  );
}