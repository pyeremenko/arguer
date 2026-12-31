# Proposal

## Why

The start page told every visitor about the list, before it matters. And the owner could not see who tried to get in.

## What Changes

- Every Google account with a verified email can sign in. Only the emails on the list can use the site.
- A person without access sees the invitation text in large letters, and no longer every visitor.
- One fixed admin sees everybody who signed in, with or without access. Before, it was the first email on the list.

## Capabilities

### New Capabilities
- `admin`: who the admin is and what only the admin sees.

### Modified Capabilities
- `user-access`: sign-in and access are two steps.

## Impact

`src/lib/access.ts`, `src/lib/session.ts`, `src/auth.ts`, `src/proxy.ts`, the start page and `/usage`. No migration and no new setting.
