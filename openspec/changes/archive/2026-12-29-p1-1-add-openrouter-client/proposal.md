# Proposal

## Why

Plan task P1.1. The debate, the moderator and later the outcome estimate all call models. One module must do it, and every call must leave a cost record.

## What Changes

- Add one client for the OpenRouter Responses API: live text, structured answers, web search, sources, errors.
- Add the short model list with prices in one config file.
- Record every call in `llm_calls`, before it starts.
- `npm run setup:check` compares the model list with OpenRouter.

## Capabilities

### New Capabilities
- `model-calls`: how the site calls AI models, and what it records about each call.

### Modified Capabilities

None.

## Impact

New files in `src/lib/openrouter/`. New optional setting `OPENROUTER_BASE_URL`, only for tests.
