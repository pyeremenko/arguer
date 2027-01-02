# Proposal

## Why

Plan task P4.10. Some testers know the admin and agreed that the admin may read their debates. This helps to judge the quality.

## What Changes

- "Users and costs" has a link "Read debates" next to each person on a fixed list. It opens their debates and the print version of each one, with outcome estimates and claim checks.
- The list is in the code as SHA-256 hashes of the emails, because the repository is public.

## Capabilities

### New Capabilities
- `admin-reading`: whose debates the admin can read.

## Impact

Pages `/usage/<user>` and `/usage/<user>/<debate>`. No migration and no model call.
