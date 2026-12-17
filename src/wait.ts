import type pg from "pg";

/**
 * Waits until Postgres answers. When a template is first deployed, the apps
 * and the database start together, and the database's hostname doesn't
 * resolve until it's running.
 */
export async function waitForDatabase(db: pg.Pool, timeoutMs = 180_000) {
	const until = Date.now() + timeoutMs;
	for (let attempt = 1; ; attempt++) {
		try {
			await db.query("SELECT 1");
			return;
		} catch (err) {
			if (Date.now() > until) throw err;
			if (attempt % 5 === 1) console.log(`waiting for Postgres: ${(err as Error).message}`);
			await new Promise((r) => setTimeout(r, 2000));
		}
	}
}
