# Design

## Context

See the development plan and docs/openrouter-findings.md.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 2 and 3.

## Decisions

- **Instructions are in English for all languages.** Models follow them best, and there is only one text to improve.
- **Fixed rules, not settings**, as decided in D4.
- **`debate:try` uses the real engine with a database in memory**, so it tests what users get and needs only the OpenRouter key.

## Risks / Trade-offs

- [Personas agree too fast] → they must name the argument that convinced them. P3.1 measures it.
- [Models go over the word limit] → `debate:try` counts the words.
