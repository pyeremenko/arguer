# Proposal

## Why

Plan task P3.3. The site must work on a small phone, with the keyboard and with a screen reader.

## What Changes

- Check every screen at 360 px, in light and dark mode, in both languages.
- Fix contrast, labels and lost focus. Add a link that skips the header.
- Say "Replica 2 is ready" to a screen reader, not each word.
- Add an example discussion for the first visit.

## Capabilities

### New Capabilities
- `accessibility`: keyboard, screen reader and small screens.

### Modified Capabilities
- `discussion-list`: the empty list explains the site.

## Impact

New development package `@axe-core/playwright`.
