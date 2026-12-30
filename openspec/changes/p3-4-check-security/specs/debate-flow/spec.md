# Spec Delta

## ADDED Requirements

### Requirement: One running debate for each user
A user SHALL have at most one debate with a working model.

#### Scenario: Second debate
- **WHEN** a debate runs and the user starts another one
- **THEN** the second one pauses with this reason and spends nothing

#### Scenario: Another user
- **WHEN** another user starts a debate at the same time
- **THEN** it runs
