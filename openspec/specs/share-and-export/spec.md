# share-and-export Specification

## Purpose
This capability describes how a debate leaves the site. See the development plan.

## Requirements

### Requirement: Read-only link
The user SHALL be able to create one secret link for a version and to turn it off. A link that was turned off SHALL never work again. The links of a removed user SHALL stop working.

#### Scenario: Turn off
- **WHEN** the user turns the link off
- **THEN** the page behind it answers 404, and a new link has another secret

### Requirement: No private data
A shared page and an export SHALL NOT hold costs, the email, the title of the user, or the original text of an edited replica. They SHALL say that a text was changed. Search engines SHALL be asked not to list a shared page.

#### Scenario: Visitor
- **WHEN** a person without an account opens the link
- **THEN** the person sees the topic, the personas, the replicas, the claims and the estimates, and nothing else about the user

### Requirement: Files
The user SHALL be able to download a version as Markdown and to print it or save it as PDF.

#### Scenario: Dark theme
- **WHEN** the user prints with the dark theme
- **THEN** the paper has dark text on a white page
