# Proposal

## Why

Plan task P4.2. A good persona is worth using again.

## What Changes

- "Save persona" in the form keeps a persona with its model and web search.
- A saved persona can be chosen in every new discussion.
- The page `/personas` lists and deletes them.

## Capabilities

### New Capabilities
- `saved-personas`: the personas that a user keeps.

## Impact

Table `saved_personas`. Migration `0002_after_release.sql` only adds things. Until it has run, the site works as before and hides the new features (`hasExtras`).
