# replica-editing Specification

## Purpose
This capability describes how the user changes a replica. See the development plan.

## Requirements

### Requirement: Edit a replica
The user SHALL be able to change the text of any complete persona replica while no model works on the debate. The personas SHALL see only the new text.

#### Scenario: Next replica
- **WHEN** the debate continues after an edit
- **THEN** the model gets the new text and not the old one

#### Scenario: Original
- **WHEN** a replica was edited
- **THEN** the page marks it and shows the original text on request

### Requirement: Later replicas
If there are later replicas, the site SHALL ask each time to keep or remove them.

#### Scenario: Remove
- **WHEN** the user edits replica 2 of 4 and chooses to remove the later ones
- **THEN** replicas 3 and 4 are gone, their cost still counts, and replica 3 is made again
