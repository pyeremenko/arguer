# debate-storage Specification

## Purpose
How the site keeps discussions, their versions, the replicas of each version and the cost of every model call.

## Requirements

### Requirement: Versions keep a fixed copy of the inputs
Each version SHALL store its own topic, language, personas, word limit, pause length and cost limit.

#### Scenario: A second version with other inputs
- **WHEN** a discussion gets a second version with another topic
- **THEN** the first version still has its own topic

### Requirement: Unique numbers
The database SHALL refuse two versions with the same number in one discussion, and two replicas with the same number in one version.

#### Scenario: Two requests save the same replica number
- **WHEN** replica 3 of a version exists and a second replica 3 is saved for it
- **THEN** the database refuses the second one

### Requirement: Cost records stay
The cost record of a model call SHALL stay when its discussion is deleted.

#### Scenario: Delete a discussion
- **WHEN** a discussion with paid model calls is deleted
- **THEN** its versions and replicas are gone, and the cost records of the user remain

### Requirement: Migrations
One command SHALL bring an empty database to the current structure, and SHALL change nothing when it runs again.

#### Scenario: Run twice
- **WHEN** the migration command runs two times on an empty database
- **THEN** all tables exist and the second run makes no change
