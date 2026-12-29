# discussion-setup Specification

## Purpose
What the user can choose before a debate, and which values are allowed.

## Requirements

### Requirement: Inputs
The form SHALL ask for a topic, a language, two personas (name, role, point of view, model, web search), the word limit, the number of replicas before a pause and the cost limit. It SHALL start with 150 words, 6 replicas and $0.33.

#### Scenario: Valid form
- **WHEN** the user sends a valid form
- **THEN** version 1 is saved and the debate page opens

### Requirement: Checks
The server SHALL refuse wrong values, and the form SHALL show the error next to the field in the interface language.

#### Scenario: Empty topic
- **WHEN** the user sends a form without a topic
- **THEN** nothing is saved and the topic field shows an error

#### Scenario: Same names
- **WHEN** both personas have the same name
- **THEN** the second name shows an error

#### Scenario: Unknown model
- **WHEN** a request names a model that is not on the list
- **THEN** nothing is saved
