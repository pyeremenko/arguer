# Proposal

## Why

Plan task P0.5. The OpenRouter documents leave three questions open: which of the two APIs supports web search, how sources arrive in live text, and what a replica really costs.

## What Changes

- Add `npm run openrouter:probe`. It calls 3 models from different companies through both APIs, with and without web search.
- It writes the answers to `docs/openrouter-findings.md`.

## Capabilities

### New Capabilities

None. This is a developer tool and changes nothing on the site.

### Modified Capabilities

None.

## Impact

New setting: `OPENROUTER_API_KEY`. One run costs a few cents and stops at $0.50.
