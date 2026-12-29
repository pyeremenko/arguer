# Design

## Context

See the development plan and docs/openrouter-findings.md.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** the tasks of Phases 2 and 3.

## Decisions

- **One request makes one replica.** The browser asks for the next one. A closed tab stops the spending.
- **The running call is a lease on the version** (`lease_id`, `lease_until`). It is also the id of the cost record. A late worker without the lease cannot write.
- **All state is in the database**, also the number of opening tries. Any server can go on.
- **The API sends full snapshots plus text pieces.** If the host holds text back or the connection breaks, the page only loses the live effect, not the replica.

## Risks / Trade-offs

- [The live text test on the public address has no result yet] → the page also works without live text.
- [A replica takes longer than the host allows] → time limits: 45 s for the opening, 170 s for a replica.
