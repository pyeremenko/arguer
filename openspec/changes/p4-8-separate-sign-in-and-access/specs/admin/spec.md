# Spec Delta

## Purpose
This capability describes who the admin is and what only the admin sees.

## ADDED Requirements

### Requirement: One admin
The site SHALL have one admin, whose email is fixed in the code. The admin SHALL always have access. The browser files SHALL NOT hold this email.

#### Scenario: Empty list
- **WHEN** the list of allowed emails is empty
- **THEN** only the admin can use the site

### Requirement: Table of users
Only the admin SHALL see a table of everybody who ever signed in: email, access, first sign-in, number of discussions and costs. It SHALL show no topics and no texts.

#### Scenario: Person without access
- **WHEN** a person who is not on the list has signed in
- **THEN** the admin sees this person in the table, marked as without access

#### Scenario: Another user
- **WHEN** a user who is not the admin opens the page
- **THEN** the site says that the page was not found
