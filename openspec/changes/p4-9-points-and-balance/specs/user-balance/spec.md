# Spec Delta

## Purpose
Give each user a number of points that model calls use up, so the owner never pays more than intended for one user.

## ADDED Requirements

### Requirement: Points
The site SHALL show costs, limits and balances in points. 100 points SHALL be $1.

#### Scenario: Cost of a replica
- **WHEN** a replica cost $0.01
- **THEN** the user reads "1 point"

### Requirement: Start balance
Every user SHALL start with 999 points. Costs from before the start of the points SHALL NOT count.

#### Scenario: User with older debates
- **WHEN** a user with older costs opens the start page for the first time after the change
- **THEN** the balance is 999 points

### Requirement: No call without points
No paid call SHALL start if its highest cost is over the balance of the user.

#### Scenario: Balance too small
- **WHEN** a call does not fit into the balance
- **THEN** no call is made, the debate stops, and the user reads why

#### Scenario: At the same time
- **WHEN** calls start at the same time and there are points for one
- **THEN** only one is made

### Requirement: Only the admin changes a balance
Only the admin SHALL see the balances of other people, and add or take points.

#### Scenario: Add points
- **WHEN** the admin adds 200 points to a user
- **THEN** the balance is 200 points higher, and the user can continue the stopped debate
