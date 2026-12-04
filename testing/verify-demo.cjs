const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const root = path.resolve(__dirname, "..");
const env = {};
for (const raw of fs.readFileSync(path.join(root, "backend", ".env"), "utf8").split(/\r?\n/)) {
  const m = raw.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1);
  }
  env[m[1]] = v;
}

const ids = process.argv.slice(2).map(Number).filter((n) => n > 0);

(async () => {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const elections = ids.length ? ids : (await pool.query(
    `SELECT id FROM elections WHERE name LIKE 'Escrutinio Demo %' ORDER BY id`,
  )).rows.map((r) => r.id);

  for (const id of elections) {
    const e = (await pool.query(`SELECT id, name, is_active FROM elections WHERE id = $1`, [id])).rows[0];
    const votes = (await pool.query(
      `SELECT count(*)::int AS c, count(DISTINCT ci)::int AS d FROM citizen_votes WHERE election_id = $1`,
      [id],
    )).rows[0];
    const txs = (await pool.query(
      `SELECT vote_id, transaction_hash FROM vote_transactions WHERE election_id = $1 ORDER BY vote_id`,
      [id],
    )).rows;
    console.log(JSON.stringify({ election: e, dbVotes: votes, indexedTx: txs.length, txs }, null, 2));
  }

  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
