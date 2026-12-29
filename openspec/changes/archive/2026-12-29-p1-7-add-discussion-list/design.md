# Design

## Context

See the development plan and docs/openrouter-findings.md.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 2 and 3.

## Decisions

- **The owner is part of every query**, so a missing check cannot show foreign data.
- **"Not found" for foreign discussions**, not "no access", so nobody learns that they exist.

## Risks / Trade-offs

- [A delete by mistake] → a second click is needed. There is no undo.
