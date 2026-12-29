# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 3 and 4.

## Decisions

- **It uses the same lease as a replica**, so nothing changes while the model reads.
- **Replica numbers that do not exist are removed** from the answer.
- **"Out of date" is calculated**, not stored: a replica that the model read was edited later.
- **A stronger and more expensive model** than the moderator. It runs only on a click.

## Risks / Trade-offs

- [Fake models cannot show the quality of the text] → P3.1 checks it with real debates.
