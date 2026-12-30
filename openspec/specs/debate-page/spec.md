# debate-page Specification

## Purpose
This capability describes how the user reads and controls one debate. See the development plan.

## Requirements

### Requirement: Live conversation
The page SHALL show the replicas of the two personas on two sides, and new text as it arrives.

#### Scenario: Running debate
- **WHEN** a persona writes
- **THEN** its text grows on the page

### Requirement: Facts of a replica
The page SHALL show the model, the sources and the cost of each replica, and the total cost against the limit.

#### Scenario: Replica with sources
- **WHEN** a replica used the web
- **THEN** its sources are links that open in a new tab

### Requirement: Control
At a pause the page SHALL show the reason with Continue and Stop. During a debate it SHALL offer Pause, which takes effect after the current replica.

#### Scenario: Pause reached
- **WHEN** the debate pauses after n replicas
- **THEN** the page says why and offers Continue and Stop

#### Scenario: Stopped debate
- **WHEN** the user stopped a debate
- **THEN** the page still offers Continue

### Requirement: Saved state
After a reload the page SHALL show the saved state. It SHALL NOT spend money without a click.

#### Scenario: Reload in the middle
- **WHEN** the user reloads during a replica
- **THEN** the page waits for that replica and then offers Continue

### Requirement: Safe text
Text of a model SHALL be shown without raw HTML and without remote images. Links SHALL open only http and https addresses.

#### Scenario: Dangerous text
- **WHEN** a replica holds a script, an image and a javascript link
- **THEN** none of them works
