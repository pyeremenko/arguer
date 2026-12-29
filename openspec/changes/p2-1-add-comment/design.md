# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 3 and 4.

## Decisions

- **A comment is a row in `replicas`** with the author "user". So the order stays clear and the personas get it in their history.
- **An unfinished replica is removed when a comment comes.** It would be made again before the comment. Its cost stays in `llm_calls`.
- **Each persona gets an extra instruction** when a comment came after its own last words. Models can miss a message in the middle of a long history.

## Risks / Trade-offs

- [Fake models cannot show the quality of the text] → P3.1 checks it with real debates.
