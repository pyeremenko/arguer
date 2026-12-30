# Proposal

## Why

Plan task P4.1. Two good opponents are the hardest part of a new discussion.

## What Changes

- "Suggest personas" in the form makes two personas for the topic, in the language of the discussion.
- The user can change them. The chosen models and web search stay.

## Capabilities

### New Capabilities
- `persona-suggestion`: how the site proposes two personas.

## Impact

New API `/api/personas/suggest`. One paid call of the moderator model, at most about $0.01, saved before the call. Migration `0002_after_release.sql` only adds things. Until it has run, the site works as before and hides the new features (`hasExtras`).
