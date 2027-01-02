# debate-comments Specification

## Purpose
This capability describes how the user talks to the personas. See the development plan.

## Requirements

### Requirement: Comment at a pause
The user SHALL be able to add a comment of at most 1,000 characters while no model works on the debate. It SHALL join the transcript.

#### Scenario: Comment
- **WHEN** the user adds a comment at a pause
- **THEN** it is shown after the last replica

#### Scenario: A model works
- **WHEN** a comment comes while a replica is made
- **THEN** it is refused and the text stays in the field

### Requirement: Both answer
Each persona SHALL be told to answer the comment in its next replica. A comment SHALL NOT change whose turn it is and SHALL NOT count for the pause.

#### Scenario: Next two replicas
- **WHEN** the debate continues after a comment
- **THEN** both next replicas get the instruction to answer it, and the third does not
