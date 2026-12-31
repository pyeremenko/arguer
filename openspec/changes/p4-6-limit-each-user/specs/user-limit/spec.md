# Spec Delta

## Purpose
This capability describes the limit for the month of a user. See the development plan.

## ADDED Requirements

### Requirement: Limit for a month
No paid call SHALL start if the month of the user, with the highest cost of the call, would go over the limit of this user. Months are in UTC.

#### Scenario: Limit reached
- **WHEN** a call does not fit into the rest of the month
- **THEN** no call is made, the debate stops, and the user reads why

#### Scenario: At the same time
- **WHEN** calls start at the same time and there is money for one
- **THEN** only one is made

### Requirement: Only the admin sets limits
Only the admin SHALL see and change the limits. Users other than the admin SHALL have a limit from the first day.

#### Scenario: New user
- **WHEN** a new user signs in
- **THEN** the limit is $20 until the admin sets another one
