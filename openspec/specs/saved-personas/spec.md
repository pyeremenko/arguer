# saved-personas Specification

## Purpose
This capability describes the personas that a user keeps. See the development plan.

## Requirements

### Requirement: Private list
Each user SHALL have a list of at most 100 saved personas that no other user can read, use or change.

#### Scenario: Save and use
- **WHEN** the user saves a persona and opens a new discussion
- **THEN** the persona can be chosen there and fills all its fields

#### Scenario: Same name
- **WHEN** the user saves a persona with a name that is on the list
- **THEN** the older one is replaced

### Requirement: Copies
A discussion SHALL keep its own copy of its personas.

#### Scenario: Delete
- **WHEN** the user deletes a saved persona
- **THEN** old discussions do not change
