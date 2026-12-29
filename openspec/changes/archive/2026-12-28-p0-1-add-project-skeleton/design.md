# Design

## Context

The stack is the owner's usual one: Next.js on Firebase App Hosting, with next-intl and shadcn/ui on Base UI.

## Goals / Non-Goals

**Goals:** a small base that starts, builds and tests with no cloud account.

**Non-Goals:** search engine pages, languages in the address, CI.

## Decisions

- **Language in a cookie, not in the address.** All pages are private, so `/en` and `/ru` addresses bring nothing.
- **Cache Components are off.** The generator turns them on, but every page here depends on cookies and on the user. A later Next.js version will make them the default; then move page data behind `Suspense`.
- **Unit tests use the Node test runner with tsx**, as in the other projects. No test framework is added.
- **Browser tests run on the production build** on port 3100, so they do not disturb `npm run dev`.

## Risks / Trade-offs

- [Two language files can drift apart] → a unit test compares their keys.
