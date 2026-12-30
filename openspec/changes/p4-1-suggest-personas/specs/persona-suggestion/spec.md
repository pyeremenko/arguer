# Spec Delta

## Purpose
This capability describes how the site proposes two personas. See the development plan.

## ADDED Requirements

### Requirement: Suggestion on request
On request, the site SHALL propose two personas with different names who disagree about the topic, and put them into the form. It SHALL NOT start a discussion.

#### Scenario: Suggest
- **WHEN** the user writes a topic and asks for personas
- **THEN** both personas get a name, a role and a point of view, and the user can edit them

#### Scenario: No topic
- **WHEN** the user asks without a topic
- **THEN** the topic field shows an error, and nothing is spent

### Requirement: Suggestion is paid
A suggestion SHALL be saved with its highest cost before the call and SHALL count for the month of the user.

#### Scenario: Limit reached
- **WHEN** the month of the user has no money left for the call
- **THEN** no call is made, and the form says why
