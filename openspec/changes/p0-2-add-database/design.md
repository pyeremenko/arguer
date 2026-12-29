# Design

## Context

Neon gives two addresses for one database: a pooled one for the app, and a direct one. Neon recommends the direct one for migrations.

## Goals / Non-Goals

**Goals:** the tables for Phases 1 and 2, and tests without a network.

**Non-Goals:** queries for screens that do not exist yet.

## Decisions

- **Two settings.** `DATABASE_URL` is pooled and used by the app. `DATABASE_MIGRATION_URL` is direct and used only by migrations. The host never gets the second one.
- **Migrations run by hand, not at deploy.** The command prints the database host first. A failed migration then never blocks or half-finishes a rollout.
- **Personas are a JSON column** with exactly two entries. They are always read together with the version.
- **Money is `numeric(12,6)`.** One call can cost less than a cent, and floating numbers would drift.
- **`llm_calls` belongs to the user**, and its link to the version becomes empty on delete. So the spending total stays right.

## Risks / Trade-offs

- [A migration goes to the wrong database] → the command prints the host and never reads a production address from a file.
- [PGlite is not exactly Neon] → the owner also runs the migration on the development database.
