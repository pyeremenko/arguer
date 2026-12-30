# Proposal

## Why

Plan task P0.4. The debate page depends on live text. Firebase does not document whether App Hosting sends text on as it is made, so test it before the engine is built on it.

## What Changes

- Add `apphosting.yaml` with small limits and links to secrets.
- Add a "Live text test" page that sends one word each second for 2 minutes and measures when the words arrive.

## Capabilities

### New Capabilities
- `live-text`: how text made on the server reaches the browser piece by piece.

### Modified Capabilities

None.

## Impact

New page `/stream-test` and API `/api/stream-test`. Needs a Firebase project on the Blaze plan.
