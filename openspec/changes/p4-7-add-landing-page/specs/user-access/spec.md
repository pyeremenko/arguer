# Spec Delta

## MODIFIED Requirements

### Requirement: Closed by default
Every page and API except the start page, the sign-in and a shared debate SHALL need a signed-in, allowed user.

#### Scenario: Page without sign-in
- **WHEN** a person who is not signed in opens any page except these
- **THEN** the person is sent to the sign-in page

#### Scenario: API without sign-in
- **WHEN** a request without sign-in calls an API
- **THEN** the answer is 401 and holds no data
