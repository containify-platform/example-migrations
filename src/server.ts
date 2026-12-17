import pg from "pg";
import { esc, html, page, readBody, redirect, send, serve } from "./http.ts";

// The Web app: a guestbook, and a list of the migrations its database has had.
// It never changes the schema itself. Its pre-deploy command (src/migrate.ts)
// has done that before this version started.

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

const when = (d: Date) => d.toISOString().replace("T", " ").slice(0, 19) + " UTC";

serve(
	async (req, res, url) => {
		if (url.pathname === "/health") return send(res, 200, "ok");

		if (req.method === "POST" && url.pathname === "/notes") {
			const form = new URLSearchParams(await readBody(req));
			const body = form.get("body")?.trim().slice(0, 500);
			const author = form.get("author")?.trim().slice(0, 60) || "anonymous";
			if (body) await db.query("INSERT INTO notes (body, author) VALUES ($1, $2)", [body, author]);
			return redirect(res, "/");
		}

		if (url.pathname !== "/") return send(res, 404, "Not found");

		const [notes, migrations] = await Promise.all([
			db.query("SELECT body, author, created_at FROM notes ORDER BY id DESC LIMIT 20"),
			db.query("SELECT name, applied_at, deployment_id FROM schema_migrations ORDER BY name"),
		]);
		const commit = process.env.CONTAINIFY_GIT_COMMIT_SHA?.slice(0, 7);

		html(
			res,
			200,
			page(
				"Migrations example",
				`<h1>Migrations before every deploy</h1>
<p class="muted">This version${commit ? `, built from <code>${esc(commit)}</code>,` : ""} started after its pre-deploy command, <code>node src/migrate.ts</code>, brought the database up to date.</p>

<div class="card">
<form method="post" action="/notes">
<input type="text" name="author" placeholder="Your name" maxlength="60" size="14">
<input type="text" name="body" placeholder="Leave a note" maxlength="500" size="34" required>
<button>Sign</button>
</form>
<table style="margin-top:12px">
${notes.rows.map((n) => `<tr><td>${esc(n.body)}</td><td class="muted">${esc(n.author)}</td><td class="muted">${when(n.created_at)}</td></tr>`).join("") || '<tr><td class="muted">No notes yet.</td></tr>'}
</table>
</div>

<h2>Migrations applied</h2>
<div class="card"><table>
<tr><th>Migration</th><th>Applied</th><th>By deployment</th></tr>
${migrations.rows.map((m) => `<tr><td><code>${esc(m.name)}</code></td><td>${when(m.applied_at)}</td><td><code>${esc(m.deployment_id ?? "by hand")}</code></td></tr>`).join("")}
</table></div>

<h2>See a migration fail safely</h2>
<p>The repository's <code>broken-migration</code> branch adds <code>003_index_authors.sql</code>, with a typo in a column name. On the Web app's <b>Source</b> tab, switch the branch to <code>broken-migration</code> and deploy:</p>
<ol>
<li>The image builds, then the pre-deploy command runs and fails.</li>
<li>The deployment fails, with the migration's error as the reason.</li>
<li>This version keeps serving, on the schema it knows. Reload: nothing changed, and the failed migration was rolled back.</li>
</ol>
<p>Switch back to <code>main</code> to deploy again.</p>`,
			),
		);
	},
	{ port: 3000, onStop: () => db.end() },
);
