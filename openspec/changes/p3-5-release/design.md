# Design

## Context

See the development plan.

## Goals / Non-Goals

**Goals:** what the proposal lists.

**Non-Goals:** limits for each user (P4.6).

## Decisions

- **The owner is the first email on the list**, so the site needs no new secret. A missing secret stops a deploy.
- **The alert is made in Google Cloud**, so the site needs no mail service.
- **A busy model or a lost connection is a warning**, not an error, so the owner gets fewer emails.
- **The page shows no topics and no texts.** Discussions are private, also from the owner. Since P4.10 the owner can read the debates of people who agreed.

## Risks / Trade-offs

- [The order of the list has a meaning] → the README and the example settings say it
