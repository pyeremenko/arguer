# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** a deploy that waits for GitHub. Firebase starts on a push to `release`, so we push to `main` first.

## Decisions

- **The row of the user is locked** when a debate takes its turn, so two debates that start together cannot both run.
- **The content policy allows inline scripts**, because Next.js writes them into the page. Text of a model is shown without raw HTML, so it cannot add one.
- **The log never holds a database query**, because the query holds texts of users.

## Risks / Trade-offs

- [A push to `release` does not wait for the tests] → the README says: push to `main`, wait for green, then `release`
- [`npm audit` shows 4 moderate findings in `drizzle-kit`] → a development tool only, and its web server is not used. The packages of the site have none
