@AGENTS.md

# Arguer

Development plan: https://claude.ai/artifact/5pzi7noZLev4syoVKbxL44. Read the task there before you start it.

- Each task is one OpenSpec change, for example `p1-3-add-persona-prompts`. Archive it only when its "Done when" is true.
- Run `npm run check` before you say that a change is done.
- The owner pays for every OpenRouter call. Never add a call without a cost check. Never run `openrouter:probe`, `debate:try` or `moderator:try` without being asked.
- Never write an allowed email, a key or a database address in the repository.
- Every page calls `requireUser()` and every API calls `getUser()`. `src/proxy.ts` is only the first layer.
- All model calls go through `src/lib/debate/engine.ts`. It reserves the highest possible cost in `llm_calls` before a call.
- Every change of a debate (replica, check, estimate, comment, edit) locks the version with `lockVersion` and is refused while a model works on it.
- Every interface text is in `messages/en.json` and `messages/ru.json`.
- Tests that need a signed-in user make a cookie with `e2e/session.ts`. Do not add a test sign-in to the app.
