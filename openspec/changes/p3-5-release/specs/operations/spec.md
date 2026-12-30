# Spec Delta

## Purpose
This capability describes what the owner sees. See the development plan.

## ADDED Requirements

### Requirement: Costs
The owner SHALL see the cost of each user for this month and in total, also for deleted discussions. The page SHALL show no topics and no texts.

#### Scenario: Another user
- **WHEN** a user who is not the owner opens the page
- **THEN** the site says that the page was not found

### Requirement: Errors in the log
A server error SHALL be one JSON line with the severity ERROR and no text of a user. A busy model SHALL be a warning.

#### Scenario: Database error
- **WHEN** a query fails
- **THEN** the log has the cause but not the query
