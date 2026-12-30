# Proposal

## Why

Plan task P3.4. The site spends real money and holds private texts.

## What Changes

- Allow one running debate for each user.
- Refuse requests from other websites to the paid APIs. Add security headers.
- Test the whole journey, the access on every API and page, and that no key reaches the browser.
- Run all checks on GitHub for each push.

## Capabilities

### New Capabilities
- `security`: who can do what, and what never leaves the server.

### Modified Capabilities
- `debate-flow`: one running debate for each user.

## Impact

New file `.github/workflows/check.yml`. It needs no keys.
