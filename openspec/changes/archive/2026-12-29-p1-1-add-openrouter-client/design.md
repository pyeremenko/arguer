# Design

## Context

See the development plan and docs/openrouter-findings.md.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 2 and 3.

## Decisions

- **Responses API.** Both APIs worked in the test. This one documents web search and says clearly when an answer is incomplete.
- **Fixed search engine (Exa), 1 search, 3 results, 2,000 characters each.** The default engine read up to 21,000 tokens for one replica ($0.06). The fixed one has a known maximum and works the same for all models.
- **Low thinking effort, and 2,000 extra tokens for it.** In the test Gemini used its whole limit for thinking and wrote nothing.
- **`provider.max_price`** makes OpenRouter refuse a provider that costs more than our price list.
- **Record first.** If the server stops in the middle, the highest possible cost is already counted.

## Risks / Trade-offs

- [A price changes] → `max_price` refuses a higher price, and `setup:check` shows it.
- [Exa finds worse sources than the search of the provider] → compare in P3.1.
