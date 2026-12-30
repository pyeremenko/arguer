# Design

## Context

Two people use the site at first. The list changes rarely.

## Goals / Non-Goals

**Goals:** strict access with little code.

**Non-Goals:** roles, an admin page, other sign-in methods.

## Decisions

- **The list is a server setting**, not a table. A change needs a new rollout, which is fine for two people.
- **The session is a signed and encrypted cookie**, not a database row. The list check runs when the cookie is read, so removal still works at once.
- **Two layers.** `src/proxy.ts` closes everything by default. Pages and APIs also call `requireUser` or `getUser` near the data, because Next.js says a proxy must not be the only check.
- **Only a real page load renews the session cookie.** Auth.js renews it on every response. A prefetch that ended after a sign-out signed the person in again. `src/proxy.ts` removes the cookie from all other responses.
- **Browser tests make their own session cookie** with the test secret. The app has no test sign-in that could leak into production.

## Risks / Trade-offs

- [The host hides the real address behind a proxy] → `AUTH_URL` sets the public address.
- [`AUTH_SECRET` leaks] → anybody could make a session for a listed email. Replace the secret; all sessions end.
