# Design

## Context

App Hosting runs the app on Cloud Run behind Cloud CDN. Its documents name no request time limit and do not mention live text.

## Goals / Non-Goals

**Goals:** a clear yes or no on the real host, and costs that cannot grow by accident.

**Non-Goals:** a custom domain, automatic migrations.

## Decisions

- **Server-sent events over `fetch`.** OpenRouter uses the same format, so one reader serves both.
- **`Cache-Control: no-store, no-transform`.** The first part keeps the CDN out, the second one stops compression, which could collect small pieces.
- **2 minutes.** Longer than any replica should take.
- **`maxInstances: 2`, `minInstances: 0`.** Enough for a few people. No cost when nobody is there. The first request after a break is slower.
- **All keys are secrets with `RUNTIME` only**, so they are not in the build.

## Risks / Trade-offs

- [The host holds text back] → use polling: the server saves the growing text and the browser asks for it every second. Decide before P1.4.
- [The test page stays in production] → it is closed to strangers and costs no model money. Remove it in P3.5.
