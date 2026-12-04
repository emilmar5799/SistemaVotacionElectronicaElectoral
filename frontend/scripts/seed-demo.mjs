import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const root = resolve(process.cwd(), "..");
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const accounts = {
  "9000001": { role: "admin", password: "DemoAdmin2026!" },
  "9000002": { role: "electoralJury", password: "DemoJurado2026!" },
  "9000003": { role: "voter", password: "DemoVotanteA2026!" },
  "9000004": { role: "voter", password: "DemoVotanteB2026!" },
};
const fixture = JSON.parse(await readFile(resolve(root, "supabase/seed/demo-padron.json"), "utf8"));
const client = await db.connect();
try {
  await client.query("BEGIN");
  for (const migration of ["009_electoral_locations.sql", "010_vote_geography.sql", "011_candidate_padron_and_photo.sql"]) {
    await client.query(await readFile(resolve(root, "supabase/migrations", migration), "utf8"));
  }
  const roleRows = await client.query("SELECT id, name FROM role");
  const roles = new Map(roleRows.rows.map(row => [row.name, row.id]));
  for (const name of ["admin", "electoralJury", "voter"]) {
    if (!roles.has(name)) throw new Error(`Rol faltante: ${name}`);
  }
  for (const row of fixture) {
    const municipality = await client.query(
      `SELECT m.id FROM municipalities m JOIN provinces p ON p.id = m.province_id
       JOIN departments d ON d.id = p.department_id WHERE m.name = $1 AND d.name = $2`,
      [row.municipio, row.departamento]);
    if (municipality.rows.length !== 1) throw new Error(`Municipio inexistente o ambiguo: ${row.municipio}, ${row.departamento}`);
    const mid = municipality.rows[0].id;
    const locality = await client.query(
      `INSERT INTO localities (municipality_id, name) VALUES ($1, $2)
       ON CONFLICT (municipality_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [mid, row.localidad]);
    const precinct = await client.query(
      `INSERT INTO electoral_precincts (locality_id, name) VALUES ($1, $2)
       ON CONFLICT (locality_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [locality.rows[0].id, row.recinto]);
    const account = accounts[row.ci];
    if (account) {
      await client.query(
        `INSERT INTO mock_citizens (ci, full_name, municipality_id, precinct_id, password_hash, role_id)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (ci) DO UPDATE SET full_name = EXCLUDED.full_name,
         municipality_id = EXCLUDED.municipality_id, precinct_id = EXCLUDED.precinct_id,
         password_hash = EXCLUDED.password_hash, role_id = EXCLUDED.role_id`,
        [row.ci, row.nombre, mid, precinct.rows[0].id, account.password, roles.get(account.role)]);
    } else {
      await client.query(
        `INSERT INTO mock_citizens (ci, full_name, municipality_id, precinct_id, password_hash, role_id)
         VALUES ($1,$2,$3,$4,$5, $6)
         ON CONFLICT (ci) DO UPDATE SET municipality_id = EXCLUDED.municipality_id,
         precinct_id = EXCLUDED.precinct_id`,
        [row.ci, row.nombre, mid, precinct.rows[0].id, "DemoVotante2026!", roles.get("voter")]);
    }
  }

  // Completa la ubicación de quienes ya estaban en el padrón, sin alterar
  // contraseñas, roles, votos existentes ni recintos previamente asignados.
  const municipalities = await client.query(
    `SELECT DISTINCT m.id, m.name FROM mock_citizens c JOIN municipalities m ON m.id = c.municipality_id
     WHERE c.precinct_id IS NULL`);
  for (const municipality of municipalities.rows) {
    const locality = await client.query(
      `INSERT INTO localities (municipality_id, name) VALUES ($1, 'Centro (demostración)')
       ON CONFLICT (municipality_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`, [municipality.id]);
    const precinct = await client.query(
      `INSERT INTO electoral_precincts (locality_id, name) VALUES ($1, $2)
       ON CONFLICT (locality_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [locality.rows[0].id, `Recinto demostración ${municipality.name}`]);
    await client.query(`UPDATE mock_citizens SET precinct_id = $1 WHERE municipality_id = $2 AND precinct_id IS NULL`,
      [precinct.rows[0].id, municipality.id]);
  }
  // Ciudadanos sin municipio: asignación demo explícita a La Paz.
  const fallback = await client.query(
    `SELECT m.id AS municipality_id, ep.id AS precinct_id FROM municipalities m
     JOIN provinces p ON p.id = m.province_id JOIN departments d ON d.id = p.department_id
     JOIN localities l ON l.municipality_id = m.id
     JOIN electoral_precincts ep ON ep.locality_id = l.id
     WHERE m.name = 'La Paz' AND d.name = 'La Paz'
     AND l.name = 'Centro (demostración)' AND ep.name = 'Recinto demostración La Paz'`);
  await client.query(`UPDATE mock_citizens SET municipality_id = $1, precinct_id = $2
    WHERE municipality_id IS NULL AND precinct_id IS NULL`,
    [fallback.rows[0].municipality_id, fallback.rows[0].precinct_id]);
  await client.query("COMMIT");
  console.log(`Padrón demo aplicado (${fixture.length} registros; usuarios existentes conservados). No se crearon votos en Polygon.`);
} catch (error) {
  await client.query("ROLLBACK");
  console.error(error);
  process.exitCode = 1;
} finally {
  client.release();
  await db.end();
}
