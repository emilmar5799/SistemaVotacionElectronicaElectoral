import { getDb } from "@/lib/db";

export type ElectionPeriod = {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
};

export type PeriodStatus = "upcoming" | "open" | "closed";

export async function getElections(): Promise<ElectionPeriod[]> {
  const pool = getDb();
  const res = await pool.query(
    `SELECT id, name, start_time, end_time, is_active
     FROM elections
     ORDER BY start_time DESC, id DESC`
  );
  return res.rows.map((row) => ({
    id: row.id,
    name: row.name,
    start_time:
      row.start_time instanceof Date ? row.start_time.toISOString() : String(row.start_time),
    end_time:
      row.end_time instanceof Date ? row.end_time.toISOString() : String(row.end_time),
    is_active: row.is_active,
  }));
}

export function getPeriodStatus(p: ElectionPeriod): PeriodStatus {
  const start = new Date(p.start_time);
  const end = new Date(p.end_time);
  const now = new Date();

  if (now < start) return "upcoming";
  if (now > end) return "closed";
  return "open";
}