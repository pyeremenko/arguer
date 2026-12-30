# Proposal

## Why

Plan task P4.7. A visitor now sees only a sign-in button and cannot understand what Arguer is. A new user gets one short text.

## What Changes

- The start page `/` has three looks: a visitor, a new user without debates, and a user with debates.
- A visitor sees a catchy page that explains the product, with a short example debate.
- A new user sees a short lesson that leads to the first debate.
- A user with debates sees the debates first, and only a small piece of the landing page.

## Capabilities

### New Capabilities
- `landing-page`: the three looks of the start page.

### Modified Capabilities
- `user-access`: the start page opens without sign-in.
- `discussion-list`: the first visit becomes a lesson.

## Impact

`src/proxy.ts`, `src/app/page.tsx`, `src/components/start/` and both message files. No migration, no new setting and no model call.
