@AGENTS.md

# Arguer

Development plan: https://claude.ai/artifact/5pzi7noZLev4syoVKbxL44. Read the task there before you start it.

- Each task is one OpenSpec change, for example `p1-3-add-persona-prompts`. Archive it only when its "Done when" is true.
- Run `npm run check` before you say that a change is done.
- The owner pays for every OpenRouter call. Never add a call without a cost check. Never run `openrouter:probe`, `debate:try`, `moderator:try` or `quality:try` without being asked.
- Never write an allowed email, a key or a database address in the repository. The only exception is `ADMIN_EMAIL` in `src/lib/access.ts`; use the constant everywhere else.
- The admin reads debates only of people in `src/lib/readable.ts` (hashes of emails). Every page for this calls `requireReadablePerson()`.
- Everybody can sign in with Google (`getPerson()`), but only people with `users.has_access`, and the admin, have access (`getUser()`, `requireUser()`). Use `getPerson()` only for the start page, the sign-in and the header.
- Every page calls `requireUser()` and every API calls `getUser()`. Only `/`, `/sign-in` and `/shared/<secret>` are open. A shared page must not send costs, emails or original texts to the browser. `src/proxy.ts` only checks the sign-in, not the access.
- All model calls go through `src/lib/debate/engine.ts`. It reserves the highest possible cost in `llm_calls` before a call. It also checks the limit of the version and the balance of the user.
- People see points (100 points = $1), the code and the database count in dollars. Convert only with `src/lib/points.ts`, in the interface.
- New paid APIs use `paidUser()` from `src/lib/paid-request.ts`.
- Every change of a debate (replica, check, estimate, comment, edit) locks the version with `lockVersion` and is refused while a model works on it.
- One user can have one running debate at a time. Scripts and browser tests use a new user for each debate (`newTester()` in `e2e/session.ts`).
- Write server errors with `log()` from `src/lib/log.ts`. Never log a text of a user.
- `e2e/screens.spec.ts` checks every screen for access problems, missing texts and sideways scroll. Add new screens there.
- Every interface text is in `messages/en.json` and `messages/ru.json`.
- Tests that need a signed-in user make a cookie with `e2e/session.ts`. Do not add a test sign-in to the app.
