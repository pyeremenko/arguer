# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** a test with a real screen reader. The tests check roles, names, contrast and focus.

## Decisions

- **The example only fills in the form.** A saved example debate would cost money or be fake.
- **axe runs on every screen in the browser tests**, so a later change cannot break this without a red test.

## Risks / Trade-offs

- [axe finds only a part of the problems] → separate tests check the keyboard and the focus
