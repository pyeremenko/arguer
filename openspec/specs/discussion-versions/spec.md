# discussion-versions Specification

## Purpose
This capability describes several clean debates in one discussion. See the development plan.

## Requirements

### Requirement: Next version
The user SHALL be able to make a new version from the inputs of any version. It SHALL start without replicas, and no text of another version SHALL be sent to a model.

#### Scenario: Version 2
- **WHEN** the user makes version 2 and runs it
- **THEN** no model call of version 2 has text that only version 1 has

### Requirement: Read all versions
The page SHALL offer all versions, show which inputs changed since the version before, and show the cost of all versions together.

#### Scenario: Old version
- **WHEN** the user opens version 1
- **THEN** its replicas are readable

#### Scenario: Wrong number
- **WHEN** the address names a version that does not exist
- **THEN** the page is not found
