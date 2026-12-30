# user-access Specification

## Purpose
Who can sign in to the site, how long the access lasts, and what a person without access sees.

## Requirements

### Requirement: Allowed accounts only
The site SHALL accept a Google account only if Google has verified its email and the email is on the list of allowed emails. Upper and lower case SHALL not matter. An empty list SHALL allow nobody.

#### Scenario: Allowed account
- **WHEN** a person signs in with a verified email on the list
- **THEN** the person sees the start page

#### Scenario: Account not on the list
- **WHEN** a person signs in with an email that is not on the list
- **THEN** the sign-in page explains that this account has no access

#### Scenario: Email not verified
- **WHEN** the email is on the list but Google has not verified it
- **THEN** the sign-in is refused

### Requirement: Closed by default
Every page and API except sign-in SHALL need a signed-in, allowed user.

#### Scenario: Page without sign-in
- **WHEN** a person who is not signed in opens any page
- **THEN** the person is sent to the sign-in page

#### Scenario: API without sign-in
- **WHEN** a request without sign-in calls an API
- **THEN** the answer is 401 and holds no data

### Requirement: Access ends at once
The site SHALL check the list on every request.

#### Scenario: Removed person
- **WHEN** a signed-in person is removed from the list
- **THEN** the next request of that person is treated as not signed in

### Requirement: Sign out
A signed-in person SHALL be able to sign out.

#### Scenario: Sign out
- **WHEN** a person presses "Sign out"
- **THEN** the sign-in page opens and the other pages are closed again

#### Scenario: A late answer after sign-out
- **WHEN** an answer that was made before the sign-out arrives after it
- **THEN** the person stays signed out

### Requirement: Shared debates are open
A shared debate SHALL open without sign-in only with its secret link.

#### Scenario: Wrong secret
- **WHEN** a visitor opens a shared address with another secret
- **THEN** the answer is 404
