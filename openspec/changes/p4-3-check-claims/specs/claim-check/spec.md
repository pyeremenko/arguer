# Spec Delta

## Purpose
This capability describes the check of facts on the web. See the development plan.

## ADDED Requirements

### Requirement: Check on request
When a debate does not run and both personas have spoken, the user SHALL be able to check its main factual claims on the web. The result SHALL show for each claim the verdict in words, the replicas that made it, and the sources.

#### Scenario: Check
- **WHEN** the user checks the claims at a pause
- **THEN** at most 4 claims appear with verdicts and links, and the debate stays paused

#### Scenario: Edit after the check
- **WHEN** the user edits a replica that the check has read
- **THEN** the check is marked as out of date

### Requirement: No verdict without a source
A verdict without any source SHALL be shown as "No good source found". A claim whose search failed SHALL be shown as not checked.

#### Scenario: The model remembers
- **WHEN** the model says "supported" and gives no source
- **THEN** the claim shows that no good source was found

### Requirement: The whole check fits the limits
The highest cost of the whole check SHALL fit into the limit of the version and of the user before the first call.

#### Scenario: Not enough money
- **WHEN** the rest of the limit is smaller than the highest cost
- **THEN** no call is made, and the user can raise the limit of the version
