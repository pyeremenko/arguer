# Design

## Context

See the development plan and docs/openrouter-findings.md.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 2 and 3.

## Decisions

- **Highest cost** = all input twice (before and after the search) + search text + full output + the price of one search. One token for each two bytes is more than any language really needs.
- **The check and the cost record are in one transaction** that locks the version.

## Risks / Trade-offs

- [The limit stops a debate earlier than the real cost] → the page explains it and offers a higher limit.
