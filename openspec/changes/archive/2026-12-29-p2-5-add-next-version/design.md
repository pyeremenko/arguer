# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 3 and 4.

## Decisions

- **The version is in the address** (`?version=2`). Without it the newest one opens.
- **Nothing is copied except the inputs.** Every model call reads the replicas of one version only.
- **The discussion row is locked** while a version is made, so two requests cannot take the same number.

## Risks / Trade-offs

- [Fake models cannot show the quality of the text] → P3.1 checks it with real debates.
