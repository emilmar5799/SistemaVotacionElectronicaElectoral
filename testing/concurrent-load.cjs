const fs = require("fs");
const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");
const { Pool } = require("pg");

const ROOT = path.resolve(__dirname, "..");
const ENV_PATH = path.join(ROOT, "backend", ".env");
const PROTO_PATH = path.join(ROOT, "proto", "election.proto");
const ADDR = process.env.GRPC_ADDR || "localhost:9090";
const PASSWORD = "password123";
const STAGGER_MS = Number(process.env.STAGGER_MS || 1500);
const DEADLINE_MS = Number(process.env.DEADLINE_MS || 90000);
const CREATED_BY = "12909506";

const DEMOS = [
  { name: "Escrutinio Demo A", plan: ["1", "2", "3", "1"] },
  { name: "Escrutinio Demo B", plan: ["2", "3", "1", "2"] },
];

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

const ENV = readEnv(ENV_PATH);

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});
const electionProto = grpc.loadPackageDefinition(packageDefinition).election;
const client = new electionProto.VotingService(ADDR, grpc.credentials.createInsecure());

function call(method, payload, { metadata, deadlineMs } = {}) {
  return new Promise((resolve, reject) => {
    const options = deadlineMs ? { deadline: new Date(Date.now() + deadlineMs) } : {};
    const cb = (err, res) => (err ? reject(err) : resolve(res));
    if (metadata) client[method](payload, metadata, options, cb);
    else client[method](payload, options, cb);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ensureElection(pool, demo) {
  let row = (
    await pool.query(`SELECT id FROM elections WHERE name = $1 ORDER BY id LIMIT 1`, [demo.name])
  ).rows[0];

  if (!row) {
    row = (
      await pool.query(
        `INSERT INTO elections (name, start_time, end_time, is_active, created_by)
         VALUES ($1, (now() AT TIME ZONE 'UTC') - interval '10 minutes',
                    (now() AT TIME ZONE 'UTC') + interval '2 days', TRUE, $2)
         RETURNING id`,
        [demo.name, CREATED_BY],
      )
    ).rows[0];
  } else {
    await pool.query(
      `UPDATE elections
          SET is_active = TRUE,
              start_time = (now() AT TIME ZONE 'UTC') - interval '10 minutes',
              end_time = (now() AT TIME ZONE 'UTC') + interval '2 days'
        WHERE id = $1`,
      [row.id],
    );
  }

  const candidates = [
    ["1", "Partido Alfa"],
    ["2", "Partido Beta"],
    ["3", ""],
  ];
  for (const [candidateId, party] of candidates) {
    await pool.query(
      `INSERT INTO election_candidates (election_id, candidate_id, party)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [row.id, candidateId, party],
    );
  }

  return row.id;
}

async function castVote(task, token) {
  const metadata = new grpc.Metadata();
  metadata.set("authorization", `Bearer ${token}`);
  const started = Date.now();
  try {
    const res = await call(
      "CastVote",
      { election_id: task.electionId, candidate_id: task.candidate },
      { metadata, deadlineMs: DEADLINE_MS },
    );
    return {
      ...task,
      ok: Boolean(res.success),
      message: res.message,
      txHash: res.transaction_hash,
      ms: Date.now() - started,
    };
  } catch (err) {
    return { ...task, ok: false, message: err.message, txHash: "", ms: Date.now() - started };
  }
}

(async () => {
  const pool = new Pool({ connectionString: ENV.DATABASE_URL });

  const elections = [];
  for (const demo of DEMOS) {
    const id = await ensureElection(pool, demo);
    elections.push({ ...demo, id });
  }

  const citizens = (
    await pool.query(`SELECT ci, full_name FROM mock_citizens ORDER BY ci`)
  ).rows;
  if (citizens.length === 0) throw new Error("No hay mock_citizens para votar");

  const tokens = {};
  for (const c of citizens) {
    const res = await call("Authenticate", { ci: c.ci, password: PASSWORD });
    if (!res.success) throw new Error(`Autenticación falló para ${c.ci}: ${res.message}`);
    tokens[c.ci] = res.token;
  }

  const tasks = [];
  const votedBefore = {};
  for (const election of elections) {
    const rows = (
      await pool.query(`SELECT ci FROM citizen_votes WHERE election_id = $1`, [election.id])
    ).rows;
    votedBefore[election.id] = rows.length;
    const already = new Set(rows.map((r) => r.ci));
    citizens.forEach((c, i) => {
      if (already.has(c.ci)) return;
      tasks.push({
        electionId: election.id,
        electionName: election.name,
        citizen: c.ci,
        citizenName: c.full_name,
        candidate: election.plan[i % election.plan.length],
      });
    });
  }

  console.log(
    `Disparando ${tasks.length} votos concurrentes (stagger ${STAGGER_MS} ms) en ${elections.length} elecciones...`,
  );

  const burstStart = Date.now();
  let results = await Promise.all(
    tasks.map(async (task, i) => {
      await sleep(i * STAGGER_MS);
      return castVote(task, tokens[task.citizen]);
    }),
  );
  const burstMs = Date.now() - burstStart;

  const failed = results.filter((r) => !r.ok);
  const retried = [];
  for (const task of failed) {
    console.log(`Reintentando ${task.citizen} en ${task.electionName}: ${task.message}`);
    const retry = await castVote(task, tokens[task.citizen]);
    retried.push({ citizen: task.citizen, electionName: task.electionName, ...retry });
  }

  const verification = [];
  for (const election of elections) {
    const res = await call("GetResults", { election_id: election.id });
    const entry = res.elections[0];
    const rows = entry ? entry.results : [];
    const onChainTotal = rows.reduce((acc, r) => acc + Number(r.vote_count), 0);

    const db = (
      await pool.query(
        `SELECT count(*)::int AS c, count(DISTINCT ci)::int AS d
           FROM citizen_votes WHERE election_id = $1`,
        [election.id],
      )
    ).rows[0];

    const expectedDistribution = {};
    for (const cand of election.plan) {
      expectedDistribution[cand] = (expectedDistribution[cand] || 0) + 1;
    }
    const actualDistribution = {};
    for (const r of rows) actualDistribution[r.candidate_id] = Number(r.vote_count);

    const expectedTotal = citizens.length;
    const distributionMatches =
      votedBefore[election.id] === 0 &&
      Object.keys(expectedDistribution).every(
        (k) => (actualDistribution[k] || 0) === expectedDistribution[k],
      );

    verification.push({
      election: election.name,
      electionId: election.id,
      url: `http://localhost:3000/results/${election.id}`,
      votedBefore: votedBefore[election.id],
      expectedTotal,
      onChainTotal,
      dbVotes: db.c,
      dbDistinct: db.d,
      candidates: rows.map((r) => ({
        id: r.candidate_id,
        name: r.candidate_name,
        party: r.party,
        votes: Number(r.vote_count),
      })),
      expectedDistribution,
      distributionMatchesPlan: votedBefore[election.id] === 0 ? distributionMatches : null,
      consistent:
        onChainTotal === db.c && db.c === db.d && onChainTotal === expectedTotal,
    });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    grpc: ADDR,
    staggerMs: STAGGER_MS,
    burstMs,
    elections: elections.map((e) => ({ name: e.name, id: e.id, url: `http://localhost:3000/results/${e.id}` })),
    citizens: citizens.map((c) => c.ci),
    attempts: results.map((r) => ({
      election: r.electionName,
      electionId: r.electionId,
      citizen: r.citizen,
      candidate: r.candidate,
      ok: r.ok,
      message: r.message,
      txHash: r.txHash,
      ms: r.ms,
    })),
    retries: retried,
    verification,
  };
  fs.writeFileSync(path.join(__dirname, "last-run.json"), JSON.stringify(report, null, 2));

  console.log("\n=== RESULTADO DE LA CARGA ===");
  console.log(`Tiempo total del burst: ${(burstMs / 1000).toFixed(1)} s`);
  for (const a of report.attempts) {
    console.log(
      `${a.ok ? "OK  " : "FAIL"}  elect=${a.electionId} ci=${a.citizen} cand=${a.candidate} ${(a.ms / 1000).toFixed(1)}s ${a.txHash}`,
    );
  }
  if (retried.length) console.log(`Reintentos: ${retried.filter((r) => r.ok).length}/${retried.length} OK`);

  console.log("\n=== VERIFICACIÓN DE CONSISTENCIA ===");
  for (const v of verification) {
    console.log(
      `\n${v.election} (id ${v.electionId})  ${v.url}\n` +
        `  Votos on-chain (suma) : ${v.onChainTotal}\n` +
        `  Participación en BD    : ${v.dbVotes} (distintos: ${v.dbDistinct})\n` +
        `  Esperado               : ${v.expectedTotal}\n` +
        `  Distribución           : ${JSON.stringify(v.candidates.map((c) => `${c.name}=${c.votes}`))}\n` +
        `  CONSISTENTE            : ${v.consistent ? "SÍ" : "NO"}`,
    );
  }

  await pool.end();
  client.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
