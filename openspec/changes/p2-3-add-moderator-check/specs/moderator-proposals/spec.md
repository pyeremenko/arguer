# Spec Delta

## Purpose
This capability describes when the moderator proposes to end a debate. See the development plan.

## ADDED Requirements

### Requirement: Check
After every second persona replica the moderator SHALL choose one verdict: go on, agreement, dead end or repetition, with one sentence why. After a comment it SHALL wait until both personas answered.

#### Scenario: Healthy debate
- **WHEN** the verdict is "go on"
- **THEN** the debate continues or pauses as planned

#### Scenario: Check fails
- **WHEN** the moderator gives no answer
- **THEN** the debate goes on and the next check comes after two more replicas

### Requirement: Proposal
For the other verdicts the debate SHALL pause and show the proposal. Only the user SHALL end the debate.

#### Scenario: Continue anyway
- **WHEN** the user continues after a proposal
- **THEN** the next check comes after 4 more persona replicas
