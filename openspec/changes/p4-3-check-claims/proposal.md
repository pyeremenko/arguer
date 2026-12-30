# Proposal

## Why

Plan task P4.3. Two personas can agree on something false.

## What Changes

- "Check claims" finds at most 4 main factual claims and searches the web one time for each.
- Each claim gets a verdict, a short explanation and links to the sources.

## Capabilities

### New Capabilities
- `claim-check`: the check of facts on the web.

## Impact

New API `/api/versions/<id>/claims`. At most 5 paid calls, about $0.13 at most for a short debate. Migration `0002_after_release.sql` only adds things. Until it has run, the site works as before and hides the new features (`hasExtras`).
