# Spec Delta

## Purpose
This capability describes the three looks of the start page. See the development plan.

## ADDED Requirements

### Requirement: Page for a visitor
Without sign-in, the start page SHALL explain what Arguer does, show a short example debate marked as an example, and offer the sign-in. It SHALL say that access is by invitation. It SHALL hold no data of any user.

#### Scenario: First look
- **WHEN** a person who is not signed in opens the start page
- **THEN** the person sees the headline, the example debate, the steps and the sign-in button

### Requirement: Lesson for a new user
For a signed-in user without debates, the start page SHALL teach the three main steps and lead to the example form.

#### Scenario: No debates yet
- **WHEN** a signed-in user has no debates
- **THEN** the page shows the lesson, and its main button opens the example form without a model call

#### Scenario: All debates deleted
- **WHEN** the user deletes the last debate
- **THEN** the lesson appears again

### Requirement: Page for a user with debates
For a signed-in user with debates, the start page SHALL show the debates first and SHALL NOT show the lesson.

#### Scenario: After the first debate
- **WHEN** the user made the first debate and returns to the start page
- **THEN** the list is at the top, with "New discussion" next to it

### Requirement: Colourful blocks
The start page SHALL have blocks with abstract multi-colour gradients from edge to edge, in all three looks and both themes. Text on them SHALL stay easy to read.

#### Scenario: Small phone
- **WHEN** the start page opens on a screen of 360 px
- **THEN** the blocks fill the whole width, and the page has no sideways scroll
