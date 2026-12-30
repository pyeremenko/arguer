# Spec Delta

## Purpose
This capability describes how we measure if debates are good. See the development plan.

## ADDED Requirements

### Requirement: Quality run
A script SHALL run the 8 fixed topics with real models and write every debate, its cost and its estimate in a sheet for scores. It SHALL run only when the owner starts it.

#### Scenario: Run
- **WHEN** the owner runs `npm run quality:try`
- **THEN** a dated sheet appears, and each debate cost at most $0.33

#### Scenario: Scores are safe
- **WHEN** a sheet of today exists
- **THEN** the script stops before any call
