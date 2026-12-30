# Spec Delta

## MODIFIED Requirements

### Requirement: Failed replica
If a model fails, the debate SHALL pause with the reason, and "Try again" SHALL make the same replica again.

#### Scenario: Model busy
- **WHEN** the model is busy during replica 3
- **THEN** the debate pauses, and after "Try again" replica 3 is made again by the same persona
