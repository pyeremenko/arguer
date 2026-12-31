# Spec Delta

## MODIFIED Requirements

### Requirement: Allowed accounts only
Every Google account with a verified email SHALL be able to sign in. Only the emails on the list of allowed emails and the admin SHALL be able to use the site. Upper and lower case SHALL not matter. An empty list SHALL allow only the admin.

#### Scenario: Allowed account
- **WHEN** a person signs in with a verified email on the list
- **THEN** the person sees the start page

#### Scenario: Account not on the list
- **WHEN** a person signs in with an email that is not on the list
- **THEN** the start page says in large letters that Arguer is by invitation, says that the person is on the waitlist of the beta, names the account, and offers another account

#### Scenario: Email not verified
- **WHEN** Google has not verified the email
- **THEN** the sign-in is refused

### Requirement: Access ends at once
The site SHALL check the list on every request.

#### Scenario: Removed person
- **WHEN** a signed-in person is removed from the list
- **THEN** the next request of that person is treated as a person without access

## ADDED Requirements

### Requirement: Signed in without access
A signed-in person who is not on the list SHALL reach no page except the open ones, and no data.

#### Scenario: Page
- **WHEN** this person opens a closed page
- **THEN** the start page opens

#### Scenario: API
- **WHEN** this person calls an API
- **THEN** the answer is 403 and no money is spent
