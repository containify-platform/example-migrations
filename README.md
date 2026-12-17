# Example: migrations before deploy

[![Deploy on Containify](https://containify.cloud/deploy-button.svg)](https://containify.cloud/templates/example-migrations)

A guestbook on Postgres whose SQL migrations run as a [pre-deploy command](https://containify.cloud/docs/apps/services#pre-deploy-command): once per deploy, before any replica is replaced. A migration that fails stops the deploy, and the version already running keeps serving. A [Containify](https://containify.cloud) example.

- **`src/migrate.ts`**: applies `migrations/*.sql` that haven't run yet, in name order, each in a transaction, under an advisory lock, and records them in `schema_migrations`. It exits `1` if one fails, after rolling it back.
- **`src/server.ts`**: the guestbook, and the list of migrations applied, with the deployment that applied each.
- **`migrations/`**: `001_create_notes.sql` and `002_add_author.sql`.

The template sets the app's pre-deploy command to `node src/migrate.ts`.

## See a migration fail

The [`broken-migration`](https://github.com/containify-platform/example-migrations/tree/broken-migration) branch adds `003_index_authors.sql`, with a typo in a column name. On the app's **Source** tab, switch the branch to `broken-migration` and apply:

1. The image builds, then the pre-deploy command runs and fails:

   ```text
   migration 003_index_authors.sql failed, rolled back: column "auther" does not exist
   nothing was deployed: the running version keeps serving
   ```

2. The deployment fails with those lines as its reason.
3. The running version keeps serving, unchanged. Switch back to `main` to deploy again.

## Run locally

You need Node.js 24 and Postgres.

```bash
npm install
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres
npm run migrate
npm start
```

## Use it in your app

`src/migrate.ts` has no dependencies besides `pg`. Copy it with your `migrations/` folder, and set your app's pre-deploy command to run it. Most frameworks' own migration commands work the same way: `npx prisma migrate deploy`, `npx drizzle-kit migrate`, `python manage.py migrate`, `bin/rails db:migrate`.

## Deploy on Containify

[![Deploy on Containify](https://containify.cloud/deploy-button.svg)](https://containify.cloud/templates/example-migrations)

Deploy the **Example: migrations before deploy** template from the [catalogue](https://containify.cloud/templates/example-migrations), or with `containify templates deploy example-migrations`. To make it your own, fork this repository and point the apps' source at your fork.

## License

MIT

---

Made by [Containify](https://containify.cloud): deploy apps, databases and workers from a Git repo or an image, with per-second billing. [Docs](https://containify.cloud/docs) · [Templates](https://containify.cloud/templates)
