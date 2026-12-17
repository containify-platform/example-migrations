import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { waitForDatabase } from "./wait.ts";

// Applies migrations/*.sql that haven't run yet, in name order. It's the app's
// pre-deploy command, so each deploy runs it once, in a container of the new
// version, before any replica is replaced:
//
// - It exits 0 when everything is applied, and the rollout goes ahead.
// - If a migration fails, it's rolled back, this exits 1, and the deploy
//   fails with these logs as the reason. The version already running keeps
//   serving, on the schema it knows.
//
// Run it yourself with `npm run migrate`.

const dir = join(import.meta.dirname, "../migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

// One connection: the advisory lock below belongs to it.
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
await waitForDatabase(pool);
const client = await pool.connect();

// Two deploys at once shouldn't both migrate: hold a lock while this runs.
await client.query("SELECT pg_advisory_lock(727274)");
await client.query(`
	CREATE TABLE IF NOT EXISTS schema_migrations (
		name text PRIMARY KEY,
		applied_at timestamptz NOT NULL DEFAULT now(),
		deployment_id text
	)`);
const applied = new Set((await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
const pending = files.filter((f) => !applied.has(f));

if (!pending.length) console.log(`schema is up to date (${files.length} migrations)`);

for (const file of pending) {
	const sql = readFileSync(join(dir, file), "utf8");
	const started = performance.now();
	try {
		await client.query("BEGIN");
		await client.query(sql);
		await client.query("INSERT INTO schema_migrations (name, deployment_id) VALUES ($1, $2)", [
			file,
			process.env.CONTAINIFY_DEPLOYMENT_ID ?? null,
		]);
		await client.query("COMMIT");
		console.log(`applied ${file} in ${Math.round(performance.now() - started)} ms`);
	} catch (err) {
		await client.query("ROLLBACK");
		const e = err as pg.DatabaseError;
		console.error(`migration ${file} failed, rolled back: ${e.message}`);
		if (e.position) {
			const line = sql.slice(0, Number(e.position)).split("\n").length;
			console.error(`  at line ${line}: ${sql.split("\n")[line - 1]?.trim()}`);
		}
		console.error("nothing was deployed: the running version keeps serving");
		process.exit(1);
	}
}

client.release();
await pool.end();
