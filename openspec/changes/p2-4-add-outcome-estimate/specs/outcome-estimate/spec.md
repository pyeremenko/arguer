# Spec Delta

## Purpose
This capability describes the opinion of a neutral model about a debate. See the development plan.

## ADDED Requirements

### Requirement: Estimate on request
The site SHALL make an estimate only after a click. It SHALL start with who was more convincing and why. Then it SHALL show agreements, open points, the strongest argument of each side, claims without good evidence, the likely outcome and the confidence, with the numbers of the replicas.

#### Scenario: Estimate
- **WHEN** the user clicks "Estimate outcome"
- **THEN** all parts are shown, and the cost is in the total

#### Scenario: Older estimate
- **WHEN** an estimate was made before this part existed
- **THEN** it is shown without it

#### Scenario: Cost limit
- **WHEN** the estimate could go over the cost limit
- **THEN** no call is made and the page offers to raise the limit

### Requirement: Neutral and honest
The model SHALL get the names of the personas but not the AI models behind them, and SHALL know which replicas the user edited. The page SHALL say that the estimate is an opinion.

#### Scenario: Edited replica
- **WHEN** the user edited replica 2
- **THEN** the model is told so

### Requirement: Out of date
Every estimate SHALL stay with the number of the last replica it read. It SHALL be marked when one of its replicas was edited or removed later.

#### Scenario: Edit after the estimate
- **WHEN** the user edits a replica that the estimate read
- **THEN** the estimate is marked as out of date
