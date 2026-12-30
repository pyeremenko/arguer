# Proposal

## Why

Plan task P3.5. Real people use the site, so the owner must see errors and costs.

## What Changes

- Write errors as JSON lines that Google Cloud can turn into an email.
- Add a page with the cost of each user, for the owner only.
- The first email in `ALLOWED_EMAILS` is the owner.

## Capabilities

### New Capabilities
- `operations`: what the owner sees.

### Modified Capabilities

None.

## Impact

No migration, no new secret and no new setting.
