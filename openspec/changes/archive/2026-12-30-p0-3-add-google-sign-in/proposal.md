# Proposal

## Why

Plan task P0.3. The owner pays for every model call, so only people on a list may use the site.

## What Changes

- Add sign-in with Google through Auth.js.
- Accept only verified emails on the list in `ALLOWED_EMAILS`.
- Check the list on every request, so a removed person loses access at once.
- Close every page and API by default.

## Capabilities

### New Capabilities
- `user-access`: who can sign in, and what a person without access sees.

### Modified Capabilities

None.

## Impact

New dependency: next-auth 5. New settings: `ALLOWED_EMAILS`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_URL`.
