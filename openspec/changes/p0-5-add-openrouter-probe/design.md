# Design

## Context

The documents show the `openrouter:web_search` tool only with the Responses API. The older ways, the web plugin and the `:online` ending, are deprecated.

## Goals / Non-Goals

**Goals:** facts that decide the client of P1.1.

**Non-Goals:** the client itself, a choice of final models.

## Decisions

- **Test both APIs with the same prompt.** 3 models, 2 APIs, with and without search: 12 calls.
- **One call at a time**, so the run can stop before the spending limit.
- **Unknown cost counts as an error** in the report, not as zero.
- **Keep the event names and one example source**, because they decide how P1.1 reads live text.

## Risks / Trade-offs

- [A model may choose not to search] → the prompt asks for a fact from this week, and the report shows how many sources came back.
