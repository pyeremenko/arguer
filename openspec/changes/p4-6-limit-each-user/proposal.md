# Proposal

## Why

Plan task P4.6. The owner pays for every user, so more users need a limit.

## What Changes

- A limit in dollars for the month of each user. Without a choice of the owner it is $20. The owner has no limit.
- The owner changes it on the page "Costs".
- The user sees the month and the limit on the start page.
- Not built: the own OpenRouter key of a user. It would mean that we store the keys of other people.

## Capabilities

### New Capabilities
- `user-limit`: the limit for the month of a user.

## Impact

Table `user_limits`. Every paid call checks the limit in the engine. Migration `0002_after_release.sql` only adds things. Until it has run, the site works as before and hides the new features (`hasExtras`).
