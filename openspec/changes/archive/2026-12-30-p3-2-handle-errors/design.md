# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** automatic repeats. Each paid call needs a click.

## Decisions

- **No automatic repeat.** The owner pays, so the user decides.
- **"Interrupted" is calculated** from the end of the lease, so no job has to clean up.
- **The error page shows no details.** They go to the log.

## Risks / Trade-offs

- [After a server stop the user waits up to 4 minutes] → the page says that the debate was interrupted
