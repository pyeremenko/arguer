# Spec Delta

## Purpose
Let the admin read the debates of testers who agreed, and nobody else's.

## ADDED Requirements

### Requirement: Fixed list
The admin SHALL be able to read only the debates of people on a list in the code, and their own. The repository SHALL NOT hold the emails of these people as text.

#### Scenario: Person on the list
- **WHEN** the admin opens a debate of a person on the list
- **THEN** the admin sees its print version with the outcome estimates

#### Scenario: Person not on the list
- **WHEN** the admin opens the address of a debate of another person
- **THEN** the site says that the page was not found

#### Scenario: Another user
- **WHEN** a user who is not the admin opens one of these pages
- **THEN** the site says that the page was not found

### Requirement: Only reading
These pages SHALL NOT change a debate, and SHALL NOT show a text that the person replaced.

#### Scenario: Open debate
- **WHEN** the admin reads a paused debate
- **THEN** there is no button to continue, comment or edit
