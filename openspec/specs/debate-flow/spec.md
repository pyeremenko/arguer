# debate-flow Specification

## Purpose
Who speaks when, when a debate pauses, and how it continues.

## Requirements

### Requirement: Opening
A moderator model SHALL choose the first speaker and the opening angle. If it fails two times, persona A SHALL start without an angle.

#### Scenario: Moderator works
- **WHEN** a new debate starts
- **THEN** the chosen persona writes replica 1 with the opening angle

#### Scenario: Moderator fails twice
- **WHEN** both tries fail
- **THEN** persona A writes replica 1

### Requirement: Strict turns
The personas SHALL alternate.

#### Scenario: Six replicas
- **WHEN** six replicas are made
- **THEN** the authors alternate from the first speaker

### Requirement: Pause
The debate SHALL pause after the chosen number of replicas. Only the user SHALL continue it.

#### Scenario: Pause reached
- **WHEN** the last replica before the pause is ready
- **THEN** the server refuses to make another one until the user continues

### Requirement: One replica at a time
The server SHALL never make two replicas of one version at the same time.

#### Scenario: Two tabs
- **WHEN** two requests for the next replica come together
- **THEN** one makes the replica and the other is refused

### Requirement: Survives a break
If the browser leaves, the server SHALL finish and save the current replica and SHALL NOT start another one. If the server stops, the debate SHALL be able to continue after some minutes.

#### Scenario: Tab closed
- **WHEN** the user closes the tab during a replica
- **THEN** the replica is saved when it is ready

#### Scenario: Server stopped
- **WHEN** a replica was never finished
- **THEN** after 4 minutes the user can continue and the same replica is made again

### Requirement: Failed replica
If a model fails, the debate SHALL pause with the reason, and "Try again" SHALL make the same replica again.

#### Scenario: Model busy
- **WHEN** the model is busy during replica 3
- **THEN** the debate pauses, and after "Try again" replica 3 is made again by the same persona

### Requirement: One running debate for each user
A user SHALL have at most one debate with a working model.

#### Scenario: Second debate
- **WHEN** a debate runs and the user starts another one
- **THEN** the second one pauses with this reason and spends nothing

#### Scenario: Another user
- **WHEN** another user starts a debate at the same time
- **THEN** it runs
