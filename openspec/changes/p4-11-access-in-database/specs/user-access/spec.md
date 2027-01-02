# Spec Delta

## MODIFIED Requirements

### Requirement: Allowed accounts only
Every Google account with a verified email SHALL be able to sign in. Only the admin and people with the access flag in the database SHALL be able to use the site. A new person SHALL have no access.

#### Scenario: Allowed account
- **WHEN** a person with the flag signs in
- **THEN** the person sees the start page

#### Scenario: Account not on the list
- **WHEN** a person signs in for the first time
- **THEN** the start page explains that this account has no access yet, and the admin sees the person in the table

#### Scenario: Email not verified
- **WHEN** Google has not verified the email
- **THEN** the sign-in is refused

### Requirement: Access ends at once
The site SHALL check the flag on every request.

#### Scenario: Removed person
- **WHEN** the admin removes the access of a signed-in person
- **THEN** the next request of that person shows no page and no data of the site

## ADDED Requirements

### Requirement: The admin gives access
Only the admin SHALL be able to allow a person who signed in, or to remove the access. It SHALL work without a new rollout.

#### Scenario: Allow
- **WHEN** the admin clicks "Allow" next to a person
- **THEN** the next request of that person opens the site
