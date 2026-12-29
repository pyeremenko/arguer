# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 3 and 4.

## Decisions

- **The check is its own request**, before the pause. So it also works with a pause after 1 or 2 replicas, and a closed tab starts no replica after it.
- **Results are rows in `assessments`.** A failed check is saved too, so it is not repeated at once.
- **No money for a check: no check.** The debate goes on, because the next replica has its own cost check.
- **The test debates are written, not made by models.** So the right verdict is clear.

## Risks / Trade-offs

- [Fake models cannot show the quality of the text] → P3.1 checks it with real debates.
