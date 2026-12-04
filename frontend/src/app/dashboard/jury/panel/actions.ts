"use server";

import { getDb } from "@/lib/db";
import { getUserInfo } from "@/lib/auth";

export type VoterRow = {
  ci: string;
  full_name: string;
  municipality: string | null;
  province: string | null;
  department: string | null;
  locality: string | null;
  precinct: string | null;
  country: string | null;
  has_voted: boolean;
  voted_at: string | null;
};

export type ElectionSummary = {
  registered: number;
  voted: number;
};

export async function requireJury() {
  const user = await getUserInfo();
  if (!user || (user.role !== "electoralJury" && user.role !== "admin")) {
    throw new Error("No autorizado");
  }
  return user;
}

export async function electionSummary(electionId: number): Promise<ElectionSummary> {
  const pool = getDb();
  const registeredRes = await pool.query("SELECT count(*)::int AS c FROM mock_citizens");
  const votedRes = await pool.query(
    "SELECT count(*)::int AS c FROM citizen_votes WHERE election_id = $1",
    [electionId]
  );
  return {
    registered: registeredRes.rows[0].c,
    voted: votedRes.rows[0].c,
  };
}

export async function searchVoters(
  electionId: number,
  query: string
): Promise<VoterRow[]> {
  await requireJury();
  const pool = getDb();
  const like = `%${query.trim()}%`;
  const res = await pool.query(
    `SELECT c.ci, c.full_name,
            m.name AS municipality,
            p.name AS province,
             d.name AS department,
             l.name AS locality,
             ep.name AS precinct,
            co.name AS country,
            coalesce(cv.has_voted, FALSE) AS has_voted,
            cv.voted_at
     FROM mock_citizens c
     LEFT JOIN municipalities m ON m.id = c.municipality_id
     LEFT JOIN electoral_precincts ep ON ep.id = c.precinct_id
     LEFT JOIN localities l ON l.id = ep.locality_id
     LEFT JOIN provinces p ON p.id = m.province_id
     LEFT JOIN departments d ON d.id = p.department_id
     LEFT JOIN countries co ON co.id = d.country_id
     LEFT JOIN citizen_votes cv ON cv.ci = c.ci AND cv.election_id = $1
     WHERE c.ci ILIKE $2 OR c.full_name ILIKE $2
     ORDER BY c.full_name ASC
     LIMIT 50`,
    [electionId, like]
  );

  return res.rows.map((r) => ({
    ci: r.ci,
    full_name: r.full_name,
    municipality: r.municipality,
    province: r.province,
    department: r.department,
    locality: r.locality,
    precinct: r.precinct,
    country: r.country,
    has_voted: r.has_voted,
    voted_at: r.voted_at instanceof Date ? r.voted_at.toISOString() : r.voted_at,
  }));
}
