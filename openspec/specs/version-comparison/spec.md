# version-comparison Specification

## Purpose
This capability describes two versions side by side. See the development plan.

## Requirements

### Requirement: Side by side
The user SHALL be able to compare any two versions of a discussion: the inputs, the newest estimate, the number of replicas and the cost. Each different input SHALL be marked in words.

#### Scenario: One change
- **WHEN** the user compares two versions with one changed input
- **THEN** only this input is marked as different

#### Scenario: No estimate
- **WHEN** one version has no estimate
- **THEN** the page says so, and makes none
