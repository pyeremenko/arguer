# Proposal

## Why

Plan task P4.4. A good debate is worth showing to a person without an account.

## What Changes

- A read-only link for one version, which the user can turn off.
- Download as Markdown.
- A clean page to print or save as PDF.

## Capabilities

### New Capabilities
- `share-and-export`: how a debate leaves the site.

### Modified Capabilities
- `user-access`: shared debates open without sign-in.

## Impact

Table `shares`, page `/shared/<secret>`, API `/api/versions/<id>/export`, page `/discussions/<id>/print`. The browser makes the PDF, so there is no new dependency. Migration `0002_after_release.sql` only adds things. Until it has run, the site works as before and hides the new features (`hasExtras`).
