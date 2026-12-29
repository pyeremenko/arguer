# Proposal

## Why

Plan task P1.4. The server must decide who speaks, when to pause and when to stop.

## What Changes

- Add the engine: opening by the moderator, strict turns, a pause after n replicas.
- Add the API that makes one replica and sends it live.
- Add columns for turns left, the running call and the cost of each replica.

## Capabilities

### New Capabilities
- `debate-flow`: who speaks when, when a debate pauses, and how it continues.

### Modified Capabilities

None.

## Impact

New migration. New API `/api/versions/[id]` and `/api/versions/[id]/next`.
