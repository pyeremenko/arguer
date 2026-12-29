# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 3 and 4.

## Decisions

- **The first text stays in `original_text`.** A second edit does not replace it. If the user writes the first text again, the mark goes away.
- **No choice is preset** for later replicas, and Save stays off until the user chooses.
- **Removed replicas are deleted**, but their cost stays in the total.
- **After an edit the moderator does not check at once.** It counts from the replicas that are left.

## Risks / Trade-offs

- [Fake models cannot show the quality of the text] → P3.1 checks it with real debates.
