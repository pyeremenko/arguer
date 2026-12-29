# Arguer

A website where two honest AI personas discuss a topic, and you steer them. The goal is to get closer to the truth, not to win.

Next.js 16, React 19, TypeScript, Neon PostgreSQL with Drizzle, Auth.js with Google, OpenRouter, Firebase App Hosting. All server code runs inside Next.js.

## Start on your computer

You need Node.js 22 or 24.

```sh
npm install
cp .env.example .env.local   # then fill it in
npm run db:migrate
npm run setup:check
npm run dev                  # http://localhost:3000
```

The tests need no keys and no accounts.

## Commands

| Command | What it does |
|---|---|
| `npm run check` | Lint, unit tests, build with type check, then browser tests. Run it before each commit |
| `npm test` | Unit tests and database tests |
| `npm run test:e2e` | Browser tests on the last build. The first time, run `npx playwright install chromium` |
| `npm run db:generate -- --name <name>` | Makes a migration after a change in `src/db/schema.ts` |
| `npm run db:migrate` | Applies migrations to `DATABASE_MIGRATION_URL` |
| `npm run setup:check` | Says what is missing in `.env.local`. It prints no keys |
| `npm run openrouter:probe` | Tests OpenRouter for real money (at most $0.50) and writes `docs/openrouter-findings.md` |

## Production

Settings are in `apphosting.yaml`. Keys are Firebase secrets with the same names as in `.env.example`. `AUTH_URL` is set in the Firebase console.

Migrations do not run at deploy. Before you push a change with a new migration, run it on the production database:

```sh
read -rs "DATABASE_MIGRATION_URL?Direct production address: " && export DATABASE_MIGRATION_URL
npm run db:migrate
unset DATABASE_MIGRATION_URL
```

A value in the shell wins over `.env.local`, and the command prints the database host first.

## How we plan changes

With OpenSpec: see `openspec/`. Each change is named after a task of the development plan.
