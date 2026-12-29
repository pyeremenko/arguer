# Design

## Context

See the development plan and docs/openrouter-findings.md.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 2 and 3.

## Decisions

- **The browser drives the loop**, the server decides. A second tab only watches.
- **Lost connection → ask for the state every 2 seconds** until the replica is ready.

## Risks / Trade-offs

- [Screen readers would read every piece] → live text is not a live region. P3.3 looks at it again.
