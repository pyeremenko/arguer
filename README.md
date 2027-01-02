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

The tests need no keys and no accounts. Browser tests start a database in memory and a fake OpenRouter (`e2e/services.ts`).

## Commands

| Command | What it does |
|---|---|
| `npm run check` | Lint, unit tests, build with type check, then browser tests. Run it before each commit |
| `npm test` | Unit tests and database tests |
| `npm run test:e2e` | Browser tests on the last build. The first time, run `npx playwright install chromium` |
| `npm run db:generate -- --name <name>` | Makes a migration after a change in `src/db/schema.ts` |
| `npm run db:migrate` | Applies migrations to `DATABASE_MIGRATION_URL` |
| `npm run db:migrate:production` | Applies migrations to the production database in `.env.production` |
| `npm run setup:check` | Says what is missing in `.env.local`. It prints no keys |
| `npm run debate:try` | Runs 6 sample debates with real models for real money (at most $1.20) and writes `docs/debate-samples.md` |
| `npm run moderator:try` | Tests the moderator on 6 written debates for real money (at most $0.50) and writes `docs/moderator-samples.md` |
| `npm run quality:try` | Runs the 8 topics of the quality check for real money (at most $2.64) and writes a dated sheet in `docs/` for your scores. `npm run quality:try -- 1 7 8` runs only these topics |
| `npm run openrouter:probe` | Tests OpenRouter for real money (at most $0.50) and writes `docs/openrouter-findings.md` |

## Production

Settings are in `apphosting.yaml`. Keys are Firebase secrets with the same names as in `.env.production.example`. `AUTH_URL` is set in the Firebase console.

Migrations do not run at deploy. Copy `.env.production.example` to `.env.production` once and fill it in. Then, before you push a change with a new migration, run:

```sh
npm run db:migrate:production
```

A deploy may come before its migration only if the code checks for it, as `hasExtras()` does for migration 0002: it hides suggested and saved personas, claim checks, links and limits until their tables exist.

The command takes the address only from `.env.production`, prints the database host first, and stops if the host is the same as in `.env.local`.

Next.js also reads `.env.production` when you run `npm run build` or `npm start` on your computer. `.env.local` wins there, so keep every value filled in it.

Push to `main` first. GitHub runs all checks (`.github/workflows/check.yml`). When they are green, push to `release`: Firebase then deploys it at once, without waiting for the checks.

## Who sees what

- Every Google account with a verified email can sign in, but only people with the flag `has_access` in the table `users` can use the site. Other people see one page that says that Arguer is by invitation. The admin allows a person, or removes the access, on "Users and costs". It works at the next request.
- The admin is `ADMIN_EMAIL` in `src/lib/access.ts`. The admin always has access and is the only person who sees "Users and costs" (`/usage`): everybody who ever signed in, with or without access, and their costs, without topics or texts.
- The admin can read, print and not change the debates of the people in `src/lib/readable.ts`. Add a person there only if they know about it and agree. The file holds hashes, because the repository is public.
- Everybody can open the start page and a shared debate. All other pages need a sign-in.
- A user can share one version with a read-only link (`/shared/<secret>`). It shows no costs, no email and no replaced text. Turning it off, deleting the debate or removing the user stops it.
- People see points, not dollars: 100 points are $1 (`src/lib/points.ts`). The code and the database count in dollars.
- Each user, also the admin, starts with 999 points. Every model call takes its cost from this balance, and a call that does not fit is not made. Costs before `balanceStart` in `src/lib/debate/balance.ts` do not count. The admin adds or takes points on "Users and costs".
- Each user can have one running debate at a time.
- Server errors are JSON lines in the log, with `severity` ERROR and `app` "arguer". This query finds them in the Logs Explorer of Google Cloud, where you can also create an email alert from it:

```
resource.type="cloud_run_revision" AND severity>=ERROR AND jsonPayload.app="arguer"
```

## How we plan changes

With OpenSpec: see `openspec/`. Each change is named after a task of the development plan.
