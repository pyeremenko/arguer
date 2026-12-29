# Design

## Context

See the development plan and docs/openrouter-findings.md.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 2 and 3.

## Decisions

- **One zod schema** for browser and server.
- **Native select and checkbox.** They work well on phones and with a keyboard.
- **The debate does not start by itself.** The page shows the inputs and a Start button, so a wrong click costs nothing.

## Risks / Trade-offs

- [Long texts make each call more expensive] → every text has a maximum length.
