# Proposal

## Why

Plan task P4.9. Dollars are the business of the owner. A user needs a simple number: how many points are left. This change replaces the limit for a month (plan task P4.6, its change was removed before the archive).

## What Changes

- The site shows every cost and limit in points. 100 points are $1.
- Every user, also the admin, starts with 999 points. Model calls take their cost from this balance.
- Costs from before this change do not count for the balance.
- The admin adds or takes points on "Users and costs". The limit for a month is gone.

## Capabilities

### New Capabilities
- `user-balance`: the points of each user.

### Modified Capabilities
- `spending-limit`: the highest limit is 500 points.
- `discussion-setup`: the form starts with 33 points.

## Impact

The code and the database still count in dollars (`src/lib/points.ts` converts). Migration `0003_points.sql` only adds the table `point_grants`. Until it has run, everybody has the 999 points, and the admin cannot add more. The table `user_limits` stays, unused. No new model call.
