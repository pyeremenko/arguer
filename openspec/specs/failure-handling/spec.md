# failure-handling Specification

## Purpose
This capability describes what the user sees when something breaks. See the development plan.

## Requirements

### Requirement: A clear reason
For a busy model, a missing model, no credit, a timeout and a broken answer, the page SHALL show a different message in the language of the interface.

#### Scenario: No credit
- **WHEN** OpenRouter says that the key has no credit
- **THEN** the page says so and asks to tell the owner

### Requirement: Unfinished text
The page SHALL keep and mark unfinished text. It SHALL never be sent to a model. If the real cost is not known, the highest possible cost SHALL count.

#### Scenario: Text breaks in the middle
- **WHEN** the connection to the model breaks after some words
- **THEN** the words stay with a mark, and "Try again" makes the whole replica again

### Requirement: Never stuck
A debate that nobody works on SHALL NOT be shown as running.

#### Scenario: Closed tab
- **WHEN** the user closes the tab and opens the list later
- **THEN** the debate is "Interrupted" and can be continued

### Requirement: Error page
If a page fails, the site SHALL show a short message with "Try again" and no technical details.

#### Scenario: Broken data
- **WHEN** a debate cannot be shown
- **THEN** the error page appears in the language of the interface
