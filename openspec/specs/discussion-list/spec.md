# discussion-list Specification

## Purpose
How a user finds, renames and deletes discussions, and who can see them.

## Requirements

### Requirement: Own discussions
The start page SHALL show the discussions of the user, newest first, with status, date and total cost.

#### Scenario: Two discussions
- **WHEN** the user made two discussions
- **THEN** both are listed, the newest first

### Requirement: Private
A user SHALL see and change only their own discussions.

#### Scenario: Direct address
- **WHEN** another allowed user opens the address of a discussion
- **THEN** the page says "not found"

#### Scenario: Direct request
- **WHEN** another allowed user calls the API or an action for it
- **THEN** nothing is shown or changed

### Requirement: Rename and delete
The user SHALL be able to rename a discussion, and to delete it after a second confirmation.

#### Scenario: Delete
- **WHEN** the user confirms the delete
- **THEN** the discussion disappears

### Requirement: First visit
An empty list SHALL explain the site and offer an example that fills in the form. The example SHALL NOT start a model.

#### Scenario: Example
- **WHEN** a new user opens the example
- **THEN** the form is filled in, and nothing is spent
