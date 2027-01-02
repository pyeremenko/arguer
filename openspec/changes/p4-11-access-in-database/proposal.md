# Proposal

## Why

Plan task P4.11. To let a person in, the owner had to change a secret and start a new rollout. Now it is one click.

## What Changes

- Access is the flag `has_access` of a user in the database. The list `ALLOWED_EMAILS` is gone.
- "Users and costs" has a button to allow a person who signed in, and one to remove the access.
- There is still one admin, fixed in the code. The admin always has access.

## Capabilities

### Modified Capabilities
- `user-access`: the access comes from the database.

## Impact

Migration `0004_access.sql` must run before the new code goes online. `npm run db:migrate` also gives the flag to everybody on the old list, one time. Every request reads the flag, so a change works at once. The proxy checks only the sign-in. Each page and API checks the access.
