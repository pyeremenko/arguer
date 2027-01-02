# security Specification

## Purpose
This capability describes who can do what, and what never leaves the server. See the development plan.

## Requirements

### Requirement: Keys stay on the server
No answer and no browser file SHALL contain a key, a database address or the list of allowed emails.

#### Scenario: Whole journey
- **WHEN** a user goes through a whole debate
- **THEN** no answer of the server contains a key

### Requirement: Own data only
Every API and page SHALL check the sign-in, the list of allowed emails and the owner of the discussion.

#### Scenario: Visitor
- **WHEN** somebody without sign-in calls an API
- **THEN** the answer is 401

### Requirement: Only from the site
The paid APIs SHALL refuse requests that another website starts.

#### Scenario: Other website
- **WHEN** another website sends a request with the cookie of the user
- **THEN** the answer is 403 and nothing is spent

### Requirement: Tests before a deploy
All checks SHALL run on GitHub for each push to `main` and `release`.

#### Scenario: Push
- **WHEN** a commit is pushed to `main`
- **THEN** lint, tests, build and browser tests run without keys
