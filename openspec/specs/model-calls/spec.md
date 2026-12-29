# model-calls Specification

## Purpose
How the site calls AI models, and what it records about each call.

## Requirements

### Requirement: Every call is recorded
The site SHALL save a cost record before a call starts, with the highest possible cost, and SHALL replace it with the real cost when OpenRouter reports it.

#### Scenario: Good answer
- **WHEN** a call ends normally
- **THEN** its record has the real cost and the token numbers

#### Scenario: Cost unknown
- **WHEN** a call breaks and no cost is reported
- **THEN** its record keeps the highest possible cost and is marked as an estimate

#### Scenario: Refused request
- **WHEN** OpenRouter refuses a call before it starts
- **THEN** its record has the cost zero

### Requirement: Clear kinds of errors
The site SHALL tell apart: model busy, no credit, model not available, time over, answer cut, and other errors.

#### Scenario: Error in the middle
- **WHEN** OpenRouter reports an error after some text
- **THEN** the call fails with the right kind, and the text so far is kept

### Requirement: Limited web search
A call with web search SHALL make at most one search with at most three short results.

#### Scenario: Search is on
- **WHEN** a persona with web search writes a replica
- **THEN** the request limits the number of searches, results and characters

### Requirement: Safe sources
The site SHALL keep only sources with an http or https address, each address once.

#### Scenario: Repeated source
- **WHEN** the same address comes twice
- **THEN** it is saved once
