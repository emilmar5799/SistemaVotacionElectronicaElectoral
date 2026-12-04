import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getUserInfo } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function VotedUsers() {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") {
    redirect("/dashboard");
  }

  const pool = getDb();
  const res = await pool.query(
    `SELECT cv.ci, c.full_name, e.name AS election_name, e.id AS election_id, cv.voted_at
     FROM citizen_votes cv
     JOIN mock_citizens c ON c.ci = cv.ci
     JOIN elections e ON e.id = cv.election_id
     ORDER BY cv.voted_at DESC, cv.ci ASC`
  );

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-8">
      <h2 className="text-2xl font-medium mb-2">Usuarios Votados</h2>
      <p className="text-zinc-600 dark:text-zinc-400 text-sm mb-6">
        Participación registrada por elección. El voto en sí (por quién) queda
        cifrado on-chain y no se revela aquí.
      </p>

      {res.rows.length === 0 ? (
        <p className="text-zinc-500">Aún nadie ha emitido su voto.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="py-3 px-4 font-medium text-zinc-500">CI</th>
                <th className="py-3 px-4 font-medium text-zinc-500">Nombre</th>
                <th className="py-3 px-4 font-medium text-zinc-500">Elección</th>
                <th className="py-3 px-4 font-medium text-zinc-500">Votó el</th>
              </tr>
            </thead>
            <tbody>
              {res.rows.map((row) => (
                <tr
                  key={`${row.ci}-${row.election_id}`}
                  className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                >
                  <td className="py-3 px-4">{row.ci}</td>
                  <td className="py-3 px-4 font-medium">{row.full_name}</td>
                  <td className="py-3 px-4 text-zinc-500">
                    {row.election_name || `Elección #${row.election_id}`}
                  </td>
                  <td className="py-3 px-4 text-zinc-500">
                    {new Date(row.voted_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}