# spending-limit Specification

## Purpose
Keep the cost of every version of a debate under a limit that the user sets, and pause before a call could go over it.

## Requirements

### Requirement: Check before the call
Before each call the server SHALL add the money already counted and the highest possible cost of the call. If the sum is over the limit, it SHALL NOT call and SHALL pause the debate.

#### Scenario: Limit reached
- **WHEN** the next replica could go over the limit
- **THEN** no call is made and the debate pauses with the reason "cost limit"

### Requirement: All calls count
Calls of the personas and of the moderator SHALL count, also failed ones with an unknown cost.

#### Scenario: Unknown cost
- **WHEN** a call broke without a cost
- **THEN** its highest possible cost counts

### Requirement: Raise the limit
The user SHALL be able to raise the limit and continue. The limit SHALL NOT go down and SHALL be at most $5.

#### Scenario: Raise
- **WHEN** the user raises the limit after a pause
- **THEN** the debate continues with the same replica
