# Proposal

## Why

Plan task P0.2. Discussions, versions, replicas and costs need a place to live before the debate engine is built.

## What Changes

- Add the tables `users`, `discussions`, `versions`, `replicas`, `assessments` and `llm_calls`.
- Add Drizzle migrations and a command that applies them.
- Run database tests on PGlite, with no network.
- Add `npm run setup:check`, which tells the owner what is still missing in the setup.

## Capabilities

### New Capabilities
- `debate-storage`: how discussions, versions, replicas, assessments and model costs are kept.

### Modified Capabilities

None.

## Impact

New dependencies: drizzle-orm, drizzle-kit, pg, PGlite. New settings: `DATABASE_URL` and `DATABASE_MIGRATION_URL`.
