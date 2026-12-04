const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const root = path.resolve(__dirname, "..");
const envPath = path.join(root, "backend", ".env");

function readEnv(file) {
  const out = {};
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    out[k] = v;
  }
  return out;
}

(async () => {
  const env = readEnv(envPath);
  const pool = new Pool({ connectionString: env.DATABASE_URL });

  const q = async (sql, params) => (await pool.query(sql, params)).rows;

  const cols = async (table) =>
    q(
      `SELECT column_name, data_type, is_nullable
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1
        ORDER BY ordinal_position`,
      [table],
    );

  const result = {
    citizens: await q(
      `SELECT c.ci, c.full_name, c.role_id, r.name AS role_name,
              length(c.password_hash) AS pwd_len,
              (c.password_hash = 'password123') AS pwd_is_password123
         FROM mock_citizens c
         JOIN role r ON r.id = c.role_id
        ORDER BY c.ci`,
    ),
    elections: await q(
      `SELECT id, name, is_active, start_time, end_time, created_by
         FROM elections ORDER BY id`,
    ),
    candidates: await q(`SELECT id, name FROM candidates ORDER BY id`),
    election_candidates: await q(
      `SELECT election_id, candidate_id, party
         FROM election_candidates ORDER BY election_id, candidate_id`,
    ),
    vote_counts: await q(
      `SELECT election_id, count(*)::int AS votes
         FROM citizen_votes GROUP BY election_id ORDER BY election_id`,
    ),
    schema: {
      elections: await cols("elections"),
      mock_citizens: await cols("mock_citizens"),
      election_candidates: await cols("election_candidates"),
      candidates: await cols("candidates"),
    },
  };

  console.log(JSON.stringify(result, null, 2));
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
